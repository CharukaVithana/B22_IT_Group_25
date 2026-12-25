#!/usr/bin/env bash
set -euo pipefail

IDLE_LIMIT_MINUTES="${idle_shutdown_minutes}"
PROJECT_ID="${project_id}"
TAILSCALE_SECRET_ID="${tailscale_authkey_secret}"
WATCHDOG_TOKEN_SECRET_ID="${jenkins_watchdog_token_secret}"
DISK_DEV="/dev/disk/by-id/google-jenkins-data"
MOUNT_DIR="/var/lib/jenkins"

fetch_gcp_secret() {
  local secret_id="$1"
  local token
  token=$(curl -sf -H "Metadata-Flavor: Google" \
    "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token" | jq -r '.access_token')
  curl -sf -H "Authorization: Bearer $${token}" \
    "https://secretmanager.googleapis.com/v1/projects/$${PROJECT_ID}/secrets/$${secret_id}/versions/latest:access" \
    | jq -r '.payload.data' | base64 -d
}

echo "[startup] Mounting persistent Jenkins data disk..."
mkdir -p "$MOUNT_DIR"
if ! blkid "$DISK_DEV" >/dev/null 2>&1; then
  mkfs.ext4 -m 0 -E lazy_itable_init=0,lazy_journal_init=0,discard "$DISK_DEV"
fi
if ! mountpoint -q "$MOUNT_DIR"; then
  mount -o discard,defaults "$DISK_DEV" "$MOUNT_DIR"
fi
if ! grep -q "$MOUNT_DIR" /etc/fstab; then
  echo "$DISK_DEV $MOUNT_DIR ext4 discard,defaults,nofail 0 2" >> /etc/fstab
fi
chown -R 1000:1000 "$MOUNT_DIR"

echo "[startup] Installing Docker if missing..."
if ! command -v docker >/dev/null 2>&1; then
  apt-get update -y
  apt-get install -y ca-certificates curl gnupg jq
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/debian/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg
  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/debian \
    $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | tee /etc/apt/sources.list.d/docker.list > /dev/null
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
fi

DOCKER_GID=$(getent group docker | cut -d: -f3 || echo 999)

echo "[startup] Writing Jenkins Docker Compose stack..."
mkdir -p /opt/jenkins
cat <<EOF > /opt/jenkins/docker-compose.yml
services:
  jenkins:
    image: jenkins/jenkins:lts-jdk21
    container_name: jenkins
    restart: unless-stopped
    user: "1000:$DOCKER_GID"
    ports:
      - "8080:8080"
      - "50000:50000"
    volumes:
      - /var/lib/jenkins:/var/jenkins_home
      - /var/run/docker.sock:/var/run/docker.sock
      - /usr/bin/docker:/usr/bin/docker:ro
      - /usr/libexec/docker/cli-plugins:/usr/libexec/docker/cli-plugins:ro
    environment:
      - JAVA_OPTS=-Xmx2048m -Djenkins.install.runSetupWizard=true
EOF

docker compose -f /opt/jenkins/docker-compose.yml up -d

if [ -n "$TAILSCALE_SECRET_ID" ]; then
  echo "[startup] Configuring Tailscale Funnel (itqa-g25-jenkins)..."
  if ! command -v tailscale >/dev/null 2>&1; then
    curl -fsSL https://tailscale.com/install.sh | sh
  fi
  if TS_KEY=$(fetch_gcp_secret "$TAILSCALE_SECRET_ID"); then
    tailscale up --authkey="$TS_KEY" --hostname="itqa-g25-jenkins" --accept-routes=false || true
    unset TS_KEY
    tailscale funnel --bg 8080 || true
  else
    echo "[startup] WARNING: Failed to fetch Tailscale authkey from Secret Manager; continuing startup."
  fi
fi

echo "[startup] Installing idle auto-shutdown watchdog ($IDLE_LIMIT_MINUTES min)..."
if [ -n "${jenkins_watchdog_user}" ] && [ -n "$WATCHDOG_TOKEN_SECRET_ID" ]; then
  if WD_TOKEN=$(fetch_gcp_secret "$WATCHDOG_TOKEN_SECRET_ID"); then
    umask 077
    printf 'JENKINS_USER=%q\nJENKINS_TOKEN=%q\n' "${jenkins_watchdog_user}" "$WD_TOKEN" > /etc/jenkins-watchdog.env
    unset WD_TOKEN
    chmod 600 /etc/jenkins-watchdog.env
  else
    echo "[startup] WARNING: Failed to fetch Jenkins watchdog token from Secret Manager; continuing startup."
  fi
fi
cat <<EOF > /usr/local/bin/jenkins-idle-watchdog.sh
#!/usr/bin/env bash
set -euo pipefail

IDLE_LIMIT_MIN=$IDLE_LIMIT_MINUTES
STATE_FILE="/var/run/jenkins_idle_minutes"
CHECK_INTERVAL_MIN=5

# Optional auth file (chmod 600) with JENKINS_USER and JENKINS_TOKEN
if [ -f /etc/jenkins-watchdog.env ]; then
  # shellcheck disable=SC1091
  source /etc/jenkins-watchdog.env
fi

# 1. Check active SSH sessions
if who | grep -q .; then
  echo 0 > "\$STATE_FILE"
  exit 0
fi

# 2. Check active Jenkins builds (authenticated if token is configured)
CURL_AUTH=()
if [ -n "\$${JENKINS_USER:-}" ] && [ -n "\$${JENKINS_TOKEN:-}" ]; then
  CURL_AUTH=(-u "\$JENKINS_USER:\$JENKINS_TOKEN")
fi
HTTP_CODE=\$(curl -s -o /tmp/jenkins_executors.json -w "%%{http_code}" --max-time 3 "\$${CURL_AUTH[@]}" "http://127.0.0.1:8080/computer/api/json?tree=busyExecutors" || echo 000)
if [ "\$HTTP_CODE" = "200" ]; then
  BUSY=\$(jq -r '.busyExecutors // 0' /tmp/jenkins_executors.json 2>/dev/null || echo 0)
  if [ "\$BUSY" -gt 0 ]; then
    echo 0 > "\$STATE_FILE"
    exit 0
  fi
fi

# 3. Fallback: check if any non-jenkins build containers are running on Docker
OTHER_CONTAINERS=\$(docker ps --format '{{.Names}}' | { grep -v '^jenkins$' || true; } | wc -l)
if [ "\$OTHER_CONTAINERS" -gt 0 ]; then
  echo 0 > "\$STATE_FILE"
  exit 0
fi

# 4. Check established TCP connections on port 8080
ACTIVE_HTTP=\$(ss -Htn state established '( sport = :8080 )' | wc -l)
if [ "\$ACTIVE_HTTP" -gt 0 ]; then
  echo 0 > "\$STATE_FILE"
  exit 0
fi

# 5. Check recent Jenkins UI/job/build activity in the last 5 minutes
if docker logs --since 5m jenkins 2>&1 | grep -q .; then
  echo 0 > "\$STATE_FILE"
  exit 0
fi
if [ -n "\$(find /var/lib/jenkins/jobs /var/lib/jenkins/users -maxdepth 4 -mmin -\$IDLE_LIMIT_MIN 2>/dev/null | head -n 1)" ]; then
  echo 0 > "\$STATE_FILE"
  exit 0
fi

# Increment idle counter
IDLE_MIN=\$(cat "\$STATE_FILE" 2>/dev/null || echo 0)
IDLE_MIN=\$((IDLE_MIN + CHECK_INTERVAL_MIN))
echo "\$IDLE_MIN" > "\$STATE_FILE"

if [ "\$IDLE_MIN" -ge "\$IDLE_LIMIT_MIN" ]; then
  logger -t jenkins-watchdog "Jenkins idle for \$IDLE_MIN min (>= \$IDLE_LIMIT_MIN min). Shutting down VM."
  rm -f "\$STATE_FILE"
  /sbin/shutdown -h now
fi
EOF
chmod +x /usr/local/bin/jenkins-idle-watchdog.sh

cat <<'EOF' > /etc/systemd/system/jenkins-idle-watchdog.service
[Unit]
Description=Auto-shutdown Jenkins VM when idle

[Service]
Type=oneshot
ExecStart=/usr/local/bin/jenkins-idle-watchdog.sh
EOF

cat <<'EOF' > /etc/systemd/system/jenkins-idle-watchdog.timer
[Unit]
Description=Run Jenkins idle watchdog every 5 minutes

[Timer]
OnBootSec=10min
OnUnitActiveSec=5min
Unit=jenkins-idle-watchdog.service

[Install]
WantedBy=timers.target
EOF

systemctl daemon-reload
systemctl enable --now jenkins-idle-watchdog.timer
echo "[startup] Done."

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

echo "[startup] Writing Jenkins Dockerfile, Groovy init, and Docker Compose stack..."
mkdir -p /opt/jenkins/init.groovy.d

cat <<'EOF' > /opt/jenkins/Dockerfile
FROM jenkins/jenkins:lts-jdk21

RUN jenkins-plugin-cli --plugins \
    workflow-aggregator \
    git \
    pipeline-stage-view \
    timestamper

COPY init.groovy.d/ /usr/share/jenkins/ref/init.groovy.d/
EOF

cat <<'EOF' > /opt/jenkins/init.groovy.d/create-pipeline.groovy
import jenkins.model.Jenkins
import org.jenkinsci.plugins.workflow.job.WorkflowJob
import org.jenkinsci.plugins.workflow.cps.CpsScmFlowDefinition
import hudson.plugins.git.GitSCM
import hudson.plugins.git.BranchSpec
import hudson.plugins.git.UserRemoteConfig

def jenkins = Jenkins.get()
def jobName = "B22_IT_Group_25"
def repoUrl = "https://github.com/CharukaVithana/B22_IT_Group_25.git"
def branchName = "*/main"

if (jenkins.getItem(jobName) == null) {
    def job = jenkins.createProject(WorkflowJob, jobName)
    def scm = new GitSCM(
        [new UserRemoteConfig(repoUrl, null, null, null)],
        [new BranchSpec(branchName)],
        null, null, []
    )
    def definition = new CpsScmFlowDefinition(scm, "Jenkinsfile")
    definition.setLightweight(true)
    job.setDefinition(definition)
    job.save()
    println "Created pipeline job '" + jobName + "' pointing to " + repoUrl + " (" + branchName + ")"
}
EOF

cat <<EOF > /opt/jenkins/docker-compose.yml
services:
  jenkins:
    build: .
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

docker compose -f /opt/jenkins/docker-compose.yml up -d --build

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
cat <<'EOF' > /usr/local/bin/jenkins-idle-watchdog.sh
#!/usr/bin/env bash
set -euo pipefail

IDLE_LIMIT_MIN=${idle_shutdown_minutes}
LAST_ACTIVE=/run/jenkins-last-active

keep_awake() {
  touch "$LAST_ACTIVE"
  echo "Keeping Jenkins awake: $1"
  exit 0
}

sessions=$(who)
if [ -n "$sessions" ]; then
  keep_awake "logged-in terminal"
fi

containers=$(docker ps --format '{{.Names}}')
if grep -qvE '^(jenkins)?$' <<< "$containers"; then
  keep_awake "non-Jenkins container running"
fi

connections=$(ss -Htn state established '( sport = :8080 )')
if [ -n "$connections" ]; then
  keep_awake "active HTTP connection"
fi

# An authenticated poll writes users/.../apiTokenStats.xml. Neither user
# metadata nor background container logs are evidence of a running job.
auth=()
if [ -f /etc/jenkins-watchdog.env ]; then
  source /etc/jenkins-watchdog.env
  auth=(-u "$JENKINS_USER:$JENKINS_TOKEN")
fi

jenkins_api() {
  curl -gfsS --max-time 5 "$${auth[@]}" "http://127.0.0.1:8080/$1"
}

if busy=$(jenkins_api 'computer/api/json?tree=busyExecutors' | jq -e '.busyExecutors | numbers'); then
  if (( busy > 0 )); then
    keep_awake "busy executor"
  fi
elif (( $${#auth[@]} )); then
  keep_awake "cannot verify executor status"
fi

if queued=$(jenkins_api 'queue/api/json?tree=items[id]' | jq -e '.items | arrays | length'); then
  if (( queued > 0 )); then
    keep_awake "queued build"
  fi
elif (( $${#auth[@]} )); then
  keep_awake "cannot verify build queue"
fi

# Count from boot or the last actual activity, including short builds that
# started and finished between polls. Never start a second 20-minute window.
last=$(awk '$1 == "btime" {print $2}' /proc/stat)
if [ -f "$LAST_ACTIVE" ]; then
  last=$(stat -c %Y "$LAST_ACTIVE")
fi
if [ -d /var/lib/jenkins/jobs ]; then
  last=$(find /var/lib/jenkins/jobs -newermt "@$last" -printf '%T@\n' |
    awk -v latest="$last" '$1 > latest {latest = int($1)} END {print latest}')
fi
idle_seconds=$(( $(date +%s) - last ))
echo "Jenkins idle for $idle_seconds seconds (limit $IDLE_LIMIT_MIN minutes)"
if (( idle_seconds >= IDLE_LIMIT_MIN * 60 )); then
  logger -t jenkins-watchdog "Jenkins idle for $idle_seconds seconds. Shutting down VM."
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
Description=Run Jenkins idle watchdog every minute

[Timer]
OnBootSec=10min
OnUnitActiveSec=1min
AccuracySec=1s
Unit=jenkins-idle-watchdog.service

[Install]
WantedBy=timers.target
EOF

systemctl daemon-reload
systemctl enable --now jenkins-idle-watchdog.timer
echo "[startup] Done."

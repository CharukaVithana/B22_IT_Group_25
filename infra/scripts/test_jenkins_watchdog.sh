#!/usr/bin/env bash
# Render the real Terraform template, then simulate activity without touching the host.
set -euo pipefail
cd "$(dirname "$0")/../terraform"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp startup.sh "$work/"
cd "$work"
terraform console <<'TF' | tr -d '"' | base64 -d > startup.sh.rendered
base64encode(templatefile("startup.sh", {idle_shutdown_minutes=20,project_id="test",jenkins_watchdog_user="test",jenkins_watchdog_token_secret="",tailscale_authkey_secret=""}))
TF
bash -n startup.sh.rendered
sed -n '/^cat .* > \/usr\/local\/bin\/jenkins-idle-watchdog.sh$/,/^EOF$/p' startup.sh.rendered |
  sed '1d;$d;s|/sbin/shutdown -h now|echo SHUTDOWN|;s|/etc/jenkins-watchdog.env|auth.env|g;s|/run/jenkins-last-active|last-active|g;s|/var/lib/jenkins/||g' > check.sh
grep -qx '  echo SHUTDOWN' check.sh
mkdir jobs users
echo 'JENKINS_USER=test JENKINS_TOKEN=test' > auth.env

# Freeze time so that the one-second boundary is deterministic.
now=$(date +%s)
touch -d "@$((now - 3600))" jobs
date() { echo "$now"; }
who() { echo "${terminal:-}"; }
ss() { echo "${connection:-}"; }
logger() { :; }
docker() {
  if [[ $1 == ps ]]; then echo "${containers:-jenkins}"; else echo 'background log'; fi
}
curl() {
  touch users/apiTokenStats.xml
  if [[ $* == *busyExecutors* ]]; then
    echo "${executors:-$idle}"
  else
    echo "${queue:-$empty}"
  fi
}
idle='{"busyExecutors":0}'
empty='{"items":[]}'
export now idle empty
export -f date who ss logger docker curl

check() {
  local seconds=$1 expected=$2 result
  shift 2
  touch -d "@$((now - seconds))" last-active
  result=$(env "$@" bash check.sh)
  if [[ $result != *"$expected"* || ($expected != SHUTDOWN && $result == *SHUTDOWN*) ]]; then
    echo "Expected $expected, got $result" >&2
    exit 1
  fi
  echo "PASS $expected"
}

check 1199 'idle for 1199 seconds'
check 1200 SHUTDOWN
check 1300 'logged-in terminal' terminal=active
check 1300 'HTTP connection' connection=active
check 1300 'container running' containers=build
check 1300 'busy executor' 'executors={"busyExecutors":1}'
check 1300 'queued build' 'queue={"items":[{"id":1}]}'
check 1300 'cannot verify executor' 'executors={}'
check 1300 'cannot verify build queue' 'queue={}'
touch -d "@$((now - 3600))" jobs/build.xml jobs
touch -d "@$((now - 1199))" jobs/build.xml
check 2400 'idle for 1199 seconds'
touch -d "@$((now - 1200))" jobs/build.xml
check 2400 SHUTDOWN

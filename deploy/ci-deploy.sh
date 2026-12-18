#!/usr/bin/env bash
# Entry point for automatic deploys from GitHub Actions.
#
# GitHub's deploy key is installed in /srv/basecamp/.ssh/authorized_keys with
#   command="/srv/basecamp/bin/ci-deploy",no-pty,no-port-forwarding,...
# so that key can run this script and nothing else: no shell, no file access.
# install-ci-deploy.sh copies this file to /srv/basecamp/bin/ci-deploy (outside
# the repository, so a deploy that updates the repository can't change the
# script while it runs).
#
# The deploy runs in its own session: if GitHub's connection drops, it still
# finishes (or switches back) on the server. This script follows its log and
# returns its result. One deploy at a time.
set -uo pipefail
ROOT=/srv/basecamp
LOG="$ROOT/backups/deploy.log"
RUN="$ROOT/.deploy-run"
mkdir -p "$RUN"
ID="$(date -u +%Y%m%d-%H%M%S)-$$"
OUT="$RUN/$ID.log"
STATUS="$RUN/$ID.status"
find "$RUN" -type f -mtime +7 -delete 2>/dev/null || true

setsid nohup bash -c '
  exec 9>"'"$ROOT"'/.deploy.lock"
  flock -w 1800 9 || { echo "Another deploy has been running for 30 minutes; giving up."; echo 1 > "'"$STATUS"'"; exit 1; }
  git -C "'"$ROOT"'/repo" fetch --quiet origin main && git -C "'"$ROOT"'/repo" reset --quiet --hard origin/main
  echo "== $(date -u "+%F %T") UTC deploy of $(git -C "'"$ROOT"'/repo" log -1 --format="%h %s")"
  bash "'"$ROOT"'/repo/deploy/deploy.sh"
  s=$?
  echo "== result: $([ "$s" = 0 ] && echo OK || echo "FAILED ($s)")"
  cat "'"$OUT"'" >> "'"$LOG"'"
  echo "$s" > "'"$STATUS"'"
' > "$OUT" 2>&1 < /dev/null &

# Show the progress to GitHub as it happens, then hand back the result.
tail -n +1 -f "$OUT" 2>/dev/null &
TAIL=$!
for _ in $(seq 1 1350); do [ -f "$STATUS" ] && break; sleep 2; done
sleep 1
kill "$TAIL" 2>/dev/null
[ -f "$STATUS" ] || { echo "The deploy is taking longer than 45 minutes; see $LOG on the server."; exit 1; }
exit "$(cat "$STATUS")"

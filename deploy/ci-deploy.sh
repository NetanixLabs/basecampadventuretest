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
# One deploy at a time; a second push waits for the first to finish.
set -euo pipefail
ROOT=/srv/basecamp
LOG="$ROOT/backups/deploy.log"
exec 9>"$ROOT/.deploy.lock"
if ! flock -w 1800 9; then echo "Another deploy has been running for 30 minutes; giving up." >&2; exit 1; fi

# Bring the scripts up to date first, then run the (now current) deploy.
git -C "$ROOT/repo" fetch --quiet origin main
git -C "$ROOT/repo" reset --quiet --hard origin/main
echo "== $(date -u '+%F %T') UTC deploy of $(git -C "$ROOT/repo" log -1 --format='%h %s')" | tee -a "$LOG"
set +e
bash "$ROOT/repo/deploy/deploy.sh" 2>&1 | tee -a "$LOG"
status=${PIPESTATUS[0]}
set -e
echo "== result: $([ "$status" = 0 ] && echo OK || echo "FAILED ($status)")" | tee -a "$LOG"
exit "$status"

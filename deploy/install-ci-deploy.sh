#!/usr/bin/env bash
# Allow GitHub Actions to deploy (run once as root, again to change the key):
#   bash /srv/basecamp/repo/deploy/install-ci-deploy.sh "ssh-ed25519 AAAA... github-deploy"
# The key may only start a deploy (forced command); it can't open a shell.
set -euo pipefail
ROOT=/srv/basecamp
KEY="${1:?Give the public deploy key line in quotes}"
re='^ssh-ed25519 [A-Za-z0-9+/=]+( [A-Za-z0-9@._-]*)?$'
[[ $KEY =~ $re ]] || { echo "That is not an ssh-ed25519 public key line."; exit 1; }

install -d -o basecamp -g basecamp -m 755 "$ROOT/bin"
install -o root -g root -m 755 "$ROOT/repo/deploy/ci-deploy.sh" "$ROOT/bin/ci-deploy"
install -d -o basecamp -g basecamp -m 700 "$ROOT/.ssh"
AUTH="$ROOT/.ssh/authorized_keys"
touch "$AUTH"
# Replace any earlier deploy key, keep other lines.
grep -v 'bin/ci-deploy' "$AUTH" > "$AUTH.new" || true
echo "command=\"$ROOT/bin/ci-deploy\",no-pty,no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-user-rc $KEY" >> "$AUTH.new"
mv "$AUTH.new" "$AUTH"
chown basecamp:basecamp "$AUTH" && chmod 600 "$AUTH"
echo "Deploy key installed for the basecamp user (deploy only)."

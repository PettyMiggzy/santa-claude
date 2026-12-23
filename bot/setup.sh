#!/usr/bin/env bash
# Installs or updates Santa's Telegram bot on an Ubuntu or Debian server. Run as root; run it again to update.
# It asks for the bot token here, on the server. The token is kept in a root-only file and shown nowhere.
set -euo pipefail
REPO=https://github.com/PettyMiggzy/santa-claude.git; BRANCH=${SANTA_BRANCH:-claude/santa-bot}
DIR=/opt/santa-bot; ENVF=/etc/santa-bot.env; UNIT=santa-bot
[ "$(id -u)" = 0 ] || { echo "Please run this as root."; exit 1; }
command -v git >/dev/null || { apt-get update -qq; apt-get install -y -qq git; }
NODE=$(command -v node || true)
if [ -z "$NODE" ] || [ "$("$NODE" -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  # its own copy of Node, so nothing else on this server changes
  ND=/opt/santa-node; NODE=$ND/bin/node
  if [ ! -x "$NODE" ]; then
    case $(uname -m) in x86_64) A=x64;; aarch64) A=arm64;; *) echo "Unknown kind of server."; exit 1;; esac
    W=$(mktemp -d); BASE=https://nodejs.org/dist/latest-v22.x
    curl -fsSL "$BASE/SHASUMS256.txt" -o "$W/sums"; F=$(sed -n "s/.*  \(node-v[0-9.]*-linux-$A\.tar\.gz\)$/\1/p" "$W/sums")
    curl -fsSL "$BASE/$F" -o "$W/$F"; (cd "$W" && grep "  $F\$" sums | sha256sum -c --quiet -)
    mkdir -p "$ND"; tar -xzf "$W/$F" -C "$ND" --strip-components=1; rm -rf "$W"
  fi
fi
if [ -d "$DIR/.git" ]; then git -C "$DIR" fetch -q --depth 1 origin "$BRANCH"; git -C "$DIR" checkout -q --detach FETCH_HEAD
else git clone -q --depth 1 --filter=blob:none --sparse -b "$BRANCH" "$REPO" "$DIR"; git -C "$DIR" sparse-checkout set bot src; fi
if [ ! -s "$ENVF" ] || [ "${1:-}" = "--new-token" ]; then
  for try in 1 2 3; do
    read -rsp "Paste the bot token from BotFather, then press Enter (nothing will show): " TOKEN </dev/tty; echo
    TOKEN=$(printf %s "$TOKEN" | tr -d '[:space:]')
    # the address goes in through stdin, so the token never shows in the list of running programs
    NAME=$(printf 'url = "https://api.telegram.org/bot%s/getMe"\n' "$TOKEN" | curl -s -m 15 -K - | sed -n 's/.*"username":"\([^"]*\)".*/\1/p' || true)
    [ -n "$NAME" ] && break; echo "Telegram doesn't know that token. Try again."
  done
  [ -n "${NAME:-}" ] || exit 1
  CODE=$(od -An -N6 -tx1 /dev/urandom | tr -d ' \n')
  (umask 077; printf 'TG_BOT_TOKEN=%s\nCLAIM_CODE=%s\n' "$TOKEN" "$CODE" > "$ENVF"); unset TOKEN
  echo "Connected to @$NAME"
fi
cat > /etc/systemd/system/$UNIT.service <<U
[Unit]
Description=Santa Claude Telegram bot
After=network-online.target
Wants=network-online.target
[Service]
ExecStart=$NODE $DIR/bot/santa-bot.mjs
EnvironmentFile=$ENVF
Environment=STATE_FILE=/var/lib/santa-bot/state.json
DynamicUser=yes
StateDirectory=santa-bot
Restart=always
RestartSec=5
MemoryMax=250M
CPUQuota=40%
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
[Install]
WantedBy=multi-user.target
U
systemctl daemon-reload; systemctl enable -q $UNIT; systemctl restart $UNIT; sleep 4
systemctl is-active -q $UNIT || { echo "It didn't start:"; journalctl -u $UNIT -n 15 --no-pager; exit 1; }
echo; echo "Santa is awake."
echo "If you haven't yet, open the bot in Telegram and send it this (it works once):"; echo
echo "    /claim $(sed -n 's/^CLAIM_CODE=//p' "$ENVF")"; echo

#!/usr/bin/env bash
# Installs or updates Santa's Telegram bot on an Ubuntu or Debian server. Run as root; run it again to update.
# It asks for the bot token here, on the server. The token is kept in a root-only file and shown nowhere.
set -euo pipefail
REPO=https://github.com/PettyMiggzy/santa-claude.git; BRANCH=${SANTA_BRANCH:-claude/santa-bot}
DIR=/opt/santa-bot; ENVF=/etc/santa-bot.env; UNIT=santa-bot; GITLOG=$(mktemp); trap 'rm -f "$GITLOG"' EXIT
[ "$(id -u)" = 0 ] || { echo "Please run this as root."; exit 1; }
command -v git >/dev/null || { apt-get update -qq; apt-get install -y -qq git; }
NODE=$(readlink -f "$(command -v node || true)" || true)
case "$NODE" in /root/*|/home/*|/run/user/*|/tmp/*) NODE="";; esac   # the bot runs as its own user and can't open those folders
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
if ! PATH=/usr/local/bin:/usr/bin:/bin command -v ffmpeg >/dev/null; then echo "Installing ffmpeg (it writes the numbers on the cards), a minute or two..."; { apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends ffmpeg; } >"$GITLOG" 2>&1 || echo "ffmpeg didn't install. Santa still works, just without numbers on the cards."; fi
if [ -d "$DIR/.git" ]; then git -C "$DIR" fetch -q --no-progress --depth 1 origin "$BRANCH" 2>"$GITLOG" || { cat "$GITLOG"; exit 1; }; git -C "$DIR" checkout -q --detach FETCH_HEAD 2>"$GITLOG" || { cat "$GITLOG"; exit 1; }
else git clone -q --no-progress --depth 1 --filter=blob:none --sparse -b "$BRANCH" "$REPO" "$DIR" 2>"$GITLOG" || { cat "$GITLOG"; exit 1; }; git -C "$DIR" sparse-checkout set bot src 2>"$GITLOG" || { cat "$GITLOG"; exit 1; }; fi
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
MemoryMax=400M
CPUQuota=60%
Nice=10
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
[Install]
WantedBy=multi-user.target
U
systemctl daemon-reload; systemctl enable -q $UNIT; systemctl restart $UNIT; sleep 4
systemctl is-active -q $UNIT || { echo "It didn't start:"; journalctl -u $UNIT -n 15 --no-pager; exit 1; }
BOT=$(sed 's/^TG_BOT_TOKEN=\(.*\)$/url = "https:\/\/api.telegram.org\/bot\1\/getMe"/;t;d' "$ENVF" | curl -s -m 15 -K - | sed -n 's/.*"username":"\([^"]*\)".*/\1/p' || true)
echo; echo "Santa is awake."
echo "To become his owner, open this link and press Start (it works once, for the first person, so don't share it):"; echo
echo "    https://t.me/${BOT:-YOUR_BOT}?start=$(sed -n 's/^CLAIM_CODE=//p' "$ENVF")"; echo

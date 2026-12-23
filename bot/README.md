# Santa's Telegram bot

Announces real $SCLAUDE buys with a moving Santa, answers commands and chats. No packages to install, Node 22+.

- `santa-bot.mjs` the bot, `chain.mjs` the free Solana feed (WebSocket plus a poll as backup), `lines.mjs` what Santa says
- `card.mjs` writes live numbers on the cards (ffmpeg)
- `media/` the moving cards (every message has one) and the bot's pictures, `stickers/` the 12 stickers
- `setup.sh` installs or updates it on a server. It asks for the token there. `--new-token` changes the token.

**First run:** run `setup.sh`, open the link it prints and press Start, then `/preview` in that chat to see every post.
In the group: make the bot an admin, send `/here`, then `/alerts on`. Nothing is announced before that.

**Owner, private chat:** `/setup` `/preview` `/photo moving|face|coin` `/publish_stickers` `/say` `/status`
**Admins, in the group:** `/alerts on|off` `/min 0.05` `/welcome on|off` `/guard on|off` `/status`
**Everyone:** `/ca /price /buy /chart /top /burned /santa /naughty /gift /snow /xmas /play /pfp /stickers`

What is not announced: sells, transfers, buys under the minimum, and wallets that keep selling what they buy (volume bots).
The public endpoints are free but limited. A free key from another provider can be put first with `SOLANA_RPC` and
`SOLANA_WSS` in `/etc/santa-bot.env`. `/santa` uses the site's own chat, so it follows the site's daily limits.

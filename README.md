# Santa Claude AI

The website for **$SCLAUDE**: a chrome-plated AI Santa on Solana who talks back, remembers you, and keeps score on the Naughty-or-Nice list.

- **Splash**: night sky over the workshop, the neon sleigh crossing the screen, a boot log tied to the real 3D download, and an *Enter the workshop* button that turns the sound on.
- **3D Santa** made from the project art with [Meshy](https://www.meshy.ai): rigged, with idle, wave, dance, cheer, talk, YMCA and bow. His gift sack sits at his feet and his candy-cane Naughty List blaster is slung on his back: be rude and he draws it, aims at you and fires coal. He reacts to the chat.
- **Talk to Santa**: streaming chat powered by [Venice](https://venice.ai), with a Nice-o-meter and on-device memory (his name for you, the conversation).
- **Santa's voice**: every reply is spoken with Venice text-to-speech (Kokoro, `am_santa` voice). If Venice can't answer, the browser's own voice takes over. Each reply has a 🔊 replay button.
- **Sound**: a music-box medley of public-domain carols, sleigh bells and small UI sounds, all synthesized in the browser (no audio files to license). Toggle in the header.
- **Atmosphere**: workshop panorama behind the page, parallax snow that drifts around your cursor, sleigh flyovers, a candy-cane cursor with sparkle trail and click bursts (desktop).
- **Santa in characters**: an animated text-art version of Santa, drawn in the browser.
- **Workshop gallery**, **token section** with how-to-buy steps, **live numbers** (price, market cap, volume, liquidity from DexScreener once the contract address is set) and a **contract address bar** with copy, Solscan and chart links.

## Holders, cookies 🍪 and Santa Clips

Same loop as clankuwu: **cookies** are the credit you spend (1 per chat message, voice included; 100 per Santa Clip), and **$SCLAUDE** is how you get them without buying: holders get a daily cookie drop that grows with their balance. Part of the AI revenue buying back and burning $SCLAUDE is shown as *planned*, with a live "burned so far" counter (initial supply minus current onchain supply).

- Visitors without a wallet get a few free messages a day.
- Anyone can **sign in with a Solana wallet** (Phantom, Solflare, Backpack): a free signature, no transaction. Phones get "Open in Phantom/Solflare" links.
- Balances are read onchain at sign-in (cached 10 minutes) once `contractAddress` is set.
- Tiers, costs and daily amounts are all in `src/config.js` → `perks`.
- **Santa Clips**: visitors type a scene and get a ~6 second video of Santa (image-to-video from his reference image). Cookies are refunded automatically if a clip fails.

## Santa's Workshop (wish → game)

A visitor types a wish and Santa builds a small game or card with its own page at `/w/<id>`, a cover picture and a tile on the Workshop Wall.

- **Elf Kit** (`server/kit/elfkit.js`) is the little game engine every toy runs on: canvas scaling to any screen, touch + keyboard input, title / pause / game-over screens with best score, HUD, synthesized sound effects and carols, particles, screen shake, hit-stop, tweens and backdrops. The model only writes gameplay against it (`server/kit/api.js` is the reference it reads), so every build gets the same polish and all its tokens go into the game itself.
- **The builder** (`server/workshop.js`): the model writes a short design (core loop, twist, escalation, juice) then the code; the code must parse, keep the sandbox rules and survive a few simulated seconds of play in a fake browser (`server/kit/smoke.js`). If it fails, the model gets the errors and repairs it once. Then the kit and the toy are put together into one sealed page.
- **Cover pictures**: painted by a Venice image model from the wish (safe mode on) while the toy is built, stored next to it and used on the Wall and as the share image. If painting fails the Wall shows the toy's icon.
- **The workshop scene** (`src/elves.js`, `src/elves.css`) sits above the wish box: Santa Claude presides from his desk with a holographic wish list while six little robot elves work (Sprocket hammers, Gumdrop paints, Widget tests, Toggle wraps, Nutmeg fetches parts, Pipwick rides the conveyor that carries presents into the *To the Wall* chute). Tap an elf or its name tag for a line. It follows a wish through the **real** steps the server reports, never a timer: the wish being checked (*reading*), then the build record's `stage` (`writing` → `testing`/`fixing` → `wrapping`, saved by `buildHtml` as each step starts), then `done` (Santa approves, the present rides to the Wall and the new tile lands there) or `failed`/refused (an elf shrugs, Santa says something kind; a refusal shows the server's own line). The test step is quick, so a 3-second poll often misses it; the scene then plays it back briefly before Santa approves, because it did happen.
  - Art: drawn in SVG in the cartoon style of the site's art. Santa uses his own PFP cut-outs (`/img/v2/cut/*`) plus one pointing pose, `public/img/workshop/santa-point.webp`, made from the thumbs-up cut-out with a Venice image edit (`seedream-v5-5-edit`, one image, **$0.03**, December 2026) and keyed to transparent.
  - Light: the module (≈11 KB gzipped JS + 3.5 KB CSS) loads only when the Workshop is about to scroll into view; Santa's poses download as they're needed (≈25 KB each). The loops are CSS transforms stepped at 20–24 fps from one clock (about half the work of 60 fps), the still room is a separate layer that never repaints, everything stops off screen, and with *reduce motion* the scene holds still while the steps and speech bubbles still update.
- **Starter toys** live in `server/seeds/`. The flagship ones are written on the kit in `server/seeds/src/*.js`; `node scripts/build-seeds.mjs` turns them into pages, `node scripts/shoot-seeds.mjs` takes the Wall screenshots (`public/img/wall/<id>.webp`) and `node scripts/test-toy.cjs <page> <outdir>` plays one headlessly and reports errors.

## Edit the token info

Everything token-related lives in [`src/config.js`](src/config.js): ticker, chain, contract address, buy/chart/explorer links, X and Telegram. Santa's chat reads the same file, so he always gives out the right address.

While `contractAddress` is empty the site says *"Contract address drops at launch"*, the buy buttons point to the token section, and Santa tells people the address isn't out yet.

## Run it locally

```bash
npm install
```

```bash
cp .env.example .env.local
```

Put your Venice key in `.env.local`, then start the dev server:

```bash
npm run dev
```

Open http://localhost:5173.

## Deploy

### Vercel (easiest)

1. Import this GitHub repo in Vercel. It detects Vite and the `api/` folder on its own.
2. In **Project → Settings → Environment Variables**, add `VENICE_API_KEY`.
3. Deploy.

### Any Node host (Render, Railway, Fly, a VPS)

Build command `npm install && npm run build`, start command `npm start`, and set `VENICE_API_KEY` (plus `PORT` if the host needs it).

## Environment variables

| Name | Needed | What it is |
|---|---|---|
| `VENICE_API_KEY` | yes | A Venice **inference** key. Don't use an admin key on a public site. Give the key a spending limit. |
| `VENICE_MODEL` | no | Model behind Santa. Default `deepseek-v4-1-flash-1017` (cheap, fast, stays in character). |
| `VENICE_TTS_MODEL` | no | Voice model. Default `tts-kokoro` (about $3.50 per million characters). |
| `VENICE_TTS_VOICE` | no | Voice. Default `am_santa`. |
| `VENICE_VIDEO_MODEL` | no | Model for Santa Clips. Default `grok-imagine-1-5-lite-image-to-video` (about $0.19 per 6s clip). |
| `WORKSHOP_MODEL` | no | Model that builds workshop toys. Default `claude-sonnet-5-5`. |
| `WORKSHOP_VIP_MODEL` | no | Model for VIP builds. Default `claude-opus-5-5`. |
| `WORKSHOP_FREE_PER_DAY` | no | Most free (no wallet) builds the whole site gives away in a day. Default 30 (a build costs about 6 cents). This is the ceiling on what free builds can cost. |
| `WORKSHOP_MOD_MODEL` | no | Model that checks wishes. Default `claude-haiku-5-5`. |
| `WORKSHOP_IMAGE_MODEL` | no | Venice image model for cover pictures. By default the first available of `qwen-image`, `flux-2-pro`, `flux-2-dev`, `flux-dev`, `hidream`, `venice-sd35`. |
| `KV_REST_API_URL` + `KV_REST_API_TOKEN` | strongly recommended | Upstash Redis (Vercel → Storage → Upstash). Stores daily cookie use and clip jobs. Without it, limits live in memory and reset whenever Vercel spins up a new instance. `UPSTASH_REDIS_REST_URL`/`_TOKEN` also work. |
| `SOLANA_RPC_URL` | recommended | Solana RPC used to read $SCLAUDE balances and supply. Defaults to the public mainnet RPC, which rate-limits; a free Helius or QuickNode URL is better. |
| `SESSION_SECRET` | recommended | Any long random string; signs wallet sessions. Falls back to one derived from `VENICE_API_KEY`. |
| `MESHY_API_KEY` | only for `npm run make-santa` | Regenerates the 3D model. |

Keys are only read on the server (`server/santa.js`) and never reach the browser.

## Costs and abuse protection

- Each chat message costs a fraction of a cent on the default model, and speaking it costs far less.
- `/api/speak` only voices text that `/api/chat` signed (an HMAC derived from `VENICE_API_KEY`), so nobody can make Santa's voice say arbitrary things. It allows 40 clips per IP per 10 minutes.
- `/api/chat` limits each IP to 25 messages per 10 minutes, keeps 12 messages of context, caps messages at 600 characters and replies at 320 tokens. These limits live in memory, per server instance. For a big launch, also set a spend cap on the Venice key, or move the limiter to a shared store such as Upstash Redis.

## Regenerate the 3D Santa

```bash
MESHY_API_KEY=msy_... npm run make-santa
```

This runs art → stocky front reference → side and back views → 3D built from all views → rigging → animations → compressed `public/models/santa.glb`, about 80–100 Meshy credits per run. Building from several views is what gives Santa real depth (a single front image gave flat, paper-thin arms). Add `-- --ref art/santa-fullbody-reference.png` to reuse the current front reference. Clip choices are in `scripts/make-santa-3d.mjs` (`ACTIONS`); their names must match `CLIPS` in `src/stage.js`.

## Project layout

```
index.html            page markup
src/config.js         token + links (edit me)
src/main.js           wires config into the page, loads everything
src/stage.js          three.js 3D Santa
src/chat.js           chat UI, Nice-o-meter, memory
src/ascii.js          Santa in text characters
src/splash.js         the intro screen
src/sound.js          music, sleigh bells, UI sounds, Santa's voice
src/fx.js             snow, cursor, sleigh flyovers, sky parallax
src/live.js           live token numbers (DexScreener)
src/workshop.js       the wish box, the live build and the Workshop Wall
src/elves.js          the animated workshop scene (Santa and his elves)
src/style.css         styles
server/santa.js       Santa's persona + /api/chat handler (shared)
server/speak.js       /api/speak handler (Venice text-to-speech)
server/sign.js        reply signing + rate limiter
api/chat.js           Vercel function
api/speak.js          Vercel function
server.mjs            production server for non-Vercel hosts
scripts/              Meshy pipeline
art/                  original artwork + the reference used for 3D
public/               model, images, icons
```

---

$SCLAUDE is a memecoin for entertainment, with no intrinsic value or expectation of financial return. Not financial advice. Santa Claude is an AI character. Not affiliated with Anthropic, the Solana Foundation or any exchange.

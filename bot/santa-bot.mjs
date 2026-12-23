// Santa Claude's Telegram bot: announces real buys of the coin, answers commands, and is a bit of fun. One small
// program, no packages to install (Node 22+). How to run it and what every command does: bot/README.md.
// Env: TG_BOT_TOKEN (required), CLAIM_CODE (the one-time code that makes you its owner), STATE_FILE,
//      SOLANA_RPC / SOLANA_WSS (optional, comma separated: tried before the free public ones).
import fs from 'node:fs';
import path from 'node:path';
import { SITE, link } from '../src/config.js';
import { createRpc, createLedger, createFeed } from './chain.mjs';
import * as L from './lines.mjs';
import { numberCard } from './card.mjs';

const env = process.env, TOKEN = env.TG_BOT_TOKEN || '', API = env.TG_API || 'https://api.telegram.org';
const HERE = import.meta.dirname, MEDIA = path.join(HERE, 'media'), STICKERS = path.join(HERE, 'stickers');
const CA = SITE.contractAddress, T = SITE.ticker, HOME = env.SANTA_SITE || 'https://santa-claude-gamma.vercel.app';
const FILE = env.STATE_FILE || path.join(HERE, 'state.json');
const PACK = [['diamond', '💎'], ['flip', '🪙'], ['sack', '💰'], ['laser', '🔥'], ['popcorn', '🍿'], ['button', '🚨'], ['rug', '😡'], ['takeover', '🛷'], ['thumbs', '👍'], ['shades', '😎'], ['laptop', '💻'], ['reindeer', '🦌']];
const DAY = 86400e3, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clean = (e) => String(e?.message || e).replaceAll(TOKEN || '\0', '***');
const log = (...a) => console.log(new Date().toISOString(), ...a.map((x) => (typeof x === 'string' ? x.replaceAll(TOKEN || '\0', '***') : x)));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const num = (n) => (n >= 1e9 ? `${+(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `${+(n / 1e6).toFixed(2)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : n >= 100 ? Math.round(n).toLocaleString('en-US') : String(+n.toFixed(n >= 1 ? 2 : 4)));
const usd = (n) => (n >= 1000 ? `$${num(n)}` : `$${n.toFixed(2)}`);
const short = (a) => `${a.slice(0, 4)}…${a.slice(-4)}`;

// ── what it remembers ───────────────────────────────────
const S = { owner: null, chat: null, on: false, min: 0.05, welcome: true, guard: false, pack: '', offset: 0, last: null, ledger: {}, buys: [], files: {}, strikes: {} };
try { Object.assign(S, JSON.parse(fs.readFileSync(FILE, 'utf8'))); } catch { /* first run */ }
let dirty = false; const save = () => { dirty = true; };
function flush() { if (!dirty) return; dirty = false; S.last = feed.s.last; try { fs.writeFileSync(`${FILE}.tmp`, JSON.stringify(S), { mode: 0o600 }); fs.renameSync(`${FILE}.tmp`, FILE); } catch (e) { log('could not save:', clean(e)); } }
const run = { me: null, seen: 0, posted: 0, skipped: 0, small: 0, started: Date.now(), poll: 0 };

// ── Telegram ────────────────────────────────────────────
async function tg(method, body = {}, files) {
  let init;
  if (files) { const f = new FormData(); for (const [k, v] of Object.entries(body)) if (v != null) f.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v)); for (const [k, p] of Object.entries(files)) f.append(k, new Blob([Buffer.isBuffer(p) ? p : fs.readFileSync(p)]), Buffer.isBuffer(p) ? 'santa.mp4' : path.basename(p)); init = { method: 'POST', body: f }; }
  else init = { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
  const r = await fetch(`${API}/bot${TOKEN}/${method}`, { ...init, signal: AbortSignal.timeout(files ? 90000 : 65000) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) { const e = new Error(`${method}: ${j.description || r.status}`); e.code = j.error_code; e.wait = j.parameters?.retry_after; e.moved = j.parameters?.migrate_to_chat_id; throw e; }
  return j.result;
}
let line = Promise.resolve();
const numbered = new Map(), says = () => `says-${1 + Math.floor(Math.random() * 4)}`;
const cardFile = (card) => path.join(MEDIA, `${card}.mp4`), cardKey = (card) => { try { return `${card}:${fs.statSync(cardFile(card)).size}`; } catch { return ''; } };
/** What people see once the HTML is read: Telegram allows 1024 of these under a card. */
const seen = (html) => html.replace(/<[^>]+>/g, '').replace(/&\w+;/g, '&').length;
/** Every message goes out under a moving card: `card` is a file in bot/media, `num` a live number written on it.
 *  One thing at a time, inside Telegram's limits. Text alone is only the way out when the card can't be sent. */
export function send(chat, text, { card, num, buttons, reply } = {}) {
  if (!card || !cardKey(card)) card = says();
  const base = { chat_id: chat, parse_mode: 'HTML', ...(reply ? { reply_parameters: { message_id: reply, allow_sending_without_reply: true } } : {}) };
  const keys = buttons ? { reply_markup: { inline_keyboard: buttons } } : {}, long = seen(text) > 1000;
  let plain = false;
  const job = async () => {
    for (let i = 0; i < 6; i++) {
      const key = cardKey(card), nk = `${key}:${num}`;
      try {
        if (plain) return await tg('sendMessage', { ...base, ...keys, text, link_preview_options: { is_disabled: true } });
        const cap = { ...base, ...(long ? {} : { ...keys, caption: text }), width: 640, height: 720 };
        const id = num ? numbered.get(nk) : S.files[key]; let m;
        if (id) m = await tg('sendAnimation', { ...cap, animation: id });
        else {
          const made = num ? await numberCard(card, num, log) : null;
          m = await tg('sendAnimation', { ...cap, animation: 'attach://a' }, { a: made || cardFile(card) });
          const got = m.animation?.file_id;
          if (got && made) { numbered.set(nk, got); if (numbered.size > 200) numbered.delete(numbered.keys().next().value); } else if (got && !num) { S.files[key] = got; save(); }
        }
        if (long) { await sleep(300); await tg('sendMessage', { ...base, ...keys, text, link_preview_options: { is_disabled: true } }).catch((e) => log('send failed:', clean(e))); }
        return m;
      } catch (e) {
        if (e.wait) { await sleep((e.wait + 1) * 1000); continue; }
        if (e.moved) { if (String(S.chat) === String(chat)) { S.chat = e.moved; save(); } base.chat_id = e.moved; continue; }
        if (num ? numbered.delete(nk) : S.files[key] && delete S.files[key]) continue;   // an old copy Telegram no longer knows
        if (!plain) { log('card not sent:', clean(e)); plain = true; continue; }
        log('send failed:', clean(e)); return null;
      }
    }
    return null;
  };
  return (line = line.then(job, job).then(async (m) => { await sleep(250); return m; }));
}

// ── the coin ────────────────────────────────────────────
const rpc = createRpc(), ledger = createLedger(S.ledger);
let mk = null, mkAt = 0;
async function market() {
  if (mk && Date.now() - mkAt < 20e3) return mk;
  try {
    const j = await (await fetch(`https://api.dexscreener.com/latest/dex/tokens/${CA}`, { signal: AbortSignal.timeout(6000) })).json();
    const p = (j.pairs || []).filter((x) => x.chainId === 'solana').sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))[0];
    if (p) { const u = Number(p.priceUsd), n = Number(p.priceNative); mk = { price: u, sol: n ? u / n : 0, cap: Number(p.marketCap || p.fdv) || 0, liq: Number(p.liquidity?.usd) || 0, vol: Number(p.volume?.h24) || 0, ch: Number(p.priceChange?.h24) }; mkAt = Date.now(); }
  } catch { /* the last answer will do */ }
  return mk;
}
let sup = 0, supAt = 0;
async function burned() {
  if (Date.now() - supAt > 120e3) { try { sup = Number((await rpc.call('getTokenSupply', [CA])).value.uiAmountString); supAt = Date.now(); } catch { /* keep */ } }
  return sup ? Math.max(0, SITE.perks.initialSupply - sup) : null;
}
const price = (n) => (n >= 0.01 ? `$${n.toFixed(4)}` : `$${n.toFixed(Math.min(14, Math.ceil(-Math.log10(n)) + 3))}`);
const buttons = () => [[{ text: `🎁 Buy ${T}`, url: link('buy') }, { text: '📊 Chart', url: link('chart') }], [{ text: '🎅 Talk to Santa', url: HOME }]];
/** Bigger buy, bigger Santa. */
export const tier = (sol) => (sol >= 10 ? ['buy-sleigh', '🛷 SANTA TOOK THE REINS'] : sol >= 3 ? ['buy-laser', '🔴 LASER EYES BUY'] : sol >= 1 ? ['buy-sack', '🎁 SACK FULL OF SOL'] : sol >= 0.25 ? ['buy-flip', '🪙 HEADS, IT\'S A BUY'] : ['buy-button', '🚨 BUY BUTTON SMASHED']);
export function buyText(t, m, isNew, r = Math.random) {
  const sol = t.unit === 'SOL' ? t.quote : m?.sol ? t.quote / m.sol : 0, dollars = t.unit === 'USD' ? t.quote : m?.sol ? t.quote * m.sol : 0;
  const row = '🎅'.repeat(Math.max(1, Math.min(24, Math.round(4 * Math.log2(1 + sol * 8)))));
  const more = !isNew && t.before > 0 ? `📈 Bag grew ${t.tokens / t.before >= 10 ? `${Math.round(t.tokens / t.before + 1)}x` : `${Math.max(1, Math.round((t.tokens / t.before) * 100))}%`}` : '';
  return { sol, card: { card: tier(sol)[0], num: `${num(t.unit === 'SOL' ? t.quote : sol)} SOL`, buttons: buttons() }, text: [`<b>${tier(sol)[1]}</b>`, row, '', `💸 <b>${num(t.quote)} ${t.unit === 'SOL' ? 'SOL' : 'USDC'}</b>${dollars && t.unit === 'SOL' ? ` (${usd(dollars)})` : ''}`, `🎄 <b>${num(t.tokens)} ${T}</b>`,
    `👤 <a href="https://solscan.io/account/${t.wallet}">${short(t.wallet)}</a> · <a href="https://solscan.io/tx/${t.sig}">Transaction</a>`, isNew ? '⭐ <b>New holder</b>' : more, m?.cap ? `🏠 Market cap ${usd(m.cap)}` : '', '', `<i>${L.pick(isNew ? L.NEW : L.BUY, r)}</i>`].filter((x, i, a) => x || (i && a[i - 1])).join('\n') };
}
async function onTrade(t, old) {
  run.seen++;
  const churn = ledger.churner(t.wallet), known = ledger.known(t.wallet);
  ledger.add(t); save();
  if (old) return;
  if (t.type === 'burn') { if (S.on && S.chat && t.tokens >= 100000) { const all = await burned(); await send(S.chat, `<b>🔥 COAL IN THE FIRE</b>\n\n${num(t.tokens)} ${T} burned forever.\n${all ? `Burned so far: <b>${num(all)}</b>\n` : ''}<a href="https://solscan.io/tx/${t.sig}">Transaction</a>`, { card: 'burn', num: num(t.tokens), buttons: buttons() }); } return; }
  if (t.type !== 'buy') return;
  const m = await market(), b = buyText(t, m, !known && t.before === 0);
  if (churn) { run.skipped++; return; }                         // a volume bot going round in circles, not a buyer
  if (b.sol < S.min) { run.small++; return; }
  S.buys = [...S.buys.filter((x) => x.at > Date.now() - 7 * DAY), { w: t.wallet, sol: b.sol, at: t.time }].slice(-2000);
  if (!S.on || !S.chat) return;
  if (await send(S.chat, b.text, b.card)) run.posted++;
}
const feed = createFeed({ mint: CA, rpc, onTrade, log, last: S.last });

// ── talking (the site's own Santa, so he knows the same facts) ──
const talk = new Map(); let tiredUntil = 0;
async function ask(key, name, text) {
  if (Date.now() < tiredUntil) return L.pick(L.TIRED);
  const h = talk.get(key) || []; h.push({ role: 'user', content: text.slice(0, 500) });
  try {
    const r = await fetch(`${HOME}/api/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, messages: h.slice(-6) }), signal: AbortSignal.timeout(45000) });
    if (!r.ok) { tiredUntil = Date.now() + (r.status === 402 ? 3600e3 : 120e3); h.pop(); return L.pick(L.TIRED); }
    const out = (await r.text()).replace(/\[\[[^\]]*\]\]/g, '').trim().slice(0, 1500);
    if (!out) throw new Error('empty');
    h.push({ role: 'assistant', content: out }); talk.set(key, h.slice(-6)); if (talk.size > 300) talk.delete(talk.keys().next().value);
    return esc(out);
  } catch (e) { log('chat:', clean(e)); h.pop(); return L.pick(L.TIRED); }
}

// ── set-up jobs the owner starts ────────────────────────
const COMMANDS = [['ca', 'The one real contract address'], ['price', 'Price, market cap and volume'], ['buy', 'How to get some, step by step'], ['chart', 'The live chart'], ['top', 'Biggest buyers this week'], ['burned', 'How much is gone forever'], ['santa', 'Ask Santa anything'], ['naughty', 'Are you naughty or nice?'], ['gift', 'Unwrap something'], ['snow', 'Throw a snowball (reply to someone)'], ['xmas', 'How long to Christmas'], ['play', 'Santa\'s games'], ['pfp', 'A Santa picture for your profile'], ['stickers', 'The Santa sticker pack'], ['help', 'Everything I can do']];
async function dress() {
  const jobs = [['setMyCommands', { commands: COMMANDS.map(([command, description]) => ({ command, description })) }],
    ['setMyShortDescription', { short_description: `Santa Claude, the AI Santa of Solana. Live ${T} buys, games and a very long list.` }],
    ['setMyDescription', { description: `Ho ho ho. I'm Santa Claude, the robot Santa of ${T} on Solana, run by its community.\n\nI announce buys, keep the Naughty-or-Nice list and argue with one reindeer.\n\nI will never DM you first, and I will never ask for your seed phrase.` }]];
  for (const [m, b] of jobs) await tg(m, b).catch((e) => log(clean(e)));
}
async function photo(kind) {
  const moving = kind === 'moving';
  return tg('setMyProfilePhoto', { photo: moving ? { type: 'animated', animation: 'attach://p', main_frame_timestamp: 0.1 } : { type: 'static', photo: 'attach://p' } }, { p: path.join(MEDIA, moving ? 'pfp.mp4' : `pfp-${kind}.jpg`) });
}
async function makePack() {
  const name = `santaclaude_by_${run.me.username}`;
  const st = (k, e) => ({ sticker: `attach://${k}`, format: 'video', emoji_list: [e] }), one = (k) => ({ [k]: path.join(STICKERS, `${k}.webm`) });
  let have = null; try { have = (await tg('getStickerSet', { name })).stickers.length; } catch { /* not made yet */ }
  if (have == null) { await tg('createNewStickerSet', { user_id: S.owner, name, title: 'Santa Claude', stickers: [st(...PACK[0])] }, one(PACK[0][0])); have = 1; }
  for (const [k, e] of PACK.slice(have)) { for (let i = 0; ; i++) { try { await tg('addStickerToSet', { user_id: S.owner, name, sticker: st(k, e) }, one(k)); break; } catch (x) { if (i > 3 || !x.wait) throw x; await sleep((x.wait + 1) * 1000); } } await sleep(400); }
  S.pack = `https://t.me/addstickers/${name}`; save();
  return S.pack;
}

// ── commands ────────────────────────────────────────────
const person = (u) => esc([u?.first_name, u?.last_name].filter(Boolean).join(' ').slice(0, 40) || 'somebody');
const caText = () => `🎅 <b>The one real ${T} address</b>\n\n<code>${CA}</code>\n\n<i>Tap to copy. I will never DM you first, and nobody from here will ever ask for your seed phrase.</i>`;
const isOwner = (u) => S.owner != null && u?.id === S.owner;
async function isAdmin(chat, msg) { if (isOwner(msg.from)) return true; if (msg.sender_chat?.id === chat) return true; try { return ['creator', 'administrator'].includes((await tg('getChatMember', { chat_id: chat, user_id: msg.from.id })).status); } catch { return false; } }
const lastAsk = new Map();
const PUBLIC = {
  start: (m) => (m.chat.type === 'private' ? { card: 'welcome', text: `<b>Ho ho ho, ${person(m.from)}!</b>\n\nI'm Santa Claude, the robot Santa of ${T}. I announce buys in the group, keep the list, and argue with a reindeer.\n\nTry /naughty, /gift or /price, or just talk to me.`, buttons: buttons() } : PUBLIC.help(m)),
  help: () => ({ card: 'help', text: `<b>🎅 What I can do</b>\n\n${COMMANDS.filter(([c]) => c !== 'help').map(([c, d]) => `/${c} · ${d}`).join('\n')}\n\nReply to me and I talk back.` }),
  ca: () => ({ card: 'ca', text: caText(), buttons: buttons() }),
  price: async () => { const m = await market(); return m ? { card: 'price', num: usd(m.cap), text: `<b>🍿 ${T} right now</b>\n\nPrice <b>${price(m.price)}</b>${Number.isFinite(m.ch) ? ` (${m.ch > 0 ? '+' : ''}${m.ch.toFixed(1)}% in 24 h)` : ''}\nMarket cap <b>${usd(m.cap)}</b>\nLiquidity ${usd(m.liq)}\n24 h volume ${usd(m.vol)}\n\n<i>Numbers from DexScreener. I give presents, not financial advice.</i>`, buttons: buttons() } : { card: 'wait', text: 'The chart elves are asleep. Try again in a minute.' }; },
  chart: () => ({ card: 'chart', text: `📊 The live ${T} chart:`, buttons: [[{ text: '📊 DexScreener', url: link('chart') }, { text: '🔎 Solscan', url: link('explorer') }]] }),
  buy: () => ({ card: 'howto', text: `<b>🎁 How to get ${T}</b>\n\n1. Get a Solana wallet: Phantom, Solflare or Backpack.\n2. Put a little SOL in it.\n3. Tap the button, check the address matches the one below, and swap.\n\n<code>${CA}</code>\n\n<i>It's a memecoin for fun. Only spend what you're happy to lose.</i>`, buttons: buttons() }),
  burned: async () => { const b = await burned(); return { ...(b == null ? { card: 'wait' } : { card: 'burned', num: num(b) }), text: b == null ? 'The fireplace is busy. Try again in a minute.' : `🔥 <b>${num(b)} ${T}</b> burned so far.\nThat is ${((b / SITE.perks.initialSupply) * 100).toFixed(2)}% of everything ever made.` }; },
  top: () => { const w = {}; for (const b of S.buys) if (b.at > Date.now() - 7 * DAY && !ledger.churner(b.w)) w[b.w] = (w[b.w] || 0) + b.sol; const r = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 10); return { card: 'top', text: r.length ? `<b>🏆 Biggest buyers, last 7 days</b>\n\n${r.map(([a, s], i) => `${['🥇', '🥈', '🥉'][i] || `${i + 1}.`} <a href="https://solscan.io/account/${a}">${short(a)}</a> · ${num(s)} SOL`).join('\n')}\n\n<i>Wallets that only buy and sell in circles don't count.</i>` : 'Nobody on this week\'s board yet. The list is open.' }; },
  xmas: () => ({ ...(L.countdown() ? { card: 'xmas', num: L.countdown() } : { card: 'merry' }), text: `${L.xmas()}\n\nToday's Advent door is open on the site.`, buttons: [[{ text: '🚪 Open a door', url: `${HOME}/w/um464nukur` }]] }),
  gm: () => ({ card: 'gm', text: L.pick(L.GM) }),
  naughty: (m) => { const u = m.reply_to_message?.from && !m.reply_to_message.from.is_bot ? m.reply_to_message.from : m.from, v = L.verdict(u.id, new Date().toISOString().slice(0, 10)); return { card: v.list === 'NICE' ? 'nice' : 'naughty', num: `${v.nice}/100`, text: `${v.list === 'NICE' ? '😇' : '😈'} <b>${person(u)}: ${v.list}</b>\n${'🟩'.repeat(Math.round(v.nice / 10))}${'⬜'.repeat(10 - Math.round(v.nice / 10))} ${v.nice}/100\n\n${v.line}\n\n<i>The list is checked again every day.</i>` }; },
  gift: (m) => ({ card: 'gift', text: `🎁 ${person(m.from)} unwraps…\n\n<b>${L.pick(L.GIFTS)}</b>` }),
  snow: (m) => { const to = m.reply_to_message?.from; const at = /@(\w{4,32})/.exec(m.rest || ''); const b = to ? person(to) : at ? `@${at[1]}` : 'the reindeer'; const t = L.pick(L.SNOW).replaceAll('{a}', () => person(m.from)).replaceAll('{b}', () => b); return { card: 'snow', text: t[0].toUpperCase() + t.slice(1) }; },
  play: () => ({ card: 'play', text: '🎮 <b>Santa\'s games</b>\nFree, in your browser, no wallet needed.', buttons: [[{ text: '🎮 All the games', url: `${HOME}/#wall` }, { text: '🚪 Advent doors', url: `${HOME}/w/um464nukur` }]] }),
  pfp: () => ({ card: 'pfp', text: '🖼 Grab a Santa picture for your profile. They\'re free for the community.', buttons: [[{ text: '🖼 Santa PFPs', url: `${HOME}/#pfp` }]] }),
  stickers: () => (S.pack ? { card: 'stickers', text: '🎅 Santa, moving, in your keyboard:', buttons: [[{ text: '➕ Add the stickers', url: S.pack }]] } : { card: 'wait', text: 'The elves are still cutting them out. Soon!' }),
  site: () => ({ text: '🎅 Come and talk to me:', buttons: [[{ text: 'Santa Claude', url: HOME }]] }),
  santa: async (m) => {
    const q = (m.rest || '').trim(); if (!q) return { text: 'Ask me something, like: <code>/santa why is the reindeer angry?</code>' };
    if (Date.now() - (lastAsk.get(m.from.id) || 0) < 15000) return { card: 'wait', text: 'One at a time! Santa is old.' };
    lastAsk.set(m.from.id, Date.now()); if (lastAsk.size > 2000) lastAsk.clear();
    tg('sendChatAction', { chat_id: m.chat.id, action: 'typing' }).catch(() => {});
    return { text: await ask(`${m.chat.id}:${m.from.id}`, (m.from.first_name || '').slice(0, 24), q) };
  },
};
const sample = (sol, before) => ({ type: 'buy', wallet: 'So11111111111111111111111111111111111111112', sig: '1'.repeat(64), unit: 'SOL', quote: sol, tokens: sol / ((mk && mk.price / mk.sol) || 6e-8), before });
const OWNER = {
  setup: () => ({ card: 'boss', text: `<b>🎅 Owner's menu</b>\n\nHere in our chat:\n/preview · see every kind of post first (only you see it)\n/photo moving, /photo face or /photo coin · my picture\n/publish_stickers · make the sticker pack\n/say hello · I say it in the group\n/status · how I'm doing\n\nIn the group:\n/here · this is the group for buy alerts\n/alerts on, /alerts off\n/min 0.05 · smallest buy I announce, in SOL\n/welcome on, /welcome off\n/guard on, /guard off · delete other people's coins and invite links (I must be an admin)` }),
  preview: async (m) => { await market(); await send(m.chat.id, '👀 <b>PREVIEW.</b> Made-up buys, only you can see them.'); for (const [s, b] of [[0.1, 0], [0.5, 4e6], [1.5, 0], [4, 2e7], [12, 0]]) { const x = buyText(sample(s, b), mk, !b); await send(m.chat.id, `<i>PREVIEW</i>\n${x.text}`, x.card); } await send(m.chat.id, '<i>PREVIEW: a burn</i>\n<b>🔥 COAL IN THE FIRE</b>\n\n1.25M ' + T + ' burned forever.', { card: 'burn', num: '1.25M', buttons: buttons() }); await send(m.chat.id, '<i>PREVIEW: the guard</i>\n🦌 I took down an invite link from somebody. Please keep it to Santa here.', { card: 'guard' }); return { card: 'welcome', text: `<i>PREVIEW: a new member</i>\n${L.WELCOME[0].replace('{n}', person(m.from))}`, buttons: buttons() }; },
  photo: async (m) => { const k = (m.rest || 'moving').trim().toLowerCase(); if (!['moving', 'face', 'coin'].includes(k)) return { text: 'Use /photo moving, /photo face or /photo coin' }; await photo(k); return { text: '✅ New picture is on. Telegram can take a minute to show it.' }; },
  publish_stickers: async (m) => { await send(m.chat.id, 'Cutting out 12 stickers, about a minute…'); const u = await makePack(); return { text: '✅ The sticker pack is live.', buttons: [[{ text: '➕ Add the stickers', url: u }]] }; },
  say: async (m) => { if (!S.chat) return { text: 'First send /here in the group.' }; if (!m.rest?.trim()) return { text: 'Use: /say Merry Christmas, everyone!' }; const ok = await send(S.chat, esc(m.rest.trim())); return { text: ok ? '✅ Said it.' : 'I couldn\'t post there. Am I still in the group?' }; },
};
const ADMIN = {
  here: (m) => { if (!isOwner(m.from)) return null; if (m.chat.type === 'private') return { text: 'Send /here in the group, not here.' }; S.chat = m.chat.id; save(); return { text: `🎅 This is my group now. Buy alerts are <b>${S.on ? 'on' : 'off'}</b>.${S.on ? '' : ' Send /alerts on when you\'re ready.'}` }; },
  alerts: (m) => { const v = m.rest?.trim().toLowerCase(); if (v !== 'on' && v !== 'off') return { text: `Buy alerts are ${S.on ? 'on' : 'off'}. Use /alerts on or /alerts off` }; if (!S.chat) return { text: 'First send /here in the group.' }; S.on = v === 'on'; save(); return { text: S.on ? `🚨 Buy alerts are on, from ${S.min} SOL.` : '🔕 Buy alerts are off.' }; },
  min: (m) => { const n = Number((m.rest || '').replace(',', '.').replace(/sol/i, '').trim()); if (!(n > 0 && n < 10000)) return { text: `Smallest buy announced: ${S.min} SOL. Change it with /min 0.05` }; S.min = n; save(); return { text: `✅ I'll announce buys from ${n} SOL.` }; },
  welcome: (m) => { const v = m.rest?.trim().toLowerCase(); if (v === 'on' || v === 'off') { S.welcome = v === 'on'; save(); } return { text: `Welcomes are ${S.welcome ? 'on' : 'off'}.` }; },
  guard: (m) => { const v = m.rest?.trim().toLowerCase(); if (v === 'on' || v === 'off') { S.guard = v === 'on'; save(); } return { text: `The guard is ${S.guard ? 'on. I delete other coins\' addresses and group invites from people who aren\'t admins; the third time in a week means 24 hours of quiet' : 'off'}.` }; },
  status: () => ({ card: 'boss', text: `<b>🎅 Status</b>\nFeed: ${feed.s.live ? 'live' : 'reconnecting'} (${esc(feed.s.socket.replace('wss://', ''))})\nAlerts: ${S.on ? 'on' : 'off'}, from ${S.min} SOL\nSince I woke up ${Math.round((Date.now() - run.started) / 36e5)} h ago: ${run.seen} trades seen, ${run.posted} buys posted, ${run.small} too small, ${run.skipped} from volume bots ignored` }),
};

// ── the guard ───────────────────────────────────────────
export function isAd(m) {
  const t = `${m.text || m.caption || ''} ${(m.entities || m.caption_entities || []).map((e) => e.url || '').join(' ')}`;
  if (/(?:t(?:elegram)?\.me\/(?:\+|joinchat\/))|discord\.gg\//i.test(t)) return 'an invite link';
  for (const a of t.match(/\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/g) || []) if (a !== CA && /(?:pump|bonk)$/.test(a)) return 'another coin';
  if (/pump\.fun\/|(?:dexscreener\.com|dextools\.io|birdeye\.so)\/\S/i.test(t) && !t.includes(CA) && !/yqdjxfqekem4mbpfzscxfpubenbxhu4ejnxycbuz8af/i.test(t)) return 'another coin';
  return '';
}
async function guard(m) {
  const why = isAd(m); if (!why || m.from?.is_bot || m.sender_chat || (await isAdmin(m.chat.id, m))) return false;
  try { await tg('deleteMessage', { chat_id: m.chat.id, message_id: m.message_id }); } catch (e) { log('guard:', clean(e)); return false; }
  const s = (S.strikes[m.from.id] || []).filter((x) => x > Date.now() - 7 * DAY); s.push(Date.now()); S.strikes[m.from.id] = s; save();
  let quiet = false;
  if (s.length >= 3) { try { await tg('restrictChatMember', { chat_id: m.chat.id, user_id: m.from.id, permissions: { can_send_messages: false }, until_date: Math.floor(Date.now() / 1000) + 86400 }); quiet = true; delete S.strikes[m.from.id]; } catch (e) { log('guard:', clean(e)); } }
  await send(m.chat.id, `🦌 I took down ${why} from ${person(m.from)}. ${quiet ? 'Third time: 24 hours of quiet.' : 'Please keep it to Santa here.'}`, { card: 'guard' });
  return true;
}

// ── updates ─────────────────────────────────────────────
const greet = { at: 0, last: null }, busyUntil = new Map();
export async function onMessage(m) {
  if (!m.chat || Date.now() / 1000 - m.date > 300) return;       // old news after a restart
  const home = String(m.chat.id) === String(S.chat);
  if (m.new_chat_members?.length) {
    const p = m.new_chat_members.filter((u) => !u.is_bot); if (!home || !S.welcome || !p.length || Date.now() - greet.at < 20000) return;
    greet.at = Date.now(); if (greet.last) tg('deleteMessage', { chat_id: m.chat.id, message_id: greet.last }).catch(() => {});
    const w = await send(m.chat.id, `${L.pick(L.WELCOME).replace('{n}', () => `<b>${p.slice(0, 3).map(person).join(', ')}</b>`)}\n\n${T} is run by its community. The only real address:\n<code>${CA}</code>\n\n<i>I never DM first. Anyone who does is not Santa.</i>`, { card: 'welcome', buttons: buttons() });
    greet.last = w?.message_id || null; return;
  }
  if (!m.from) return;
  if (home && S.guard && (await guard(m))) return;
  const text = m.text || ''; const c = /^\/(\w+)(?:@(\w+))?(?:\s+([\s\S]*))?$/.exec(text.trim());
  const reply = (r) => r && send(m.chat.id, r.text, { ...r, reply: m.message_id });
  if (c) {
    if (c[2] && c[2].toLowerCase() !== run.me.username.toLowerCase()) return;
    const cmd = c[1].toLowerCase(); m.rest = c[3] || '';
    if (cmd === 'claim' || (cmd === 'start' && env.CLAIM_CODE && S.owner == null && m.rest.trim() === env.CLAIM_CODE)) { if (m.chat.type !== 'private' || S.owner != null || !env.CLAIM_CODE || m.rest.trim() !== env.CLAIM_CODE) return; S.owner = m.from.id; save(); flush(); return reply({ card: 'boss', text: `<b>The reins are yours, ${person(m.from)}.</b>\n\nStart with /preview to see my posts, then /setup for everything else.` }); }
    if (OWNER[cmd]) { if (isOwner(m.from) && m.chat.type === 'private') return reply({ card: 'settings', ...(await OWNER[cmd](m)) }); return; }
    if (ADMIN[cmd]) { if (isOwner(m.from) || (home && (await isAdmin(m.chat.id, m)))) { const a = await ADMIN[cmd](m); return reply(a && { card: 'settings', ...a }); } return; }
    if (!Object.hasOwn(PUBLIC, cmd)) return;
    if (m.chat.type !== 'private') { const k = `${m.chat.id}:${cmd}`; if (cmd !== 'santa' && (busyUntil.get(k) || 0) > Date.now()) return; busyUntil.set(k, Date.now() + (['naughty', 'gift', 'snow'].includes(cmd) ? 1500 : 5000)); if (busyUntil.size > 2000) busyUntil.clear(); }
    return reply(await PUBLIC[cmd](m));
  }
  if (!text) return;
  const tag = `@${run.me.username}`, mine = m.reply_to_message?.from?.id === run.me.id, named = text.toLowerCase().includes(tag.toLowerCase());
  if (m.chat.type === 'private' || mine || named) { m.rest = text.replace(new RegExp(tag, 'ig'), '').trim(); if (m.rest) return reply(await PUBLIC.santa(m)); }
  if (home && /^\W*(ca|contract|contract address)\W*$/i.test(text)) return reply(PUBLIC.ca(m));
}

async function main() {
  if (!TOKEN) { console.error('TG_BOT_TOKEN is missing'); process.exit(1); }
  for (;;) { try { run.me = await tg('getMe'); break; } catch (e) { log(clean(e)); if (e.code === 401 || e.code === 404) process.exit(1); await sleep(5000); } }
  log('hello from', '@' + run.me.username, S.owner == null ? '(no owner yet: send it /claim and the code)' : '');
  await tg('deleteWebhook').catch(() => {}); dress();
  feed.start().catch((e) => log('feed:', clean(e)));
  setInterval(flush, 5000); setInterval(save, 60000);
  for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { feed.stop(); dirty = true; flush(); process.exit(0); });
  for (;;) {
    try {
      const ups = await tg('getUpdates', { offset: S.offset, timeout: 50, allowed_updates: ['message'] });
      for (const u of ups) { S.offset = u.update_id + 1; save(); if (u.message) onMessage(u.message).catch(async (e) => { log('message:', clean(e)); if (isOwner(u.message.from) && u.message.chat.type === 'private') await send(u.message.chat.id, `That didn't work: ${esc(clean(e))}`, { card: 'wait' }); }); }
    } catch (e) { log('updates:', clean(e)); await sleep(e.wait ? e.wait * 1000 : 4000); }
  }
}
if (process.argv[1] === import.meta.filename) main();

// 🎅 The Nice List: free, numbered, and it closes for good on Christmas Eve.
//   POST /api/nice {name}      join, gives {n, name}
//   GET  /api/nice             count, times and the newest names (&after=N: only numbers above N, for the Telegram bot)
//   GET  /api/nice?n=47        that number's page (/list/47), &og=1 its 1200x675 card
import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from 'obscenity';
import { SITE } from '../src/config.js';
import { store } from './store.js';
import { json } from './perks.js';
import { clientIp, limiter } from './sign.js';

const L = SITE.nice;
const DAY = 86400;
// previews and local runs keep their own list, so testing never uses up a real number
const pre = (env) => (env.VERCEL_ENV === 'production' ? 'nice' : 'nicetest');
export const isClosed = (now = Date.now()) => now >= Date.parse(L.closesAt);

const matcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
// not swearing, but nobody should fly under these: hate figures, and names that pretend to speak for the project
const NO = /hitler|nazi|\bkkk\b|1488|epstein|osama|bin ?laden|official|admin|support|airdrop|presale|giveaway|seed ?phrase|\bjews?\b|\bkill\b|k1ll|\bisis\b|\bgas the\b|http|www\b|\bt me\b|\b(dot|com)\b/i;

export function cleanName(raw) {
  if (typeof raw !== 'string') return { error: 'Tell Santa a name first.' };
  const name = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  const len = [...name].length;
  if (len < 2) return { error: 'That name is too short. Two letters or more.' };
  if (len > 18) return { error: 'That name is too long. 18 letters at most.' };
  if (!/^@?[A-Za-z0-9À-ÖØ-öø-ÿ][A-Za-z0-9À-ÖØ-öø-ÿ _'-]*$/.test(name) || !/[A-Za-zÀ-ÖØ-öø-ÿ]/.test(name)) return { error: 'Letters and numbers only, please (A to Z).' };
  const plain = name.replace(/[_'-]/g, ' '), tight = name.replace(/[^A-Za-z0-9]/g, '');
  if (matcher.hasMatch(name) || matcher.hasMatch(plain) || matcher.hasMatch(tight) || NO.test(plain) || NO.test(tight)) return { error: 'Santa won’t read that one out loud. Try another name.' };
  return { name };
}

const shown = (r) => (L.hidden.includes(r.n) ? { ...r, name: 'a secret friend' } : r);
const fast = limiter({ windowMs: 60_000, max: 8 });

export async function handleNice(request, env = {}) {
  const url = new URL(request.url), kv = store(env), k = pre(env);
  if (request.method === 'POST') return join(request, env, kv, k);
  if (request.method !== 'GET' && request.method !== 'HEAD') return json(405, { error: 'GET or POST' });

  if (url.searchParams.has('n')) {
    const n = Number(url.searchParams.get('n'));
    const rec = Number.isInteger(n) && n > 0 && n < 1e7 ? await kv.get(`${k}:${n}`) : null;
    if (!rec) return new Response(null, { status: 302, headers: { location: '/list' } });
    return url.searchParams.get('og') ? card(shown({ n, ...rec })) : page(shown({ n, ...rec }), url.origin);
  }

  const count = Number(await kv.get(`${k}:count`)) || 0;
  const after = Math.max(0, Math.floor(Number(url.searchParams.get('after')) || 0));
  const want = Math.min(120, Math.max(0, count - after));
  const ids = Array.from({ length: want }, (_, i) => count - i);
  const recs = await kv.mget(ids.map((n) => `${k}:${n}`));
  const names = ids.map((n, i) => recs[i] && shown({ n, name: recs[i].name })).filter(Boolean);
  return json(200, { count, gold: L.gold, goldLeft: Math.max(0, L.gold - count), closed: isClosed(), closesAt: L.closesAt, takeoff: L.takeoff, landing: L.landing, now: Date.now(), names }, { 'cache-control': 'public, max-age=0, s-maxage=5, stale-while-revalidate=20' });
}

async function join(request, env, kv, k) {
  // JSON only: a plain form on someone else's page can't add names
  if (!(request.headers.get('content-type') || '').includes('application/json')) return json(415, { error: 'JSON only' });
  if (isClosed()) return json(410, { error: 'The Nice List is closed. Santa is in the air.', closed: true });
  // on Vercel a shared database is required: without it the numbers would restart
  if (env.VERCEL_ENV && !kv.persistent) return json(503, { error: 'Santa’s list isn’t ready. Try again soon.' });
  const ip = clientIp(request);
  if (fast(ip)) return json(429, { error: 'Slow down, Santa writes by hand. Try again in a minute.' });
  const body = await request.json().catch(() => null);
  const { name, error } = cleanName(body?.name);
  if (error) return json(400, { error });
  const spot = `${k}:ip:${ip}`;
  if ((await kv.incr(spot, 1, 3 * DAY)) > L.perPlace) return json(429, { error: 'That’s enough names from one house. Ask a friend to join from their own phone.' });
  const n = await kv.incr(`${k}:count`, 1);
  await kv.set(`${k}:${n}`, { name, at: Date.now() });
  return json(200, { n, name, gold: n <= L.gold });
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function page(r, origin) {
  const at = `${origin}/list/${r.n}`, img = `${origin}/api/nice?n=${r.n}&og=1`, closed = isClosed();
  const title = `${r.name} is No. ${r.n} on Santa's Nice List`;
  const desc = closed ? 'The list is closed. Watch Santa fly around the world.' : 'It’s free, it’s numbered, and it closes for good at midnight on Christmas Eve.';
  const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website"><meta property="og:url" content="${esc(at)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="675">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(img)}">
<link rel="icon" href="/favicon.png">
<style>
*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:24px 16px;background:radial-gradient(110% 80% at 50% 0,#1a2350,#06070b 70%);color:#f3eee6;font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;text-align:center}
img{display:block;width:min(860px,100%,calc((100dvh - 230px)*1.777));min-width:min(100%,300px);height:auto;aspect-ratio:16/9;border-radius:18px;box-shadow:0 24px 80px #000a}
p{margin:0;max-width:46ch;color:#c9c3b9}.b{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
a{display:inline-flex;align-items:center;min-height:48px;padding:12px 22px;border-radius:999px;font-weight:700;text-decoration:none;color:#0a0a0c;background:#f3eee6}a.g{background:#ffffff14;color:#f3eee6;border:1px solid #ffffff33}
</style></head><body>
<img src="/api/nice?n=${r.n}&amp;og=1" alt="${esc(title)}" width="1200" height="675">
<p>${esc(desc)}</p>
<div class="b"><a href="/list">${closed ? 'Watch the flight' : 'Get your number'}</a><a class="g" href="/">Meet Santa Claude</a></div>
</body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60', 'x-content-type-options': 'nosniff' } });
}

let kit;
async function card(r) {
  const [{ default: satori }, { Resvg }] = await Promise.all([import('satori'), import('@resvg/resvg-js')]);
  if (!kit) {
    const { readFile } = await import('node:fs/promises');
    const at = (f) => readFile(new URL(`./nice/${f}`, import.meta.url));
    const [font, gold, blue] = await Promise.all([at('LuckiestGuy.ttf'), at('card-gold.jpg'), at('card-blue.jpg')]);
    const uri = (b) => `data:image/jpeg;base64,${b.toString('base64')}`;
    kit = { fonts: [{ name: 'Lucky', data: font, weight: 400, style: 'normal' }], gold: uri(gold), blue: uri(blue) };
  }
  const gold = r.n <= L.gold, dark = gold ? '#3a0806' : '#180a3c';
  const h = (type, style, children, extra = {}) => ({ type, props: { style, children, ...extra } });
  // big outlined letters: the outline is a second copy underneath, so it doesn't eat into the letter
  const big = (txt, size, top, color, line) => {
    const s = { position: 'absolute', left: 57, top, fontSize: size, lineHeight: 1, whiteSpace: 'nowrap' };
    return [h('div', { ...s, color: dark, WebkitTextStroke: `${line}px ${dark}`, textShadow: `0 8px 12px ${dark}` }, txt), h('div', { ...s, color }, txt)];
  };
  const num = `No. ${r.n}`, name = r.name.toUpperCase();
  // both stay left of Santa (about 530 px of room)
  const wide = (t, size) => [...t].reduce((a, c) => a + (/[MW@]/.test(c) ? 0.8 : /[I.' ]/.test(c) ? 0.32 : 0.6), 0) * size;
  const fit = (t, max, room) => Math.floor(Math.min(max, (max * room) / wide(t, max)));
  const ns = fit(num, 176, 500), ms = fit(name, 84, 500);
  const el = h('div', { width: 1200, height: 675, display: 'flex', position: 'relative', fontFamily: 'Lucky' }, [
    h('img', { position: 'absolute', left: 0, top: 0, width: 1200, height: 675 }, undefined, { src: gold ? kit.gold : kit.blue, width: 1200, height: 675 }),
    ...big(num, ns, 300 - ns / 2, gold ? '#ffe37a' : '#ffffff', 18),
    ...big(name, ms, 462 - ms / 2, gold ? '#ffffff' : '#7ff3ff', 13),
  ]);
  const svg = await satori(el, { width: 1200, height: 675, fonts: kit.fonts });
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
  return new Response(png, { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400, s-maxage=604800' } });
}

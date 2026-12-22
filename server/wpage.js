// A build's own page: GET /w/<id> (vercel.json sends it to /api/w?id=<id>).
//   /api/w?id=          the page: title, the toy in a sandboxed frame, share buttons, "make yours"
//   /api/w?id=&raw=1    the toy itself, with a strict policy: its own blank origin, no network, no storage, no popups
//   /api/w?id=&og=1     the share preview image (1200x630 PNG)
import { SITE } from '../src/config.js';
import { store } from './store.js';
import { getRec } from './workshop.js';
import { SEED_BY_ID, seedHtml } from './seeds.js';
import { validId } from './workshop.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// The toy's rules, enforced by the browser even if someone opens the raw link directly ('sandbox' gives it an opaque
// origin: it can't read this site's cookies or storage). connect-src 'none' and default-src 'none' stop every request.
const TOY_CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  'img-src data: blob:',
  'media-src data: blob:',
  'font-src data:',
  "connect-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
  "frame-ancestors 'self'",
  'sandbox allow-scripts allow-pointer-lock',
].join('; ');

const notFound = () =>
  new Response('<!doctype html><meta charset="utf-8"><title>Not found</title><body style="font:18px system-ui;background:#0b1026;color:#fff;display:grid;place-items:center;height:100vh;margin:0"><p>Santa can’t find that build. <a style="color:#ffd27a" href="/#workshop">Make your own</a></p>', {
    status: 404,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });

export async function handleBuildPage(request, env = {}) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('GET only', { status: 405 });
  const url = new URL(request.url);
  const id = url.searchParams.get('id') || '';
  if (!validId(id)) return notFound();
  const kv = store(env);
  const rec = await getRec(kv, id);
  if (!rec || rec.hidden) return notFound();

  if (url.searchParams.get('raw')) {
    const html = rec.status !== 'done' ? null : rec.seed ? await seedHtml(SEED_BY_ID.get(id)) : await kv.get(`wh:${id}`);
    if (!html) return notFound();
    return new Response(html, {
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'content-security-policy': TOY_CSP,
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
        'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), clipboard-read=(), clipboard-write=()',
        'cross-origin-opener-policy': 'same-origin',
        'cache-control': 'public, max-age=3600',
      },
    });
  }

  if (url.searchParams.get('img')) {
    const b64 = rec.cover ? await kv.get(`wi:${id}`) : null;
    if (!b64) return rec.img ? Response.redirect(new URL(rec.img, url.origin), 302) : new Response('No picture', { status: 404 });
    return new Response(Buffer.from(b64, 'base64'), { headers: { 'content-type': 'image/webp', 'cache-control': 'public, max-age=604800, immutable', 'x-content-type-options': 'nosniff' } });
  }
  if (url.searchParams.get('og')) return ogImage(rec, url);

  const title = rec.title || 'A Santa build';
  const origin = url.origin;
  const page = `${origin}/w/${id}`;
  const desc = `“${rec.wish}”. Built by Santa Claude, hold ${SITE.ticker} to make yours.`;
  // share picture: the painted cover or the seed's screenshot when there is one, else the drawn card
  const shareImg = rec.cover ? `${origin}/api/w?id=${id}&img=1` : rec.img ? `${origin}${rec.img}` : `${origin}/api/w?id=${id}&og=1`;
  const shareW = rec.cover ? 1024 : rec.img ? 1200 : 1200, shareH = rec.cover ? 576 : rec.img ? 675 : 630;
  const building = rec.status === 'building';
  const failed = rec.status === 'failed';
  const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)} · Santa's Workshop</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website"><meta property="og:url" content="${esc(page)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(shareImg)}"><meta property="og:image:width" content="${shareW}"><meta property="og:image:height" content="${shareH}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(shareImg)}">
<link rel="icon" href="/favicon.png">
<style>
:root{--ink:#fff7ea;--gold:#ffd27a;--red:#e8333f;--night:#0b1026}
*{box-sizing:border-box}html,body{margin:0;height:100%}
body{background:radial-gradient(120% 80% at 50% 0%,#1d2a63 0%,#0b1026 60%,#070a18 100%);color:var(--ink);font:16px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;display:flex;flex-direction:column;min-height:100dvh}
header{display:flex;align-items:center;gap:12px;padding:10px 16px;padding-top:max(10px,env(safe-area-inset-top))}
header a.home{display:flex;align-items:center;gap:8px;color:var(--ink);text-decoration:none;font-weight:800;letter-spacing:.02em}
header img{width:34px;height:34px;border-radius:50%;object-fit:cover;border:2px solid var(--gold)}
.t{flex:1;min-width:0}.t h1{margin:0;font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.t p{margin:0;font-size:13px;opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
main{flex:1;display:flex;flex-direction:column;align-items:center;padding:0 12px 12px;min-height:0}
.box{position:relative;width:100%;max-width:1100px;flex:1;min-height:320px;border-radius:18px;padding:10px;background:linear-gradient(145deg,#8a5a2b,#5b3716 40%,#a8743b);box-shadow:0 0 0 2px #e7b866 inset,0 18px 50px #0009,0 0 40px #ffd27a33}
.box::before{content:"";position:absolute;inset:-6px;border-radius:22px;background:repeating-linear-gradient(90deg,#ff5d5d 0 6px,transparent 6px 26px,#ffd27a 26px 32px,transparent 32px 52px,#7dffb2 52px 58px,transparent 58px 78px);mask:linear-gradient(#000 0 0) top/100% 4px no-repeat,linear-gradient(#000 0 0) bottom/100% 4px no-repeat;opacity:.9;pointer-events:none}
iframe{display:block;width:100%;height:100%;border:0;border-radius:10px;background:#000}
.msg{display:grid;place-items:center;height:100%;text-align:center;padding:24px;border-radius:10px;background:#0b1026}
.bar{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center;padding:12px 0 4px;max-width:1100px;width:100%}
.btn{appearance:none;border:0;border-radius:999px;padding:12px 18px;font:700 15px system-ui,sans-serif;cursor:pointer;text-decoration:none;color:var(--night);background:var(--gold);min-height:44px;display:inline-flex;align-items:center;gap:6px}
.btn.red{background:var(--red);color:#fff}.btn.ghost{background:#ffffff1a;color:var(--ink);border:1px solid #ffffff33}
.up{display:none;font-size:14px;opacity:.8}.tag{width:100%;text-align:center;font-size:13px;opacity:.8;margin:4px 0 0}
@media (max-height:500px) and (pointer:coarse){.up{display:inline}}
@media (max-height:500px){header{padding:6px 12px}.t p{display:none}.bar{padding:8px 0 0}.tag{display:none}.box{min-height:220px}}
</style></head>
<body>
<header>
  <a class="home" href="/" aria-label="Santa Claude home"><img src="/pfp/santa-red.jpg" alt=""></a>
  <div class="t"><h1>${esc(title)}</h1><p>“${esc(rec.wish)}” · Built by Santa Claude</p></div>
</header>
<main>
  <div class="box">${
    building
      ? '<div class="msg"><p>Santa is still building this one… <br>This page refreshes by itself.</p></div><script>setTimeout(()=>location.reload(),6000)</script>'
      : failed
        ? '<div class="msg"><p>This build didn’t make it out of the workshop. <a style="color:#ffd27a" href="/#workshop">Make a new wish</a></p></div>'
        : `<iframe title="${esc(title)}" src="/api/w?id=${id}&amp;raw=1" sandbox="allow-scripts allow-pointer-lock" allow="autoplay" referrerpolicy="no-referrer" loading="eager"></iframe>`
  }</div>
  <div class="bar">
    ${rec.status === 'done' ? '<button class="btn ghost" id="again" type="button">↻ Play again</button>' : ''}
    <button class="btn" id="share" type="button">Share</button>
    <a class="btn red" href="/#workshop">🎁 Make your own</a>
    <span class="up">Best held upright</span>
  </div>
  <p class="tag">Built by Santa Claude, hold ${esc(SITE.ticker)} to make yours.</p>
</main>
<script>
(function(){
  var id=${JSON.stringify(id)}, url=${JSON.stringify(page)}, title=${JSON.stringify(title)};
  var f=document.querySelector('iframe'), again=document.getElementById('again');
  if(again&&f) again.onclick=function(){ f.src=f.src; };
  document.getElementById('share').onclick=async function(){
    var text=title+' · Built by Santa Claude, hold ${SITE.ticker} to make yours.';
    try{ if(navigator.share){ await navigator.share({title:title,text:text,url:url}); return; } }catch(e){ return; }
    try{ await navigator.clipboard.writeText(url); this.textContent='Link copied ✓'; }catch(e){ prompt('Copy this link', url); }
  };
  if(f){ try{ fetch('/api/wish',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({play:id})}); }catch(e){} }
})();
</script>
</body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': building ? 'no-store' : 'public, max-age=60' } });
}

// The share preview: the wish's title in a brass toy box, Santa peeking in. Drawn with @vercel/og (no browser needed).
let fonts;
async function loadFonts() {
  if (!fonts) {
    const { readFile } = await import('node:fs/promises');
    const at = (f) => new URL(`./fonts/${f}`, import.meta.url);
    fonts = [
      { name: 'Inter', data: await readFile(at('inter-latin-400-normal.woff')), weight: 400, style: 'normal' },
      { name: 'Inter', data: await readFile(at('inter-latin-800-normal.woff')), weight: 800, style: 'normal' },
    ];
  }
  return fonts;
}
let santaPic;

async function ogImage(rec, url) {
  const [{ default: satori }, { Resvg }] = await Promise.all([import('satori'), import('@resvg/resvg-js')]);
  if (!santaPic) {
    // Santa's face, inlined so the renderer needs no network
    const { readFile } = await import('node:fs/promises');
    const buf = await readFile(new URL('../public/pfp/santa-red.jpg', import.meta.url)).catch(() => null);
    santaPic = buf ? `data:image/jpeg;base64,${buf.toString('base64')}` : `${url.origin}/pfp/santa-red.jpg`;
  }
  const title = rec.title || 'A Santa build';
  const h = (type, style, children, extra = {}) => ({ type, props: { style, children, ...extra } });
  const el = h(
    'div',
    { width: '100%', height: '100%', display: 'flex', background: 'linear-gradient(160deg,#1d2a63 0%,#0b1026 65%,#070a18 100%)', color: '#fff7ea', fontFamily: 'Inter', position: 'relative' },
    [
      h(
        'div',
        { position: 'absolute', left: 40, top: 48, width: 740, height: 534, borderRadius: 28, padding: 16, display: 'flex', background: 'linear-gradient(145deg,#8a5a2b,#5b3716 45%,#a8743b)', boxShadow: '0 0 0 4px #e7b866' },
        [
          h('div', { flex: 1, borderRadius: 16, background: 'radial-gradient(120% 90% at 50% 20%,#2a3a86,#0b1026)', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', padding: 40, textAlign: 'center' }, [
            h('div', { fontSize: 30, color: '#ffd27a', marginBottom: 18, letterSpacing: 4, textTransform: 'uppercase' }, "Santa's Workshop"),
            h('div', { fontSize: title.length > 26 ? 58 : 70, fontWeight: 800, lineHeight: 1.1 }, title),
            h('div', { fontSize: 26, opacity: 0.75, marginTop: 22 }, `“${rec.wish.slice(0, 90)}${rec.wish.length > 90 ? '…' : ''}”`),
          ]),
        ],
      ),
      h('img', { position: 'absolute', right: 55, top: 60, width: 330, height: 330, borderRadius: 330, border: '6px solid #ffd27a', objectFit: 'cover' }, undefined, { src: santaPic, width: 330, height: 330 }),
      h('div', { position: 'absolute', right: 20, top: 420, width: 400, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }, [
        h('div', { fontSize: 32, fontWeight: 800 }, 'Built by Santa Claude'),
        h('div', { fontSize: 24, color: '#ffd27a', marginTop: 8 }, `hold ${SITE.ticker} to make yours`),
      ]),
    ],
  );
  const svg = await satori(el, { width: 1200, height: 630, fonts: await loadFonts() });
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
  return new Response(png, { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' } });
}

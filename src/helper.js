// The live room with Santa's #1 Helper (/helper). Everybody hears the same answers at the same moment.
import './style.css';
import './helper.css';
import { SITE, link } from './config.js';
import { decode, wavBlob } from './adpcm.js';

const $ = (s) => document.querySelector(s);
const V = { listen: $('[data-v="listen"]'), talk: $('[data-v="talk"]') }, voice = $('[data-voice]');
const log = $('[data-log]'), sub = $('[data-sub]'), err = $('[data-err]'), form = $('[data-form]'), start = $('[data-start]'), snd = $('[data-sound]');
const save = { get: (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

for (const a of document.querySelectorAll('[data-link]')) { const u = link(a.dataset.link); if (u) a.href = u; else a.remove(); }
if (Date.now() >= Date.parse(SITE.nice.closesAt)) $('[data-nice]').textContent = 'Santa’s flight';
const ca = $('[data-ca]');
ca.textContent = 'Copy contract address';
ca.addEventListener('click', async () => { try { await navigator.clipboard.writeText(SITE.contractAddress); ca.textContent = 'Copied'; } catch { ca.textContent = SITE.contractAddress; } });

// ── the picture: she listens, or she talks into the mic ──
let mode = '';
function show(m) {
  if (m === mode) return;
  mode = m;
  V[m].play().catch(() => {});
  V[m].classList.add('on');
  const other = m === 'talk' ? V.listen : V.talk;
  other.classList.remove('on');
  setTimeout(() => { if (mode === m) other.pause(); }, 500);
}
show('listen');

// ── the voice ──
let joined = false, sound = true, skew = 0, playing = null;
const queue = [], seen = new Set(), sounds = new Map();
const now = () => Date.now() + skew;
function load(id) {
  if (!sounds.has(id)) {
    sounds.set(id, fetch(`/api/helper?a=${id}`).then((r) => { if (!r.ok) throw new Error('gone'); return r.arrayBuffer(); }).then((b) => URL.createObjectURL(wavBlob(decode(b)))).catch(() => { sounds.delete(id); return ''; }));
    if (sounds.size > 12) { const [k, p] = sounds.entries().next().value; sounds.delete(k); p.then((u) => u && URL.revokeObjectURL(u)); }
  }
  return sounds.get(id);
}
// a hello of her own when you walk in and nobody else is being answered
const HELLOS = ['Well, look who finally showed up. Come sit down, tell me your name, and I’ll tell you if you’re naughty.', 'Hey you. I was starting to think Santa kept all the fun ones for himself. What’s your name?'];
function greet() {
  if (playing || queue.length) return pump();
  const i = Math.floor(Math.random() * HELLOS.length), v = `hello-${i + 1}`;
  sounds.set(v, fetch(`/helper/${v}.bin`).then((r) => r.arrayBuffer()).then((b) => URL.createObjectURL(wavBlob(decode(b)))).catch(() => ''));
  queue.push({ id: v, say: HELLOS[i], v, at: now(), dur: 7 });
  return pump();
}
async function pump() {
  if (playing || !joined) return;
  // too old to say now (we arrived late, or the phone was asleep): it stays in the chat
  while (queue.length && queue[0].at + queue[0].dur * 1000 < now() - 4000) queue.shift();
  const e = queue[0];
  if (!e) { show('listen'); return; }
  playing = e;
  const url = await load(e.v);
  await new Promise((r) => setTimeout(r, Math.max(0, e.at - now())));
  queue.shift();
  if (!url) { playing = null; pump(); return; }
  voice.src = url;
  voice.muted = !sound;
  const done = () => { if (playing !== e) return; playing = null; sub.hidden = true; mark(e.id, false); setTimeout(() => { if (!playing) pump(); }, 350); };
  voice.onended = done; voice.onerror = done;
  try {
    await voice.play();
    show('talk'); mark(e.id, true); caption(e);
    setTimeout(done, (e.dur + 3) * 1000); // never stay stuck
  } catch { done(); }
}
// a few words at a time, in step with the voice
function caption(e) {
  const w = e.say.split(' '), parts = [];
  for (let i = 0; i < w.length;) { let p = w[i++]; while (i < w.length && (p + w[i]).length < 34 && !/[.!?]$/.test(p)) p += ` ${w[i++]}`; parts.push(p); }
  const len = parts.reduce((a, p) => a + p.length + 4, 0);
  const tick = () => {
    if (playing !== e) return;
    let at = (voice.currentTime / (voice.duration || e.dur)) * len, i = 0;
    while (i < parts.length - 1 && at > parts[i].length + 4) at -= parts[i++].length + 4;
    if (sub.textContent !== parts[i]) sub.textContent = parts[i];
    sub.hidden = false;
    requestAnimationFrame(tick);
  };
  tick();
}

// ── the chat ──
const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
function mark(id, on) { log.querySelector(`[data-id="${id}"]`)?.classList.toggle('now', on); }
function add(e, live) {
  if (seen.has(e.id)) return;
  seen.add(e.id);
  log.querySelector('.wait')?.remove();
  const near = log.scrollHeight - log.scrollTop - log.clientHeight < 120;
  if (e.q) { const li = el('li', 'q'); li.append(el('b', '', e.name), el('span', '', e.q)); log.append(li); }
  const li = el('li', 'a'); li.dataset.id = e.id; li.append(el('b', '', 'Helper'), el('span', '', e.say)); log.append(li);
  while (log.children.length > 90) log.firstElementChild.remove();
  if (near || !live) log.scrollTop = log.scrollHeight;
  if (e.v && e.at + e.dur * 1000 > now()) { queue.push(e); queue.sort((a, b) => a.at - b.at); if (joined) load(e.v); pump(); }
}
let last = Date.now(), timer = 0;
async function poll() {
  clearTimeout(timer);
  if (!document.hidden) {
    try {
      const r = await fetch('/api/helper');
      if (r.ok) {
        const d = await r.json(), first = !seen.size;
        if (Math.abs(d.now - Date.now() - skew) > 6000) skew = d.now - Date.now();
        const fresh = d.events.filter((e) => !seen.has(e.id));
        if (fresh.length) last = Date.now();
        fresh.forEach((e) => add(e, !first));
        if (first && !d.events.length) hello();
      }
    } catch { /* offline: try again later */ }
  }
  timer = setTimeout(poll, Date.now() - last > 120_000 ? 8000 : 3000);
}
function hello() { if (log.children.length) return; const li = el('li', 'a wait'); li.append(el('b', '', 'Helper'), el('span', '', 'You’re the first one here. Tell me your name, and I’ll tell you if you’re naughty.')); log.append(li); }
document.addEventListener('visibilitychange', () => { if (!document.hidden) { V[mode].play().catch(() => {}); poll(); } });
poll();

start.addEventListener('click', () => {
  joined = true;
  start.hidden = true;
  document.body.classList.add('in');
  // a phone only lets a page play sound after a tap, so the voice starts (silently) right here
  voice.src = URL.createObjectURL(wavBlob({ pcm: new Int16Array(2400), rate: 24000 }));
  voice.play().catch(() => {});
  V[mode].play().catch(() => {});
  setTimeout(greet, 250);
});
snd.addEventListener('click', () => { sound = !sound; voice.muted = !sound; snd.textContent = sound ? 'Sound on' : 'Sound off'; snd.setAttribute('aria-pressed', String(!sound)); });

form.name.value = save.get('hp-name') || '';
const fail = (m) => { err.textContent = m; err.hidden = !m; };
let busy = false;
async function send(text) {
  const name = form.elements.name.value.trim();
  if (!name) { fail('Tell her your name first.'); form.elements.name.focus(); return; }
  if (!text || busy) return;
  if (!joined) start.click();
  busy = true; fail(''); form.querySelector('[data-send]').disabled = true; $('[data-chips]').hidden = true;
  const li = el('li', 'a wait'); li.append(el('b', '', 'Helper'), el('span', 'dots', 'reading that')); log.append(li); log.scrollTop = log.scrollHeight;
  try {
    const r = await fetch('/api/helper', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, text }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { fail(d.error || 'She didn’t catch that. Try again.'); if (d.field === 'name') form.elements.name.focus(); return; }
    save.set('hp-name', name); form.elements.text.value = ''; last = Date.now();
    skew = d.now - Date.now(); add(d, true); log.scrollTop = log.scrollHeight;
  } catch { fail('No connection. Try again in a moment.'); } finally { li.remove(); busy = false; form.querySelector('[data-send]').disabled = false; $('[data-chips]').hidden = false; }
}
form.addEventListener('submit', (e) => { e.preventDefault(); send(form.elements.text.value.trim()); });
$('[data-chips]').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { form.elements.text.value = b.textContent; send(b.textContent); } });

// boss mode: the owner's private link ends in #boss=<key>
const key = new URLSearchParams(location.hash.slice(1)).get('boss');
if (key) { save.set('hp-boss', key); history.replaceState(null, '', location.pathname); }
const boss = $('[data-boss]');
if (save.get('hp-boss')) {
  boss.hidden = false;
  boss.addEventListener('submit', async (e) => {
    e.preventDefault(); fail('');
    const b = boss.querySelector('button'); b.disabled = true;
    try {
      const r = await fetch('/api/helper', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ say: boss.elements.say.value, key: save.get('hp-boss') }) });
      const d = await r.json(); if (!r.ok) fail(d.error); else { boss.reset(); add(d, true); }
    } catch { fail('No connection. Try again in a moment.'); } finally { b.disabled = false; }
  });
}

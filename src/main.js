import './style.css';
import { SITE, link } from './config.js';
import { initChat } from './chat.js';
import { initPresence } from './presence.js';
import { initSplash } from './splash.js';
import { initCuts } from './cuts.js';
import { initFlyby } from './flyby.js';
import { initTree } from './tree.js';
import { initWhisper } from './whisper.js';
import { initLive } from './live.js';
import { initHolders } from './holders.js';
import { initWorkshop } from './workshop.js';
import { initXmas, initNice } from './xmas.js';
import { getPrefs, setPrefs, onPrefs, unlock, start } from './sound.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) document.documentElement.classList.add('reduced');

// ── config → page ───────────────────────────────────────
$$('[data-ticker]').forEach((el) => (el.textContent = SITE.ticker));
$$('[data-chain]').forEach((el) => (el.textContent = SITE.chain));

const buy = link('buy');
$$('[data-buy]').forEach((a) => {
  if (!buy) {
    // nothing to buy until the contract address is set: say so instead of offering it
    (a.querySelector('span') || a).textContent = `${SITE.ticker} soon`;
    return;
  }
  a.href = buy;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
});

$$('[data-link]').forEach((a) => {
  const url = link(a.dataset.link);
  if (url) {
    a.href = url;
    a.hidden = false;
  } else {
    a.hidden = true;
    a.closest('[data-link-li]')?.setAttribute('hidden', '');
  }
});
const community = $('[data-community]');
if (community && !link('x') && !link('telegram')) community.hidden = true;

const ca = SITE.contractAddress;
const caEl = $('[data-ca]');
const copyBtn = $('[data-copy]');
if (ca) {
  caEl.innerHTML = '';
  const full = document.createElement('span');
  full.className = 'full';
  full.textContent = ca;
  const short = document.createElement('span');
  short.className = 'short';
  short.textContent = `${ca.slice(0, 6)}…${ca.slice(-6)}`;
  caEl.append(full, short);
  copyBtn.hidden = false;
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(ca);
      copyBtn.textContent = 'Copied ✓';
    } catch {
      const r = document.createRange();
      r.selectNodeContents(full);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      copyBtn.textContent = 'Select + copy';
    }
    setTimeout(() => (copyBtn.textContent = 'Copy'), 1800);
  });
  $$('[data-token-status]').forEach((el) => (el.innerHTML = '<i class="dot on"></i>live'));
  $$('[data-token-status-short]').forEach((el) => (el.textContent = 'Live'));
} else {
  caEl.classList.add('empty');
}

try {
  initFlyby($('[data-flyby]'), { reduced });
} catch (e) {
  console.error('flyby failed', e);
}
try {
  const tree = $('[data-tree]');
  initTree(tree, { reduced });
  const cap = $('[data-wish-cap]');
  const WISHES = ['Wish sent. He read it. He is pretending he didn\'t.', 'Logged on the Nice list ✸', 'Santa says: noted. The reindeer says: no.', 'Your wish is in the sleigh queue ✸', 'One more and the star gets brighter.'];
  let wi = 0;
  tree?.addEventListener('wish', () => cap && (cap.textContent = WISHES[wi++ % WISHES.length]));
  tree?.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), tree.dispatchEvent(new MouseEvent('click', { clientX: tree.getBoundingClientRect().left + tree.clientWidth / 2, clientY: tree.getBoundingClientRect().top + tree.clientHeight / 2 }))));
} catch (e) {
  console.error('tree failed', e);
}
try {
  initWhisper({ hero: $('#talk'), input: $('#ask-input'), reduced });
} catch (e) {
  console.error('whisper failed', e);
}
try {
  initCuts();
} catch (e) {
  console.error('cuts failed', e);
}

// ── Santa's presence (the star) + splash ────────────────
try {
  initPresence($('[data-presence]'), { anchor: $('[data-stage]'), input: $('#ask-input'), reduced });
} catch (e) {
  console.error('presence failed', e);
  $('[data-presence]')?.classList.add('no-gl');
}
try {
  initSplash({ reduced });
} catch (e) {
  // never leave visitors stuck behind a broken splash
  console.error('splash failed', e);
  document.getElementById('splash')?.remove();
  document.documentElement.classList.remove('splashing');
  queueMicrotask(() => window.dispatchEvent(new Event('santa:entered')));
}

initNice($('[data-nice-chip]'));
initXmas($('[data-xmas]'));

// the phone menu closes on a choice, a tap outside or Escape
const menu = $('[data-menu]');
addEventListener('click', (e) => menu?.open && (!menu.contains(e.target) || e.target.closest('a')) && (menu.open = false));
addEventListener('keydown', (e) => e.key === 'Escape' && menu?.open && ((menu.open = false), menu.querySelector('summary').focus()));

// header sound toggle (music + sound effects)
const sndBtn = $('[data-sound]');
const renderSnd = (p) => {
  sndBtn.setAttribute('aria-pressed', String(p.music));
  sndBtn.classList.toggle('muted', !p.music);
};
renderSnd(getPrefs());
onPrefs(renderSnd);
sndBtn.addEventListener('click', () => {
  unlock();
  setPrefs({ music: !getPrefs().music });
  start();
});

// ── reveal on scroll (+ typed eyebrows) ─────────────────
function typeOut(el) {
  const text = el.textContent;
  if (!text || reduced) return;
  el.textContent = '';
  el.classList.add('typing-on');
  let i = 0;
  const step = () => {
    el.textContent = text.slice(0, ++i);
    if (i < text.length) setTimeout(step, 22);
    else el.classList.remove('typing-on');
  };
  step();
}
const rv = $$('[data-rv]');
if (reduced || !('IntersectionObserver' in window)) {
  rv.forEach((el) => el.classList.add('in'));
} else {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('in');
        if (e.target.classList.contains('eyebrow')) typeOut(e.target);
        io.unobserve(e.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  const watch = () =>
    rv.forEach((el, i) => {
      el.style.transitionDelay = `${Math.min(i % 4, 3) * 70}ms`;
      io.observe(el);
    });
  // let the hero animate in when the splash lifts, not behind it
  if (document.documentElement.classList.contains('splashing')) window.addEventListener('santa:entered', watch, { once: true });
  else watch();
}

initLive($('[data-live-root]'));
try {
  initHolders();
} catch (e) {
  console.error('holders failed', e);
}
try {
  initWorkshop();
} catch (e) {
  console.error('workshop failed', e);
}

// ── chat ────────────────────────────────────────────────
initChat($('#talk'));

// the status line says what the AI is doing right now
const statusEl = $('[data-status]');
const IDLE = ['santa.claude · online', 'scanning the naughty list', 'reindeer threat level: elevated', 'snow forecast: likely', 'listening for good deeds'];
let idleI = 0;
let mode = 'idle';
const setStatus = (m, text) => {
  mode = m;
  if (statusEl) statusEl.textContent = text;
};
setInterval(() => {
  if (mode === 'idle') setStatus('idle', IDLE[(idleI = (idleI + 1) % IDLE.length)]);
}, 4200);
const askInput = $('#ask-input');
let keyTimer = 0;
askInput?.addEventListener('input', () => {
  if (mode === 'think' || mode === 'talk') return;
  setStatus('listen', 'listening…');
  clearTimeout(keyTimer);
  keyTimer = setTimeout(() => mode === 'listen' && setStatus('idle', IDLE[0]), 1600);
});
window.addEventListener('santa:think', (e) => (e.detail ? setStatus('think', 'thinking…') : mode === 'think' && setStatus('talk', 'speaking')));
window.addEventListener('santa:talk', (e) => {
  if (e.detail) mode !== 'think' && setStatus('talk', 'speaking');
  else setStatus('idle', IDLE[0]);
});
window.addEventListener('santa:act', (e) => e.detail === 'naughty' && setStatus('naughty', 'naughty mode engaged'));

// hero contract pill: copy the address once it exists, else jump to the token section
const caPill = $('[data-ca-pill]');
const caMini = $('[data-ca-mini]');
if (ca) caMini.textContent = `${ca.slice(0, 4)}…${ca.slice(-4)} · copy`;
caPill?.addEventListener('click', async () => {
  if (!ca) return $('#token')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  try {
    await navigator.clipboard.writeText(ca);
    caMini.textContent = 'Copied ✓';
  } catch {
    $('#token')?.scrollIntoView();
  }
  setTimeout(() => (caMini.textContent = `${ca.slice(0, 4)}…${ca.slice(-4)} · copy`), 1800);
});

// naughty-to-nice clip: plays (muted) only while on screen
const vid = document.querySelector('[data-reboot-video]');
if (vid) {
  const cap = vid.parentElement.querySelector('figcaption');
  vid.addEventListener('playing', () => (cap.textContent = 'Nice mode'), { once: true });
  if (reduced || !('IntersectionObserver' in window)) {
    vid.controls = true;
    cap.textContent = 'Nice mode';
  } else {
    new IntersectionObserver((es) => {
      for (const e of es) {
        if (e.isIntersecting) vid.play().catch(() => { vid.controls = true; cap.textContent = 'Nice mode'; });
        else vid.pause();
      }
    }, { threshold: 0.35 }).observe(vid);
  }
}

// header glass once you scroll past the top
const topBar = $('.top');
const onScroll = () => topBar?.classList.toggle('scrolled', scrollY > 24);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

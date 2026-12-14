// Santa's Workshop on the homepage: the wish box, the live build and the Workshop Wall.
import { SITE } from './config.js';
import { sfx, unlock } from './sound.js';
import { signIn, onMe } from './holders.js';
import { IDEAS, SANTA_LINES, pick } from './workshop-lines.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const think = (on) => window.dispatchEvent(new CustomEvent('santa:think', { detail: on }));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// what Santa says while he builds: a shuffled run of the workshop lines
const LINES = () => [...SANTA_LINES.building].sort(() => Math.random() - 0.5).slice(0, 12);

export function initWorkshop() {
  const root = $('#workshop');
  if (!root) return;
  const form = $('[data-ws-form]', root);
  const input = $('#ws-wish', root);
  const vip = $('[data-ws-vip]', root);
  const btn = $('[data-ws-btn]', root);
  const status = $('[data-ws-status]', root);
  const quotaEl = $('[data-ws-quota]', root);
  const barWrap = $('[data-ws-barwrap]', root);
  const bar = $('[data-ws-bar]', root);
  const out = $('[data-ws-out]', root);
  const pay = $('[data-ws-pay]', root);
  let q = null;
  let busy = false;

  // three idea pills from the 200, and a die that deals three more
  const ideas = $('[data-ws-ideas]', root);
  function dealIdeas() {
    const pool = [...IDEAS].sort(() => Math.random() - 0.5).slice(0, 3);
    ideas.innerHTML = pool.map((t) => `<button type="button" class="pill">${esc(t)}</button>`).join('') +
      '<button type="button" class="pill pill-more" data-ws-more aria-label="Show three more ideas">🎲 More ideas</button>';
  }
  if (ideas) {
    dealIdeas();
    ideas.addEventListener('click', (e) => {
      if (e.target.closest('[data-ws-more]')) return dealIdeas();
      const b = e.target.closest('.pill');
      if (b) (input.value = b.textContent.trim()), input.focus();
    });
  }

  async function loadQuota() {
    try {
      q = await (await fetch('/api/wish?quota=1', { credentials: 'same-origin' })).json();
    } catch {
      return;
    }
    $('[data-ws-price]', root).textContent = fmt(q.price);
    let t;
    if (q.free > 0) t = 'Your first build is free.';
    else if (!q.signedIn) t = `Free try used. Sign in and hold ${SITE.ticker} for builds every day.`;
    else t = `Builds left today: ${Math.max(0, q.daily - q.usedToday)}${q.credits ? ` + ${q.credits} extra` : ''}. A VIP build uses ${q.vipCost}.`;
    quotaEl.textContent = t;
    pay.hidden = !(q.signedIn && q.payOpen);
    if (q.payOpen) $('[data-ws-wallet]', root).textContent = q.wallet;
  }
  onMe(() => loadQuota());
  loadQuota();

  $('[data-ws-copy]', root)?.addEventListener('click', async (e) => {
    try {
      await navigator.clipboard.writeText(q?.wallet || '');
      e.target.textContent = 'Copied ✓';
    } catch {
      /* the address is on screen */
    }
  });

  $('[data-ws-payform]', root)?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const tx = $('#ws-tx', root).value.trim();
    if (!tx) return;
    setStatus('Santa is checking the payment…');
    const r = await fetch('/api/wish', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pay: tx }) });
    const j = await r.json().catch(() => ({}));
    setStatus(r.ok ? `Added ${j.added} build${j.added > 1 ? 's' : ''}. Ho ho ho!` : j.error || 'That payment did not check out.');
    if (r.ok) ($('#ws-tx', root).value = ''), sfx('bells'), loadQuota();
  });

  function setStatus(text, progress) {
    status.textContent = text;
    barWrap.hidden = progress == null;
    if (progress != null) bar.style.width = `${Math.round(progress * 100)}%`;
  }

  function show(id, title) {
    out.hidden = false;
    out.innerHTML = `
      <div class="ws-result">
        <div class="ws-frame"><iframe title="${esc(title)}" src="/api/w?id=${id}&raw=1" sandbox="allow-scripts allow-pointer-lock" referrerpolicy="no-referrer"></iframe></div>
        <div class="ws-result-bar">
          <b>${esc(title)}</b>
          <span class="ws-result-btns">
            <a class="btn btn-sm btn-main" href="/w/${id}" target="_blank" rel="noopener">Open its page ↗</a>
            <button type="button" class="btn btn-sm" data-ws-share>Share</button>
          </span>
        </div>
      </div>`;
    $('[data-ws-share]', out).addEventListener('click', async (e) => {
      const url = `${location.origin}/w/${id}`;
      const text = `${title} · Built by Santa Claude, hold ${SITE.ticker} to make yours.`;
      try {
        if (navigator.share) return await navigator.share({ title, text, url });
      } catch {
        return;
      }
      try {
        await navigator.clipboard.writeText(url);
        e.target.textContent = 'Link copied ✓';
      } catch {
        prompt('Copy this link', url);
      }
    });
    out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    unlock();
    const wish = input.value.trim();
    if (wish.length < 4) return setStatus('Tell Santa a little more about your wish.');
    busy = true;
    btn.disabled = true;
    think(true);
    setStatus('Santa is reading your wish…', 0.03);
    const lines = LINES();
    const started = Date.now();
    const expect = vip.checked ? 200_000 : 140_000; // roughly how long each kind takes (design, build, test, polish)
    const tick = setInterval(() => {
      const p = Math.min(0.95, (Date.now() - started) / expect);
      setStatus(lines[Math.min(lines.length - 1, Math.floor(p * lines.length))], p);
    }, 2500);
    try {
      const r = await fetch('/api/wish', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ wish, vip: vip.checked }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (j.code === 'free_used' || j.code === 'signin_vip') {
          setStatus(j.error);
          if (!q?.signedIn && confirm(`${j.error}\n\nSign in now?`)) signIn();
          return;
        }
        throw new Error(j.error || 'Santa dropped his hammer. Try again.');
      }
      loadQuota();
      for (;;) {
        await new Promise((res) => setTimeout(res, 3000));
        const s = await (await fetch(`/api/wish?id=${j.id}`)).json().catch(() => ({}));
        if (s.status === 'done') {
          sfx('bells');
          setStatus(`${pick(SANTA_LINES.done)} “${s.title}” is on the Workshop Wall.`);
          show(j.id, s.title);
          loadWall();
          break;
        }
        if (s.status === 'failed') throw new Error('That one fell apart on the workbench. Try again or change your wish a little.');
        if (Date.now() - started > 330_000) throw new Error('Santa is taking too long. Check the Workshop Wall in a minute.');
      }
    } catch (err) {
      setStatus(err.message || 'Something went wrong.');
    } finally {
      clearInterval(tick);
      think(false);
      busy = false;
      btn.disabled = false;
    }
  });

  // ── the wall ──
  const grid = $('[data-ws-grid]', root);
  let sort = 'new';
  async function loadWall() {
    let j;
    try {
      j = await (await fetch(`/api/wall?sort=${sort}`)).json();
    } catch {
      return;
    }
    if (!j.builds?.length) {
      grid.innerHTML = '<p class="ws-empty">Nothing on the wall yet. Be the first wish!</p>';
      return;
    }
    grid.innerHTML = j.builds.map(tile).join('');
  }
  // a tile: the toy's screenshot or painted cover; without one, its own icon on a colour picked from its id
  const HUES = [[350, 20], [205, 250], [145, 185], [265, 300], [25, 45], [185, 215]];
  function tile(b) {
    const [h1, h2] = HUES[[...b.id].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
    const art =
      `<span class="ws-tile-icon" style="--h1:${h1};--h2:${h2}">${esc(b.icon || (b.kind === 'card' ? '💌' : '🎮'))}</span>` +
      (b.img ? `<img src="${esc(b.img)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : '');
    const badge = b.pick ? '<span class="ws-badge ws-badge-pick">★ Santa’s pick</span>' : b.vip ? '<span class="ws-badge ws-badge-vip">VIP</span>' : '';
    return `
      <a class="ws-tile" href="/w/${b.id}">
        <span class="ws-tile-art">${art}${badge}<span class="ws-kind">${b.kind === 'card' ? '💌 Card' : '🎮 Game'}</span><span class="ws-play" aria-hidden="true">▶</span></span>
        <span class="ws-tile-n">${esc(b.title)}</span>
        <span class="ws-tile-t">“${esc(b.wish)}”</span>
        <span class="ws-tile-m">▶ ${fmt(b.plays)} play${b.plays === 1 ? '' : 's'}${b.by && b.by !== 'Santa' ? ` · by ${esc(b.by)}` : ''}</span>
      </a>`;
  }
  $$('[data-ws-sort]', root).forEach((b) =>
    b.addEventListener('click', () => {
      sort = b.dataset.wsSort;
      $$('[data-ws-sort]', root).forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      loadWall();
    }),
  );
  loadWall();
}

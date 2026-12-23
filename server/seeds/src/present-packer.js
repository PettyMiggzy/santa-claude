// TITLE: Present Packer
// Santa's sleigh crate is an 8x8 grid. Drag wrapped presents of different shapes from the tray into the crate:
// a full row or column is tied off with ribbon and flies to the sleigh. Clear on back-to-back drops for a combo.
// Gold-tagged presents earn a Candy Cane that clears its whole row and column. From level 3 the cold creeps in:
// frosted presents need two clears. Bigger shapes arrive as the levels climb. No room for any present ends the run.
const N = 8, CS = 58, GX = (540 - N * CS) / 2, GY = 214;
const TRAY_Y = 806, TRAY_X = [100, 270, 440], TRAY_S = 0.64, LIFT = 130;
const traySc = (p) => Math.min(TRAY_S, 150 / (Math.max(p.w, p.h) * CS));
const PAPERS = [
  { base: '#d8343f', dark: '#9b1d28', hi: '#ff7a7f', rib: '#ffd65a', pat: 'stripe' },
  { base: '#24995a', dark: '#146438', hi: '#62d38f', rib: '#fff4e0', pat: 'dot' },
  { base: '#e9b13a', dark: '#a8741a', hi: '#ffe08a', rib: '#c8283a', pat: 'star' },
  { base: '#3a7bd8', dark: '#1f4c96', hi: '#8cbcff', rib: '#e8eef8', pat: 'snow' },
  { base: '#8b4fd0', dark: '#58288f', hi: '#c19cff', rib: '#ffd65a', pat: 'dot' },
  { base: '#f4eee2', dark: '#c9bfae', hi: '#ffffff', rib: '#d8343f', pat: 'cane' },
];

// every rotation of a few base shapes, as [row, col] cells
function norm(c) { const r0 = Math.min(...c.map((p) => p[0])), c0 = Math.min(...c.map((p) => p[1])); return c.map((p) => [p[0] - r0, p[1] - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); }
function rots(c, mirror) {
  const out = [], seen = new Set();
  let cur = c;
  for (let m = 0; m < (mirror ? 2 : 1); m++) {
    for (let i = 0; i < 4; i++) {
      const n = norm(cur), k = JSON.stringify(n);
      if (!seen.has(k)) { seen.add(k); out.push(n); }
      cur = cur.map((p) => [p[1], -p[0]]);
    }
    cur = c.map((p) => [p[0], -p[1]]);
  }
  return out;
}
const line = (n) => Array.from({ length: n }, (_, i) => [0, i]);
const box = (h, w) => { const o = []; for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) o.push([r, c]); return o; };
const TIERS = [
  [...rots([[0, 0]]), ...rots(line(2)), ...rots(line(3)), ...rots([[0, 0], [1, 0], [1, 1]]), box(2, 2)],
  [...rots(line(4)), ...rots([[0, 0], [1, 0], [2, 0], [2, 1]], true), ...rots([[0, 0], [0, 1], [0, 2], [1, 1]]), ...rots([[0, 0], [0, 1], [1, 1], [1, 2]], true)],
  [...rots(line(5)), box(3, 3), ...rots(box(2, 3)), ...rots([[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]])],
];

K.game({
  title: 'Present Packer',
  icon: '🎁',
  how: 'Drag presents into the sleigh crate. Fill a whole row or column to tie it off with ribbon. Gold tags give a Candy Cane blast. Keep room for the next present!',
  view: 'portrait',
  scoreIcon: '🎁',
  music: 'bright',
  snow: 30,
  loseIcon: '🛷',
  loseText: 'The crate is packed full!',

  init(s) {
    s.grid = Array.from({ length: N }, () => Array(N).fill(null));
    s.tray = [null, null, null];
    s.drag = null; s.fx = []; s.fly = [];
    s.lines = 0; s.need = 6; s.placed = 0; s.nextId = 1; s.stuck = 0; s.cane = 0;
    s.sack = { bounce: 0, x: 470, y: 128 };
    s.hint = 0; s.cleared = 0;
    // a starting crate with one row and one column nearly packed, so the very first drops clear
    const seedP = (cells, pi) => placeCells(s, cells, PAPERS[pi], true);
    seedP([[7, 0], [7, 1], [7, 2]], 0);
    seedP([[7, 3], [7, 4]], 1);
    seedP([[7, 6], [7, 7]], 3);
    seedP([[3, 7], [4, 7], [5, 7], [6, 7]], 2);
    seedP([[0, 7], [1, 7]], 4);
    seedP([[6, 0], [6, 1]], 5);
    deal(s, true);
    if (!K.playing) for (const p of s.tray) p.pop = 1;
  },

  tap(s, x, y) {
    if (s.stuck) return;
    let best = -1, bd = 120;
    for (let i = 0; i < 3; i++) {
      if (!s.tray[i]) continue;
      const d = Math.hypot(x - TRAY_X[i], y - TRAY_Y);
      if (d < bd) { bd = d; best = i; }
    }
    if (best < 0) return;
    s.drag = { i: best, x, y, fx: TRAY_X[best], fy: TRAY_Y, sc: traySc(s.tray[best]) };
    K.tween(s.drag, { sc: 1 }, 0.14, 'back');
    K.sfx('click');
    K.tone(520 + best * 80, 0.06, 'triangle', 0.08);
  },
  drag(s, x, y) { if (s.drag) { s.drag.x = x; s.drag.y = y; } },
  release(s, x, y) {
    const d = s.drag;
    if (!d) return;
    s.drag = null;
    const p = s.tray[d.i];
    if (!p) return;
    const spot = snapSpot(s, p, x, y);
    if (spot && fits(s, p, spot.r, spot.c)) {
      s.tray[d.i] = null;
      drop(s, p, spot.r, spot.c);
    } else {
      K.sfx('whoosh');
      if (y < GY + N * CS + 30) { K.float('No room there', x, y - LIFT - 40, '#ffd0d0', 22); K.shake(3); }
    }
  },

  update(s, dt) {
    s.sack.bounce = Math.max(0, s.sack.bounce - dt * 3);
    for (const f of s.fx) f.t += dt;
    s.fx = s.fx.filter((f) => f.t < f.life);
    for (const f of s.fly) {
      f.t += dt;
      const k = Math.min(1, f.t / f.dur), e = K.ease.inOut(k);
      f.x = K.lerp(f.x0, s.sack.x, e); f.y = K.lerp(f.y0, s.sack.y, e) - Math.sin(k * Math.PI) * 90;
      if (k >= 1 && !f.done) { f.done = true; s.sack.bounce = 1; K.tone(900 + Math.random() * 400, 0.05, 'sine', 0.05); }
    }
    s.fly = s.fly.filter((f) => !f.done);
    if (s.drag) { s.drag.fx = K.lerp(s.drag.fx, s.drag.x, 1 - Math.pow(0.0001, dt)); s.drag.fy = K.lerp(s.drag.fy, s.drag.y - LIFT, 1 - Math.pow(0.0001, dt)); }
    if (s.stuck) {
      s.stuck -= dt;
      if (s.stuck <= 0) { s.stuck = 0; K.over(); }
    }
    s.hint += dt;
  },

  draw(s) {
    drawRoom(s);
    drawCrate(s);
    // which rows and columns this drop would finish
    let ghost = null;
    if (s.drag && s.tray[s.drag.i]) {
      const p = s.tray[s.drag.i];
      const spot = snapSpot(s, p, s.drag.x, s.drag.y);
      if (spot && fits(s, p, spot.r, spot.c)) ghost = { p, r: spot.r, c: spot.c, done: wouldClear(s, p, spot.r, spot.c) };
    }
    if (ghost) {
      for (const r of ghost.done.rows) K.rr(GX - 4, GY + r * CS, N * CS + 8, CS, 10, 'rgba(255,230,140,' + (0.25 + 0.15 * Math.sin(K.time * 10)) + ')');
      for (const c of ghost.done.cols) K.rr(GX + c * CS, GY - 4, CS, N * CS + 8, 10, 'rgba(255,230,140,' + (0.25 + 0.15 * Math.sin(K.time * 10)) + ')');
    }
    drawGridPresents(s);
    if (ghost) drawPiece(ghost.p, GX + ghost.c * CS, GY + ghost.r * CS, CS, 0.38);
    for (const f of s.fx) drawFx(f);
    drawTray(s);
    if (s.drag && s.tray[s.drag.i]) {
      const p = s.tray[s.drag.i], sc = s.drag.sc || 1, cs = CS * sc;
      K.ctx.save(); K.ctx.shadowColor = 'rgba(0,0,0,.45)'; K.ctx.shadowBlur = 18; K.ctx.shadowOffsetY = 10;
      drawPiece(p, s.drag.fx - (p.w * cs) / 2, s.drag.fy - (p.h * cs) / 2, cs, 1);
      K.ctx.restore();
    }
    for (const f of s.fly) K.emoji('🎁', f.x, f.y, 30, f.t * 8);
    drawHeader(s);
    if (K.playing && s.placed === 0 && s.hint > 1.5) {
      const a = 0.6 + 0.4 * Math.sin(K.time * 5);
      K.text('Drag a present into the crate', K.W / 2, 690, { size: 22, color: '#fff4d6', alpha: a });
      K.emoji('👆', TRAY_X[1] + 30, TRAY_Y + 50 - ((K.time * 60) % 60), 40);
    }
  },
});

// ── rules ─────────────────────────────────────────────
function makePiece(s, shape, paper, kind) {
  let h = 0, w = 0;
  for (const [r, c] of shape) { h = Math.max(h, r + 1); w = Math.max(w, c + 1); }
  const rr = Math.floor((h - 1) / 2), rc = Math.floor((w - 1) / 2);
  const has = (r, c) => shape.some((q) => q[0] === r && q[1] === c);
  const bowAt = has(rr, rc) ? [rr, rc] : shape[0];
  const gold = kind !== 'cane' && K.level >= 2 && K.chance(K.ramp(0.08, 0.16, 240));
  const cells = shape.map(([r, c], i) => ({ r, c, ribH: r === rr && w > 1, ribV: c === rc && h > 1, bow: r === bowAt[0] && c === bowAt[1], gold: gold && i === shape.length - 1 }));
  if (cells.length === 1) cells[0].ribH = cells[0].ribV = true;
  return { cells, w, h, paper, kind: kind || 'gift', id: s.nextId++, wob: 0 };
}
function randomShape() {
  const L = K.level;
  const w = L <= 1 ? [1, 0, 0] : L === 2 ? [0.62, 0.38, 0] : L === 3 ? [0.42, 0.4, 0.18] : L === 4 ? [0.34, 0.4, 0.26] : [0.28, 0.4, 0.32];
  let t = Math.random(), tier = 0;
  while (tier < 2 && t > w[tier]) { t -= w[tier]; tier++; }
  let sh = K.pick(TIERS[tier]);
  if (sh.length === 1 && K.chance(0.6)) sh = K.pick(TIERS[0]); // singles are rare
  return sh;
}
function deal(s, first) {
  // try a few hands and keep one where something fits (always early on; later the crate can trap you)
  const guarantee = first || K.level <= 3 || K.chance(0.7);
  let hand = null;
  for (let tries = 0; tries < 12; tries++) {
    hand = [0, 1, 2].map(() => makePiece(s, first ? K.pick([TIERS[0][1], TIERS[0][0], TIERS[0][3], box(2, 2)]) : randomShape(), K.pick(PAPERS)));
    if (!guarantee || hand.some((p) => anyFit(s, p))) break;
  }
  if (s.cane > 0) { s.cane--; hand[1] = makePiece(s, [[0, 0]], PAPERS[5], 'cane'); }
  s.tray = hand;
  hand.forEach((p, i) => { p.pop = 0; K.after(i * 0.07, () => { K.tween(p, { pop: 1 }, 0.35, 'back'); }); });
  if (!first) K.sfx('whoosh');
}
function fits(s, p, r0, c0) {
  for (const q of p.cells) {
    const r = r0 + q.r, c = c0 + q.c;
    if (r < 0 || c < 0 || r >= N || c >= N || s.grid[r][c]) return false;
  }
  return true;
}
function anyFit(s, p) {
  for (let r = 0; r <= N - p.h; r++) for (let c = 0; c <= N - p.w; c++) if (fits(s, p, r, c)) return true;
  return false;
}
function snapSpot(s, p, x, y) {
  const left = x - (p.w * CS) / 2, top = y - LIFT - (p.h * CS) / 2;
  const c = Math.round((left - GX) / CS), r = Math.round((top - GY) / CS);
  if (r < -1 || c < -1 || r > N || c > N) return null;
  return { r: K.clamp(r, 0, N - p.h), c: K.clamp(c, 0, N - p.w) };
}
function wouldClear(s, p, r0, c0) {
  const filled = (r, c) => !!s.grid[r][c] || p.cells.some((q) => q.r + r0 === r && q.c + c0 === c);
  const rows = [], cols = [];
  for (let i = 0; i < N; i++) {
    let fr = true, fc = true;
    for (let j = 0; j < N; j++) { if (!filled(i, j)) fr = false; if (!filled(j, i)) fc = false; }
    if (fr) rows.push(i);
    if (fc) cols.push(i);
  }
  return { rows, cols };
}
function placeCells(s, cells, paper, quiet) {
  const id = s.nextId++;
  let h = 0, w = 0;
  for (const [r, c] of cells) { h = Math.max(h, r); w = Math.max(w, c); }
  const rr = cells[Math.floor(cells.length / 2)][0], rc = cells[Math.floor(cells.length / 2)][1];
  const vert = cells.every((q) => q[1] === cells[0][1]);
  for (const [r, c] of cells) s.grid[r][c] = { id, paper, ribH: !vert && r === rr, ribV: vert && c === rc, bow: r === rr && c === rc, gold: false, ice: 0, pop: quiet ? 1 : 0 };
}
function drop(s, p, r0, c0) {
  s.placed++; s.hint = 0;
  const cx = GX + (c0 + p.w / 2) * CS, cy = GY + (r0 + p.h / 2) * CS;
  if (p.kind === 'cane') {
    // the Candy Cane: clears its whole row and column, frost and all
    const rows = [r0], cols = [c0];
    s.grid[r0][c0] = { id: p.id, paper: p.paper, ribH: true, ribV: true, bow: false, gold: false, ice: 0, pop: 1 };
    K.sfx('boom'); K.shake(16); K.flash('#fff', 0.5); K.hitstop(0.08);
    K.burst(cx, cy, { n: 40, color: ['#ff3b4d', '#ffffff'], speed: 520, shape: 'rect', size: 10 });
    s.fx.push({ kind: 'beam', r: r0, c: c0, t: 0, life: 0.5 });
    clearLines(s, rows, cols, true);
    K.banner('Candy Cane blast!');
  } else {
    let i = 0;
    for (const q of p.cells) {
      const cell = { id: p.id, paper: p.paper, ribH: q.ribH, ribV: q.ribV, bow: q.bow, gold: q.gold, ice: 0, pop: 0.6 };
      s.grid[r0 + q.r][c0 + q.c] = cell;
      K.tween(cell, { pop: 1 }, 0.3, 'back');
      i++;
    }
    K.sfx('pop');
    K.tone(330 + p.cells.length * 55, 0.09, 'triangle', 0.12);
    K.burst(cx, cy, { n: 6 + p.cells.length * 2, color: [p.paper.base, p.paper.rib, '#ffffff'], speed: 160, size: 5 });
    K.shake(2 + p.cells.length * 0.4);
    K.addScore(p.cells.length, cx, cy - 20, '#fff4d6');
    const done = wouldClear(s, { cells: [] }, 0, 0);
    if (done.rows.length || done.cols.length) clearLines(s, done.rows, done.cols, false);
    else if (K.combo > 0) { K.combo = 0; }
  }
  if (s.tray.every((t) => !t)) K.after(0.18, () => { deal(s); checkStuck(s); });
  else checkStuck(s);
  // the cold creeps in: from level 3 a present in the crate sometimes frosts over
  if (K.level >= 3 && s.placed % (K.level >= 5 ? 3 : 4) === 0) frost(s);
}
function clearLines(s, rows, cols, cane) {
  const n = rows.length + cols.length;
  if (!cane) K.combo++;
  const hitCells = new Map();
  for (const r of rows) for (let c = 0; c < N; c++) hitCells.set(r * N + c, [r, c]);
  for (const c of cols) for (let r = 0; r < N; r++) hitCells.set(r * N + c, [r, c]);
  let golds = 0, removed = 0;
  for (const [r, c] of hitCells.values()) {
    const cell = s.grid[r][c];
    if (!cell) continue;
    const x = GX + c * CS + CS / 2, y = GY + r * CS + CS / 2;
    if (cell.ice > 0) {
      cell.ice = 0;
      K.burst(x, y, { n: 8, color: ['#dff4ff', '#9fd6ff', '#ffffff'], speed: 200, shape: 'rect', size: 6 });
      continue;
    }
    if (cell.gold) golds++;
    s.grid[r][c] = null;
    removed++;
    s.fx.push({ kind: 'pop', x, y, paper: cell.paper, t: -Math.abs(c - 3.5) * 0.02 - Math.abs(r - 3.5) * 0.02, life: 0.45 });
    if (removed % 3 === 0 && s.fly.length < 14) s.fly.push({ x0: x, y0: y, x, y, t: -removed * 0.015, dur: 0.6 });
    K.burst(x, y, { n: 5, color: [cell.paper.base, cell.paper.rib, '#fff'], speed: 220, size: 6, shape: K.chance(0.5) ? 'star' : 'circle' });
  }
  for (const r of rows) s.fx.push({ kind: 'ribbon', r, c: -1, t: 0, life: 0.5 });
  for (const c of cols) s.fx.push({ kind: 'ribbon', r: -1, c, t: 0, life: 0.5 });
  const mult = Math.max(1, K.combo);
  const pts = (n * n * 10 + removed) * mult;
  const cx = GX + N * CS / 2, cy = GY + N * CS / 2;
  K.addScore(pts, cx, cy, '#ffe08a');
  K.sfx('bell');
  K.sfx('combo', K.combo + n);
  K.shake(6 + n * 4); K.hitstop(0.05 + n * 0.02);
  if (n >= 2) { K.flash('#fff6c8', 0.3); K.float(n >= 3 ? 'Wrapped up!' : 'Double bow!', cx, cy - 60, '#fff', 40); }
  if (K.combo >= 2) K.float('Combo x' + K.combo, cx, cy + 50, '#ffd27a', 32);
  if (golds) { s.cane += golds; K.sfx('power'); K.float('Candy Cane earned!', cx, cy - 110, '#ff8a9a', 30); }
  s.lines += n; s.cleared += n;
  if (s.lines >= s.need) {
    s.lines -= s.need; s.need += 2;
    const subs = { 2: 'Bigger presents', 3: 'Watch for frost', 4: 'Giant presents', 5: 'The frost bites harder' };
    K.levelUp(subs[K.level + 1] || 'Santa is impressed');
    K.confetti(40);
  }
}
function frost(s) {
  const cands = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (s.grid[r][c] && !s.grid[r][c].ice) cands.push(s.grid[r][c]);
  if (!cands.length) return;
  const cell = K.pick(cands);
  cell.ice = 1;
  K.sfx('sparkle');
}
function checkStuck(s) {
  if (s.stuck) return;
  if (s.tray.some((p) => p && anyFit(s, p))) return;
  if (s.tray.every((p) => !p)) return;
  s.stuck = 1.4;
  for (const p of s.tray) if (p) K.tween(p, { wob: 1 }, 1.2, 'linear');
  K.sfx('hit'); K.shake(10);
  K.banner('No room!', 'The sleigh is full');
  K.slowmo(0.6, 0.4);
}

// ── drawing ───────────────────────────────────────────
function drawRoom(s) {
  const ctx = K.ctx;
  K.backdrop(['#3b1d14', '#5a2e1c', '#2a140d']);
  // plank wall
  for (let x = Math.floor(K.left / 60) * 60; x < K.right; x += 60) { K.line(x, K.top, x, K.bottom, 'rgba(0,0,0,.18)', 3); }
  // a frosty window with the night outside
  K.rr(26, 70, 140, 110, 14, '#14204d', '#7a4a2a', 8);
  K.glow(95, 125, 80, 'rgba(120,160,255,.25)');
  for (let i = 0; i < 6; i++) K.circle(40 + ((i * 47 + K.time * 14) % 120), 80 + ((i * 31 + K.time * 30) % 95), 2.2, '#fff');
  K.line(96, 74, 96, 176, '#7a4a2a', 6); K.line(30, 125, 162, 125, '#7a4a2a', 6);
  K.rr(26, 166, 140, 14, 6, '#f2f6ff');
  // garland across the top
  ctx.beginPath(); ctx.moveTo(K.left, 58);
  for (let x = K.left; x <= K.right; x += 30) ctx.lineTo(x, 58 + Math.sin(x * 0.03) * 8);
  ctx.strokeStyle = '#1f6b3a'; ctx.lineWidth = 12; ctx.stroke();
  for (let x = Math.ceil(K.left / 60) * 60; x < K.right; x += 60) {
    const on = Math.sin(K.time * 3 + x) > 0;
    const col = ['#ff4d6d', '#ffd23f', '#4dc9ff', '#7dff8a'][((x / 60) % 4 + 4) % 4];
    K.circle(x, 68 + Math.sin(x * 0.03) * 8, 6, on ? col : 'rgba(255,255,255,.3)');
    if (on) K.glow(x, 68 + Math.sin(x * 0.03) * 8, 22, col, 0.5);
  }
  // the sack the presents fly into
  const b = s.sack.bounce, sx = s.sack.x, sy = s.sack.y;
  K.ctx.save(); K.ctx.globalAlpha = 0.35; K.ctx.beginPath(); K.ctx.ellipse(sx, sy + 40, 44, 8, 0, 0, 7); K.ctx.fillStyle = '#000'; K.ctx.fill(); K.ctx.restore();
  ctx.save(); ctx.translate(sx, sy + 14); ctx.scale(1 + b * 0.15, 1 - b * 0.12);
  // Santa's sack: a lumpy red bag tied at the top
  ctx.beginPath(); ctx.moveTo(-34, 14); ctx.quadraticCurveTo(-44, -26, -12, -34); ctx.lineTo(12, -34); ctx.quadraticCurveTo(44, -26, 34, 14); ctx.quadraticCurveTo(0, 26, -34, 14); ctx.closePath();
  ctx.fillStyle = '#c0322e'; ctx.fill(); ctx.strokeStyle = '#7d1b1a'; ctx.lineWidth = 3; ctx.stroke();
  K.rr(-14, -40, 28, 9, 4, '#e9d9a8');
  K.emoji('🎁', -8, -48 - b * 8, 26, -0.25);
  K.emoji('🧸', 12, -46 - b * 10, 22, 0.3);
  ctx.restore();
}
function drawCrate() {
  const x = GX - 14, y = GY - 14, w = N * CS + 28, h = N * CS + 28;
  K.rr(x + 6, y + 12, w, h, 18, 'rgba(0,0,0,.35)');
  K.rr(x, y, w, h, 18, '#a86b3c', '#6e4122', 5);
  K.rr(GX - 3, GY - 3, N * CS + 6, N * CS + 6, 10, '#5b3520');
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const px = GX + c * CS, py = GY + r * CS;
    K.rr(px + 2, py + 2, CS - 4, CS - 4, 8, (r + c) % 2 ? '#6d4227' : '#734629');
    K.line(px + 8, py + CS * 0.36, px + CS - 8, py + CS * 0.36, 'rgba(255,220,170,.06)', 2);
  }
  // corner brackets and nails
  for (const [cx, cy] of [[x + 12, y + 12], [x + w - 12, y + 12], [x + 12, y + h - 12], [x + w - 12, y + h - 12]]) K.circle(cx, cy, 5, '#e6c37a', '#6e4122', 2);
}
function drawGridPresents(s) {
  // group the crate's cells by the present they came from, then draw each present as one wrapped shape
  const groups = new Map();
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const cell = s.grid[r][c];
    if (!cell) continue;
    if (!groups.has(cell.id)) groups.set(cell.id, []);
    groups.get(cell.id).push({ r, c, cell });
  }
  for (const list of groups.values()) {
    const set = new Set(list.map((q) => q.r * N + q.c));
    const paper = list[0].cell.paper;
    for (const q of list) drawCell(GX + q.c * CS, GY + q.r * CS, CS, paper, q.cell, (dr, dc) => set.has((q.r + dr) * N + q.c + dc) && q.c + dc >= 0 && q.c + dc < N, q.cell.pop);
    for (const q of list) drawCellTop(GX + q.c * CS, GY + q.r * CS, CS, paper, q.cell);
  }
}
function drawPiece(p, x0, y0, cs, alpha) {
  const set = new Set(p.cells.map((q) => q.r * 10 + q.c));
  const ctx = K.ctx;
  ctx.save(); ctx.globalAlpha *= alpha;
  for (const q of p.cells) drawCell(x0 + q.c * cs, y0 + q.r * cs, cs, p.paper, q, (dr, dc) => set.has((q.r + dr) * 10 + q.c + dc), 1, p.kind);
  for (const q of p.cells) drawCellTop(x0 + q.c * cs, y0 + q.r * cs, cs, p.paper, q, p.kind);
  ctx.restore();
}
// one square of a present; nb(dr, dc) says whether the neighbour belongs to the same present
function drawCell(x, y, cs, P, q, nb, pop, kind) {
  const ctx = K.ctx, g = cs * 0.06;
  const sc = pop == null ? 1 : pop;
  ctx.save();
  if (sc !== 1) { ctx.translate(x + cs / 2, y + cs / 2); ctx.scale(sc, sc); ctx.translate(-x - cs / 2, -y - cs / 2); }
  const l = nb(0, -1) ? 0 : g, r = nb(0, 1) ? 0 : g, t = nb(-1, 0) ? 0 : g, b = nb(1, 0) ? 0 : g;
  const X0 = x + l, Y0 = y + t, X1 = x + cs - r, Y1 = y + cs - b, rad = cs * 0.16;
  const cTL = !nb(0, -1) && !nb(-1, 0) ? rad : 0, cTR = !nb(0, 1) && !nb(-1, 0) ? rad : 0, cBR = !nb(0, 1) && !nb(1, 0) ? rad : 0, cBL = !nb(0, -1) && !nb(1, 0) ? rad : 0;
  const path = new Path2D();
  path.moveTo(X0 + cTL, Y0); path.lineTo(X1 - cTR, Y0); path.quadraticCurveTo(X1, Y0, X1, Y0 + cTR);
  path.lineTo(X1, Y1 - cBR); path.quadraticCurveTo(X1, Y1, X1 - cBR, Y1); path.lineTo(X0 + cBL, Y1);
  path.quadraticCurveTo(X0, Y1, X0, Y1 - cBL); path.lineTo(X0, Y0 + cTL); path.quadraticCurveTo(X0, Y0, X0 + cTL, Y0);
  path.closePath();
  ctx.fillStyle = kind === 'cane' ? '#fbf3ea' : P.base; ctx.fill(path);
  ctx.save(); ctx.clip(path);
  // wrapping paper pattern
  if (kind === 'cane') {
    for (let i = -2; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + i * cs * 0.4, y + cs); ctx.lineTo(x + i * cs * 0.4 + cs * 0.2, y + cs); ctx.lineTo(x + i * cs * 0.4 + cs * 0.2 + cs, y); ctx.lineTo(x + i * cs * 0.4 + cs, y); ctx.closePath(); ctx.fillStyle = '#e0283c'; ctx.fill(); }
  } else if (P.pat === 'stripe') {
    ctx.strokeStyle = P.hi; ctx.globalAlpha *= 0.35; ctx.lineWidth = cs * 0.08;
    for (let i = -1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x + i * cs * 0.5, y + cs); ctx.lineTo(x + i * cs * 0.5 + cs, y); ctx.stroke(); }
  } else if (P.pat === 'dot') {
    ctx.fillStyle = P.hi; ctx.globalAlpha *= 0.5;
    for (const [a, b2] of [[0.25, 0.25], [0.75, 0.25], [0.5, 0.55], [0.25, 0.85], [0.75, 0.85]]) { ctx.beginPath(); ctx.arc(x + a * cs, y + b2 * cs, cs * 0.05, 0, 7); ctx.fill(); }
  } else if (P.pat === 'star') {
    ctx.globalAlpha *= 0.45; K.star(x + cs * 0.28, y + cs * 0.3, cs * 0.09, 5, P.hi); K.star(x + cs * 0.72, y + cs * 0.75, cs * 0.09, 5, P.hi);
  } else if (P.pat === 'snow') {
    ctx.globalAlpha *= 0.4; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
    for (const [a, b2] of [[0.27, 0.3], [0.73, 0.72]]) for (let k = 0; k < 3; k++) { const an = (k * Math.PI) / 3; ctx.beginPath(); ctx.moveTo(x + a * cs - Math.cos(an) * cs * 0.09, y + b2 * cs - Math.sin(an) * cs * 0.09); ctx.lineTo(x + a * cs + Math.cos(an) * cs * 0.09, y + b2 * cs + Math.sin(an) * cs * 0.09); ctx.stroke(); }
  } else if (P.pat === 'cane') {
    ctx.fillStyle = '#e44a55'; ctx.globalAlpha *= 0.4;
    for (const [a, b2] of [[0.3, 0.3], [0.7, 0.7]]) { ctx.beginPath(); ctx.arc(x + a * cs, y + b2 * cs, cs * 0.07, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  // soft shading: light from the top, a darker lip at the bottom
  ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(x, y, cs, cs * 0.3);
  if (!nb(1, 0)) { ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(x, y + cs - g - cs * 0.12, cs, cs * 0.12); }
  ctx.restore();
  ctx.lineWidth = 2; ctx.strokeStyle = kind === 'cane' ? '#b81c2e' : P.dark; ctx.stroke(path);
  ctx.restore();
}
function drawCellTop(x, y, cs, P, q, kind) {
  const ctx = K.ctx, rw = cs * 0.2, sc = q.pop == null ? 1 : q.pop;
  ctx.save();
  if (sc !== 1) { ctx.translate(x + cs / 2, y + cs / 2); ctx.scale(sc, sc); ctx.translate(-x - cs / 2, -y - cs / 2); }
  if (kind !== 'cane') {
    if (q.ribH) { ctx.fillStyle = P.rib; ctx.fillRect(x, y + cs / 2 - rw / 2, cs, rw); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(x, y + cs / 2 + rw / 2 - 3, cs, 3); }
    if (q.ribV) { ctx.fillStyle = P.rib; ctx.fillRect(x + cs / 2 - rw / 2, y, rw, cs); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(x + cs / 2 + rw / 2 - 3, y, 3, cs); }
    if (q.bow) {
      // a two-loop bow
      const bx = x + cs / 2, by = y + cs / 2;
      ctx.fillStyle = P.rib; ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1.5;
      for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.ellipse(bx + sgn * cs * 0.17, by - cs * 0.05, cs * 0.17, cs * 0.11, sgn * 0.5, 0, 7); ctx.fill(); ctx.stroke(); }
      K.circle(bx, by - cs * 0.03, cs * 0.08, P.rib, 'rgba(0,0,0,.3)', 1.5);
    }
  } else {
    K.emoji('🍬', x + cs / 2, y + cs / 2, cs * 0.55, K.time * 2);
  }
  if (q.gold) { K.glow(x + cs * 0.78, y + cs * 0.22, cs * 0.4, 'rgba(255,220,100,.8)', 0.6 + 0.3 * Math.sin(K.time * 6)); K.star(x + cs * 0.78, y + cs * 0.22, cs * 0.16, 5, '#ffd23f', Math.sin(K.time * 3) * 0.3); }
  if (q.ice) {
    ctx.fillStyle = 'rgba(200,235,255,.55)'; ctx.fillRect(x + 2, y + 2, cs - 4, cs - 4);
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + cs * 0.15, y + cs * 0.3); ctx.lineTo(x + cs * 0.4, y + cs * 0.12); ctx.moveTo(x + cs * 0.6, y + cs * 0.85); ctx.lineTo(x + cs * 0.88, y + cs * 0.6); ctx.stroke();
    K.rr(x + 2, y + 2, cs - 4, cs - 4, 6, null, '#e8f8ff', 2);
    if (Math.sin(K.time * 2 + x + y) > 0.9) K.star(x + cs * 0.3, y + cs * 0.3, 5, 4, '#fff');
  }
  ctx.restore();
}
function drawTray(s) {
  K.rr(20, TRAY_Y - 92, 500, 184, 28, 'rgba(30,14,8,.55)', 'rgba(255,220,170,.18)', 2);
  for (let i = 0; i < 3; i++) {
    const p = s.tray[i];
    if (!p || (s.drag && s.drag.i === i)) { if (!p) K.circle(TRAY_X[i], TRAY_Y, 8, 'rgba(255,255,255,.12)'); continue; }
    const fit = anyFit(s, p);
    const sc = traySc(p) * (p.pop == null ? 1 : p.pop), cs = CS * sc;
    const wob = p.wob ? Math.sin(K.time * 40) * 6 * p.wob : 0;
    const x0 = TRAY_X[i] - (p.w * cs) / 2 + wob, y0 = TRAY_Y - (p.h * cs) / 2;
    drawPiece(p, x0, y0, cs, fit ? 1 : 0.35);
    if (p.kind === 'cane') K.text('Blast!', TRAY_X[i], TRAY_Y + 50, { size: 18, color: '#ffd0d6' });
  }
}
function drawFx(f) {
  const k = Math.max(0, f.t) / f.life;
  if (f.t < 0) {
    drawCell(f.x - CS / 2, f.y - CS / 2, CS, f.paper, {}, () => false, 1);
    return;
  }
  if (f.kind === 'pop') {
    drawCell(f.x - CS / 2, f.y - CS / 2, CS, f.paper, {}, () => false, 1 + k * 0.4 - k * k * 1.3);
    K.circle(f.x, f.y, CS * 0.6 * k, null, 'rgba(255,255,255,' + (1 - k) + ')', 3);
  } else if (f.kind === 'ribbon' || f.kind === 'beam') {
    const a = 1 - k, ctx = K.ctx;
    ctx.save(); ctx.globalAlpha = a;
    const col = f.kind === 'beam' ? '#ff3b4d' : '#ffd65a';
    if (f.r >= 0) { K.rr(GX - 10, GY + f.r * CS + CS / 2 - 8 - 6 * k, N * CS + 20, 16 + 12 * k, 8, col); K.glow(GX + N * CS / 2, GY + f.r * CS + CS / 2, 240, 'rgba(255,230,140,.7)'); }
    if (f.c >= 0) { K.rr(GX + f.c * CS + CS / 2 - 8 - 6 * k, GY - 10, 16 + 12 * k, N * CS + 20, 8, col); K.glow(GX + f.c * CS + CS / 2, GY + N * CS / 2, 240, 'rgba(255,230,140,.7)'); }
    ctx.restore();
  }
}
function drawHeader(s) {
  const x = 200, y = 112;
  K.text('Level ' + K.level, x, y, { size: 26, color: '#ffe6a8', align: 'left', stroke: 'rgba(0,0,0,.35)', strokeWidth: 5 });
  const w = 190, k = Math.min(1, s.lines / s.need);
  K.rr(x, y + 22, w, 14, 7, 'rgba(0,0,0,.35)');
  if (k > 0) K.rr(x, y + 22, Math.max(14, w * k), 14, 7, K.grad(x, 0, x + w, 0, ['#ff5a6e', '#ffd23f']));
  K.text(s.lines + ' / ' + s.need + ' rows & columns' + (s.cane > 0 ? '  ·  🍬 coming' : ''), x, y + 56, { size: 16, color: '#f6dcc0', align: 'left', shadow: false });
  if (K.combo >= 2) K.text('Combo x' + K.combo, K.W / 2, GY + N * CS + 34, { size: 24, color: '#ffd27a', stroke: 'rgba(0,0,0,.4)', strokeWidth: 5, alpha: 0.85 + 0.15 * Math.sin(K.time * 8) });
}

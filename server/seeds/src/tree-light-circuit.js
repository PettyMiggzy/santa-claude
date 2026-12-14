// TITLE: Tree Light Circuit
// The town tree's fairy lights are all tangled. Tap wire tiles to turn them and run power from the battery
// up to every bulb. Lit wires glow, frosted tiles thaw once a live wire touches them, and the battery won't wait.
// board sizes and how many frosted tiles each one has
const BOARDS = [
  { n: 4, frost: 0 }, { n: 4, frost: 0 }, { n: 5, frost: 0 }, { n: 5, frost: 2 }, { n: 5, frost: 3 },
  { n: 6, frost: 3 }, { n: 6, frost: 5 }, { n: 6, frost: 6 }, { n: 7, frost: 6 }, { n: 7, frost: 8 },
];
const BULB_COLORS = ['#ff4d6d', '#ffd23f', '#4dc9ff', '#7dff8a', '#ff8ae2', '#ff9a3d'];
// connector bits: up 1, right 2, down 4, left 8
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const rotMask = (m, r) => { for (let i = 0; i < r; i++) m = ((m << 1) | (m >> 3)) & 15; return m; };

K.game({
  title: 'Tree Light Circuit',
  icon: '🎄',
  how: 'Tap a tile (or move with the arrow keys and press Space) to turn it. Connect the battery to every bulb before the charge runs out. Few turns and a fast finish earn bonus points!',
  view: 'portrait',
  scoreIcon: '💡',
  music: 'bright',
  snow: 40,
  loseIcon: '🔌',
  loseText: 'The battery ran flat!',
  winIcon: '🌟',
  winText: 'The whole town is glowing!',

  init(s) {
    s.bi = 0;
    s.fx = [];
    s.cur = null;
    s.offY = 0;
    loadBoard(s, 0, true);
    // the title scene shows a tree that is already partly lit
    if (!K.playing) { for (const t of s.tiles) if (Math.random() < 0.6) t.r = t.sr; relight(s, true); }
  },

  tap(s, x, y) {
    if (s.mode !== 'play') return;
    s.cur = null;
    const t = tileAt(s, x, y);
    if (t) turn(s, t);
  },
  key(s, k) {
    if (s.mode !== 'play') return;
    if (!s.cur) { s.cur = { x: s.root.x, y: s.root.y }; return; }
    const d = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[k];
    if (d) {
      // hop to the next tile that is on the tree in that direction
      for (let n = 1; n < s.N; n++) {
        const t = s.grid[(s.cur.y + d[1] * n) * s.N + s.cur.x + d[0] * n];
        const nx = s.cur.x + d[0] * n, ny = s.cur.y + d[1] * n;
        if (nx < 0 || ny < 0 || nx >= s.N || ny >= s.N) break;
        if (t) { s.cur = { x: nx, y: ny }; K.sfx('tick'); break; }
      }
    } else if (k === 'space' || k === 'enter') {
      const t = s.grid[s.cur.y * s.N + s.cur.x];
      if (t) turn(s, t);
    }
  },

  update(s, dt) {
    for (const f of s.fx) f.t += dt;
    s.fx = s.fx.filter((f) => f.t < f.life);
    for (const t of s.tiles) {
      t.va = K.lerp(t.va, t.r * Math.PI / 2, Math.min(1, dt * 18));
      t.glow = K.lerp(t.glow, t.lit ? 1 : 0, Math.min(1, dt * 8));
      t.pop = K.lerp(t.pop, 1, Math.min(1, dt * 10));
    }
    if (s.mode === 'play') {
      s.elapsed += dt;
      s.charge -= dt;
      if (s.charge < s.limit * 0.25) {
        s.tickT -= dt;
        if (s.tickT <= 0) { s.tickT = s.charge < s.limit * 0.1 ? 0.35 : 0.7; K.sfx('tick'); }
      }
      if (s.charge <= 0) fizzle(s);
    } else if (s.mode === 'party') {
      s.partyT += dt;
    }
  },

  draw(s, ctx) {
    K.backdrop('night');
    drawTown(s, ctx);
    ctx.save();
    ctx.translate(0, s.offY);
    drawTree(s, ctx);
    for (const t of s.tiles) drawTile(s, t, ctx);
    if (s.cur && s.mode === 'play') {
      const c = cellPos(s, s.cur.x, s.cur.y);
      K.rr(c.x - s.cs / 2 + 2, c.y - s.cs / 2 + 2, s.cs - 4, s.cs - 4, 12, null, '#ffffff', 3 + Math.sin(K.time * 8));
    }
    for (const f of s.fx) drawFx(f);
    drawBattery(s, ctx);
    ctx.restore();
    drawHud(s);
  },
});


function inTree(N, x, y) {
  const hw = 1 + (y / (N - 1)) * (N / 2 - 1);
  return Math.abs(x + 0.5 - N / 2) < hw;
}

// a random spanning tree grown from the trunk, so every board has a solution
function genBoard(N) {
  const cells = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (inTree(N, x, y)) cells.push(y * N + x);
  const has = new Set(cells);
  const rootX = Math.floor(N / 2), root = (N - 1) * N + rootX;
  const mask = {}; for (const c of cells) mask[c] = 0;
  mask[root] = 4; // the trunk wire down to the battery
  const inT = new Set([root]);
  const frontier = [];
  const addF = (c) => { for (let d = 0; d < 4; d++) { const x = (c % N) + DX[d], y = Math.floor(c / N) + DY[d], n = y * N + x; if (x >= 0 && x < N && y >= 0 && y < N && has.has(n) && !inT.has(n)) frontier.push([c, n, d]); } };
  addF(root);
  while (inT.size < cells.length) {
    const [a, b, d] = frontier.splice(Math.floor(Math.random() * frontier.length), 1)[0];
    if (inT.has(b)) continue;
    // don't let any wire get more than three branches too often: keeps crosses rare and special
    const deg = [1, 2, 4, 8].filter((bit) => mask[a] & bit).length;
    if (deg >= 3 && Math.random() < 0.7 && frontier.some((f) => !inT.has(f[1]))) { frontier.push([a, b, d]); continue; }
    mask[a] |= 1 << d; mask[b] |= 1 << ((d + 2) % 4);
    inT.add(b); addF(b);
  }
  const tiles = [], grid = new Array(N * N).fill(null);
  let bulbIx = 0;
  for (const c of cells) {
    const m = mask[c], deg = [1, 2, 4, 8].filter((bit) => m & bit).length;
    const t = { x: c % N, y: Math.floor(c / N), base: m, r: 0, sr: 0, bulb: deg === 1 && c !== root, lit: false, glow: 0, pop: 1, va: 0, frozen: false, color: null, litAt: 0, depth: 0 };
    if (t.bulb) t.color = BULB_COLORS[bulbIx++ % BULB_COLORS.length];
    tiles.push(t); grid[c] = t;
  }
  // scramble: every tile turned a random amount (the solution is r = 0)
  for (const t of tiles) {
    t.r = K.randi(0, 3);
    if (rotMask(t.base, t.r) === t.base && t.base !== 15 && Math.random() < 0.8) t.r = (t.r + 1) % 4;
    t.va = t.r * Math.PI / 2;
  }
  return { tiles, grid, root: grid[root] };
}

// fewest clockwise taps that put a tile back in a working orientation
function tapsNeeded(t) {
  for (let k = 0; k < 4; k++) if (rotMask(t.base, (t.r + k) % 4) === t.base) return k;
  return 0;
}

function loadBoard(s, bi, quiet) {
  const b = BOARDS[bi];
  s.bi = bi;
  s.N = b.n;
  const g = genBoard(b.n);
  s.tiles = g.tiles; s.grid = g.grid; s.root = g.root;
  // frost tiles that are still wrong and well away from anything already powered
  relight(s, true);
  const near = (t) => s.tiles.some((o) => o.lit && Math.abs(o.x - t.x) + Math.abs(o.y - t.y) <= 1);
  const cands = K.shuffle(s.tiles.filter((t) => !near(t) && tapsNeeded(t) > 0));
  for (let i = 0; i < Math.min(b.frost, cands.length); i++) cands[i].frozen = true;
  s.cs = Math.floor(Math.min(96, 480 / b.n));
  s.bx = (K.W - s.cs * b.n) / 2;
  s.by = 752 - s.cs * b.n;
  s.par = s.tiles.reduce((a, t) => a + tapsNeeded(t), 0);
  s.moves = 0;
  s.bulbs = s.tiles.filter((t) => t.bulb).length;
  s.limit = Math.round(12 + s.par * 2.2 + b.frost * 2);
  s.charge = s.limit;
  s.elapsed = 0;
  s.tickT = 0;
  s.mode = 'play';
  s.partyT = 0;
  s.litCount = 0;
  for (const t of s.tiles) t.sr = 0;
  relight(s, true);
  if (!quiet) {
    s.offY = 1000;
    K.tween(s, { offY: 0 }, 0.6, 'back');
  }
}

function cellPos(s, x, y) { return { x: s.bx + (x + 0.5) * s.cs, y: s.by + (y + 0.5) * s.cs }; }

function tileAt(s, x, y) {
  const gx = Math.floor((x - s.bx) / s.cs), gy = Math.floor((y - s.offY - s.by) / s.cs);
  if (gx < 0 || gy < 0 || gx >= s.N || gy >= s.N) return null;
  return s.grid[gy * s.N + gx];
}

function turn(s, t) {
  const c = cellPos(s, t.x, t.y);
  if (t.frozen) {
    K.tone(1400, 0.05, 'square', 0.08);
    K.tone(1900, 0.08, 'sine', 0.08);
    t.pop = 0.85;
    K.burst(c.x, c.y, { n: 6, color: '#dff4ff', speed: 90, gravity: 0, size: 4 });
    K.float('Frozen!', c.x, c.y - 30, '#bfe8ff', 22);
    if (!s.frostTold) { s.frostTold = true; K.banner('Frozen wire', 'Run a lit wire up to it to thaw it'); }
    return;
  }
  t.r = (t.r + 1) % 4;
  t.pop = 1.15;
  s.moves++;
  K.tone(500 + t.y * 30, 0.05, 'square', 0.07, 700);
  relight(s);
}

// which tiles have power: walk out from the battery through matching connectors
function relight(s, quiet) {
  const N = s.N, before = new Set(s.tiles.filter((t) => t.lit));
  for (const t of s.tiles) { t.lit = false; t.depth = 0; }
  const q = [];
  if (rotMask(s.root.base, s.root.r) & 4) { s.root.lit = true; q.push(s.root); }
  const thawed = [];
  for (let qi = 0; qi < q.length; qi++) {
    const t = q[qi], m = rotMask(t.base, t.r);
    for (let d = 0; d < 4; d++) {
      if (!(m & (1 << d))) continue;
      const nx = t.x + DX[d], ny = t.y + DY[d];
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const n = s.grid[ny * N + nx];
      if (!n) continue;
      if (n.frozen) { n.frozen = false; thawed.push(n); }
      if (n.lit) continue;
      if (rotMask(n.base, n.r) & (1 << ((d + 2) % 4))) { n.lit = true; n.depth = t.depth + 1; q.push(n); }
    }
  }
  if (quiet) { for (const t of s.tiles) t.glow = t.lit ? 1 : 0; s.litCount = s.tiles.filter((t) => t.bulb && t.lit).length; return; }
  for (const t of thawed) {
    const c = cellPos(s, t.x, t.y);
    K.sfx('whoosh');
    K.burst(c.x, c.y, { n: 18, color: ['#bfe8ff', '#ffffff', '#8fd3ff'], speed: 200, shape: 'rect' });
    K.float('Thawed!', c.x, c.y - 30, '#bfe8ff', 24);
    t.pop = 1.3;
  }
  let newBulbs = 0;
  for (const t of s.tiles) {
    if (t.bulb && t.lit && !before.has(t)) {
      newBulbs++;
      const c = cellPos(s, t.x, t.y);
      K.burst(c.x, c.y, { n: 14, color: [t.color, '#ffffff'], speed: 180, gravity: 60, shape: 'star' });
      t.pop = 1.4;
    }
    if (t.bulb && !t.lit && before.has(t)) K.tone(220, 0.12, 'triangle', 0.1, 140);
  }
  const lit = s.tiles.filter((t) => t.bulb && t.lit).length;
  if (newBulbs) K.sfx('combo', lit * 2);
  s.litCount = lit;
  if (lit === s.bulbs) solved(s);
}

function solved(s) {
  s.mode = 'party';
  s.partyT = 0;
  const parBonus = s.moves <= s.par ? 150 : Math.max(0, 150 - (s.moves - s.par) * 15);
  const timeBonus = Math.ceil(s.charge) * 5;
  const base = s.bulbs * 20;
  K.hitstop(0.08);
  K.flash('#fff3c4', 0.4);
  K.shake(6);
  // lights race up the tree, bulb by bulb
  const bulbs = s.tiles.filter((t) => t.bulb).sort((a, b) => b.y - a.y || a.x - b.x);
  const notes = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
  bulbs.forEach((t, i) => K.after(0.12 + i * 0.09, () => {
    const c = cellPos(s, t.x, t.y);
    t.pop = 1.6;
    K.tone(notes[i % notes.length], 0.18, 'triangle', 0.14);
    K.burst(c.x, c.y + s.offY, { n: 10, color: [t.color, '#fff'], speed: 220, shape: 'star', gravity: 120 });
  }));
  const top = 0.25 + bulbs.length * 0.09;
  K.after(top, () => {
    s.starOn = 1;
    K.sfx('bell');
    K.flash('#ffe08a', 0.35);
    K.burst(K.W / 2, s.by - 52, { n: 40, color: ['#ffe08a', '#ffffff', '#ffb53d'], speed: 380, shape: 'star', gravity: 80 });
    K.confetti(70);
    K.banner(s.moves <= s.par ? 'Perfect wiring!' : 'Tree lit!', `+${base} lights  +${parBonus} turns  +${timeBonus} time`);
    K.addScore(base, K.W / 2 - 120, s.by - 10, '#ffe08a');
    K.after(0.25, () => K.addScore(parBonus, K.W / 2, s.by - 10, '#7dffb2'));
    K.after(0.5, () => K.addScore(timeBonus, K.W / 2 + 120, s.by - 10, '#8fd3ff'));
  });
  K.after(top + 2.1, () => {
    if (s.bi + 1 >= BOARDS.length) { K.win('All ' + BOARDS.length + ' trees are glowing!'); return; }
    K.sfx('whoosh');
    K.tween(s, { offY: -1100 }, 0.4, 'in', () => {
      s.starOn = 0;
      loadBoard(s, s.bi + 1);
      const b = BOARDS[s.bi];
      K.levelUp(b.frost && !BOARDS[s.bi - 1].frost ? 'Frosted wires!' : b.n > BOARDS[s.bi - 1].n ? `A bigger tree: ${b.n}×${b.n}` : 'Another tree to light');
    });
  });
}

function fizzle(s) {
  s.mode = 'flat';
  s.charge = 0;
  K.sfx('boom');
  K.shake(12);
  for (const t of s.tiles) if (t.lit) {
    const c = cellPos(s, t.x, t.y);
    K.burst(c.x, c.y, { n: 6, color: ['#ffd27a', '#ff7b2e'], speed: 200 });
    t.lit = false;
  }
  K.after(0.4, () => K.over('The battery ran flat!'));
}

// ── drawing ────────────────────────────────────────────
function drawTown(s, ctx) {
  for (let i = 0; i < 7; i++) {
    const x = K.left + ((i * 131) % (K.right - K.left + 60)) - 30, h = 90 + (i * 53) % 70;
    K.rr(x, 800 - h, 90, h + 40, 6, '#18204d');
    ctx.fillStyle = '#18204d';
    ctx.beginPath(); ctx.moveTo(x - 8, 802 - h); ctx.lineTo(x + 45, 760 - h); ctx.lineTo(x + 98, 802 - h); ctx.fill();
    K.rr(x + 30, 830 - h, 26, 26, 3, (i % 2) ? 'rgba(255,214,120,.55)' : 'rgba(255,214,120,.2)');
  }
  K.ground(826, '#e6f0ff');
}

function drawTree(s, ctx) {
  const N = s.N, cs = s.cs, cx = K.W / 2;
  const topY = s.by - cs * 0.9, botY = s.by + N * cs + 10;
  // trunk with the battery on it
  K.rr(cx - 30, botY - 10, 60, 70, 8, '#6b3f22');
  // a soft tree silhouette behind the tiles, tier by tier
  for (let k = 0; k < 4; k++) {
    const y0 = topY + (botY - topY) * k / 4 - 10, y1 = topY + (botY - topY) * (k + 1) / 4 + 30;
    const w = (s.bx + N * cs - cx + 30) * (0.35 + 0.65 * (k + 1) / 4);
    ctx.fillStyle = k % 2 ? '#0f4a2c' : '#11552f';
    ctx.beginPath(); ctx.moveTo(cx, y0); ctx.lineTo(cx + w, y1); ctx.lineTo(cx - w, y1); ctx.fill();
  }
  // the star on top lights up when every bulb is on
  const on = s.starOn || 0, pulse = on ? 1 + Math.sin(K.time * 6) * 0.08 : 1;
  if (on) K.glow(cx, topY - 26, 140, 'rgba(255,220,120,.7)');
  ctx.save(); ctx.translate(cx, topY - 26); ctx.scale(pulse, pulse);
  K.star(0, 0, 34, 5, on ? '#ffd23f' : '#5a5640', Math.sin(K.time) * 0.1);
  if (on) K.star(-4, -4, 14, 5, '#fff7d0');
  ctx.restore();
  // a garland glow over the lit fraction
  const frac = s.bulbs ? s.litCount / s.bulbs : 0;
  if (frac > 0) K.glow(cx, (topY + botY) / 2, 320, 'rgba(255,200,90,.25)', frac);
}

function drawTile(s, t, ctx) {
  const c = cellPos(s, t.x, t.y), cs = s.cs, h = cs / 2;
  const sc = t.pop;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(sc, sc);
  K.rr(-h + 3, -h + 3, cs - 6, cs - 6, 12, t.lit ? '#1e6b42' : '#174d33', 'rgba(255,255,255,.08)', 2);
  if (t.glow > 0.02) K.glow(0, 0, cs * 0.75, 'rgba(255,210,100,.5)', t.glow * 0.6);
  // wires
  ctx.save();
  ctx.rotate(t.va);
  const w = cs * 0.16;
  const wireCol = t.glow > 0.5 ? '#ffe08a' : '#7a6248';
  for (let d = 0; d < 4; d++) {
    if (!(t.base & (1 << d))) continue;
    const ex = DX[d] * h, ey = DY[d] * h;
    K.line(0, 0, ex, ey, 'rgba(0,0,0,.35)', w + 4);
    K.line(0, 0, ex, ey, wireCol, w);
    if (t.glow > 0.5) K.line(0, 0, ex * 0.98, ey * 0.98, 'rgba(255,255,255,.7)', w * 0.3);
  }
  K.circle(0, 0, w * 0.9, wireCol);
  ctx.restore();
  if (t.bulb) {
    const col = t.lit ? t.color : '#4a4a58';
    if (t.lit) K.glow(0, 0, cs * 0.9, t.color, 0.6 + 0.25 * Math.sin(K.time * 5 + t.x + t.y));
    K.rr(-cs * 0.1, cs * 0.04, cs * 0.2, cs * 0.14, 3, '#b0b8c0');
    ctx.beginPath(); ctx.ellipse(0, -cs * 0.08, cs * 0.17, cs * 0.22, 0, 0, Math.PI * 2);
    ctx.fillStyle = col; ctx.fill();
    ctx.beginPath(); ctx.ellipse(-cs * 0.05, -cs * 0.14, cs * 0.05, cs * 0.08, -0.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill();
  }
  if (t.frozen) {
    K.rr(-h + 3, -h + 3, cs - 6, cs - 6, 12, 'rgba(220,240,255,.72)', '#ffffff', 2);
    ctx.strokeStyle = 'rgba(120,170,220,.9)'; ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      const a = k * Math.PI / 3;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * cs * 0.25, Math.sin(a) * cs * 0.25); ctx.lineTo(-Math.cos(a) * cs * 0.25, -Math.sin(a) * cs * 0.25); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawBattery(s, ctx) {
  const cx = cellPos(s, s.root.x, s.root.y).x, y = s.by + s.N * s.cs + 16;
  const frac = Math.max(0, s.charge / s.limit);
  const low = frac < 0.25;
  const rp = cellPos(s, s.root.x, s.root.y);
  K.line(rp.x, rp.y + s.cs / 2 - 4, rp.x, y + 4, s.root.lit ? '#ffe08a' : '#7a6248', s.cs * 0.16);
  K.emoji('🎁', cx - 110, y + 40, 52, -0.08);
  K.emoji('🎁', cx + 112, y + 44, 44, 0.1);
  K.emoji('🧸', cx + 160, y + 36, 40);
  K.rr(cx - 60, y, 120, 56, 12, '#2a2f3a', '#ffffff', 3);
  K.rr(cx - 10, y - 8, 20, 10, 3, '#cfd6de');
  const col = low ? (Math.sin(K.time * 12) > 0 ? '#ff4d6d' : '#a02040') : frac < 0.5 ? '#ffd23f' : '#7dff8a';
  K.rr(cx - 52, y + 8, 104 * frac, 40, 8, col);
  K.text('⚡', cx, y + 28, { size: 26, shadow: false });
  if (s.mode === 'play' && low) K.glow(cx, y + 28, 90, 'rgba(255,60,90,.5)', 0.5 + 0.5 * Math.sin(K.time * 12));
}

function drawFx(f) { /* reserved for extra effects */ }

function drawHud(s) {
  K.text(`Tree ${s.bi + 1} of ${BOARDS.length}`, K.W / 2, 96, { size: 32, color: '#ffe6a8', stroke: '#1d2a5a', strokeWidth: 6 });
  K.rr(K.W / 2 - 205, 120, 410, 42, 21, 'rgba(8,10,30,.5)');
  K.text(`💡 ${s.litCount}/${s.bulbs}`, K.W / 2 - 130, 142, { size: 22, color: s.litCount === s.bulbs ? '#ffe08a' : '#ffffff' });
  K.text(`Turns ${s.moves}`, K.W / 2 + 5, 142, { size: 22, color: s.moves <= s.par ? '#7dffb2' : '#ffb0a0' });
  K.text(`par ${s.par}`, K.W / 2 + 128, 142, { size: 20, color: '#cfd6ff' });
  const tip = s.bi === 0 && s.moves < 3 ? 'Tap a tile to turn it' : s.tiles.some((t) => t.frozen) ? 'Frosted tiles thaw when a lit wire touches them' : '';
  if (tip && s.mode === 'play') K.text(tip, K.W / 2, 900, { size: 21, color: '#24346a', weight: 800, shadow: false });
}

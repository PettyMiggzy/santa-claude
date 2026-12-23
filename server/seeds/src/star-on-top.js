// TITLE: Star on Top
// Drop ornaments onto the branches of a tree-shaped board. Two or more matching ornaments that touch merge into the
// next one up: berry bauble, bell, green bauble, snowflake, candy stripe, glitter, gingerbread heart, icicle, crystal,
// and at the very top the Star. Merges fall and chain. Make a Star and it flies to the top of the tree, which shakes
// the little ornaments loose. Tinsel balls match anything. Later on frosty ornaments won't merge until a merge happens
// next to them, and naughty coal lands on its own. The run ends when there's no branch left to hang anything on.
const HEIGHTS = [4, 6, 8, 9, 8, 6, 4];
const COLS = HEIGHTS.length, CELL = 64, X0 = (540 - COLS * CELL) / 2, BASE = 846, HANG_Y = 172;
const TOP_STAR = { x: 270, y: BASE - 9 * CELL - 44 };
const ORN = [
  { name: 'Berry bauble', col: '#e2363c', hi: '#ff8a8a' },
  { name: 'Jingle bell', col: '#f2b632', hi: '#fff0a0' },
  { name: 'Holly bauble', col: '#2a9d55', hi: '#8ff0b4' },
  { name: 'Snowflake bauble', col: '#3a86e0', hi: '#b8dcff' },
  { name: 'Candy bauble', col: '#f5f0ea', hi: '#ffffff' },
  { name: 'Glitter bauble', col: '#8a46d6', hi: '#d6b4ff' },
  { name: 'Gingerbread heart', col: '#b8692e', hi: '#f0b07a' },
  { name: 'Icicle drop', col: '#8fe3ff', hi: '#ffffff' },
  { name: 'Crystal bauble', col: '#cfd8ea', hi: '#ffffff' },
  { name: 'Star', col: '#ffd23f', hi: '#fff6c0' },
];
const cx = (c) => X0 + c * CELL + CELL / 2;
const cy = (r) => BASE - r * CELL - CELL / 2;

K.game({
  title: 'Star on Top',
  icon: '⭐',
  how: 'Drag to aim, let go to drop an ornament on the tree. Two matching ornaments that touch merge into a bigger one. Merge all the way up to the Star!',
  view: 'portrait',
  scoreIcon: '✨',
  music: 'calm',
  snow: 45,
  loseIcon: '🎄',
  loseText: 'The tree is full!',

  init(s) {
    s.grid = HEIGHTS.map(() => []);
    s.aim = 3; s.aimX = cx(3); s.busy = false; s.falling = []; s.fx = []; s.stars = 0; s.drops = 0;
    s.best = 0; s.chain = 0; s.nextCoal = 9; s.shakeT = 0; s.lights = 0; s.hintT = 0;
    // a starting tree set up for a quick first chain
    const put = (c, t, extra) => s.grid[c].push({ t, y: 0, pop: 1, ...extra });
    put(2, 1); put(3, 0); put(4, 1); put(3, 2); put(1, 0); put(5, 3); put(0, 2);
    for (let c = 0; c < COLS; c++) s.grid[c].forEach((it, r) => { it.y = cy(r); });
    s.queue = [{ t: 0 }, { t: 1 }, { t: 0 }];
    s.cur = s.queue.shift();
    if (!K.playing) { s.aim = 4; s.aimX = cx(4); }
  },

  tap(s, x) { if (!s.busy) aimAt(s, x); },
  drag(s, x) { if (!s.busy) aimAt(s, x); },
  release(s, x, y) { if (!s.busy && y > 90) { aimAt(s, x); drop(s); } },
  key(s, k) {
    if (s.busy) return;
    if (k === 'left') { s.aim = Math.max(0, s.aim - 1); K.sfx('tick'); }
    if (k === 'right') { s.aim = Math.min(COLS - 1, s.aim + 1); K.sfx('tick'); }
    if (k === 'space' || k === 'down') drop(s);
  },

  update(s, dt) {
    s.aimX = K.lerp(s.aimX, cx(s.aim), 1 - Math.pow(0.00002, dt));
    s.hintT += dt;
    s.lights = Math.max(0, s.lights - dt * 0.25);
    s.shakeT = Math.max(0, s.shakeT - dt);
    // ornaments falling into place
    for (let c = 0; c < COLS; c++) s.grid[c].forEach((it, r) => {
      const ty = cy(r);
      if (it.y < ty) {
        it.vy = (it.vy || 0) + 2600 * dt; it.y = Math.min(ty, it.y + it.vy * dt);
        if (it.y >= ty) { it.vy = 0; it.sq = 1; if (it.landing) { it.landing = false; landed(s, c, r); } }
      } else it.y = ty;
      it.sq = Math.max(0, (it.sq || 0) - dt * 5);
      if (it.pop < 1) it.pop = Math.min(1, it.pop + dt * 4);
    });
    for (const f of s.fx) f.t += dt;
    s.fx = s.fx.filter((f) => f.t < f.life);
  },

  draw(s) {
    drawScene(s);
    // ornaments on the branches
    for (let c = 0; c < COLS; c++) s.grid[c].forEach((it) => drawItem(it, cx(c) + (s.shakeT ? Math.sin(K.time * 50 + c) * 4 * s.shakeT : 0), it.y));
    for (const f of s.fx) drawFx(f);
    // the ornament in hand, and where it will land
    if (s.cur && !s.busy) {
      const col = s.grid[s.aim], full = col.length >= HEIGHTS[s.aim];
      const ly = cy(col.length);
      if (!full) {
        K.ctx.save(); K.ctx.setLineDash([6, 10]); K.line(s.aimX, HANG_Y + 30, s.aimX, ly - 26, 'rgba(255,255,255,.35)', 3); K.ctx.restore();
        drawItem({ ...s.cur, pop: 1 }, cx(s.aim), ly, 0.3);
        if (!s.cur.wild) for (const [nc, nr] of nbrs(s.aim, col.length)) { const o = at(s, nc, nr); if (o && !o.coal && !o.frozen && !o.wild && o.t === s.cur.t) K.glow(cx(nc), cy(nr), 46, 'rgba(255,240,160,.8)', 0.5 + 0.4 * Math.sin(K.time * 8)); }
      }
      K.line(s.aimX, 138, s.aimX, HANG_Y - 24, '#e8d9a8', 2);
      drawItem({ ...s.cur, pop: 1 }, s.aimX + (full ? Math.sin(K.time * 40) * 3 : 0), HANG_Y + Math.sin(K.time * 3) * 3);
    }
    drawHud(s);
    if (K.playing && s.drops === 0 && s.hintT > 1.2) {
      K.text('Drag to aim, let go to drop', K.W / 2, 330, { size: 24, color: '#fff', alpha: 0.7 + 0.3 * Math.sin(K.time * 5) });
      K.emoji('👆', cx(3) + 20 + Math.sin(K.time * 2) * 80, 390, 46);
    }
  },
});

// ── rules ─────────────────────────────────────────────
function aimAt(s, x) {
  const c = K.clamp(Math.floor((x - X0) / CELL), 0, COLS - 1);
  if (c !== s.aim) { s.aim = c; K.tone(500 + c * 60, 0.03, 'sine', 0.05); }
}
function drop(s) {
  if (s.busy || !s.cur) return;
  const c = s.aim, col = s.grid[c];
  if (col.length >= HEIGHTS[c]) { K.sfx('click'); K.shake(4); K.float('Branch full', cx(c), HANG_Y + 60, '#ffd0d0', 22); return; }
  const it = { ...s.cur, y: HANG_Y, vy: 300, pop: 1, landing: true };
  col.push(it);
  s.busy = true; s.drops++; s.hintT = 0; s.chain = 0;
  s.cur = null;
  K.sfx('whoosh');
}
function landed(s, c, r) {
  const it = s.grid[c][r];
  K.sfx('pop'); K.shake(2);
  K.burst(cx(c), cy(r) + 24, { n: 6, color: '#ffffff', speed: 120, angle: -Math.PI / 2, spread: 1.2, size: 4 });
  if (it.wild) {
    // tinsel takes on the best ornament it touches
    let best = -1;
    for (const [nc, nr] of nbrs(c, r)) { const o = s.grid[nc][nr]; if (o && !o.coal && !o.frozen && !o.wild && o.t > best) best = o.t; }
    it.wild = false; it.t = Math.max(0, best);
    K.sfx('sparkle'); K.burst(cx(c), cy(r), { n: 20, color: ['#ff4d6d', '#ffd23f', '#7dffb2', '#8fd3ff', '#c99bff'], speed: 220, shape: 'star' });
  }
  K.after(0.08, () => resolve(s, [[c, r]]));
}
function nbrs(c, r) {
  const out = [];
  if (r > 0) out.push([c, r - 1]);
  out.push([c, r + 1]);
  if (c > 0) out.push([c - 1, r]);
  if (c < COLS - 1) out.push([c + 1, r]);
  return out;
}
const at = (s, c, r) => (c >= 0 && c < COLS && r >= 0 ? s.grid[c][r] : null);
function group(s, c, r) {
  const it = at(s, c, r);
  if (!it || it.coal || it.frozen || it.wild || it.t >= 9) return [];
  const seen = new Set([c + ',' + r]), out = [[c, r]];
  for (let i = 0; i < out.length; i++) {
    for (const [nc, nr] of nbrs(out[i][0], out[i][1])) {
      const o = at(s, nc, nr), k = nc + ',' + nr;
      if (o && !seen.has(k) && !o.coal && !o.frozen && !o.wild && o.t === it.t) { seen.add(k); out.push([nc, nr]); }
    }
  }
  return out;
}
function resolve(s, cands) {
  // the first candidate that has a matching neighbour merges; the rest wait for the next pass
  for (const [c, r] of cands) {
    const g = group(s, c, r);
    if (g.length < 2) continue;
    s.chain++;
    const it = s.grid[c][r], t0 = it.t;
    const nt = Math.min(9, t0 + (g.length >= 3 ? 2 : 1));
    const touched = new Set();
    for (const [gc, gr] of g) {
      for (const [nc, nr] of nbrs(gc, gr)) touched.add(nc + ',' + nr);
      if (gc === c && gr === r) continue;
      s.fx.push({ kind: 'suck', t: 0, life: 0.2, tier: t0, x0: cx(gc), y0: cy(gr), x1: cx(c), y1: cy(r) });
      s.grid[gc][gr] = null;
    }
    // frost thaws and coal crumbles next to a merge
    for (const k of touched) {
      const [nc, nr] = k.split(',').map(Number), o = at(s, nc, nr);
      if (!o) continue;
      if (o.frozen) { o.frozen = false; K.burst(cx(nc), cy(nr), { n: 10, color: ['#dff4ff', '#9fd6ff', '#fff'], speed: 180, shape: 'rect', size: 5 }); K.sfx('sparkle'); }
      if (o.coal) { s.grid[nc][nr] = null; K.burst(cx(nc), cy(nr), { n: 14, color: ['#333', '#666', '#fff'], speed: 200 }); K.float('Poof!', cx(nc), cy(nr) - 20, '#ddd', 22); }
    }
    it.t = nt; it.pop = 0.4; it.sq = 1;
    const pts = Math.pow(2, nt + 1) * s.chain;
    K.addScore(pts, cx(c), cy(r) - 30, s.chain > 1 ? '#ffd27a' : '#ffffff');
    K.sfx('combo', nt * 2 + s.chain);
    K.burst(cx(c), cy(r), { n: 12 + nt * 2, color: [ORN[nt].col, ORN[nt].hi, '#ffffff'], speed: 200 + nt * 25, shape: nt >= 7 ? 'star' : 'circle', size: 6 });
    K.shake(3 + nt * 0.8 + s.chain); K.hitstop(0.03 + 0.01 * s.chain);
    if (s.chain >= 2) K.float('Chain x' + s.chain, cx(c), cy(r) - 70, '#ffd27a', 30);
    if (s.chain === 3) { s.queue.splice(1, 0, { t: 0, wild: true }); K.banner('Tinsel ball!', 'Chain x3 bonus: it matches anything'); }
    if (nt > s.best) newBest(s, nt);
    if (nt === 9) { star(s, c, r); return; }
    collapse(s);
    // look again around everything that moved
    K.after(0.24, () => resolve(s, allCells(s)));
    return;
  }
  finishTurn(s);
}
function allCells(s) {
  const out = [];
  for (let c = 0; c < COLS; c++) for (let r = 0; r < s.grid[c].length; r++) out.push([c, r]);
  // the most recently changed ornaments first: bigger ones near the bottom
  return out.sort((a, b) => s.grid[b[0]][b[1]].t - s.grid[a[0]][a[1]].t);
}
function collapse(s) {
  for (let c = 0; c < COLS; c++) s.grid[c] = s.grid[c].filter(Boolean);
}
function newBest(s, t) {
  s.best = t;
  if (t >= 2 && t < 9) K.float('New: ' + ORN[t].name + '!', K.W / 2, 230, ORN[t].hi, 26);
  if (t === 4 && K.level < 2) K.levelUp('Frosty ornaments appear');
  if (t === 6 && K.level < 3) K.levelUp('Watch out for naughty coal');
}
function star(s, c, r) {
  s.grid[c][r] = null;
  collapse(s);
  s.stars++;
  s.fx.push({ kind: 'star', t: 0, life: 1.1, x0: cx(c), y0: cy(r) });
  K.addScore(1000, TOP_STAR.x, TOP_STAR.y + 40, '#ffe08a');
  K.sfx('win'); K.flash('#fff6c8', 0.6); K.shake(18); K.confetti(140); K.slowmo(0.5, 0.4);
  K.after(1.1, () => {
    s.lights = 1; s.shakeT = 1.2;
    K.sfx('bell');
    K.levelUp(s.stars === 1 ? 'Star on top! Bigger ornaments now' : 'Another star! The frost thickens');
    // the shake knocks the smallest ornaments loose
    for (let cc = 0; cc < COLS; cc++) s.grid[cc] = s.grid[cc].filter((o, rr) => {
      if (!o.coal && !o.wild && o.t <= Math.min(2, s.stars)) { K.burst(cx(cc), cy(rr), { n: 6, color: [ORN[o.t].col, '#fff'], speed: 150 }); return false; }
      return true;
    });
    K.after(0.3, () => resolve(s, allCells(s)));
  });
}
function finishTurn(s) {
  // naughty coal drops in by itself from level 3
  if (K.level >= 3 && s.drops >= s.nextCoal) {
    s.nextCoal = s.drops + (K.level >= 5 ? 5 : K.level >= 4 ? 6 : 7);
    const open = HEIGHTS.map((h, c) => (s.grid[c].length < h ? c : -1)).filter((c) => c >= 0);
    if (open.length > 1) {
      const c = K.pick(open);
      s.grid[c].push({ t: -1, coal: true, y: HANG_Y - 60, vy: 200, pop: 1 });
      K.sfx('hit'); K.float('Naughty coal!', cx(c), HANG_Y + 40, '#bbb', 24);
    }
  }
  s.cur = s.queue.shift();
  s.queue.push(spawn(s));
  s.busy = false;
  if (HEIGHTS.every((h, c) => s.grid[c].length >= h)) { s.busy = true; K.shake(10); K.after(0.5, () => K.over()); }
}
function spawn(s) {
  const top = Math.min(5, Math.max(1, Math.floor(s.best / 2)) + (s.stars ? 1 : 0));
  const w = [10, 8, 5, 3, 2, 1].slice(0, top + 1);
  let k = Math.random() * w.reduce((a, b) => a + b, 0), t = 0;
  while (k > w[t]) { k -= w[t]; t++; }
  if (s.drops > 6 && K.chance(0.035)) return { t: 0, wild: true };
  const frozen = K.level >= 2 && K.chance(K.level >= 4 ? 0.16 + 0.03 * s.stars : 0.1);
  return { t, frozen };
}

// ── drawing ───────────────────────────────────────────
function drawScene(s) {
  K.backdrop(['#0a1236', '#1b2766', '#3a3f8c']);
  for (let i = 0; i < 40; i++) { const x = (i * 137.5) % 540, y = (i * 71.3) % 520; K.circle(x, y, 1 + (i % 3) * 0.6, 'rgba(255,255,255,' + (0.4 + 0.4 * Math.sin(K.time * 1.5 + i)) + ')'); }
  K.ground(BASE + 20, '#e9f2ff');
  const ctx = K.ctx;
  // the tree: stacked layers that follow the board's shape
  const lit = s.lights;
  ctx.save();
  if (s.shakeT) ctx.translate(Math.sin(K.time * 50) * 5 * s.shakeT, 0);
  K.rr(250, BASE - 12, 40, 46, 6, '#6e4426');
  // the silhouette hugs the slots: half-width at height y
  const env = (y) => Math.min(268, 44 + Math.max(0, y - 300) * 0.64);
  const tiers = 6;
  for (let i = 0; i < tiers; i++) {
    const k = i / (tiers - 1);
    const yTop = 236 + k * 520, yBot = yTop + 150 + k * 20;
    const half = env(yBot) + 18, topHalf = i === 0 ? 0 : env(yTop) * 0.45;
    ctx.beginPath(); ctx.moveTo(270 - topHalf, yTop); ctx.lineTo(270 + topHalf, yTop);
    ctx.quadraticCurveTo(270 + half * 0.7, yTop + (yBot - yTop) * 0.55, 270 + half, yBot);
    for (let j = 8; j >= -8; j--) ctx.lineTo(270 + (half * j) / 8, yBot + (j % 2 ? 10 : 0));
    ctx.quadraticCurveTo(270 - half * 0.7, yTop + (yBot - yTop) * 0.55, 270 - topHalf, yTop);
    ctx.closePath();
    ctx.fillStyle = K.grad(0, yTop, 0, yBot, ['#33935a', '#1f723e', '#155a32']); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3; ctx.stroke();
  }
  ctx.restore();
  // fairy lights twinkle along the branches (brighter after a star)
  for (let i = 0; i < 26; i++) {
    const k = (i * 0.618) % 1, row = Math.floor(i / 4);
    const y = BASE - 40 - row * 78, w = 60 + 170 * (1 - row / 7);
    const x = 270 + (k - 0.5) * 2 * w;
    const on = Math.sin(K.time * 2.5 + i * 1.7) > -0.3 || lit > 0.2;
    const col = ['#ff6b6b', '#ffd23f', '#7dd3ff', '#9dff8a'][i % 4];
    if (on) { K.glow(x, y, 16 + 20 * lit, col, 0.7); K.circle(x, y, 3, col); }
  }
  // hooks where ornaments can hang
  for (let c = 0; c < COLS; c++) for (let r = s.grid[c].length; r < HEIGHTS[c]; r++) {
    K.circle(cx(c), cy(r), 20, 'rgba(10,45,25,.28)', 'rgba(255,255,255,.14)', 1.5);
    K.circle(cx(c), cy(r) - 20, 3, 'rgba(232,196,106,.5)');
  }
  // the top: a star spot that fills with every Star made
  if (s.stars) {
    K.glow(TOP_STAR.x, TOP_STAR.y, 110, 'rgba(255,220,100,.7)', 0.7 + 0.3 * Math.sin(K.time * 3));
    drawOrn(9, TOP_STAR.x, TOP_STAR.y, 40);
    if (s.stars > 1) K.text('x' + s.stars, TOP_STAR.x + 44, TOP_STAR.y + 20, { size: 22, color: '#ffe08a' });
  } else {
    K.ctx.save(); K.ctx.globalAlpha = 0.35 + 0.15 * Math.sin(K.time * 2); K.star(TOP_STAR.x, TOP_STAR.y, 34, 5, 'rgba(255,255,255,.25)'); K.ctx.restore();
  }
  // presents at the foot
  K.emoji('🎁', 196, BASE + 34, 40); K.emoji('🎁', 352, BASE + 38, 34, 0.1); K.emoji('🧸', 400, BASE + 30, 34);
}
function drawItem(it, x, y, alpha) {
  const sq = it.sq || 0, p = it.pop == null ? 1 : it.pop;
  const k = K.ease.back(Math.min(1, p));
  const ctx = K.ctx;
  ctx.save(); ctx.translate(x, y);
  if (alpha != null) ctx.globalAlpha *= alpha;
  ctx.scale(k * (1 + sq * 0.18), k * (1 - sq * 0.16));
  if (it.coal) {
    K.circle(0, 2, 24, '#2b2b30'); K.circle(-8, -4, 8, '#45454d'); K.circle(7, 6, 5, '#3a3a42');
    K.circle(-7, -2, 2.5, '#fff'); K.circle(7, -2, 2.5, '#fff'); ctx.beginPath(); ctx.arc(0, 8, 6, Math.PI * 1.15, Math.PI * 1.85); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  } else if (it.wild) {
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + K.time * 2; K.line(0, 0, Math.cos(a) * 26, Math.sin(a) * 26, ['#ff4d6d', '#ffd23f', '#7dffb2', '#8fd3ff', '#c99bff'][i % 5], 5); }
    K.circle(0, 0, 12, '#fff');
    K.glow(0, 0, 40, 'rgba(255,255,255,.6)');
  } else {
    drawOrn(it.t, 0, 0, 18 + it.t * 1.6);
  }
  if (it.frozen) {
    K.rr(-28, -28, 56, 56, 12, 'rgba(200,235,255,.55)', '#ffffff', 2);
    K.line(-18, -10, -6, -22, 'rgba(255,255,255,.9)', 2); K.line(8, 20, 20, 8, 'rgba(255,255,255,.9)', 2);
  }
  ctx.restore();
}
// one ornament of tier t, radius r, centred at x, y
function drawOrn(t, x, y, r) {
  const O = ORN[t], ctx = K.ctx;
  ctx.save(); ctx.translate(x, y);
  if (t >= 7) K.glow(0, 0, r * 2.2, t === 9 ? 'rgba(255,220,100,.8)' : 'rgba(180,230,255,.6)', 0.6 + 0.3 * Math.sin(K.time * 4));
  const cap = () => { K.rr(-r * 0.28, -r - 7, r * 0.56, 9, 3, '#e8c46a', '#9a7a2a', 1.5); ctx.beginPath(); ctx.arc(0, -r - 10, 4, 0, 7); ctx.strokeStyle = '#e8c46a'; ctx.lineWidth = 2; ctx.stroke(); };
  const ball = () => {
    K.circle(0, 0, r, K.grad(-r, -r, r, r, [O.hi, O.col, shade(O.col)]));
    K.circle(0, 0, r, null, 'rgba(0,0,0,.25)', 2);
  };
  const shine = () => { ctx.save(); ctx.globalAlpha *= 0.7; ctx.beginPath(); ctx.ellipse(-r * 0.38, -r * 0.42, r * 0.22, r * 0.13, -0.6, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore(); };
  if (t === 1) {
    // a bell
    ctx.beginPath(); ctx.moveTo(-r * 0.25, -r * 0.95); ctx.quadraticCurveTo(-r * 0.75, -r * 0.8, -r * 0.8, r * 0.3); ctx.lineTo(-r * 1.02, r * 0.75); ctx.lineTo(r * 1.02, r * 0.75); ctx.lineTo(r * 0.8, r * 0.3); ctx.quadraticCurveTo(r * 0.75, -r * 0.8, r * 0.25, -r * 0.95); ctx.closePath();
    ctx.fillStyle = K.grad(-r, -r, r, r, [O.hi, O.col, '#b07a10']); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 2; ctx.stroke();
    K.circle(0, r * 0.85, r * 0.22, '#b07a10'); K.rr(-r * 0.9, r * 0.5, r * 1.8, r * 0.16, 3, 'rgba(255,255,255,.35)');
    K.circle(0, -r * 1.02, 4, '#c8283a'); shine();
  } else if (t === 6) {
    // a gingerbread heart with icing
    ctx.beginPath(); ctx.moveTo(0, r * 0.95); ctx.bezierCurveTo(-r * 1.4, r * 0.1, -r * 0.9, -r * 1.1, 0, -r * 0.45); ctx.bezierCurveTo(r * 0.9, -r * 1.1, r * 1.4, r * 0.1, 0, r * 0.95); ctx.closePath();
    ctx.fillStyle = K.grad(0, -r, 0, r, [O.hi, O.col, '#7a3f16']); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
    K.circle(-r * 0.3, -r * 0.1, 3.5, '#ff4d6d'); K.circle(r * 0.3, -r * 0.1, 3.5, '#3bb36b'); K.circle(0, r * 0.35, 3.5, '#fff');
    K.rr(-3, -r * 0.75 - 10, 6, 12, 3, '#c8283a');
  } else if (t === 7) {
    // an icicle drop
    ctx.beginPath(); ctx.moveTo(0, -r * 1.05); ctx.quadraticCurveTo(r * 0.95, r * 0.2, 0, r * 1.15); ctx.quadraticCurveTo(-r * 0.95, r * 0.2, 0, -r * 1.05); ctx.closePath();
    ctx.fillStyle = K.grad(-r, -r, r, r, ['#ffffff', O.col, '#3aa8e0']); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2; ctx.stroke();
    K.line(-r * 0.2, -r * 0.4, -r * 0.3, r * 0.5, 'rgba(255,255,255,.8)', 3); cap();
  } else if (t === 9) {
    K.star(0, 2, r * 1.25, 5, '#c9901a', 0); K.star(0, 0, r * 1.2, 5, K.grad(-r, -r, r, r, ['#fff6c0', '#ffd23f', '#e8a512']), 0);
    K.star(0, 0, r * 0.45, 5, 'rgba(255,255,255,.7)', K.time);
  } else {
    ball();
    if (t === 0) { K.circle(r * 0.35, r * 0.3, r * 0.14, 'rgba(255,255,255,.25)'); }
    if (t === 2) for (let i = 0; i < 6; i++) K.circle(Math.cos(i * 1.05) * r * 0.62, Math.sin(i * 1.05) * r * 0.2, 2.6, '#ffffff');
    if (t === 2) K.rr(-r, -r * 0.08, r * 2, r * 0.16, 2, 'rgba(255,255,255,.3)');
    if (t === 3) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4; for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.moveTo(-Math.cos(a) * r * 0.55, -Math.sin(a) * r * 0.55); ctx.lineTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); ctx.stroke(); } }
    if (t === 4) { ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, 7); ctx.clip(); for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * r * 0.6 - r, -r); ctx.lineTo(i * r * 0.6 - r + r * 0.25, -r); ctx.lineTo(i * r * 0.6 + r + r * 0.25, r); ctx.lineTo(i * r * 0.6 + r, r); ctx.closePath(); ctx.fillStyle = '#e0283c'; ctx.fill(); } ctx.restore(); K.circle(0, 0, r, null, 'rgba(0,0,0,.25)', 2); }
    if (t === 5) { ctx.beginPath(); for (let i = 0; i <= 8; i++) ctx.lineTo(-r + (i * r) / 4, (i % 2 ? -1 : 1) * r * 0.16); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.stroke(); for (let i = 0; i < 4; i++) { const a = K.time * 2 + i * 1.6; K.star(Math.cos(a) * r * 0.55, Math.sin(a * 1.3) * r * 0.55, 3, 4, '#fff'); } }
    if (t === 8) { K.rr(-r, -r * 0.12, r * 2, r * 0.24, 3, '#e8c46a'); for (let i = -2; i <= 2; i++) K.circle(i * r * 0.38, 0, 3, ['#ff4d6d', '#7dd3ff', '#9dff8a'][(i + 3) % 3]); K.star(r * 0.35, -r * 0.5, 4, 4, '#fff', K.time * 3); }
    shine(); cap();
  }
  ctx.restore();
}
function shade(hex) {
  const n = parseInt(hex.slice(1), 16), f = 0.62;
  return 'rgb(' + Math.round((n >> 16) * f) + ',' + Math.round(((n >> 8) & 255) * f) + ',' + Math.round((n & 255) * f) + ')';
}
function drawFx(f) {
  const k = Math.min(1, f.t / f.life);
  if (f.kind === 'suck') drawOrn(f.tier, K.lerp(f.x0, f.x1, K.ease.in(k)), K.lerp(f.y0, f.y1, K.ease.in(k)), (18 + f.tier * 1.6) * (1 - k * 0.6));
  if (f.kind === 'star') {
    const e = K.ease.inOut(k);
    const x = K.lerp(f.x0, TOP_STAR.x, e), y = K.lerp(f.y0, TOP_STAR.y, e) - Math.sin(k * Math.PI) * 120;
    K.glow(x, y, 120, 'rgba(255,230,120,.9)');
    drawOrn(9, x, y, 34 + Math.sin(k * Math.PI) * 26);
    if (Math.random() < 0.6) K.burst(x, y, { n: 2, color: ['#ffd23f', '#fff'], speed: 80, shape: 'star', size: 6 });
  }
}
function drawHud(s) {
  K.text('Next', 448, 84, { size: 15, color: 'rgba(255,255,255,.7)', shadow: false });
  K.rr(408, 94, 82, 58, 16, 'rgba(10,20,50,.45)', 'rgba(255,255,255,.18)', 2);
  if (s.queue[0]) drawItem({ ...s.queue[0], pop: 1 }, 449, 124, 1);
  // the ladder of ornaments, so you can see what comes next
  const x0 = 26, y0 = 86;
  K.text('Level ' + K.level, x0, y0, { size: 20, color: '#ffe6a8', align: 'left' });
  for (let t = 0; t <= 9; t++) {
    const x = x0 + 10 + t * 30, y = y0 + 30, got = t <= s.best;
    K.ctx.save(); K.ctx.globalAlpha = got ? 1 : 0.25;
    drawOrn(t, x, y, 9);
    K.ctx.restore();
  }
}

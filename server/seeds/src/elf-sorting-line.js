// TITLE: Elf Sorting Line
// The Toy-o-matic spits toys onto a branching conveyor. Flip the switches so each toy rides into the sleigh with its
// picture on it. Broken toys must be tapped to scrap them before they ship. A full sleigh flies off for a bonus.
// The factory grows from 2 to 4 sleighs, belts speed up, rush orders double the pace and the elves swap sleighs around.
const KINDS = [
  { e: '🧸', c: '#c98a4b' },
  { e: '🚂', c: '#e0304d' },
  { e: '🤖', c: '#7fa6c9' },
  { e: '🪀', c: '#3fae62' },
  { e: '🥁', c: '#e0a030' },
  { e: '🪁', c: '#8a6ad8' },
  { e: '🎺', c: '#f0c040' },
];
const SL = { AY: 340, BY: 545, BIN: 790, FEED: 222, CAP: 6, FLOOR: 905 };
const BIN_X = { 2: [135, 405], 3: [70, 200, 405], 4: [70, 200, 340, 470] };
const SLEIGH_COL = ['#d23a48', '#2f8f5b', '#3b6fd0', '#b8862b'];

K.game({
  title: 'Elf Sorting Line',
  icon: '🏭',
  view: 'portrait',
  lives: 3,
  scoreIcon: '🎁',
  music: 'jolly',
  snow: false,
  loseText: 'The sleighs got muddled!',
  how: 'Flip the switches so every toy rides into the sleigh with its picture. Tap a switch (or Space, ←, →). Tap broken toys 💥 (or ↓) to scrap them!',

  init(s) {
    s.title = K.phase === 'title';
    s.toys = [];
    s.fx = [];
    s.sorted = 0;
    s.nextLv = 6;
    s.broken = false;
    s.twists = false;
    s.upgrade = 0;
    s.spawn = 1.2;
    s.phase = 0;
    s.speed = 105;
    s.rush = 0; s.rushIn = 22;
    s.mixIn = 16; s.mix = null;
    s.gear = 0;
    s.id = 0;
    s.kinds = K.shuffle([0, 1, 2, 3, 4, 5, 6]);
    s.bins = [];
    buildNet(s, s.title ? 4 : 2);
    s.queue = [newToy(s), newToy(s)];
    if (s.title) {
      // a busy line for the scene behind the title
      s.sw[0].dir = 1; s.sw[1].dir = 0; s.sw[2].dir = 1;
      const spots = [[s.feed, 60], [s.sw[0].outs[0], 90], [s.sw[0].outs[1], 260], [s.sw[1].outs[1], 200], [s.sw[2].outs[0], 120]];
      for (const [e, d] of spots) { const t = spawnToy(s, newToy(s), e, d); t.sc = 1; }
      s.toys[3].broken = true;
      s.bins.forEach((b, i) => (b.count = [2, 4, 1, 5][i]));
    }
  },

  tap(s, x, y) {
    // a broken toy under the finger gets scrapped; otherwise the nearest switch flips
    let best = null, bd = 50;
    for (const t of s.toys) if (t.broken && !t.gone) { const d = Math.hypot(t.x - x, t.y - y); if (d < bd) { bd = d; best = t; } }
    if (best) return scrap(s, best);
    const sw = nearestSwitch(s, x, y, 230);
    if (sw) flip(s, sw);
  },
  swipe(s, dir) {
    if (dir !== 'left' && dir !== 'right') return;
    const sw = nearestSwitch(s, K.ptr.sx, K.ptr.sy, 230);
    if (sw && sw.dir !== (dir === 'left' ? 0 : 1)) flip(s, sw);
  },
  key(s, k) {
    const [a, b, c] = s.sw;
    if (k === 'space' || k === 'up' || k === 'w') flip(s, a);
    else if (k === 'left') { if (b) flip(s, b); else if (a.dir !== 0) flip(s, a); }
    else if (k === 'right') { if (c) flip(s, c); else if (a.dir !== 1) flip(s, a); }
    else if (k === 'down' || k === 'x') {
      let best = null;
      for (const t of s.toys) if (t.broken && !t.gone && (!best || t.trav > best.trav)) best = t;
      if (best) scrap(s, best); else K.sfx('click');
    }
  },

  update(s, dt) {
    s.rush = Math.max(0, s.rush - dt);
    s.speed = (K.ramp(115, 180, 240) + (K.level - 1) * 4) * (s.rush ? 1.2 : 1);
    s.phase += s.speed * dt;
    s.gear += dt * (s.rush ? 9 : 3);

    // spawn from the machine (paused while the factory is being upgraded)
    s.spawn -= dt;
    if (s.upgrade) {
      if (!s.toys.length && !s.fx.some((f) => f.kind === 'reject')) doUpgrade(s);
    } else if (s.spawn <= 0) {
      s.spawn = K.ramp(2.2, 1.0, 240) * (1 + (s.nb - 2) * 0.06) * (s.rush ? 0.55 : 1);
      const t = spawnToy(s, s.queue.shift(), s.feed, 0);
      K.tween(t, { sc: 1 }, 0.35, 'back');
      s.queue.push(newToy(s));
      K.tone(330, 0.06, 'square', 0.06, 520);
      K.burst(270, SL.FEED - 6, { n: 5, color: ['#ffffff', '#ffe08a'], speed: 90, life: 0.4, gravity: 0 });
    }

    // ride the belts
    for (const t of s.toys) {
      if (t.gone) continue;
      t.d += s.speed * dt; t.trav += s.speed * dt;
      while (!t.gone && t.d >= t.e.len) {
        t.d -= t.e.len;
        const to = t.e.to;
        if (to.sw) { t.e = to.sw.outs[to.sw.dir]; to.sw.kick = 1; K.sfx('tick'); }
        else { deliver(s, t, to.bin); t.gone = true; }
      }
      if (!t.gone) edgePos(t.e, t.d, t);
      if (t.broken && Math.random() < dt * 3 && s.fx.length < 40) s.fx.push({ kind: 'smoke', x: t.x + K.rand(-10, 10), y: t.y - 20, life: 0, r: K.rand(6, 10) });
    }
    if (s.toys.some((t) => t.gone)) s.toys = s.toys.filter((t) => !t.gone);

    // little effects (smoke, rejected toys, departing sleighs)
    for (const f of s.fx) {
      f.life += dt;
      if (f.kind === 'smoke') { f.y -= 30 * dt; f.r += 8 * dt; }
      else if (f.kind === 'reject') { f.vy += 1400 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt; }
      else if (f.kind === 'sleigh') { f.x += 260 * dt * (1 + f.life); f.y -= 240 * dt * (1 + f.life * 1.5); }
    }
    if (s.fx.length) s.fx = s.fx.filter((f) => f.life < (f.kind === 'smoke' ? 1 : 2.2));
    for (const sw of s.sw) {
      const tgt = sw.dir ? 0 : Math.PI;
      sw.ang = K.lerp(sw.ang, tgt, 1 - Math.pow(0.0001, dt));
      sw.kick = Math.max(0, sw.kick - dt * 4);
    }
    for (const b of s.bins) { b.bounce = Math.max(0, b.bounce - dt * 3); }

    // twists: rush orders and sleigh swaps
    if (s.twists && !s.upgrade) {
      s.rushIn -= dt;
      if (s.rushIn <= 0) {
        s.rushIn = K.rand(26, 36);
        s.rush = 8;
        announce(s, () => K.banner('RUSH ORDER!', 'Double points, double speed'));
        K.sfx('power'); K.flash('#ff5a5a', 0.25); K.shake(6);
      }
      s.mixIn -= dt;
      if (s.mix) {
        s.mix.t -= dt;
        if (s.mix.t <= 0) swapBins(s, s.mix.a, s.mix.b), (s.mix = null);
      } else if (s.mixIn <= 0) {
        s.mixIn = K.rand(15, 24);
        const i = K.randi(0, s.bins.length - 2);
        s.mix = { a: s.bins[i], b: s.bins[i + 1 + K.randi(0, s.bins.length - 2 - i)], t: 1.3 };
        K.sfx('bell');
      }
    }
  },

  draw(s, ctx) {
    drawFactory(s, ctx);
    const ph = K.playing || K.phase === 'ending' ? s.phase : K.time * 110;
    // belts: inactive branches first, then the live route on top
    for (const e of s.edges) if (!isLive(e)) drawBelt(ctx, e, ph, false);
    for (const e of s.edges) if (isLive(e)) drawBelt(ctx, e, ph, true);
    for (const sw of s.sw) drawSwitch(s, sw, ctx);
    for (const b of s.bins) drawSleigh(s, b, ctx);
    drawMachine(s, ctx);
    for (const f of s.fx) {
      if (f.kind === 'smoke') K.circle(f.x, f.y, f.r, 'rgba(70,70,80,' + (0.45 * (1 - f.life)).toFixed(3) + ')');
      else if (f.kind === 'reject') drawToy({ k: f.k, broken: f.broken, x: f.x, y: f.y, sc: 1, id: 0 }, f.rot);
      else if (f.kind === 'sleigh') { K.emoji('🛷', f.x, f.y, 70, -0.3, 1 - f.life / 2.2); K.emoji('🦌', f.x + 60, f.y - 30, 40, -0.3, 1 - f.life / 2.2, true); }
    }
    for (const t of s.toys) drawToy(t, Math.sin(K.time * 8 + t.id) * 0.08);
    if (s.title) return;
    if (K.combo >= 3) {
      const m = mult(s);
      K.text('Combo ' + K.combo + (m > 1 ? '  ×' + m : ''), K.W / 2, 262, { size: 22, color: s.rush ? '#ffb3b3' : '#ffe08a', stroke: 'rgba(0,0,0,.5)', strokeWidth: 5 });
    }
    if (s.upgrade) K.text('Clearing the belts for an upgrade…', K.W / 2, 450, { size: 20, color: '#fff', stroke: 'rgba(0,0,0,.5)', strokeWidth: 5 });
  },
});

// ── the conveyor network ────────────────────────────────
function mkEdge(pts, to) {
  const e = { pts, to, segs: [], len: 0 };
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const l = Math.hypot(x1 - x0, y1 - y0);
    e.segs.push({ x0, y0, dx: (x1 - x0) / l, dy: (y1 - y0) / l, l, at: e.len });
    e.len += l;
  }
  return e;
}
function edgePos(e, d, out) {
  for (const sg of e.segs) {
    if (d <= sg.at + sg.l) { const u = d - sg.at; out.x = sg.x0 + sg.dx * u; out.y = sg.y0 + sg.dy * u; return; }
  }
  const sg = e.segs[e.segs.length - 1];
  out.x = sg.x0 + sg.dx * sg.l; out.y = sg.y0 + sg.dy * sg.l;
}

function buildNet(s, n) {
  const old = s.bins.map((b) => b.kind), oc = s.bins.map((b) => b.count);
  let kinds, counts = [0, 0, 0, 0];
  if (!old.length) kinds = s.kinds.slice(0, n);
  else {
    const fresh = s.kinds.find((k) => old.indexOf(k) < 0);
    kinds = n === 3 ? [old[0], fresh, old[1]] : [old[0], old[1], fresh, old[2]];
    counts = n === 3 ? [oc[0], 0, oc[1]] : [oc[0], oc[1], 0, oc[2]];
  }
  s.nb = n;
  const xs = BIN_X[n];
  s.bins = xs.map((x, i) => ({ x, i, kind: kinds[i], count: counts[i], bounce: 0, ox: 0, pop: 1, col: SLEIGH_COL[i] }));
  const bin = (i) => ({ bin: s.bins[i] });
  const swA = { x: 270, y: SL.AY, dir: 0, ang: Math.PI, kick: 0, keyl: '␣' };
  s.sw = [swA];
  s.edges = [];
  const add = (pts, to, from, side) => { const e = mkEdge(pts, to); e.from = from; e.side = side; s.edges.push(e); return e; };
  s.feed = add([[270, SL.FEED], [270, SL.AY]], { sw: swA }, null, 0);
  let swB = null, swC = null;
  if (n >= 3) { swB = { x: 135, y: SL.BY, dir: 0, ang: Math.PI, kick: 0, keyl: '←' }; s.sw.push(swB); }
  if (n >= 4) { swC = { x: 405, y: SL.BY, dir: 1, ang: 0, kick: 0, keyl: '→' }; s.sw.push(swC); }
  swA.outs = [
    add(swB ? [[270, SL.AY], [135, SL.AY], [135, SL.BY]] : [[270, SL.AY], [135, SL.AY], [135, SL.BIN]], swB ? { sw: swB } : bin(0), swA, 0),
    add(swC ? [[270, SL.AY], [405, SL.AY], [405, SL.BY]] : [[270, SL.AY], [405, SL.AY], [405, SL.BIN]], swC ? { sw: swC } : bin(n - 1), swA, 1),
  ];
  if (swB) swB.outs = [add([[135, SL.BY], [70, SL.BY], [70, SL.BIN]], bin(0), swB, 0), add([[135, SL.BY], [200, SL.BY], [200, SL.BIN]], bin(1), swB, 1)];
  if (swC) swC.outs = [add([[405, SL.BY], [340, SL.BY], [340, SL.BIN]], bin(2), swC, 0), add([[405, SL.BY], [470, SL.BY], [470, SL.BIN]], bin(3), swC, 1)];
  if (!swB) swA.keyl = '␣ ← →';
}
function isLive(e) { return !e.from || e.from.dir === e.side; }

function nearestSwitch(s, x, y, r) {
  let best = null, bd = r;
  for (const sw of s.sw) { const d = Math.hypot(sw.x - x, sw.y - y); if (d < bd) { bd = d; best = sw; } }
  return best;
}
function flip(s, sw) {
  sw.dir = 1 - sw.dir;
  sw.kick = 1;
  K.sfx('click');
  K.tone(sw.dir ? 700 : 560, 0.05, 'square', 0.07);
}

// ── toys ────────────────────────────────────────────────
function newToy(s) {
  const broken = s.broken && K.chance(K.ramp(0.12, 0.24, 300));
  const kinds = s.bins.map((b) => b.kind);
  return { k: K.pick(kinds), broken, gold: !broken && K.chance(0.05) };
}
function spawnToy(s, q, e, d) {
  if (s.bins.every((b) => b.kind !== q.k)) q.k = K.pick(s.bins).kind;
  const t = { k: q.k, broken: q.broken, gold: q.gold, e, d, trav: d, x: 0, y: 0, sc: 0, id: s.id++ };
  edgePos(e, d, t);
  s.toys.push(t);
  return t;
}
function mult(s) { return Math.min(5, 1 + Math.floor(K.combo / 5)) * (s.rush ? 2 : 1); }

function deliver(s, t, bin) {
  const x = bin.x, y = SL.BIN;
  if (t.broken || t.k !== bin.kind) {
    K.combo = 0;
    K.float(t.broken ? 'Broken toy shipped!' : 'Wrong sleigh!', x, y - 50, '#ff9b9b', 26);
    s.fx.push({ kind: 'reject', k: t.k, broken: t.broken, x, y, vx: x < 270 ? 160 : -160, vy: -620, rot: 0, vr: K.rand(-9, 9), life: 0 });
    bin.bounce = 0.6;
    K.hurt(x, y);
    return;
  }
  K.combo++;
  const pts = 10 * mult(s) * (t.gold ? 5 : 1);
  K.addScore(pts, x, y - 40, t.gold ? '#ffd27a' : '#ffffff');
  K.sfx('combo', K.combo);
  if (t.gold) { K.sfx('sparkle'); K.float('Golden toy!', x, y - 80, '#ffd27a', 24); }
  K.burst(x, y + 20, { n: t.gold ? 22 : 12, color: [KINDS[t.k].c, '#ffffff', '#ffe08a'], speed: 220, angle: -Math.PI / 2, spread: 1, shape: 'star' });
  if (K.combo > 0 && K.combo % 10 === 0) { K.float(K.combo + ' in a row!', K.W / 2, 300, '#ffe08a', 34); K.sfx('sparkle'); }
  bin.count++;
  bin.bounce = 1;
  s.sorted++;
  if (bin.count >= SL.CAP) depart(s, bin);
  if (s.sorted >= s.nextLv && !s.upgrade) nextLevel(s);
}

function scrap(s, t) {
  t.gone = true;
  s.toys = s.toys.filter((q) => q !== t);
  K.addScore(5, t.x, t.y - 30, '#cfe0ef');
  K.sfx('pop');
  K.tone(180, 0.15, 'sawtooth', 0.08, 60);
  K.hitstop(0.03);
  K.burst(t.x, t.y, { n: 6, emoji: ['🔩', '⚙️'], speed: 260, size: 6 });
  K.burst(t.x, t.y, { n: 10, color: ['#555', '#888', '#ffd27a'], speed: 200 });
}

function depart(s, bin) {
  const bonus = 20 * s.nb * (s.rush ? 2 : 1);
  K.addScore(bonus, bin.x, SL.BIN - 90, '#7dffb2');
  K.float('Sleigh full!', bin.x, SL.BIN - 130, '#7dffb2', 26);
  K.sfx('bell');
  K.burst(bin.x, SL.BIN + 40, { n: 26, color: ['#ffd27a', '#7dffb2', '#ffffff'], speed: 300, shape: 'star' });
  s.fx.push({ kind: 'sleigh', x: bin.x, y: SL.BIN + 40, life: 0 });
  bin.count = 0;
  bin.pop = 0;
  K.tween(bin, { pop: 1 }, 0.5, 'back');
  if (K.lives < 3) { K.lives++; K.float('❤️ +1', bin.x, SL.BIN - 170, '#ff9bb0', 26); }
  // later on, a fresh sleigh may want a different toy (only if none of the old kind is still riding)
  if (s.twists && K.chance(0.45)) {
    const busy = s.toys.some((t) => t.k === bin.kind) || s.queue.some((q) => q.k === bin.kind);
    const fresh = s.kinds.filter((k) => s.bins.every((b) => b.kind !== k));
    if (!busy && fresh.length) { bin.kind = K.pick(fresh); K.float('New order: ' + KINDS[bin.kind].e, bin.x, SL.BIN - 60, '#fff', 24); }
  }
}

function swapBins(s, a, b) {
  const k = a.kind; a.kind = b.kind; b.kind = k;
  a.ox = b.x - a.x; b.ox = a.x - b.x;
  K.tween(a, { ox: 0 }, 0.5, 'inOut'); K.tween(b, { ox: 0 }, 0.5, 'inOut');
  const c = a.count; a.count = b.count; b.count = c;
  K.sfx('whoosh');
  K.float('Sleigh swap!', (a.x + b.x) / 2, SL.BIN - 70, '#ffe08a', 28);
}

function nextLevel(s) {
  const lv = K.level + 1;
  if (lv === 3 || lv === 4) { s.upgrade = lv === 3 ? 3 : 4; s.nextLv = Infinity; return; }
  s.nextLv = s.sorted + (lv < 5 ? 12 : 22);
  if (lv === 2) { s.broken = true; announce(s, () => K.levelUp('Broken toys! Tap 💥 to scrap them')); }
  else if (lv === 5) { s.twists = true; s.rushIn = 6; announce(s, () => K.levelUp('Rush orders and sleigh swaps!')); }
  else announce(s, () => K.levelUp('The belts speed up!'));
}
function doUpgrade(s) {
  const n = s.upgrade;
  s.upgrade = 0;
  s.nextLv = s.sorted + (n === 3 ? 14 : 16);
  const keep = s.sw.map((w) => w.dir);
  buildNet(s, n);
  s.sw[0].dir = keep[0]; s.sw[0].ang = keep[0] ? 0 : Math.PI;
  s.queue = [newToy(s), newToy(s)];
  s.spawn = 1.6;
  for (const b of s.bins) { b.pop = 0; K.tween(b, { pop: 1 }, 0.6, 'elastic'); }
  announce(s, () => K.levelUp('Factory upgrade: ' + n + ' sleighs!'));
  K.shake(8);
  K.burst(K.W / 2, SL.BY, { n: 30, color: ['#ffd27a', '#ffffff', '#8fd3ff'], speed: 380, shape: 'star' });
}

// the kit's banners share one spot on screen, so space them out
function announce(s, fn) {
  const now = K.runTime, at = Math.max(now, s.bannerFree || 0);
  s.bannerFree = at + 1.6;
  if (at <= now) fn(); else K.after(at - now, fn);
}

// ── drawing ─────────────────────────────────────────────
function drawFactory(s, ctx) {
  K.backdrop(['#3a1b2a', '#55243a', '#6e3140']);
  // wooden wall boards
  ctx.fillStyle = 'rgba(0,0,0,.12)';
  for (let x = Math.floor(K.left / 60) * 60; x < K.right; x += 60) ctx.fillRect(x, K.top, 3, SL.FLOOR - K.top);
  // frosty windows with a night sky
  for (const wx of [70, 470]) {
    K.rr(wx - 46, 236, 92, 92, 46, '#0f1a44', '#c9963a', 6);
    K.circle(wx + 14, 268, 10, '#fff3d2');
    K.circle(wx - 18, 290, 2, '#fff'); K.circle(wx - 6, 256, 1.6, '#fff'); K.circle(wx + 22, 300, 1.8, '#fff');
    K.line(wx - 46, 282, wx + 46, 282, '#c9963a', 4); K.line(wx, 236, wx, 328, '#c9963a', 4);
  }
  // bunting
  ctx.beginPath(); ctx.moveTo(K.left, 66);
  for (let x = K.left; x <= K.right; x += 30) ctx.lineTo(x, 66 + Math.sin(x * 0.02) * 8);
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2; ctx.stroke();
  for (let x = K.left + 10, i = 0; x <= K.right; x += 30, i++) {
    const y = 66 + Math.sin(x * 0.02) * 8;
    ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y); ctx.lineTo(x, y + 18); ctx.closePath();
    ctx.fillStyle = ['#e0304d', '#ffd27a', '#3fae62', '#ffffff'][i % 4]; ctx.fill();
  }
  // floor
  ctx.fillStyle = K.grad(0, SL.FLOOR, 0, K.bottom, ['#5a3a2a', '#3a2418']);
  ctx.fillRect(K.left, SL.FLOOR, K.right - K.left, K.bottom - SL.FLOOR + 2);
  K.line(K.left, SL.FLOOR, K.right, SL.FLOOR, '#8a5a3a', 4);
  if (s.rush) K.glow(K.W / 2, 140, 300, 'rgba(255,60,60,.5)', 0.4 + 0.3 * Math.sin(K.time * 12));
}

function drawBelt(ctx, e, ph, live) {
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [x, y] of e.pts) ctx.lineTo(x, y);
  ctx.strokeStyle = live ? '#262a40' : '#2a2330'; ctx.lineWidth = 42; ctx.stroke();
  ctx.strokeStyle = live ? '#4f5883' : '#3d3546'; ctx.lineWidth = 32; ctx.stroke();
  ctx.setLineDash([5, 13]);
  ctx.lineDashOffset = -ph;
  ctx.strokeStyle = live ? 'rgba(255,230,150,.35)' : 'rgba(255,255,255,.08)'; ctx.lineWidth = 30; ctx.stroke();
  ctx.restore();
  if (live && e.from) {
    // little chevrons show the way a toy will go
    const p = {};
    for (let d = 30; d < e.len - 20; d += 70) {
      edgePos(e, (d + ph * 0.5) % e.len, p);
      K.circle(p.x, p.y, 3, 'rgba(255,230,150,.5)');
    }
  }
}

function drawSwitch(s, sw, ctx) {
  const k = sw.kick;
  K.circle(sw.x, sw.y + 4, 34 + k * 4, 'rgba(0,0,0,.35)');
  ctx.fillStyle = K.grad(sw.x, sw.y - 32, sw.x, sw.y + 32, ['#ffe7a0', '#d08a20']);
  K.circle(sw.x, sw.y, 31 + k * 4, null, '#7a4a10', 3);
  ctx.beginPath(); ctx.arc(sw.x, sw.y, 29 + k * 4, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(sw.x, sw.y); ctx.rotate(sw.ang);
  ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(2, -16); ctx.lineTo(2, -7); ctx.lineTo(-18, -7); ctx.lineTo(-18, 7); ctx.lineTo(2, 7); ctx.lineTo(2, 16); ctx.closePath();
  ctx.fillStyle = '#e0304d'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
  if (s.title || K.runTime < 20 || K.level <= 1) K.text(sw.keyl, sw.x, sw.y + 52, { size: 15, color: 'rgba(255,255,255,.75)', shadow: false });
}

function drawSleigh(s, b, ctx) {
  const x = b.x + b.ox, y = SL.BIN;
  const warn = s.mix && (s.mix.a === b || s.mix.b === b);
  const wob = warn ? Math.sin(K.time * 40) * 3 : 0;
  const sq = 1 + b.bounce * 0.12;
  ctx.save();
  ctx.translate(x + wob, y + 90);
  ctx.scale(b.pop * sq, b.pop / sq);
  // runners
  ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-46, 0); ctx.lineTo(40, 0); ctx.quadraticCurveTo(58, 0, 56, -16); ctx.stroke();
  K.line(-30, 0, -30, -12, '#ffd27a', 4); K.line(28, 0, 28, -12, '#ffd27a', 4);
  // body
  K.rr(-52, -82, 104, 72, 16, b.col, 'rgba(0,0,0,.35)', 3);
  K.rr(-52, -82, 104, 12, 6, 'rgba(255,255,255,.25)');
  // toys peeking out of the top
  for (let i = 0; i < Math.min(3, b.count); i++) K.emoji(KINDS[b.kind].e, -26 + i * 26, -88 - (i % 2) * 6, 28, (i - 1) * 0.3);
  // label plate
  K.circle(0, -44, 26, '#fff8ea', 'rgba(0,0,0,.25)', 2);
  K.emoji(KINDS[b.kind].e, 0, -44, 36);
  // fill pips
  for (let i = 0; i < SL.CAP; i++) K.circle(-35 + i * 14, -18, 4.5, i < b.count ? '#ffe08a' : 'rgba(0,0,0,.35)');
  ctx.restore();
  if (warn) K.text('!', x, y - 30 + wob, { size: 34, color: '#ffe08a', stroke: '#7a3b12' });
}

function drawToy(t, rot) {
  const sc = t.sc == null ? 1 : t.sc;
  if (sc <= 0.01) return;
  const size = 50 * sc;
  if (t.broken) {
    K.circle(t.x, t.y, 28 * sc, 'rgba(30,30,40,.55)');
    K.emoji(KINDS[t.k].e, t.x, t.y, size, rot + 0.35, 0.75);
    const c = K.ctx;
    c.strokeStyle = '#111'; c.lineWidth = 3; c.beginPath();
    c.moveTo(t.x - 14 * sc, t.y - 18 * sc); c.lineTo(t.x - 2 * sc, t.y - 4 * sc); c.lineTo(t.x - 10 * sc, t.y + 4 * sc); c.lineTo(t.x + 4 * sc, t.y + 18 * sc);
    c.stroke();
    K.emoji('💥', t.x + 18 * sc, t.y - 18 * sc, 22 * sc * (0.9 + 0.2 * Math.sin(K.time * 20 + t.id)));
    return;
  }
  if (t.gold) K.glow(t.x, t.y, 44 * sc, 'rgba(255,215,90,.8)', 0.6 + 0.4 * Math.sin(K.time * 8));
  K.emoji(KINDS[t.k].e, t.x, t.y, size, rot);
  if (t.gold) K.emoji('✨', t.x + 18, t.y - 18, 18);
}

function drawMachine(s, ctx) {
  const x = 270, y = 140;
  // pipes
  K.rr(K.left, 120, x - 120 - K.left, 18, 6, '#6b6f86');
  K.rr(x + 120, 150, K.right - x - 120, 18, 6, '#6b6f86');
  // gears
  K.star(x - 118, 96, 30, 8, '#9a9fb8', s.gear || K.time);
  K.circle(x - 118, 96, 10, '#6b6f86');
  K.star(x + 120, 104, 24, 8, '#9a9fb8', -(s.gear || K.time) * 1.3);
  K.circle(x + 120, 104, 8, '#6b6f86');
  // body
  K.rr(x - 110, y - 64, 220, 132, 22, '#b3343f', '#ffd27a', 4);
  K.rr(x - 110, y - 64, 220, 22, 11, 'rgba(255,255,255,.2)');
  K.text('TOY-O-MATIC', x, y - 44, { size: 17, color: '#ffe8b0', shadow: false, weight: 900 });
  // next-toy windows
  K.rr(x - 92, y - 24, 104, 66, 12, '#1b1d33', '#ffd27a', 3);
  K.text('NEXT', x - 40, y - 12, { size: 11, color: '#ffd27a', shadow: false });
  if (s.queue) s.queue.forEach((q, i) => {
    const qx = x - 64 + i * 50, qy = y + 14, sz = i ? 28 : 38;
    if (q.broken) K.emoji('💥', qx, qy, sz * 0.8);
    else K.emoji(KINDS[q.k].e, qx, qy, sz, 0, i ? 0.6 : 1);
  });
  // lights
  for (let i = 0; i < 3; i++) {
    const on = s.rush ? Math.sin(K.time * 16 + i * 2) > 0 : Math.sin(K.time * 3 + i * 2) > 0.2;
    const col = s.rush ? '#ff4040' : ['#7dffb2', '#ffd27a', '#8fd3ff'][i];
    K.circle(x + 44 + i * 0, y - 10 + i * 22, 8, on ? col : 'rgba(0,0,0,.35)');
    if (on) K.glow(x + 44, y - 10 + i * 22, 22, col, 0.6);
  }
  if (s.rush) K.text('RUSH ' + Math.ceil(s.rush), x + 168, y + 70, { size: 16, color: '#fff', stroke: '#a01010', strokeWidth: 4 });
  else K.emoji('🎄', x + 84, y + 12, 34);
  // chute
  K.rr(x - 26, y + 66, 52, 18, 6, '#7a1f28');
  K.emoji('🧝', x - 150, y + 58, 48, Math.sin(K.time * 3) * 0.1);
}

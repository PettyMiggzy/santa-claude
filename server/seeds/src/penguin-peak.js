// TITLE: Penguin Peak
// A penguin bounces up an endless icy peak ahead of a rising, freezing fog. Steer left and right (the screen wraps),
// chain ever-higher bounces for a climb streak, grab fish to fill the Rocket Flippers meter, sip cocoa to push the fog back.
// Ledges: plain ice, slushy ones that crumble, sliding ones, and springy ones. Every 100 m is a new zone with a new sky.
const PP = { G: 1500, JUMP: 930, SPRING: 1580, VX: 440, FEET: 24, BOOST: 1.2 };
const ZONES = [
  { m: 0, name: 'Snowy Slopes', sky: ['#5fb7ff', '#a8dcff', '#e9f7ff'] },
  { m: 100, name: 'Frosty Ridge', sky: ['#3f78d0', '#86b4ec', '#d6eaff'] },
  { m: 200, name: 'Sunset Shelf', sky: ['#3b2d73', '#b0508a', '#ffb36b'] },
  { m: 300, name: 'Twilight Crags', sky: ['#1a1d58', '#3f3d82', '#8a6aa8'] },
  { m: 400, name: 'Aurora Cliffs', sky: ['#04121f', '#0b2c3d', '#165a5a'] },
  { m: 500, name: 'Starry Summit', sky: ['#02040f', '#0b1340', '#1d2a63'] },
  { m: 600, name: 'Moonlit Spire', sky: ['#05030f', '#1a0f3a', '#3a2466'] },
];
const SKY = ZONES.map((z) => z.sky.map(hexRgb));
const STARS = [];
for (let i = 0; i < 46; i++) STARS.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.6 + 0.5, p: Math.random() * 6 });
const CLOUDS = [];
for (let i = 0; i < 6; i++) CLOUDS.push({ x: Math.random() * 540, y: i * 230, s: 0.7 + Math.random() * 0.7 });
const FLAKES = [];
for (let i = 0; i < 14; i++) FLAKES.push({ x: Math.random() * 600 - 30, o: Math.random() * 120, p: Math.random() * 6 });

K.game({
  title: 'Penguin Peak',
  icon: '🐧',
  view: 'portrait',
  scoreIcon: '🏔️',
  loseIcon: '🧊',
  music: 'bright',
  snow: 36,
  how: 'Bounce up the peak before the freezing fog catches you! Hold the left or right side, drag, or use ←/→ to steer; the sides wrap around. Grab 10 fish 🐟 for Rocket Flippers, cocoa ☕ pushes the fog back.',

  init(s) {
    s.title = K.phase === 'title';
    s.p = { x: K.W / 2, y: -PP.FEET, vx: 0, vy: 0, face: 1, sq: 1, boost: 0, tilt: 0, dead: false };
    s.camY = -K.H + 170;
    s.ledges = [];
    s.items = [];
    s.ledges.push({ x: -60, y: 0, w: K.W + 120, type: 'ground', sq: 0 });
    s.top = 0;
    s.best = 0; s.meters = 0; s.milestone = 100;
    s.lastLand = 0; s.streak = 0;
    s.meter = 0; s.fishChain = 0; s.lastFish = -9;
    s.fogY = 330;
    s.danger = 0; s.tick = 0;
    s.wind = 0; s.windT = 0; s.gustIn = 14;
    s.nextCocoa = 140;
    s.rows = 0;
    while (s.top > s.camY - 300) addRow(s);
    if (!s.title) { s.p.vy = -PP.JUMP; K.sfx('jump'); }
  },

  tap(s) { s.dragMode = false; },
  drag(s, x) { if (Math.abs(x - K.ptr.sx) > 24) s.dragMode = true; },

  update(s, dt) {
    const p = s.p;
    if (p.dead) return;
    // steering: arrows / A D or a finger held on a screen half. Gusts lean on the penguin.
    let dir = K.dirX(), tvx = dir * PP.VX;
    if (K.ptr.down && s.dragMode && !K.key('left') && !K.key('right')) {
      // dragging: the penguin chases the finger (the short way round the wrap)
      let dx = K.ptr.x - p.x;
      if (dx > K.W / 2) dx -= K.W; else if (dx < -K.W / 2) dx += K.W;
      tvx = K.clamp(dx * 7, -PP.VX, PP.VX);
      dir = Math.abs(dx) > 8 ? Math.sign(dx) : 0;
    }
    p.vx = K.lerp(p.vx, tvx + s.wind, 1 - Math.pow(0.0006, dt));
    if (dir) p.face = dir;
    p.tilt = K.lerp(p.tilt, K.clamp(p.vx / 1400, -0.35, 0.35), dt * 10);
    if (p.boost > 0) {
      p.boost -= dt;
      p.vy = Math.min(p.vy, -1150);
      if (Math.random() < dt * 40) K.burst(p.x, p.y + 30, { n: 2, color: ['#ffd27a', '#ff8a3d', '#fff'], speed: 120, angle: Math.PI / 2, spread: 0.5, gravity: 0, life: 0.45, shape: 'star' });
      if (p.boost <= 0) { K.float('Phew!', p.x, p.y - s.camY - 60, '#fff', 26); }
    } else p.vy += PP.G * dt;
    const oy = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.x < 0) p.x += K.W; else if (p.x > K.W) p.x -= K.W;
    p.sq = K.lerp(p.sq, 1, dt * 9);

    // ledges: move, crumble, catch a falling penguin
    for (const l of s.ledges) {
      l.sq = Math.max(0, l.sq - dt * 4);
      if (l.fall) { l.vy += 1400 * dt; l.y += l.vy * dt; l.rot += l.vr * dt; continue; }
      if (l.type === 'move') {
        l.x += l.vx * dt;
        if (l.x < 8) { l.x = 8; l.vx = Math.abs(l.vx); } else if (l.x + l.w > K.W - 8) { l.x = K.W - 8 - l.w; l.vx = -Math.abs(l.vx); }
      }
      if (p.vy > 0 && p.boost <= 0 && oy + PP.FEET <= l.y + 3 && p.y + PP.FEET >= l.y && overX(p.x, l)) land(s, l);
    }

    // fish and cocoa
    for (const it of s.items) {
      if (it.got) continue;
      const dx = Math.abs(it.x - p.x), dy = it.y - p.y;
      if (Math.min(dx, K.W - dx) < 38 && Math.abs(dy) < 40) collect(s, it);
    }

    // height score and milestones
    if (-p.y > s.best) {
      s.best = -p.y;
      const m = Math.floor(s.best / 10);
      if (m > s.meters) { K.score += m - s.meters; s.meters = m; }
      if (s.meters >= s.milestone) {
        const z = zoneAt(s.milestone);
        const sub = s.milestone + ' m · ' + (z.m === s.milestone ? z.name : 'Higher and higher!');
        announce(s, () => K.levelUp(sub));
        K.burst(K.W / 2, 200, { n: 30, color: ['#ffd27a', '#ffffff', '#8fd3ff'], speed: 340, shape: 'star' });
        s.milestone += 100;
      }
    }

    // camera only climbs
    const target = p.y - K.H * 0.44;
    if (target < s.camY) s.camY = K.lerp(s.camY, target, 1 - Math.pow(0.0008, dt));
    while (s.top > s.camY - 260) addRow(s);
    const cut = s.camY + K.H + 260;
    if (s.ledges.length && s.ledges[0].y > cut) s.ledges = s.ledges.filter((l) => l.y < cut);
    if (s.items.length && s.items[0].y > cut) s.items = s.items.filter((it) => it.y < cut);

    // gusts of wind once the climb gets high
    s.windT -= dt;
    if (s.windT <= 0 && s.wind) { s.wind = 0; }
    if (s.meters > 220) {
      s.gustIn -= dt;
      if (s.gustIn <= 0) {
        s.gustIn = K.rand(9, 15);
        s.windT = K.rand(2.5, 4);
        s.wind = K.pick([-1, 1]) * K.rand(140, 240);
        K.float(s.wind > 0 ? 'Gust! ➜' : '⬅ Gust!', K.W / 2, 200, '#e8f6ff', 30);
        K.sfx('whoosh');
      }
    }

    // the freezing fog rises, faster over time and with height, and never lags far behind the screen
    const fogSpeed = K.ramp(42, 100, 200) + Math.min(70, s.meters / 9);
    s.fogY -= fogSpeed * dt;
    s.fogY = Math.min(s.fogY, s.camY + K.H + 170);
    const gap = s.fogY - p.y;
    s.danger = K.clamp(1 - (gap - 60) / 320, 0, 1);
    if (s.danger > 0.05 && p.boost <= 0) {
      s.tick -= dt;
      if (s.tick <= 0) { K.sfx('tick'); s.tick = 0.12 + 0.6 * (1 - s.danger); }
    }
    if (p.boost <= 0 && p.y + 6 > s.fogY) freeze(s);
  },

  draw(s, ctx) {
    const p = s.p;
    const hm = Math.max(0, (-s.camY - K.H * 0.56) / 10);
    sky(hm);
    drawMountains(s, ctx);
    drawClouds(s);
    for (const l of s.ledges) drawLedge(s, l, ctx);
    for (const it of s.items) {
      if (it.got) continue;
      const y = it.y - s.camY + Math.sin(K.time * 3 + it.p) * 6;
      if (y < K.top - 40 || y > K.bottom + 40) continue;
      if (it.kind === 'cocoa') { K.glow(it.x, y, 46, 'rgba(255,190,110,.6)'); K.emoji('☕', it.x, y, 40); continue; }
      if (it.kind === 'gold') K.glow(it.x, y, 40, 'rgba(255,215,90,.7)', 0.7 + 0.3 * Math.sin(K.time * 6));
      K.emoji(it.kind === 'gold' ? '🐠' : '🐟', it.x, y, 34, Math.sin(K.time * 4 + it.p) * 0.25, null, it.flip);
    }
    // the penguin (drawn twice near the wrap edges)
    let py = p.y - s.camY;
    if (s.title) py -= Math.abs(Math.sin(K.time * 3.2)) * 150;
    drawPenguin(s, p.x, py, ctx);
    if (p.x < 40) drawPenguin(s, p.x + K.W, py, ctx);
    if (p.x > K.W - 40) drawPenguin(s, p.x - K.W, py, ctx);
    drawFog(s, ctx);
    if (p.dead) drawPenguin(s, p.x, py, ctx);
    if (s.danger > 0.02 && !s.title) vignette(ctx, s.danger);
    if (s.wind) drawWind(s, ctx);
    if (s.title) return;
    // own HUD (the kit's chips sit above y≈60)
    K.text(s.meters + ' m', K.W / 2, 96, { size: 44, color: '#fff', stroke: 'rgba(10,30,70,.55)', strokeWidth: 7 });
    meterBar(s);
    if (s.streak >= 3) K.text('Climb streak x' + s.streak, K.W / 2, 172, { size: 22, color: '#ffe08a', stroke: 'rgba(0,0,0,.45)', strokeWidth: 5 });
  },
});

// ── world building ──────────────────────────────────────
function addRow(s) {
  const h = -s.top / 10;
  const d = K.clamp(h / 650, 0, 1);
  const gap = K.rand(K.lerp(68, 120, d), K.lerp(118, 205, d));
  const y = s.top - gap;
  const w = K.lerp(118, 74, d) + K.rand(-8, 14);
  const pS = h > 20 ? K.lerp(0.07, 0.12, d) : 0;
  const pM = h > 35 ? K.lerp(0.1, 0.38, d) : 0;
  const r = Math.random();
  const type = r < pS ? 'spring' : r < pS + pM ? 'move' : 'ice';
  const l = { x: K.rand(10, K.W - 10 - w), y, w, type, sq: 0 };
  if (type === 'move') l.vx = K.pick([-1, 1]) * K.lerp(70, 190, d) * K.rand(0.8, 1.2);
  s.ledges.push(l);
  s.top = y;
  s.rows++;
  // crumbly slush decoys between the real steps
  if (h > 45 && K.chance(K.lerp(0.15, 0.5, d))) {
    const cw = K.rand(70, 100);
    let cx = K.rand(10, K.W - 10 - cw);
    if (Math.abs(cx + cw / 2 - (l.x + w / 2)) < 120) cx = (cx + K.W / 2) % (K.W - cw - 10) + 5;
    s.ledges.push({ x: cx, y: y + gap * 0.5, w: cw, type: 'crumb', sq: 0 });
    s.ledges.sort((a, b) => b.y - a.y);
  }
  // treats
  if (h > 3 && K.chance(0.42)) {
    const gold = K.chance(0.12);
    s.items.push({ kind: gold ? 'gold' : 'fish', x: K.clamp(l.x + w / 2 + K.rand(-90, 90), 30, K.W - 30), y: y - K.rand(60, 120), p: K.rand(0, 6), flip: K.chance(0.5) });
  }
  if (h > s.nextCocoa) {
    s.nextCocoa += K.rand(150, 210);
    s.items.push({ kind: 'cocoa', x: K.rand(50, K.W - 50), y: y - 70, p: 0 });
  }
  s.items.sort((a, b) => b.y - a.y);
}

// the kit's banners share one spot on screen, so space them out
function announce(s, fn) {
  const now = K.runTime, at = Math.max(now, s.bannerFree || 0);
  s.bannerFree = at + 1.5;
  if (at <= now) fn(); else K.after(at - now, fn);
}

function overX(x, l) {
  return (x > l.x - 20 && x < l.x + l.w + 20) || (x + K.W > l.x - 20 && x + K.W < l.x + l.w + 20) || (x - K.W > l.x - 20 && x - K.W < l.x + l.w + 20);
}

function land(s, l) {
  const p = s.p;
  p.y = l.y - PP.FEET;
  let v = PP.JUMP;
  const sy = l.y - s.camY;
  if (l.type === 'spring') {
    v = PP.SPRING;
    K.tone(220, 0.35, 'square', 0.12, 880);
    K.burst(p.x, sy, { n: 16, color: ['#ff6b8b', '#fff', '#ffd27a'], speed: 260, angle: -Math.PI / 2, spread: 1, shape: 'star' });
    K.float('Boing!', p.x, sy - 50, '#ffb3c8', 28);
    K.shake(5);
  } else if (l.type === 'crumb') {
    v *= 0.66;
    l.fall = true; l.vy = 0; l.rot = 0; l.vr = K.rand(-2, 2);
    K.tone(150, 0.22, 'sawtooth', 0.1, 60);
    K.burst(l.x + l.w / 2, sy, { n: 14, color: ['#b9c7d6', '#ffffff', '#8aa0b6'], speed: 160, shape: 'rect' });
    K.float('Crumble!', p.x, sy - 40, '#cfe0ef', 22);
  } else {
    K.sfx('jump');
    K.burst(p.x, sy, { n: 6, color: '#ffffff', speed: 110, angle: -Math.PI / 2, spread: 1.4, life: 0.4 });
  }
  p.vy = -v;
  p.sq = 0.62;
  l.sq = 1;
  // climb streak: every bounce higher than the last one keeps it going
  if (l.type !== 'ground') {
    if (l.y < s.lastLand - 4) {
      s.streak++;
      K.combo = s.streak;
      if (s.streak % 10 === 0) {
        K.addScore(s.streak, p.x, sy - 60, '#ffe08a');
        K.float('Streak x' + s.streak + '!', K.W / 2, 240, '#ffe08a', 34);
        K.sfx('sparkle');
      }
    } else if (l.y > s.lastLand + 4) { s.streak = 0; K.combo = 0; }
  }
  s.lastLand = l.y;
}

function collect(s, it) {
  it.got = true;
  const sy = it.y - s.camY;
  if (it.kind === 'cocoa') {
    s.fogY += 520;
    announce(s, () => K.banner('Warm cocoa!', 'The fog drifts back down'));
    K.sfx('bell');
    K.flash('#ffcf8a', 0.3);
    K.burst(it.x, sy, { n: 20, color: ['#ffcf8a', '#fff', '#a0622a'], speed: 240 });
    return;
  }
  s.fishChain = K.time - s.lastFish < 2.4 ? s.fishChain + 1 : 1;
  s.lastFish = K.time;
  const pts = (it.kind === 'gold' ? 25 : 5) * Math.min(s.fishChain, 8);
  K.addScore(pts, it.x, sy - 20, it.kind === 'gold' ? '#ffd27a' : '#bfe8ff');
  if (s.fishChain > 1) K.float('Fish chain x' + s.fishChain, it.x, sy - 60, '#ffe08a', 22);
  K.sfx('combo', s.fishChain + 2);
  K.burst(it.x, sy, { n: it.kind === 'gold' ? 18 : 10, color: it.kind === 'gold' ? ['#ffd27a', '#fff'] : ['#8fd3ff', '#fff'], speed: 200, shape: 'star' });
  s.meter += it.kind === 'gold' ? 3 : 1;
  if (s.meter >= 10) {
    s.meter = 0;
    s.p.boost = PP.BOOST;
    s.p.vy = -1150;
    s.fogY += 160;
    announce(s, () => K.banner('Rocket Flippers!', 'Whoooosh!'));
    K.sfx('power');
    K.flash('#ffe6a8', 0.35);
    K.shake(6);
  }
}

function freeze(s) {
  const p = s.p;
  p.dead = true;
  const sy = p.y - s.camY;
  K.flash('#dff4ff', 0.8);
  K.shake(12);
  K.hitstop(0.12);
  K.sfx('boom');
  K.burst(p.x, sy, { n: 30, color: ['#ffffff', '#bfe8ff', '#8fd3ff'], speed: 320, shape: 'rect' });
  K.over('Frozen at ' + s.meters + ' m!');
}

// ── drawing ─────────────────────────────────────────────
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mix(a, b, t) { return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' + Math.round(a[1] + (b[1] - a[1]) * t) + ',' + Math.round(a[2] + (b[2] - a[2]) * t) + ')'; }
function zoneAt(m) { let z = ZONES[0]; for (const q of ZONES) if (m >= q.m) z = q; return z; }

function sky(hm) {
  let i = 0;
  while (i < ZONES.length - 1 && hm >= ZONES[i + 1].m) i++;
  const j = Math.min(ZONES.length - 1, i + 1);
  const t = K.clamp((hm - ZONES[i].m - 70) / 30, 0, 1);
  const a = SKY[i], b = SKY[j];
  const ctx = K.ctx;
  ctx.fillStyle = K.grad(0, K.top, 0, K.bottom, [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]);
  ctx.fillRect(K.left, K.top, K.right - K.left, K.bottom - K.top);
  const sa = K.clamp((hm - 240) / 160, 0, 1);
  if (sa > 0) {
    const w = K.right - K.left, h = K.bottom - K.top;
    for (const st of STARS) { ctx.globalAlpha = sa * (0.35 + 0.65 * Math.abs(Math.sin(K.time * 1.3 + st.p))); K.circle(K.left + st.x * w, K.top + st.y * h, st.r, '#fff'); }
    ctx.globalAlpha = 1;
  }
  if (hm > 380) {
    ctx.save(); ctx.globalAlpha = 0.16 * K.clamp((hm - 380) / 60, 0, 1); ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      for (let x = K.left; x <= K.right + 20; x += 24) ctx.lineTo(x, 180 + k * 70 + Math.sin(x * 0.008 + K.time * 0.6 + k) * 40);
      ctx.lineTo(K.right, K.top); ctx.lineTo(K.left, K.top); ctx.fillStyle = k ? '#59d8ff' : '#3dffa8'; ctx.fill();
    }
    ctx.restore();
  }
  if (hm > 520) { K.glow(K.W * 0.78, 150, 110, 'rgba(255,240,200,.35)'); K.circle(K.W * 0.78, 150, 30, '#fff3d2'); }
}

function drawMountains(s, ctx) {
  const climb = -s.camY - K.H + 170; // 0 at the start
  const layers = [[0.06, 0.55, 'rgba(160,190,230,.55)', 0.7], [0.14, 0.68, 'rgba(225,238,255,.9)', 1.3]];
  for (const [f, base, col, k] of layers) {
    const by = K.H * base + climb * f;
    if (by - 220 > K.bottom) continue;
    ctx.beginPath(); ctx.moveTo(K.left, K.bottom);
    for (let x = K.left; x <= K.right + 24; x += 24) {
      const ridge = Math.abs(Math.sin(x * 0.006 * k + k * 3)) * 170 + Math.sin(x * 0.021 * k) * 26;
      ctx.lineTo(x, by - ridge);
    }
    ctx.lineTo(K.right, K.bottom); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  }
}

function drawClouds(s) {
  const span = K.H + 500;
  for (const c of CLOUDS) {
    const y = ((c.y + -s.camY * 0.35) % span + span) % span - 250;
    const x = (c.x + K.time * 12 * c.s) % (K.W + 300) - 150;
    const a = 0.28;
    K.ctx.globalAlpha = a;
    K.circle(x, y, 40 * c.s, '#fff'); K.circle(x + 45 * c.s, y + 8, 32 * c.s, '#fff'); K.circle(x - 42 * c.s, y + 10, 28 * c.s, '#fff');
    K.ctx.globalAlpha = 1;
  }
}

function drawLedge(s, l, ctx) {
  const y = l.y - s.camY + l.sq * 6;
  if (y < K.top - 60 || y > K.bottom + 80) return;
  if (l.type === 'ground') {
    ctx.fillStyle = K.grad(0, y, 0, y + 300, ['#ffffff', '#d7e9fb']);
    ctx.beginPath(); ctx.moveTo(K.left, K.bottom + 10);
    for (let x = K.left; x <= K.right + 20; x += 20) ctx.lineTo(x, y + Math.sin(x * 0.02) * 4);
    ctx.lineTo(K.right, K.bottom + 10); ctx.closePath(); ctx.fill();
    K.emoji('⛄', 80, y - 28, 58);
    K.emoji('🌲', K.W - 70, y - 40, 76);
    K.emoji('🌲', K.W - 130, y - 26, 50);
    K.text('BASE CAMP', K.W / 2, y + 60, { size: 22, color: '#8fb3d9', shadow: false });
    return;
  }
  ctx.save();
  if (l.fall) {
    ctx.globalAlpha = K.clamp(1 - l.vy / 1100, 0, 1);
    ctx.translate(l.x + l.w / 2, y); ctx.rotate(l.rot); ctx.translate(-l.x - l.w / 2, -y);
  }
  const x = l.x, w = l.w;
  if (l.type === 'crumb') {
    const wob = l.fall ? 0 : Math.sin(K.time * 20 + x) * 0.6;
    K.rr(x + wob, y, w, 18, 6, '#a89a8c');
    K.rr(x - 2 + wob, y - 4, w + 4, 9, 5, '#e9e1d8');
    for (let i = 0; i < 4; i++) K.circle(x + 10 + (i * (w - 20)) / 3, y + 16, 5, '#a89a8c');
    ctx.strokeStyle = 'rgba(70,50,40,.75)'; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(x + w * 0.28, y - 3); ctx.lineTo(x + w * 0.34, y + 4); ctx.lineTo(x + w * 0.29, y + 9); ctx.lineTo(x + w * 0.35, y + 17);
    ctx.moveTo(x + w * 0.7, y - 3); ctx.lineTo(x + w * 0.64, y + 5); ctx.lineTo(x + w * 0.71, y + 11); ctx.lineTo(x + w * 0.66, y + 17); ctx.stroke();
  } else {
    const top = l.type === 'move' ? '#b8a8ff' : l.type === 'spring' ? '#ffc2d4' : '#bfe9ff';
    const bot = l.type === 'move' ? '#6f5fd6' : l.type === 'spring' ? '#e0608a' : '#5aa9e6';
    ctx.fillStyle = K.grad(0, y, 0, y + 22, [top, bot]);
    K.rr(x, y, w, 22, 10, null);
    ctx.fill();
    // icicles
    ctx.fillStyle = 'rgba(200,235,255,.85)';
    ctx.beginPath();
    for (let i = 1; i < 4; i++) { const ix = x + (w * i) / 4; ctx.moveTo(ix - 5, y + 20); ctx.lineTo(ix + 5, y + 20); ctx.lineTo(ix, y + 32 + ((i * 7) % 9)); }
    ctx.fill();
    K.rr(x - 3, y - 5, w + 6, 11, 6, '#ffffff');
    K.rr(x + 8, y + 7, w * 0.35, 4, 2, 'rgba(255,255,255,.55)');
    if (l.type === 'move') {
      K.text('◀', x + 12, y + 12, { size: 12, color: 'rgba(255,255,255,.85)', shadow: false });
      K.text('▶', x + w - 12, y + 12, { size: 12, color: 'rgba(255,255,255,.85)', shadow: false });
    }
    if (l.type === 'spring') {
      const cx = x + w / 2, h = 20 - l.sq * 12;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.beginPath();
      for (let i = 0; i <= 6; i++) ctx.lineTo(cx + (i % 2 ? 10 : -10), y - 4 - (h * i) / 6);
      ctx.stroke();
      ctx.strokeStyle = '#e0304d'; ctx.lineWidth = 2; ctx.stroke();
      K.rr(cx - 16, y - 10 - h, 32, 8, 4, '#e0304d', '#fff', 2);
    }
  }
  ctx.restore();
}

function drawPenguin(s, x, y, ctx) {
  const p = s.p;
  if (y < K.top - 80 || y > K.bottom + 80) return;
  ctx.save();
  ctx.translate(x, y);
  if (p.boost > 0) {
    K.glow(0, 20, 70, 'rgba(255,200,90,.6)');
    for (let i = 0; i < 3; i++) K.emoji('🔥', (i - 1) * 14, 42 + Math.sin(K.time * 30 + i) * 4, 24, Math.PI);
  }
  ctx.rotate(p.tilt);
  const sq = s.title ? 1 + Math.sin(K.time * 6.4) * 0.08 : p.sq;
  ctx.scale(1 / Math.sqrt(sq), sq);
  // a red scarf that flutters behind
  const tail = -p.face;
  const wv = Math.sin(K.time * 14) * 5;
  ctx.strokeStyle = '#e0304d'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -2); ctx.quadraticCurveTo(tail * 22, -6 + wv, tail * 34, 4 - wv); ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(tail * 16, -3 + wv * 0.5); ctx.lineTo(tail * 20, -1 + wv * 0.6); ctx.stroke();
  K.emoji('🐧', 0, 0, 56, 0, null, p.face < 0);
  K.rr(-15, 3, 30, 7, 4, '#e0304d');
  ctx.restore();
  if (p.dead) {
    K.rr(x - 38, y - 40, 76, 80, 12, 'rgba(190,235,255,.55)', '#ffffff', 3);
    K.line(x - 24, y - 28, x - 6, y - 32, 'rgba(255,255,255,.9)', 4);
  }
}

function drawFog(s, ctx) {
  const fy = s.fogY - s.camY;
  if (fy > K.bottom + 240) return;
  ctx.fillStyle = K.grad(0, fy - 240, 0, fy, ['rgba(220,240,255,0)', 'rgba(210,236,255,.55)', 'rgba(232,246,255,.95)']);
  ctx.fillRect(K.left, fy - 240, K.right - K.left, 240);
  ctx.fillStyle = 'rgba(236,248,255,.97)';
  ctx.beginPath(); ctx.moveTo(K.left, K.bottom + 10);
  for (let x = K.left; x <= K.right + 20; x += 20) ctx.lineTo(x, fy + Math.sin(x * 0.02 + K.time * 1.7) * 10 + Math.sin(x * 0.045 - K.time * 2.3) * 6);
  ctx.lineTo(K.right, K.bottom + 10); ctx.closePath(); ctx.fill();
  for (const f of FLAKES) {
    const yy = fy - ((f.o + K.time * 40) % 160);
    K.text('❄', f.x + Math.sin(K.time + f.p) * 10, yy, { size: 16, color: '#9fd0f5', shadow: false, alpha: 0.8 });
  }
}

function vignette(ctx, d) {
  const cx = K.W / 2, cy = K.H / 2;
  const g = ctx.createRadialGradient(cx, cy, K.H * 0.3, cx, cy, K.H * 0.75);
  g.addColorStop(0, 'rgba(180,225,255,0)');
  g.addColorStop(1, 'rgba(190,230,255,' + (0.75 * d * (0.8 + 0.2 * Math.sin(K.time * 10))).toFixed(3) + ')');
  ctx.fillStyle = g;
  ctx.fillRect(K.left, K.top, K.right - K.left, K.bottom - K.top);
}

function drawWind(s, ctx) {
  ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2;
  ctx.beginPath();
  const dir = Math.sign(s.wind);
  for (let i = 0; i < 9; i++) {
    const y = (i * 113 + 40) % K.H;
    const x = ((K.time * 900 * dir + i * 197) % (K.W + 200) + K.W + 200) % (K.W + 200) - 100;
    ctx.moveTo(x, y); ctx.lineTo(x - dir * 70, y);
  }
  ctx.stroke();
}

function meterBar(s) {
  const x = K.W / 2 - 110, y = 128, w = 220;
  K.rr(x, y, w, 20, 10, 'rgba(10,25,60,.45)', 'rgba(255,255,255,.5)', 2);
  if (s.p.boost > 0) {
    K.rr(x + 2, y + 2, (w - 4) * (s.p.boost / PP.BOOST), 16, 8, '#ffb53d');
    K.text('ROCKET FLIPPERS', K.W / 2, y + 10, { size: 13, color: '#3a1600', shadow: false });
  } else {
    if (s.meter > 0) K.rr(x + 2, y + 2, ((w - 4) * s.meter) / 10, 16, 8, s.meter >= 8 ? '#ffd27a' : '#8fd3ff');
    K.emoji('🐟', x - 16, y + 10, 26);
    K.emoji('🚀', x + w + 16, y + 10, 22);
  }
}

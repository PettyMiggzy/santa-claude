// TITLE: Snow Fort Siege
// Grumpy snow-goblins have built forts of ice blocks and wooden planks. Drag back on the candy-cane slingshot and let go
// to fling snowballs along the aim arc; blocks topple and crack under a little verlet physics engine. Popper presents
// explode, triple snowballs split in mid-air (tap!), mega snowballs smash. Eight forts, stars for snowballs left over.
const GROUND = 470;
const REST = { x: 150, y: 362 };
const PH = { G: 900, H: 1 / 120, IT: 7, FR: 0.12, MAXPULL: 130, MAXV: 1010 };
const EDGES = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
const MATS = {
  ice: { dens: 0.9, hp: 90, th: 220 },
  wood: { dens: 0.75, hp: 170, th: 300 },
  stone: { dens: 0, hp: 1e9, th: 1e9 },
  gift: { dens: 0.6, hp: 40, th: 180 },
};
const BALLS = {
  snow: { r: 16, m: 2.6, icon: '⚪' },
  triple: { r: 15, m: 2.4, icon: '🔵' },
  mega: { r: 25, m: 8, icon: '⚪' },
};
const SKIES = ['day', 'dusk', 'aurora', 'night'];

// ── the forts (y values are the BOTTOM of each piece, the ground is at 470) ──
const LEVELS = [
  { name: 'Frosty Fence', ammo: ['snow', 'snow', 'snow'], par: 2, tip: 'Drag back and let go!',
    build: (b) => { b.post(645, 470, 80); b.post(735, 470, 80); b.plank(690, 390, 120); b.gob(690, 374); b.cube(830, 470, 44); b.gob(830, 426); } },
  { name: 'Ice Pyramid', ammo: ['snow', 'snow', 'snow'], par: 2, tip: 'Ice cracks when it is hit hard',
    build: (b) => { for (let i = 0; i < 3; i++) b.cube(660 + i * 45, 470, 44); for (let i = 0; i < 2; i++) b.cube(682.5 + i * 45, 426, 44); b.cube(705, 382, 44); b.gob(705, 338); b.post(830, 470, 60); b.post(880, 470, 60); b.plank(855, 410, 80); b.gob(855, 470, 18); } },
  { name: 'Twin Towers', ammo: ['snow', 'snow', 'snow', 'snow'], par: 2, tip: 'Topple the towers!',
    build: (b) => {
      for (const [x, m] of [[620, 'wood'], [810, 'ice']]) {
        b.post(x - 32, 470, 90, m); b.post(x + 32, 470, 90, m); b.plank(x, 380, 100); b.post(x - 26, 364, 70, m); b.post(x + 26, 364, 70, m); b.plank(x, 294, 90); b.gob(x, 278);
      }
      b.gob(810, 470, 18);
    } },
  { name: 'Popper Party', ammo: ['snow', 'snow', 'snow'], par: 1, tip: 'Hit the present: it goes POP!',
    build: (b) => { b.post(630, 470, 70); b.post(810, 470, 70); b.plank(720, 400, 200); b.gift(720, 470, 46); b.gob(665, 470); b.gob(775, 470); b.gob(720, 384); b.cube(720, 384 - 40, 0); } },
  { name: 'Triple Trouble', ammo: ['triple', 'triple', 'snow'], par: 2, tip: 'Tap while it flies to split it in three!',
    build: (b) => { for (const x of [600, 730, 860]) { b.cube(x, 470, 40); b.cube(x, 430, 40); b.gob(x, 390, 18); } } },
  { name: 'Stone Ledges', ammo: ['mega', 'snow', 'snow', 'snow'], par: 2, tip: 'Mega snowballs smash through anything',
    build: (b) => {
      b.stone(680, 470, 36, 160); b.stone(680, 310, 110, 18); b.cube(645, 292, 36); b.cube(715, 292, 36); b.gob(680, 292);
      b.stone(870, 470, 36, 220); b.stone(870, 250, 110, 18); b.cube(905, 232, 36); b.gob(860, 232); b.gob(785, 470);
    } },
  { name: 'Helmet Hall', ammo: ['snow', 'snow', 'mega', 'snow'], par: 3, tip: 'Helmet goblins take two bonks',
    build: (b) => {
      b.post(640, 470, 90); b.post(730, 470, 90); b.post(820, 470, 90);
      b.plank(685, 380, 88); b.plank(775, 380, 88); b.gob(685, 470, 20, 2); b.gob(775, 470, 20, 2);
      b.post(665, 364, 70); b.post(795, 364, 70); b.plank(730, 294, 160); b.gob(730, 278, 20, 2); b.gift(730, 364, 36);
    } },
  { name: "Goblin King's Keep", ammo: ['mega', 'triple', 'snow', 'snow', 'mega'], par: 3, tip: 'Topple the Goblin King!',
    build: (b) => {
      b.stone(760, 470, 250, 40); b.gift(590, 470, 40);
      b.post(670, 430, 90); b.post(760, 430, 90); b.post(850, 430, 90);
      b.plank(715, 340, 88); b.plank(805, 340, 88); b.gob(715, 430, 18); b.gob(805, 430, 18);
      b.cube(690, 324, 40, 'ice'); b.cube(830, 324, 40, 'ice'); b.gob(760, 324, 30, 3, true);
    } },
];

K.game({
  title: 'Snow Fort Siege',
  icon: '☃️',
  view: 'landscape',
  lives: 3,
  scoreIcon: '❄️',
  winIcon: '🏰',
  loseIcon: '👺',
  music: 'bright',
  snow: 40,
  loseText: 'The goblins held their forts!',
  winText: 'Every fort is yours!',
  how: 'Drag back anywhere and let go to fling snowballs at the snow-goblins’ forts (or aim with the arrow keys and press Space). Tap mid-air to split a blue snowball. Fewer snowballs used = more stars!',

  init(s) {
    s.title = K.phase === 'title';
    s.li = 0;
    s.stars = [];
    loadLevel(s, 0);
    s.kAng = -0.62; s.kPow = 0.72; s.kbd = false;
  },

  tap(s, x, y) {
    if (s.turn === 'panel') { if (s.panelT > 0.9) advance(s); return; }
    if (s.turn === 'fly') return special(s);
    if (s.turn === 'aim') { s.drag = { sx: x, sy: y, px: 0, py: 0 }; s.kbd = false; K.sfx('click'); }
  },
  drag(s, x, y) {
    if (!s.drag) return;
    let px = x - s.drag.sx, py = y - s.drag.sy;
    const l = Math.hypot(px, py);
    if (l > PH.MAXPULL) { px *= PH.MAXPULL / l; py *= PH.MAXPULL / l; }
    if (Math.floor(l / 20) !== Math.floor(Math.hypot(s.drag.px, s.drag.py) / 20) && l < PH.MAXPULL) K.tone(300 + l * 3, 0.03, 'triangle', 0.05);
    s.drag.px = px; s.drag.py = py;
  },
  release(s) {
    const d = s.drag;
    s.drag = null;
    if (!d || s.turn !== 'aim') return;
    const l = Math.hypot(d.px, d.py);
    if (l < 18) return;
    const k = PH.MAXV / PH.MAXPULL;
    fire(s, -d.px * k, -d.py * k, REST.x + d.px, REST.y + d.py);
  },
  key(s, k) {
    if (k === 'space' || k === 'enter') {
      if (s.turn === 'panel') { if (s.panelT > 0.6) advance(s); }
      else if (s.turn === 'fly') special(s);
      else if (s.turn === 'aim') { const v = kbdVel(s); fire(s, v.x, v.y, REST.x, REST.y); }
    }
    if (['up', 'down', 'left', 'right'].indexOf(k) >= 0) s.kbd = true;
  },

  update(s, dt) {
    // keyboard aiming
    if (s.turn === 'aim') {
      if (K.key('up')) s.kAng = Math.max(-1.45, s.kAng - 1.1 * dt);
      if (K.key('down')) s.kAng = Math.min(0.3, s.kAng + 1.1 * dt);
      if (K.key('right')) s.kPow = Math.min(1, s.kPow + 0.6 * dt);
      if (K.key('left')) s.kPow = Math.max(0.15, s.kPow - 0.6 * dt);
    }
    s.calm = Math.max(0, s.calm - dt);
    s.acc = Math.min(s.acc + dt, PH.H * 4);
    while (s.acc >= PH.H) { s.acc -= PH.H; physStep(s.world); damage(s); }
    for (const f of s.fx) { f.life += dt; f.vy += 900 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt; }
    if (s.fx.length) s.fx = s.fx.filter((f) => f.life < f.max);
    s.sling = K.lerp(s.sling, 0, dt * 8);

    const W = s.world;
    const gobs = W.balls.filter((o) => o.gob);
    if (s.turn === 'fly' || s.turn === 'settle') {
      s.turnT += dt;
      if (!gobs.length) {
        s.clearIn = s.clearIn == null ? 1.1 : s.clearIn - dt;
        if (s.clearIn <= 0) levelClear(s);
      } else if (s.turn === 'fly') {
        const live = W.balls.filter((o) => o.shot && !o.done);
        for (const o of live) {
          const sp = speed(o);
          o.slow = sp < 40 ? (o.slow || 0) + dt : 0;
          if (o.slow > 0.4 || o.x > K.right + 60 || o.x < K.left - 60 || o.y > 700 || s.turnT > 7) o.done = true;
        }
        if (!live.some((o) => !o.done)) { s.turn = 'settle'; s.settleT = 0; }
      } else {
        s.settleT += dt;
        let mx = 0;
        for (const o of W.balls) mx = Math.max(mx, speed(o));
        for (const b of W.bodies) if (b.im) mx = Math.max(mx, Math.abs(b.v[0].x - b.v[0].ox) / PH.H, Math.abs(b.v[0].y - b.v[0].oy) / PH.H);
        if ((mx < 25 && s.settleT > 0.5) || s.settleT > 3.5) endTurn(s);
      }
    }
    if (s.turn === 'panel') s.panelT += dt;
    // goblins taunt now and then
    if (s.turn === 'aim' && Math.random() < dt * 0.25 && gobs.length) {
      const g = K.pick(gobs);
      K.float(K.pick(['Nyah!', 'Missed me!', 'Grr!', 'Hmph!', 'Ha!']), g.x, g.y - g.r - 24, '#d9f1ff', 20);
    }
  },

  draw(s, ctx) {
    drawScene(s, ctx);
    const W = s.world;
    for (const b of W.bodies) drawBody(b, ctx);
    for (const o of W.balls) if (o.gob) drawGoblin(s, o, ctx);
    for (const o of W.balls) if (!o.gob) drawBall(o, ctx);
    for (const f of s.fx) {
      ctx.save(); ctx.globalAlpha = 1 - f.life / f.max; ctx.translate(f.x, f.y); ctx.rotate(f.rot);
      ctx.fillStyle = f.c; ctx.fillRect(-f.w / 2, -f.h / 2, f.w, f.h); ctx.restore();
    }
    drawSling(s, ctx);
    if (s.title || K.phase !== 'play') return;
    const L = LEVELS[s.li];
    K.text('Fort ' + (s.li + 1) + ' · ' + L.name, K.W / 2, 78, { size: 24, color: '#fff', stroke: 'rgba(0,0,0,.4)', strokeWidth: 5 });
    if (s.tipT > 0 && s.turn === 'aim') K.text(L.tip, K.W / 2, 110, { size: 18, color: '#ffe08a', stroke: 'rgba(0,0,0,.4)', strokeWidth: 4, alpha: Math.min(1, s.tipT) });
    if (s.turn === 'panel') drawPanel(s, ctx);
  },
});

// ── level flow ──────────────────────────────────────────
function loadLevel(s, i) {
  s.li = i;
  const L = LEVELS[i];
  s.world = { bodies: [], balls: [] };
  s.fx = [];
  s.ammo = L.ammo.slice();
  s.used = 0;
  s.turn = 'aim';
  s.turnT = 0;
  s.drag = null;
  s.acc = 0;
  s.calm = 0.8;
  s.clearIn = null;
  s.sling = 0;
  s.popsThisShot = 0;
  s.tipT = 6;
  s.gid = 0;
  L.build(builder(s));
}

function builder(s) {
  const W = s.world;
  return {
    post: (x, yb, h, mat) => W.bodies.push(mkBox(x, yb - h / 2, 18, h, mat || 'wood')),
    plank: (x, yb, w, mat) => W.bodies.push(mkBox(x, yb - 8, w, 16, mat || 'wood')),
    cube: (x, yb, sz, mat) => { if (sz) W.bodies.push(mkBox(x, yb - sz / 2, sz, sz, mat || 'ice')); },
    gift: (x, yb, sz) => W.bodies.push(mkBox(x, yb - sz / 2, sz, sz, 'gift')),
    stone: (x, yb, w, h) => W.bodies.push(mkBox(x, yb - h / 2, w, h, 'stone')),
    gob: (x, yb, r, hp, king) => { r = r || 20; W.balls.push({ gob: true, x, y: yb - r, ox: x, oy: yb - r, r, im: 1 / (r * r / 400), hp: hp || 1, maxhp: hp || 1, king: !!king, inv: 0, id: s.gid++, dv: 0 }); },
  };
}

function fire(s, vx, vy, x, y) {
  const type = s.ammo.shift();
  if (!type) return;
  const B = BALLS[type];
  s.used++;
  s.world.balls.push({ shot: true, type, x, y, ox: x - vx * PH.H, oy: y - vy * PH.H, r: B.r, im: 1 / B.m, dv: 0 });
  s.turn = 'fly';
  s.turnT = 0;
  s.clearIn = null;
  s.popsThisShot = 0;
  s.sling = 1;
  s.tipT = 0;
  K.sfx('whoosh');
  K.tone(180, 0.18, 'triangle', 0.15, 520);
  K.burst(x, y, { n: 10, color: '#ffffff', speed: 160, life: 0.4 });
}

function special(s) {
  const o = s.world.balls.find((q) => q.shot && q.type === 'triple' && !q.split && !q.done);
  if (!o) return;
  o.split = true;
  const vx = (o.x - o.ox) / PH.H, vy = (o.y - o.oy) / PH.H;
  for (const a of [-0.2, 0.2]) {
    const c = Math.cos(a), sn = Math.sin(a), nvx = vx * c - vy * sn, nvy = vx * sn + vy * c;
    s.world.balls.push({ shot: true, type: 'triple', split: true, x: o.x, y: o.y, ox: o.x - nvx * PH.H, oy: o.y - nvy * PH.H, r: 13, im: 1 / 2, dv: 0 });
  }
  o.r = 13;
  K.sfx('sparkle');
  K.burst(o.x, o.y, { n: 14, color: ['#8fd3ff', '#ffffff'], speed: 200, shape: 'star', gravity: 0 });
  K.float('Split!', o.x, o.y - 30, '#8fd3ff', 24);
}

function endTurn(s) {
  // melt the used snowballs away
  for (const o of s.world.balls) if (o.shot) { K.burst(o.x, o.y, { n: 6, color: '#ffffff', speed: 90, life: 0.5 }); }
  s.world.balls = s.world.balls.filter((o) => !o.shot);
  if (s.ammo.length) { s.turn = 'aim'; s.turnT = 0; return; }
  // out of snowballs with goblins still standing
  s.turn = 'panel'; s.panelT = 0; s.panel = 'fail';
  K.hurt();
}

function levelClear(s) {
  s.turn = 'panel'; s.panelT = 0; s.panel = 'clear';
  const L = LEVELS[s.li];
  const st = s.used <= L.par ? 3 : s.used <= L.par + 1 ? 2 : 1;
  s.stars[s.li] = Math.max(s.stars[s.li] || 0, st);
  s.got = st;
  s.starPop = [0, 0, 0];
  K.sfx('win');
  K.confetti(60);
  for (let i = 0; i < st; i++) K.after(0.35 + i * 0.3, () => { s.starPop[i] = 0.01; K.tween(s.starPop, { [i]: 1 }, 0.5, 'elastic'); K.sfx('bell'); K.addScore(100, K.W / 2 + (i - 1) * 90, 230, '#ffd27a'); });
  s.ammo.forEach((t, i) => K.after(1.3 + i * 0.25, () => { K.addScore(150, 60 + i * 34, GROUND + 30, '#bfe8ff'); K.sfx('coin'); }));
  s.leftover = s.ammo.length;
  s.ammo = [];
}

function advance(s) {
  if (s.panel === 'clear') {
    if (s.li >= LEVELS.length - 1) {
      const total = s.stars.reduce((a, b) => a + (b || 0), 0);
      K.win('Every fort is yours! ' + total + '/' + LEVELS.length * 3 + ' ⭐');
      return;
    }
    loadLevel(s, s.li + 1);
    K.levelUp(LEVELS[s.li].name);
  } else {
    loadLevel(s, s.li);
    K.banner('Try again!', LEVELS[s.li].name);
  }
}

function kbdVel(s) { const v = 250 + s.kPow * (PH.MAXV - 250); return { x: Math.cos(s.kAng) * v, y: Math.sin(s.kAng) * v }; }
function speed(o) { return Math.hypot(o.x - o.ox, o.y - o.oy) / PH.H; }

// ── physics: verlet boxes (4 points + 6 sticks) and circles, SAT contacts ──
function mkBox(x, y, w, h, mat) {
  const v = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([a, b]) => ({ x: x + a, y: y + b, ox: x + a, oy: y + b }));
  const m = MATS[mat];
  return { v, rest: EDGES.map(([a, b]) => Math.hypot(v[a].x - v[b].x, v[a].y - v[b].y)), w, h, mat, im: m.dens ? 1 / ((w * h) / 2500 * m.dens) : 0, hp: m.hp, maxhp: m.hp, cx: x, cy: y, minx: 0, maxx: 0, miny: 0, maxy: 0, dv: 0 };
}

function physStep(W) {
  const g = PH.G * PH.H * PH.H;
  const bodies = W.bodies, balls = W.balls;
  for (const b of bodies) {
    if (!b.im) { bounds(b); continue; }
    let vx = 0, vy = 0;
    for (const p of b.v) { const dx = (p.x - p.ox) * 0.999, dy = (p.y - p.oy) * 0.999; p.ox = p.x; p.oy = p.y; p.x += dx; p.y += dy + g; vx += dx; vy += dy; }
    b.pvx = vx / 4; b.pvy = vy / 4 + g;
  }
  for (const o of balls) {
    const dx = (o.x - o.ox) * 0.999, dy = (o.y - o.oy) * 0.999;
    o.ox = o.x; o.oy = o.y; o.x += dx; o.y += dy + g; o.pvx = dx; o.pvy = dy + g;
  }
  for (let it = 0; it < PH.IT; it++) {
    for (const b of bodies) {
      if (!b.im) continue;
      for (let k = 0; k < 6; k++) {
        const a = b.v[EDGES[k][0]], c = b.v[EDGES[k][1]];
        const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy) || 1, f = ((d - b.rest[k]) / d) * 0.5;
        a.x += dx * f; a.y += dy * f; c.x -= dx * f; c.y -= dy * f;
      }
      for (const p of b.v) if (p.y > GROUND) p.y = GROUND;
      bounds(b);
    }
    for (let i = 0; i < bodies.length; i++) {
      const A = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) {
        const B = bodies[j];
        if ((!A.im && !B.im) || A.maxx < B.minx || B.maxx < A.minx || A.maxy < B.miny || B.maxy < A.miny) continue;
        boxBox(A, B);
      }
    }
    for (const o of balls) {
      for (const b of bodies) circBox(o, b);
      if (o.y + o.r > GROUND) o.y = GROUND - o.r;
    }
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) circCirc(balls[i], balls[j]);
  }
  // ground friction, then how hard everything was jolted (for damage)
  for (const b of bodies) {
    if (!b.im) continue;
    let vx = 0, vy = 0;
    for (const p of b.v) { if (p.y >= GROUND - 0.5) p.ox = p.x - (p.x - p.ox) * 0.55; vx += p.x - p.ox; vy += p.y - p.oy; }
    b.dv = Math.hypot(vx / 4 - b.pvx, vy / 4 - b.pvy) / PH.H;
  }
  for (const o of balls) {
    if (o.y + o.r >= GROUND - 0.5) o.ox = o.x - (o.x - o.ox) * (o.shot ? 0.97 : 0.6);
    o.dv = Math.hypot(o.x - o.ox - o.pvx, o.y - o.oy - o.pvy) / PH.H;
  }
}

function bounds(b) {
  let a = 1e9, c = -1e9, d = 1e9, e = -1e9, sx = 0, sy = 0;
  for (const p of b.v) { if (p.x < a) a = p.x; if (p.x > c) c = p.x; if (p.y < d) d = p.y; if (p.y > e) e = p.y; sx += p.x; sy += p.y; }
  b.minx = a; b.maxx = c; b.miny = d; b.maxy = e; b.cx = sx / 4; b.cy = sy / 4;
}

function project(b, nx, ny, out) {
  let mn = 1e9, mx = -1e9;
  for (const p of b.v) { const d = p.x * nx + p.y * ny; if (d < mn) mn = d; if (d > mx) mx = d; }
  out[0] = mn; out[1] = mx;
}
const PA = [0, 0], PB = [0, 0];
function boxBox(b1, b2) {
  let depth = 1e9, nx = 0, ny = 0, E = null, ea = null, eb = null;
  for (let q = 0; q < 2; q++) {
    const B = q ? b2 : b1;
    for (let k = 0; k < 4; k++) {
      const a = B.v[k], c = B.v[(k + 1) & 3];
      let ax = a.y - c.y, ay = c.x - a.x;
      const l = Math.hypot(ax, ay); ax /= l; ay /= l;
      project(b1, ax, ay, PA); project(b2, ax, ay, PB);
      const d = PA[0] < PB[0] ? PB[0] - PA[1] : PA[0] - PB[1];
      if (d > 0) return;
      if (-d < depth) { depth = -d; nx = ax; ny = ay; E = B; ea = a; eb = c; }
    }
  }
  const A = E === b2 ? b1 : b2;
  if ((A.cx - E.cx) * nx + (A.cy - E.cy) * ny < 0) { nx = -nx; ny = -ny; }
  let sm = 1e9, V = null;
  for (const p of A.v) { const d = nx * (p.x - E.cx) + ny * (p.y - E.cy); if (d < sm) { sm = d; V = p; } }
  resolve(V, A.im, ea, eb, E.im, nx, ny, depth);
}

function resolve(V, imA, e1, e2, imE, nx, ny, depth) {
  const tot = imA + imE;
  if (!tot || depth <= 0) return;
  const ra = imA / tot, re = imE / tot;
  const cx = nx * depth, cy = ny * depth;
  let t = Math.abs(e1.x - e2.x) > Math.abs(e1.y - e2.y) ? (V.x - cx - e1.x) / (e2.x - e1.x) : (V.y - cy - e1.y) / (e2.y - e1.y);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const lam = 1 / (t * t + (1 - t) * (1 - t));
  if (re) {
    e1.x -= cx * (1 - t) * re * lam; e1.y -= cy * (1 - t) * re * lam;
    e2.x -= cx * t * re * lam; e2.y -= cy * t * re * lam;
  }
  V.x += cx * ra; V.y += cy * ra;
  // friction: bleed off the sliding speed along the contact
  const tx = -ny, ty = nx;
  const evx = (e1.x - e1.ox) * (1 - t) + (e2.x - e2.ox) * t, evy = (e1.y - e1.oy) * (1 - t) + (e2.y - e2.oy) * t;
  const vt = ((V.x - V.ox - evx) * tx + (V.y - V.oy - evy) * ty) * PH.FR;
  V.ox += tx * vt * ra; V.oy += ty * vt * ra;
  if (re) { e1.ox -= tx * vt * re * (1 - t); e1.oy -= ty * vt * re * (1 - t); e2.ox -= tx * vt * re * t; e2.oy -= ty * vt * re * t; }
}

function circBox(o, b) {
  if (o.x + o.r < b.minx || o.x - o.r > b.maxx || o.y + o.r < b.miny || o.y - o.r > b.maxy) return;
  let inside = true, bestIn = -1e9, bi = 0, bestD = 1e9, cpx = 0, cpy = 0, ct = 0, ci = 0;
  for (let k = 0; k < 4; k++) {
    const a = b.v[k], c = b.v[(k + 1) & 3];
    const ex = c.x - a.x, ey = c.y - a.y, l2 = ex * ex + ey * ey, l = Math.sqrt(l2);
    const sd = ((o.x - a.x) * ey - (o.y - a.y) * ex) / l;
    if (sd > 0) inside = false;
    if (sd > bestIn) { bestIn = sd; bi = k; }
    let t = ((o.x - a.x) * ex + (o.y - a.y) * ey) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = a.x + ex * t, py = a.y + ey * t, d = Math.hypot(o.x - px, o.y - py);
    if (d < bestD) { bestD = d; cpx = px; cpy = py; ct = t; ci = k; }
  }
  let nx, ny, depth, k;
  if (inside) {
    k = bi;
    const a = b.v[k], c = b.v[(k + 1) & 3], l = Math.hypot(c.x - a.x, c.y - a.y);
    nx = (c.y - a.y) / l; ny = -(c.x - a.x) / l; depth = o.r - bestIn;
  } else {
    if (bestD >= o.r) return;
    k = ci; nx = (o.x - cpx) / (bestD || 1); ny = (o.y - cpy) / (bestD || 1); depth = o.r - bestD;
  }
  resolve(o, o.im, b.v[k], b.v[(k + 1) & 3], b.im, nx, ny, depth);
}

function circCirc(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r;
  if (d >= m || d === 0) return;
  const tot = a.im + b.im, k = (m - d) / d;
  // a snowball that smacks a goblin always counts as a hit
  if (a.gob !== b.gob && (a.shot || b.shot)) { const sh = a.shot ? a : b; if (speed(sh) > 180) (a.gob ? a : b).smack = true; }
  a.x -= dx * k * (a.im / tot); a.y -= dy * k * (a.im / tot);
  b.x += dx * k * (b.im / tot); b.y += dy * k * (b.im / tot);
}

// ── damage, pops and booms ──────────────────────────────
function damage(s) {
  if (s.calm > 0 || s.title) return;
  const W = s.world;
  let dirty = false;
  for (const b of W.bodies) {
    if (!b.im) continue;
    const m = MATS[b.mat];
    if (b.dv > m.th) { b.hp -= (b.dv - m.th) * 0.35; if (b.hp <= 0) { b.dead = true; dirty = true; } }
    if (b.cx > K.right + 150 || b.cy > 800) { b.dead = true; b.quiet = true; dirty = true; }
  }
  for (const o of W.balls) {
    // snowballs go SPLAT a moment after they first hit something (mega ones just keep rolling)
    if (o.shot && o.type !== 'mega') {
      if (o.splatIn == null && o.dv > 120) o.splatIn = 3;
      if (o.splatIn != null && --o.splatIn <= 0) { o.dead = true; dirty = true; }
      continue;
    }
    if (!o.gob) continue;
    o.inv = Math.max(0, o.inv - PH.H);
    if (o.dv > 700 || o.x > K.right + 40 || o.x < K.left - 40) o.hp = 0;
    else if ((o.dv > 240 || o.smack) && !o.inv) { o.hp--; o.inv = 0.35; if (o.hp > 0) bonk(s, o); }
    o.smack = false;
    if (o.hp <= 0) { o.dead = true; dirty = true; }
  }
  if (!dirty) return;
  for (const b of W.bodies) if (b.dead && !b.gone) { b.gone = true; if (!b.quiet) breakBox(s, b); }
  for (const o of W.balls) if (o.dead && o.shot && !o.gone) { o.gone = true; splat(s, o); }
  for (const o of W.balls) if (o.dead && !o.gone) { o.gone = true; popGoblin(s, o); }
  W.bodies = W.bodies.filter((b) => !b.gone);
  W.balls = W.balls.filter((o) => !o.gone);
}

function splat(s, o) {
  K.tone(140, 0.12, 'sawtooth', 0.07, 60);
  if (!s.title) K.burst(o.x, o.y, { n: 12, color: ['#ffffff', '#e4f2ff'], speed: 220, life: 0.5 });
  const R = o.r + 52;
  for (const g of s.world.balls) {
    if (!g.gob) continue;
    const d = Math.hypot(g.x - o.x, g.y - o.y);
    if (d < R + g.r) { g.smack = true; const f = 3 / (d || 1); g.ox -= (g.x - o.x) * f; g.oy -= (g.y - o.y) * f; }
  }
  for (const b of s.world.bodies) {
    if (!b.im) continue;
    for (const p of b.v) { const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy); if (d < 70 && d > 1) { const f = (1 - d / 70) * 3; p.ox -= (dx / d) * f; p.oy -= (dy / d) * f; } }
  }
}

function bonk(s, o) {
  K.sfx('hit');
  K.float(o.hp === 1 ? 'Bonk!' : 'Ouch!', o.x, o.y - o.r - 20, '#ffe08a', 24);
  K.burst(o.x, o.y - o.r, { n: 10, color: ['#c0c6d0', '#ffffff'], speed: 200, shape: 'rect' });
  K.shake(4);
}

function popGoblin(s, o) {
  s.popsThisShot++;
  const n = s.popsThisShot;
  const pts = (o.king ? 500 : 100) * n;
  K.addScore(pts, o.x, o.y - 30, '#ffe08a');
  K.sfx('pop'); K.sfx('combo', n + 2);
  K.hitstop(o.king ? 0.15 : 0.05);
  K.shake(o.king ? 14 : 6);
  K.burst(o.x, o.y, { n: o.king ? 40 : 22, color: ['#ffffff', '#bfe3ff', '#8fd3ff'], speed: 300 });
  K.burst(o.x, o.y, { n: 4, emoji: ['💨', '❄️'], speed: 150, size: 7, gravity: -50 });
  if (n >= 2) K.float(['', '', 'Double pop!', 'Triple pop!', 'Mega pop!'][Math.min(4, n)] || 'Mega pop!', o.x, o.y - 70, '#7dffb2', 30);
  if (o.king) { K.slowmo(0.6, 0.3); K.flash('#ffffff', 0.4); K.float('The King is down!', K.W / 2, 160, '#ffd27a', 36); }
}

function breakBox(s, b) {
  const col = b.mat === 'ice' ? ['#d6f0ff', '#9fd6ff', '#ffffff'] : b.mat === 'wood' ? ['#b07a40', '#8a5a2a', '#d9a066'] : ['#e0304d', '#ffd27a', '#ffffff'];
  for (let i = 0; i < 6 && s.fx.length < 60; i++) s.fx.push({ x: b.cx + K.rand(-b.w, b.w) * 0.3, y: b.cy + K.rand(-b.h, b.h) * 0.3, vx: K.rand(-200, 200), vy: K.rand(-300, -60), rot: K.rand(0, 6), vr: K.rand(-10, 10), w: K.rand(6, 14), h: K.rand(4, 9), c: K.pick(col), life: 0, max: K.rand(0.6, 1.1) });
  if (b.mat === 'gift') return popper(s, b);
  K.addScore(10, b.cx, b.cy, '#d6f0ff');
  if (b.mat === 'ice') K.tone(1400, 0.12, 'triangle', 0.1, 600); else K.tone(220, 0.12, 'square', 0.1, 90);
}

function popper(s, b) {
  K.addScore(50, b.cx, b.cy - 20, '#ffd27a');
  K.sfx('boom');
  K.shake(16);
  K.flash('#fff1c4', 0.45);
  K.hitstop(0.06);
  K.burst(b.cx, b.cy, { n: 40, color: ['#ff4d6d', '#ffd27a', '#7dffb2', '#8fd3ff', '#ffffff'], speed: 520, shape: 'rect', gravity: 300 });
  K.burst(b.cx, b.cy, { n: 6, emoji: ['🎉', '✨', '🎊'], speed: 300, size: 8 });
  // a ring push: everything nearby gets flung away
  const R = 190, P = 13;
  const push = (p) => {
    const dx = p.x - b.cx, dy = p.y - b.cy, d = Math.hypot(dx, dy);
    if (d > R || d < 1) return;
    const f = (1 - d / R) * P;
    p.ox -= (dx / d) * f; p.oy -= (dy / d) * f + f * 0.3;
  };
  for (const q of s.world.bodies) if (q.im && q !== b) q.v.forEach(push);
  for (const o of s.world.balls) push(o);
}

// ── drawing ─────────────────────────────────────────────
function drawScene(s, ctx) {
  K.backdrop(SKIES[s.li % 4]);
  // far snowy hills and pines
  ctx.fillStyle = 'rgba(220,235,255,.55)';
  ctx.beginPath(); ctx.moveTo(K.left, GROUND);
  for (let x = K.left; x <= K.right + 30; x += 30) ctx.lineTo(x, GROUND - 120 - Math.sin(x * 0.007 + 1) * 50 - Math.sin(x * 0.019) * 18);
  ctx.lineTo(K.right, GROUND); ctx.fill();
  for (let i = 0; i < 9; i++) K.emoji('🌲', 40 + i * 118 + (i % 2) * 30, GROUND - 40 - (i % 3) * 10, 52 + (i % 3) * 10, 0, 0.85);
  ctx.fillStyle = K.grad(0, GROUND, 0, K.bottom, ['#ffffff', '#dbe9fa']);
  ctx.fillRect(K.left, GROUND, K.right - K.left, K.bottom - GROUND + 2);
  K.line(K.left, GROUND + 1, K.right, GROUND + 1, 'rgba(150,180,220,.6)', 2);
  // ammo left, lined up by the sling
  if (!s.title) {
    s.ammo.forEach((t, i) => {
      const x = 30 + i * 34, y = GROUND + 26;
      drawBallAt(x, y, BALLS[t].r * 0.9, t);
    });
  }
}

function drawSling(s, ctx) {
  const bx = REST.x, by = REST.y;
  // candy-cane fork
  const cane = (x0, y0, x1, y1) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.lineCap = 'butt'; ctx.setLineDash([7, 7]); ctx.strokeStyle = '#e0304d'; ctx.lineWidth = 10; ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'round';
  };
  let px = 0, py = 0;
  if (s.drag) { px = s.drag.px; py = s.drag.py; }
  const wob = s.sling * Math.sin(K.time * 40) * 6;
  const hx = bx + px + wob, hy = by + py;
  const pocket = s.turn === 'aim' && s.ammo.length;
  // back band
  K.line(bx - 22, by - 14, hx, hy, '#a3122a', 6);
  cane(bx, GROUND, bx, by + 30);
  cane(bx, by + 30, bx - 24, by - 16);
  cane(bx, by + 30, bx + 24, by - 16);
  if (pocket && !s.title) drawBallAt(hx, hy, BALLS[s.ammo[0]].r, s.ammo[0]);
  else if (s.title) drawBallAt(hx, hy, 16, 'snow');
  K.line(bx + 22, by - 14, hx, hy, '#e0304d', 6);
  // aim arc
  if (s.turn !== 'aim' || s.title || !s.ammo.length) return;
  let v = null, x0 = hx, y0 = hy;
  if (s.drag && Math.hypot(px, py) > 12) { const k = PH.MAXV / PH.MAXPULL; v = { x: -px * k, y: -py * k }; }
  else if (s.kbd) { v = kbdVel(s); x0 = bx; y0 = by; }
  if (!v) {
    K.text('drag back ↙', bx + 10, by - 60, { size: 18, color: '#fff', alpha: 0.6 + 0.4 * Math.sin(K.time * 4), stroke: 'rgba(0,0,0,.35)', strokeWidth: 4 });
    return;
  }
  for (let i = 1; i <= 18; i++) {
    const t = i * 0.055, x = x0 + v.x * t, y = y0 + v.y * t + 0.5 * PH.G * t * t;
    if (y > GROUND) break;
    K.circle(x, y, 5 - i * 0.18, 'rgba(255,255,255,' + (1 - i / 20).toFixed(2) + ')');
  }
  if (s.kbd) {
    const p = 250 + s.kPow * (PH.MAXV - 250);
    K.rr(bx - 40, GROUND + 50, 80, 10, 5, 'rgba(0,0,0,.3)');
    K.rr(bx - 40, GROUND + 50, 80 * (p / PH.MAXV), 10, 5, '#ffb53d');
  }
}

function drawBallAt(x, y, r, type) {
  const ctx = K.ctx;
  if (type === 'mega') K.glow(x, y, r * 1.6, 'rgba(180,220,255,.6)');
  ctx.fillStyle = K.grad(x - r, y - r, x + r, y + r, type === 'triple' ? ['#e4f4ff', '#6fb7f0'] : ['#ffffff', '#b9d3ee']);
  K.circle(x, y, r, null, 'rgba(60,90,130,.35)', 2);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  K.circle(x - r * 0.35, y - r * 0.35, r * 0.25, 'rgba(255,255,255,.9)');
  if (type === 'triple') { K.circle(x + r * 0.25, y + r * 0.2, r * 0.18, 'rgba(60,120,200,.5)'); K.circle(x - r * 0.2, y + r * 0.35, r * 0.14, 'rgba(60,120,200,.5)'); }
}
function drawBall(o) {
  // a little trail while it flies
  if (!o.done) {
    const vx = (o.x - o.ox) / PH.H, vy = (o.y - o.oy) / PH.H;
    for (let i = 1; i <= 3; i++) K.circle(o.x - vx * 0.012 * i, o.y - vy * 0.012 * i, o.r * (1 - i * 0.22), 'rgba(255,255,255,' + (0.3 - i * 0.08) + ')');
  }
  drawBallAt(o.x, o.y, o.r, o.type);
}

function drawBody(b, ctx) {
  const v = b.v;
  ctx.beginPath(); ctx.moveTo(v[0].x, v[0].y); ctx.lineTo(v[1].x, v[1].y); ctx.lineTo(v[2].x, v[2].y); ctx.lineTo(v[3].x, v[3].y); ctx.closePath();
  const hurt = 1 - b.hp / b.maxhp;
  if (b.mat === 'ice') { ctx.fillStyle = 'rgba(175,222,255,.9)'; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke(); }
  else if (b.mat === 'wood') { ctx.fillStyle = '#b57c42'; ctx.fill(); ctx.strokeStyle = '#6e4520'; ctx.lineWidth = 2.5; ctx.stroke(); }
  else if (b.mat === 'stone') { ctx.fillStyle = '#8a92a6'; ctx.fill(); ctx.strokeStyle = '#555c70'; ctx.lineWidth = 3; ctx.stroke(); }
  else { ctx.fillStyle = '#d8344a'; ctx.fill(); ctx.strokeStyle = '#8a1424'; ctx.lineWidth = 2.5; ctx.stroke(); }
  // decoration along the body's own axes
  const ux = (v[1].x - v[0].x) / b.w, uy = (v[1].y - v[0].y) / b.w;
  const wx = (v[3].x - v[0].x) / b.h, wy = (v[3].y - v[0].y) / b.h;
  const P = (a, c) => [b.cx + ux * a + wx * c, b.cy + uy * a + wy * c];
  const seg = (a, c, d, e, col, lw) => { const p = P(a, c), q = P(d, e); K.line(p[0], p[1], q[0], q[1], col, lw); };
  if (b.mat === 'gift') {
    seg(-b.w / 2, 0, b.w / 2, 0, '#ffd27a', 6); seg(0, -b.h / 2, 0, b.h / 2, '#ffd27a', 6);
    const t = P(0, -b.h / 2); K.circle(t[0] - 7, t[1] - 4, 6, '#ffd27a'); K.circle(t[0] + 7, t[1] - 4, 6, '#ffd27a');
  } else if (b.mat === 'wood') {
    if (b.w > b.h) { seg(-b.w / 2 + 8, -2, b.w / 2 - 8, -2, 'rgba(110,69,32,.5)', 1.5); } else { seg(-2, -b.h / 2 + 8, -2, b.h / 2 - 8, 'rgba(110,69,32,.5)', 1.5); }
  } else if (b.mat === 'ice') {
    seg(-b.w / 2 + 6, -b.h / 2 + 6, -b.w / 2 + 16, -b.h / 2 + 6, 'rgba(255,255,255,.9)', 3);
  } else if (b.mat === 'stone') {
    seg(-b.w / 2 + 6, 0, b.w / 2 - 6, 0, 'rgba(70,75,90,.35)', 2);
  }
  if (hurt > 0.3 && b.mat !== 'stone') {
    seg(-b.w * 0.3, -b.h * 0.4, 0, 0, 'rgba(40,40,60,.6)', 1.6); seg(0, 0, -b.w * 0.05, b.h * 0.4, 'rgba(40,40,60,.6)', 1.6);
    if (hurt > 0.6) seg(0, 0, b.w * 0.35, -b.h * 0.2, 'rgba(40,40,60,.6)', 1.6);
  }
}

function drawGoblin(s, o, ctx) {
  const r = o.r, x = o.x, y = o.y;
  const sp = speed(o), scared = sp > 140 || o.inv > 0;
  const bob = Math.sin(K.time * 3 + o.id) * 1.5;
  ctx.save(); ctx.translate(x, y + bob);
  // icicle horns
  ctx.fillStyle = '#e8f7ff';
  ctx.beginPath(); ctx.moveTo(-r * 0.55, -r * 0.7); ctx.lineTo(-r * 0.75, -r * 1.35); ctx.lineTo(-r * 0.25, -r * 0.85);
  ctx.moveTo(r * 0.55, -r * 0.7); ctx.lineTo(r * 0.75, -r * 1.35); ctx.lineTo(r * 0.25, -r * 0.85); ctx.fill();
  // pointy ears
  ctx.fillStyle = '#7fb0de';
  ctx.beginPath(); ctx.moveTo(-r * 0.9, -r * 0.1); ctx.lineTo(-r * 1.45, -r * 0.45); ctx.lineTo(-r * 0.85, r * 0.25);
  ctx.moveTo(r * 0.9, -r * 0.1); ctx.lineTo(r * 1.45, -r * 0.45); ctx.lineTo(r * 0.85, r * 0.25); ctx.fill();
  // body
  ctx.fillStyle = K.grad(0, -r, 0, r, o.king ? ['#d7c6ff', '#8a6ad8'] : ['#d4efff', '#7fb5e6']);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(30,60,110,.55)'; ctx.lineWidth = 2; ctx.stroke();
  K.circle(0, r * 0.45, r * 0.45, 'rgba(255,255,255,.55)');
  // face: grumpy brows, beady eyes looking at the sling, a snaggle tooth
  const blink = !scared && (K.time * 0.7 + o.id * 0.37) % 3 < 0.1;
  const ex = r * 0.34, ey = -r * 0.12, er = scared ? r * 0.2 : r * 0.15;
  for (const sx of [-1, 1]) {
    if (blink) K.line(sx * ex - er, ey, sx * ex + er, ey, '#1b2a44', 2);
    else { K.circle(sx * ex, ey, er, '#ffffff'); K.circle(sx * ex - er * 0.35, ey + 1, er * 0.55, '#1b2a44'); }
    if (!scared) K.line(sx * (ex + er * 1.3), ey - er * 1.9, sx * (ex - er * 1.4), ey - er * 0.9, '#1b2a44', 3);
  }
  if (scared) K.circle(0, r * 0.38, r * 0.16, '#1b2a44');
  else {
    ctx.strokeStyle = '#1b2a44'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, r * 0.62, r * 0.3, -Math.PI * 0.8, -Math.PI * 0.2); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(r * 0.05, r * 0.36, r * 0.14, r * 0.14);
  }
  // helmets and crowns
  if (o.king) {
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.8); ctx.lineTo(-r * 0.6, -r * 1.35); ctx.lineTo(-r * 0.3, -r * 1.05); ctx.lineTo(0, -r * 1.5); ctx.lineTo(r * 0.3, -r * 1.05); ctx.lineTo(r * 0.6, -r * 1.35); ctx.lineTo(r * 0.6, -r * 0.8); ctx.closePath(); ctx.fill();
    K.circle(0, -r * 1.0, 3, '#e0304d');
  }
  if (o.hp >= 2 && !o.king) {
    ctx.fillStyle = '#9aa3b5';
    ctx.beginPath(); ctx.moveTo(-r * 0.75, -r * 0.55); ctx.lineTo(-r * 0.55, -r * 1.15); ctx.lineTo(r * 0.55, -r * 1.15); ctx.lineTo(r * 0.75, -r * 0.55); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5c6478'; ctx.lineWidth = 2; ctx.stroke();
    K.line(-r * 0.8, -r * 0.55, r * 0.8, -r * 0.55, '#5c6478', 3);
  }
  if (o.king && o.hp < o.maxhp) for (let i = 0; i < o.maxhp; i++) K.circle((i - (o.maxhp - 1) / 2) * 12, -r * 1.85, 4, i < o.hp ? '#ff4d6d' : 'rgba(0,0,0,.3)');
  ctx.restore();
}

function drawPanel(s, ctx) {
  const t = Math.min(1, s.panelT * 3);
  const clear = s.panel === 'clear';
  ctx.save();
  ctx.globalAlpha = t;
  K.rr(K.W / 2 - 220, 140, 440, 230, 26, 'rgba(12,20,50,.82)', 'rgba(255,255,255,.35)', 3);
  K.text(clear ? 'Fort cleared!' : 'The goblins held on!', K.W / 2, 185, { size: 38, color: clear ? '#ffe08a' : '#ffb3b3', stroke: 'rgba(0,0,0,.4)' });
  if (clear) {
    for (let i = 0; i < 3; i++) {
      const p = s.starPop[i];
      K.star(K.W / 2 + (i - 1) * 90, 262, 34, 5, 'rgba(255,255,255,.15)');
      if (p > 0) { K.glow(K.W / 2 + (i - 1) * 90, 262, 60 * p, 'rgba(255,210,90,.6)'); K.star(K.W / 2 + (i - 1) * 90, 262, 34 * p, 5, '#ffd27a', (1 - p) * 2); }
    }
    if (s.leftover) K.text(s.leftover + ' snowball' + (s.leftover > 1 ? 's' : '') + ' saved!', K.W / 2, 318, { size: 18, color: '#bfe8ff' });
  } else K.text(K.lives > 0 ? 'Out of snowballs. ' + K.lives + ' ❤️ left' : '', K.W / 2, 262, { size: 22, color: '#fff' });
  if (s.panelT > 0.9 && K.playing) K.text(clear ? (s.li >= LEVELS.length - 1 ? 'Tap to finish!' : 'Tap for the next fort') : 'Tap to try again', K.W / 2, 350, { size: 18, color: '#fff', alpha: 0.6 + 0.4 * Math.sin(K.time * 5) });
  ctx.restore();
}

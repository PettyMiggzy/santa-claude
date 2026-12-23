// TITLE: Gingerbread Dash
// A gingerbread runner sprints across snowy rooftops and candy-cane ledges. Jump gaps and chimneys (hold for
// higher, jump again in the air), slide under icicle eaves, grab sweets in a row for a growing multiplier.
// Twenty-five sweets without missing one starts a Sugar Rush. Magnets pull sweets in; a shield saves one bump.
const RUN_X = 230, GRAV = 2700, JUMP_V = -880, DJUMP_V = -820;
const STAND_H = 62, SLIDE_H = 28, HALF_W = 15;
const SWEETS = ['🍬', '🍭', '🧁', '🍩'];
const WALLS = ['#b8483e', '#3f6fb8', '#4c8a5a', '#8a5a9e', '#b5793a'];
const TRAIL = 10;
const PX_PER_M = 40;

K.game({
  title: 'Gingerbread Dash',
  icon: '🍪',
  view: 'landscape',
  scoreIcon: '🍬',
  music: 'jolly',
  snow: 60,
  loseIcon: '🍪',
  loseText: 'Crumbs!',
  how: 'Run the rooftops! Tap, Space or ↑ to jump (hold for higher, tap again in the air to double jump). Swipe down or ↓ to slide under icicles. Grab sweets in a row for a multiplier; 25 in a row starts a Sugar Rush!',

  init(s) {
    s.preview = K.phase !== 'play';
    s.p = { y: 420, vy: 0, ground: true, jumps: 0, slide: 0, flip: 0, sq: 1, run: 0, coyote: 0, holdT: 0, plat: null, jumpAge: 9 };
    s.plats = []; s.icicles = []; s.items = []; s.puffs = [];
    s.speed = 330; s.dist = 0; s.scroll = 0; s.bonus = 0; s.sweets = 0; s.streak = 0;
    s.buf = 0; s.magnet = 0; s.shield = false; s.rush = 0; s.dead = false; s.nextMile = 250; s.id = 0;
    s.trail = new Float32Array(TRAIL); s.trailI = 0;
    s.genX = K.left - 120; s.lastY = 420;
    addPlat(s, 'roof', s.genX, 1100, 420);
    s.genX += 1100;
    while (s.genX < K.right + 400) genChunk(s);
  },

  tap(s) { s.buf = 0.13; s.dragSlid = false; },
  drag(s, x, y) {
    const dy = y - K.ptr.sy, dx = x - K.ptr.sx;
    if (!s.dragSlid && dy > 36 && dy > Math.abs(dx)) { s.dragSlid = true; s.buf = 0; slideOrSlam(s, true); }
  },
  swipe(s, dir) { if (dir === 'down' && !s.dragSlid) slideOrSlam(s, true); },
  key(s, k) {
    if (k === 'space' || k === 'up') s.buf = 0.13;
    if (k === 'down') slideOrSlam(s, false);
  },

  update(s, dt) {
    if (s.dead) return;
    const p = s.p;
    s.rush = Math.max(0, s.rush - dt);
    s.magnet = Math.max(0, s.magnet - dt);
    s.speed = K.ramp(330, 640, 210) * (s.rush > 0 ? 1.35 : 1);
    const dx = s.speed * dt;
    s.dist += dx; s.scroll += dx;
    s.genX -= dx;
    while (s.genX < K.right + 400) genChunk(s);
    for (const q of s.plats) {
      q.x -= dx;
      if (q.amp) { const ny = q.baseY + Math.sin(K.time * q.freq + q.ph) * q.amp; q.dy = ny - q.y; q.y = ny; }
    }
    for (const c of s.icicles) c.x -= dx;
    for (const it of s.items) it.x -= dx;
    s.plats = s.plats.filter((q) => q.x + q.w > K.left - 60);
    s.icicles = s.icicles.filter((c) => c.x + c.w > K.left - 60);

    // ── jumping ──
    const held = K.ptr.down || K.key('space') || K.key('up');
    s.buf -= dt; p.jumpAge += dt;
    if (p.ground) { p.coyote = 0.1; p.jumps = 0; } else p.coyote -= dt;
    if (s.buf > 0) {
      if (p.ground || p.coyote > 0) {
        p.vy = JUMP_V; p.ground = false; p.coyote = 0; p.jumps = 1; p.holdT = 0; p.slide = 0; p.jumpAge = 0; s.buf = 0;
        p.sq = 0.75; K.tween(p, { sq: 1 }, 0.25, 'back');
        K.sfx('jump');
        K.burst(RUN_X, p.y, { n: 6, color: '#ffffff', speed: 120, angle: -Math.PI / 2, spread: 1.2, size: 5 });
      } else if (p.jumps < 2) {
        p.vy = DJUMP_V; p.jumps = 2; p.holdT = 0.1; s.buf = 0; p.slide = 0;
        p.flip = 0; K.tween(p, { flip: -Math.PI * 2 }, 0.45, 'out');
        K.tone(520, 0.15, 'square', 0.1, 1040);
        K.burst(RUN_X, p.y - 20, { n: 10, color: ['#ffe08a', '#ffffff'], speed: 160, shape: 'star', size: 5 });
      }
    }
    let g = GRAV;
    if (p.vy < 0) {
      if (held && p.holdT < 0.22) { g *= 0.42; p.holdT += dt; }
      else if (!held) g *= 1.9;
    }
    p.vy = Math.min(1600, p.vy + g * dt);
    const prevY = p.y;
    if (p.ground && p.plat) {
      // ride the platform; walk off its end and you fall
      if (p.plat.x > RUN_X + HALF_W || p.plat.x + p.plat.w < RUN_X - HALF_W) { p.ground = false; p.plat = null; }
      else { p.y = p.plat.y; p.vy = 0; }
    }
    if (!p.ground) {
      p.y += p.vy * dt;
      if (p.vy >= 0) for (const q of s.plats) {
        if (q.x < RUN_X + HALF_W && q.x + q.w > RUN_X - HALF_W && prevY <= q.y + 6 + (q.dy > 0 ? q.dy : 0) && p.y >= q.y) { land(s, q); break; }
      }
    }
    if (p.slide > 0) { p.slide -= dt; if (K.key('down') && p.ground) p.slide = Math.max(p.slide, 0.08); }
    p.run += dt * s.speed / 32;

    // ── bumps ──
    const top = p.y - (p.slide > 0 ? SLIDE_H : STAND_H);
    for (const q of s.plats) {
      if (q.kind === 'cane' || q === p.plat) continue;
      if (q.x < RUN_X + HALF_W && q.x + q.w > RUN_X - HALF_W && p.y > q.y + 2) {
        if (p.y - q.y < 16 && q.x > RUN_X - 4) { land(s, q); continue; } // a small lip: step up onto it
        if (bump(s, q.x, q.y, q.kind === 'chimney' ? 'Bonk! A chimney!' : 'Splat into a wall!', q)) return;
      }
    }
    for (const c of s.icicles) {
      if (!c.broken && c.x < RUN_X + HALF_W && c.x + c.w > RUN_X - HALF_W && top < c.bottom) {
        if (bump(s, c.x, c.bottom, 'Ouch, icicles!', null, c)) return;
      }
    }
    if (p.y > K.bottom + 60) {
      if (s.rush > 0 || s.shield) {
        // the rush (or the shield) bounces you back out of the gap
        if (s.rush <= 0) popShield(s);
        p.y = K.bottom + 40; p.vy = -1350; p.jumps = 1; p.holdT = 1;
        K.sfx('power'); K.burst(RUN_X, K.bottom - 10, { n: 20, color: ['#8fe8ff', '#ffffff'], speed: 300, angle: -Math.PI / 2 });
      } else return fall(s);
    }

    // ── sweets and power-ups ──
    const px = RUN_X, py = p.y - (p.slide > 0 ? 16 : 32);
    for (const it of s.items) {
      if (it.got) continue;
      if (s.magnet > 0 && it.kind !== 'magnet' && it.kind !== 'shield' && it.x < px + 320 && it.x > px - 40) {
        const ddx = px - it.x, ddy = py - it.y, d = Math.hypot(ddx, ddy) || 1;
        const pull = Math.min(d, 900 * dt);
        it.x += ddx / d * pull; it.y += ddy / d * pull;
      }
      if (Math.abs(it.x - px) < 32 && Math.abs(it.y - py) < 40) collect(s, it);
      else if (it.x < px - 50 && !it.missed && (it.kind === 'sweet' || it.kind === 'gold')) {
        it.missed = true;
        if (s.streak >= 5) K.float('Streak lost', RUN_X, p.y - 90, '#ffb3b3', 20);
        s.streak = 0;
      }
    }
    s.items = s.items.filter((it) => !it.got && it.x > K.left - 60);

    // ── score + milestones ──
    const m = Math.floor(s.dist / PX_PER_M);
    K.score = m + s.bonus;
    K.combo = s.streak;
    if (m >= s.nextMile) {
      const big = s.nextMile % 1000 === 0;
      if (s.nextMile % 500 === 0) K.levelUp(s.nextMile + ' m! Faster!');
      else K.banner(s.nextMile + ' m!', big ? 'Unstoppable!' : 'Keep running!');
      K.sfx('bell'); K.burst(RUN_X, p.y - 60, { n: 16, color: ['#ffe08a', '#ffffff'], speed: 220, shape: 'star' });
      s.nextMile += 250;
    }

    // smoke, rush trail
    for (const q of s.plats) if (q.kind === 'chimney' && q.smoke && Math.random() < dt * 6 && s.puffs.length < 40) s.puffs.push({ x: q.x + q.w / 2, y: q.y - 6, r: K.rand(6, 10), life: 0 });
    for (const f of s.puffs) { f.life += dt; f.y -= 40 * dt; f.x -= dx * 0.8; f.r += 12 * dt; }
    s.puffs = s.puffs.filter((f) => f.life < 1.5);
    s.trailI = (s.trailI + 1) % TRAIL; s.trail[s.trailI] = p.y;
    if (s.rush > 0 && Math.random() < dt * 30) K.burst(RUN_X - 20, p.y - 30, { n: 1, color: ['#ff6b6b', '#ffd84a', '#7dffb2', '#8fd3ff', '#c99bff'], speed: 60, size: 6, gravity: 0, life: 0.4, angle: Math.PI, spread: 0.3 });
  },

  draw(s) {
    const ctx = K.ctx, p = s.p;
    const title = s.preview && K.phase === 'title';
    const scroll = s.scroll + (title ? K.time * 120 : 0);
    drawSky(scroll);
    for (const q of s.plats) if (q.kind === 'roof') drawRoof(q);
    for (const q of s.plats) if (q.kind === 'chimney') drawChimney(q);
    for (const f of s.puffs) K.circle(f.x, f.y, f.r, 'rgba(210,210,225,' + 0.5 * (1 - f.life / 1.5) + ')');
    for (const q of s.plats) if (q.kind === 'cane') drawCane(q);
    for (const c of s.icicles) drawIcicles(c);
    for (const it of s.items) {
      if (it.got) continue;
      const bob = Math.sin(K.time * 5 + it.x * 0.05) * 4;
      if (it.kind === 'gold') K.glow(it.x, it.y, 36, 'rgba(255,220,90,.9)', 0.7);
      if (it.kind === 'magnet' || it.kind === 'shield') {
        K.glow(it.x, it.y, 44, it.kind === 'shield' ? 'rgba(120,220,255,.9)' : 'rgba(255,120,120,.9)', 0.8);
        K.circle(it.x, it.y + bob, 26, 'rgba(255,255,255,.18)', 'rgba(255,255,255,.7)', 2);
      }
      K.emoji(it.ch, it.x, it.y + bob, it.kind === 'sweet' ? 30 : 36, it.kind === 'sweet' ? Math.sin(K.time * 3 + it.x) * 0.3 : 0);
    }
    // rush afterimages
    if (s.rush > 0) {
      for (let i = 1; i < TRAIL; i += 3) {
        const y = s.trail[(s.trailI - i + TRAIL * 2) % TRAIL];
        ctx.globalAlpha = 0.25 * (1 - i / TRAIL);
        drawRunner(s, RUN_X - i * 9, y, 0);
      }
      ctx.globalAlpha = 1;
    }
    if (!s.dead) drawRunner(s, RUN_X, p.y, title ? K.time * 12 : p.run);
    if (s.shield && !s.dead) {
      K.glow(RUN_X, p.y - 32, 56, 'rgba(120,220,255,.6)', 0.6 + 0.2 * Math.sin(K.time * 6));
      K.circle(RUN_X, p.y - 32, 42, null, 'rgba(180,240,255,.7)', 3);
    }
    if (s.magnet > 0 && !s.dead) K.emoji('🧲', RUN_X + 4, p.y - 86 + Math.sin(K.time * 8) * 3, 24, Math.sin(K.time * 10) * 0.2, s.magnet < 1.5 && Math.sin(K.time * 20) > 0 ? 0.3 : 1);
    if (title) return;
    // in-world HUD
    K.text(Math.floor(s.dist / PX_PER_M) + ' m', K.W / 2, 34, { size: 28, color: '#ffffff', stroke: 'rgba(30,20,60,.55)', strokeWidth: 5 });
    if (s.streak >= 2) {
      const mul = streakMul(s);
      K.text('🍬 ' + s.streak + (mul > 1 ? '  x' + mul : ''), K.W / 2, 68, { size: 20, color: mul > 1 ? '#ffe08a' : '#ffffff', stroke: 'rgba(30,20,60,.5)', strokeWidth: 4 });
      const t = (s.streak % 25) / 25;
      K.rr(K.W / 2 - 60, 84, 120, 7, 4, 'rgba(255,255,255,.2)');
      K.rr(K.W / 2 - 60, 84, 120 * t, 7, 4, '#ff7eb6');
    }
    if (s.rush > 0) K.text('SUGAR RUSH ' + Math.ceil(s.rush), K.W / 2, 110, { size: 26, color: '#ffd84a', stroke: '#a0306a', strokeWidth: 6 });
    if (K.runTime < 3.5) K.text('Tap / Space to jump · swipe down / ↓ to slide', K.W / 2, 150, { size: 20, color: '#ffffff', alpha: Math.min(1, 3.5 - K.runTime) });
  },
});

// ── level generation ────────────────────────────────────
function addPlat(s, kind, x, w, y, extra) {
  const q = { kind, x, w, y, baseY: y, id: s.id++, col: K.pick(WALLS), dy: 0, amp: 0 };
  if (extra) Object.assign(q, extra);
  s.plats.push(q);
  return q;
}
function genChunk(s) {
  const m = (s.dist + s.genX - RUN_X) / PX_PER_M;
  const v = K.ramp(330, 640, 210);
  const roll = Math.random();
  if (m > 40 && roll < 0.25) return caneChunk(s, v, m);
  let gap = K.rand(80, v * 0.42);
  if (m > 150 && roll < 0.38) gap = v * K.rand(0.62, 0.72); // a double-jump gap
  const y = K.clamp(s.lastY + K.rand(-70, 70), 330, 450);
  const w = K.rand(380, 760);
  const x = s.genX + gap;
  sweetArc(s, s.genX, x, s.lastY, y, gap > v * 0.5 ? 170 : 110);
  addPlat(s, 'roof', x, w, y);
  fillRoof(s, x, w, y, m, v);
  s.genX = x + w; s.lastY = y;
}
function caneChunk(s, v, m) {
  let x = s.genX;
  let y = s.lastY;
  const n = K.randi(2, 3);
  for (let i = 0; i < n; i++) {
    const gap = K.rand(90, v * 0.38);
    const ny = K.clamp(y + K.rand(-90, 40), 250, 400);
    const w = K.rand(150, 230);
    sweetArc(s, x, x + gap, y, ny, 100);
    const moving = m > 300 && K.chance(0.5);
    addPlat(s, 'cane', x + gap, w, ny, moving ? { amp: K.rand(30, 55), freq: K.rand(1.6, 2.4), ph: K.rand(0, 6) } : null);
    if (K.chance(0.5)) for (let k = 0; k < 3; k++) addItem(s, x + gap + w * (0.25 + k * 0.25), ny - 44, 'sweet');
    x += gap + w; y = ny;
  }
  s.genX = x; s.lastY = y;
}
function fillRoof(s, x, w, y, m, v) {
  // keep a runway after landing, then place a chimney, an icicle eave or a sweet line
  let cx = x + Math.max(170, v * 0.6);
  // power-ups float over the clear runway at the start of a roof
  if (m > 50 && K.chance(K.ramp(0.12, 0.2, 200))) addItem(s, x + Math.max(110, v * 0.35), y - 120, K.chance(0.5) ? 'magnet' : 'shield');
  while (cx < x + w - 140) {
    const r = Math.random();
    if (r < 0.38) {
      const h = K.rand(56, m > 200 ? 100 : 80), cw = 54;
      addPlat(s, 'chimney', cx, cw, y - h, { smoke: m > 100 && K.chance(0.4), roofY: y });
      addItem(s, cx + cw / 2, y - h - 60, K.chance(0.12) ? 'gold' : 'sweet');
      if (m > 400 && K.chance(0.35) && cx + 200 < x + w - 100) { addPlat(s, 'chimney', cx + 150, cw, y - K.rand(56, 90), { roofY: y }); cx += 150; }
      cx += cw + K.rand(170, 260);
    } else if (r < 0.62 && m > 60) {
      const cw = K.rand(100, 170);
      s.icicles.push({ x: cx, w: cw, bottom: y - 42, broken: false });
      for (let k = 0; k < 3; k++) addItem(s, cx + cw * (k + 0.5) / 3, y - 16, 'sweet');
      cx += cw + K.rand(190, 260);
    } else {
      for (let k = 0; k < 5; k++) addItem(s, cx + k * 34, y - 40, 'sweet');
      cx += 5 * 34 + K.rand(100, 180);
    }
  }
  
}
function sweetArc(s, x0, x1, y0, y1, h) {
  if (x1 - x0 < 120) return;
  const n = Math.max(3, Math.floor((x1 - x0 + 60) / 46));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    addItem(s, K.lerp(x0 - 20, x1 + 20, t), K.lerp(y0, y1, t) - 50 - 4 * h * t * (1 - t), i === n >> 1 && K.chance(0.15) ? 'gold' : 'sweet');
  }
}
function addItem(s, x, y, kind) {
  const ch = kind === 'gold' ? '🌟' : kind === 'magnet' ? '🧲' : kind === 'shield' ? '🛡️' : K.pick(SWEETS);
  s.items.push({ x, y, kind, ch, got: false, missed: false });
}

// ── moves ───────────────────────────────────────────────
function land(s, q) {
  const p = s.p;
  const hard = p.vy > 900;
  p.y = q.y; p.vy = 0; p.ground = true; p.plat = q; p.jumps = 0; p.flip = 0;
  p.sq = hard ? 1.35 : 1.18; K.tween(p, { sq: 1 }, 0.25, 'back');
  if (s.slam) { s.slam = false; p.slide = 0.55; K.shake(4); K.sfx('pop'); }
  K.burst(RUN_X, q.y, { n: hard ? 10 : 5, color: q.kind === 'cane' ? ['#ffffff', '#ff6b6b'] : '#ffffff', speed: hard ? 200 : 110, angle: -Math.PI / 2, spread: 1.4, size: 5, gravity: 600 });
}
function slideOrSlam(s, fromTouch) {
  const p = s.p;
  if (s.dead || s.preview) return;
  if (p.ground) {
    if (p.slide <= 0) { K.sfx('whoosh'); K.burst(RUN_X + 10, p.y, { n: 6, color: '#ffffff', speed: 140, angle: -Math.PI * 0.8, spread: 0.5, size: 5 }); }
    p.slide = 0.65;
  } else {
    // a tap that turns into a swipe down: cancel the fresh hop and slam into a slide
    p.vy = Math.max(p.vy, fromTouch && p.jumpAge < 0.2 ? 1400 : 1200);
    s.slam = true; p.holdT = 1;
    K.tone(700, 0.15, 'square', 0.08, 200);
  }
}
function collect(s, it) {
  it.got = true;
  const p = s.p;
  if (it.kind === 'magnet') {
    s.magnet = 8; K.sfx('power'); K.banner('Sweet magnet!', 'Sweets fly to you');
    K.burst(it.x, it.y, { n: 16, color: ['#ff6b6b', '#ffffff'], speed: 220, shape: 'star' });
    return;
  }
  if (it.kind === 'shield') {
    s.shield = true; K.sfx('power'); K.banner('Icing shield!', 'Saves you from one bump');
    K.burst(it.x, it.y, { n: 16, color: ['#8fe8ff', '#ffffff'], speed: 220, shape: 'star' });
    return;
  }
  s.streak++; s.sweets++;
  const mul = streakMul(s);
  const pts = (it.kind === 'gold' ? 50 : 5) * mul;
  s.bonus += pts;
  K.float('+' + pts, it.x, it.y - 20, it.kind === 'gold' ? '#ffd84a' : mul > 1 ? '#ffe08a' : '#ffffff', it.kind === 'gold' ? 30 : 20);
  if (it.kind === 'gold') { K.sfx('sparkle'); K.burst(it.x, it.y, { n: 14, color: ['#ffd84a', '#ffffff'], speed: 220, shape: 'star' }); }
  else { K.sfx('combo', Math.min(20, s.streak % 20 + 1)); K.burst(it.x, it.y, { n: 4, color: ['#ff7eb6', '#ffffff', '#8fd3ff'], speed: 120, size: 4, gravity: 200 }); }
  if (s.streak % 25 === 0) {
    s.rush = 4.5;
    K.banner('SUGAR RUSH!', 'Smash through everything');
    K.sfx('win'); K.flash('#ffd0ec', 0.35); K.shake(6);
  } else if (s.streak % 10 === 0) K.float('x' + streakMul(s) + ' sweets!', RUN_X, p.y - 110, '#9ff0b4', 26);
}
function streakMul(s) { return Math.min(5, 1 + Math.floor(s.streak / 10)); }
function popShield(s) {
  s.shield = false;
  K.sfx('pop'); K.flash('#bff0ff', 0.3); K.shake(8);
  K.burst(RUN_X, s.p.y - 32, { n: 22, color: ['#8fe8ff', '#ffffff'], speed: 280, shape: 'star' });
  K.float('Shield saved you!', RUN_X, s.p.y - 100, '#bff0ff', 24);
}
// returns true when the run ends
function bump(s, x, y, why, plat, ice) {
  const p = s.p;
  if (s.rush > 0 || s.shield) {
    if (s.rush <= 0) popShield(s);
    else { K.sfx('boom'); K.shake(8); K.hitstop(0.04); }
    if (ice) { ice.broken = true; K.burst(ice.x + ice.w / 2, ice.bottom - 20, { n: 20, color: ['#dff6ff', '#9fdcff', '#ffffff'], speed: 300, shape: 'rect' }); }
    if (plat) {
      // smash the chimney away, or hop up onto the wall
      if (plat.kind === 'chimney') { plat.w = 0; plat.x = -9999; K.burst(x + 20, y + 30, { n: 24, color: ['#b8483e', '#7a2a22', '#ffffff'], speed: 320, shape: 'rect' }); }
      else { p.y = plat.y; p.vy = -500; p.ground = false; p.jumps = 1; }
    }
    s.bonus += 25; K.float('Smash! +25', RUN_X + 40, p.y - 80, '#ffd84a', 24);
    return false;
  }
  s.dead = true;
  K.hitstop(0.12); K.shake(18); K.sfx('hit');
  K.burst(RUN_X + 10, p.y - 30, { n: 28, color: ['#b5651d', '#8a4512', '#ffffff', '#e63946', '#2fb36b'], speed: 320, shape: 'rect', size: 8 });
  K.burst(RUN_X + 10, p.y - 40, { n: 4, emoji: '🍪', speed: 260, life: 1.2 });
  K.over(why);
  return true;
}
function fall(s) {
  s.dead = true;
  K.tone(600, 0.6, 'sine', 0.18, 120);
  K.over('Fell off the rooftops!');
}

// ── drawing ─────────────────────────────────────────────
function hash(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function drawSky(scroll) {
  const ctx = K.ctx;
  K.backdrop(['#1a1446', '#4a2f78', '#c26a8a']);
  // stars and moon
  for (let i = 0; i < 40; i++) {
    const x = K.left + hash(i) * (K.right - K.left), y = K.top + hash(i + 50) * 220;
    ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(K.time + i));
    K.circle(x, y, 1 + hash(i + 9) * 1.4, '#ffffff');
  }
  ctx.globalAlpha = 1;
  K.glow(780, 110, 130, 'rgba(255,240,200,.35)');
  K.circle(780, 110, 40, '#fff3d2');
  K.circle(764, 100, 8, 'rgba(220,200,160,.5)'); K.circle(792, 124, 6, 'rgba(220,200,160,.5)');
  // far hills
  ctx.beginPath(); ctx.moveTo(K.left, K.bottom);
  for (let x = K.left; x <= K.right + 20; x += 20) ctx.lineTo(x, 330 + Math.sin((x + scroll * 0.08) * 0.004) * 34 + Math.sin((x + scroll * 0.08) * 0.013) * 14);
  ctx.lineTo(K.right, K.bottom); ctx.closePath(); ctx.fillStyle = '#4b3f86'; ctx.fill();
  // a sleepy town in the distance
  const off = scroll * 0.25, bw = 64;
  const i0 = Math.floor((K.left + off) / bw) - 1, i1 = Math.ceil((K.right + off) / bw) + 1;
  for (let i = i0; i <= i1; i++) {
    const x = i * bw - off, h = 50 + hash(i) * 100, top = 480 - h;
    ctx.fillStyle = '#2e2860'; ctx.fillRect(x, top, bw - 6, h + 200);
    ctx.beginPath(); ctx.moveTo(x - 4, top); ctx.lineTo(x + (bw - 6) / 2, top - 22 - hash(i + 3) * 14); ctx.lineTo(x + bw - 2, top); ctx.closePath(); ctx.fill();
    if (hash(i + 7) > 0.4) K.rr(x + 14, top + 22, 12, 14, 2, 'rgba(255,214,120,.55)');
    if (hash(i + 11) > 0.6) K.rr(x + 34, top + 48, 12, 14, 2, 'rgba(255,214,120,.45)');
  }
}
function drawRoof(q) {
  const ctx = K.ctx, x = q.x, w = q.w, y = q.y;
  if (x > K.right + 20 || x + w < K.left - 20) return;
  ctx.fillStyle = q.col; ctx.fillRect(x, y, w, K.bottom - y + 10);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x + w - 14, y, 14, K.bottom - y + 10);
  // windows
  for (let wx = x + 34, k = 0; wx < x + w - 60; wx += 90, k++) {
    for (let r = 0; r < 2; r++) {
      const lit = hash(q.id * 31 + k * 7 + r) > 0.35;
      K.rr(wx, y + 46 + r * 70, 36, 40, 4, lit ? '#ffd877' : '#2a2448');
      if (lit) K.glow(wx + 18, y + 66 + r * 70, 40, 'rgba(255,210,120,.35)');
      K.line(wx + 18, y + 46 + r * 70, wx + 18, y + 86 + r * 70, 'rgba(0,0,0,.25)', 3);
    }
  }
  // the snowy ledge with drips
  K.rr(x - 6, y - 10, w + 12, 20, 10, '#ffffff');
  ctx.fillStyle = '#ffffff';
  for (let dx = x + 10; dx < x + w - 10; dx += 38) {
    const d = 8 + hash(q.id + dx * 0.1) * 12;
    ctx.beginPath(); ctx.ellipse(dx, y + 8, 9, d, 0, 0, Math.PI * 2); ctx.fill();
  }
  K.rr(x - 6, y - 10, w + 12, 6, 3, '#e6f2ff');
  // twinkle lights along the ledge
  for (let dx = x + 20, k = 0; dx < x + w - 10; dx += 44, k++) {
    const c = ['#ff6b6b', '#ffd84a', '#7dffb2', '#8fd3ff'][(k + q.id) % 4];
    K.circle(dx, y + 18, 4, (k + Math.floor(K.time * 3)) % 3 ? c : '#ffffff');
  }
}
function drawChimney(q) {
  if (q.w <= 0 || q.x > K.right + 20 || q.x + q.w < K.left - 20) return;
  const ctx = K.ctx, x = q.x, w = q.w, y = q.y, h = q.roofY - y;
  K.rr(x, y, w, h + 4, 3, '#9a3b2f');
  for (let r = 0; r * 14 < h; r++) {
    const by = y + 10 + r * 14;
    K.line(x, by, x + w, by, 'rgba(0,0,0,.2)', 2);
    const off = r % 2 ? 14 : 0;
    for (let bx = x + off + 14; bx < x + w; bx += 28) K.line(bx, by - 14, bx, by, 'rgba(0,0,0,.15)', 2);
  }
  K.rr(x - 6, y - 4, w + 12, 14, 4, '#7a2a22');
  K.rr(x - 8, y - 12, w + 16, 12, 6, '#ffffff');
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(x + w - 8, y + 10, 8, h - 10);
}
function drawCane(q) {
  if (q.x > K.right + 20 || q.x + q.w < K.left - 20) return;
  const ctx = K.ctx, x = q.x, w = q.w, y = q.y;
  ctx.save();
  K.rr(x, y, w, 18, 9, '#ffffff');
  ctx.beginPath(); ctx.rect(x, y, w, 18); ctx.clip();
  ctx.strokeStyle = '#e63946'; ctx.lineWidth = 8; ctx.beginPath();
  for (let sx = x - 20; sx < x + w + 20; sx += 22) { ctx.moveTo(sx, y + 20); ctx.lineTo(sx + 16, y - 2); }
  ctx.stroke();
  ctx.restore();
  K.rr(x, y, w, 18, 9, null, 'rgba(120,0,20,.35)', 2);
  // the hook ends and a frosting of snow
  ctx.beginPath(); ctx.arc(x + w, y - 8, 17, Math.PI * 0.5, -Math.PI * 0.3, true);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.stroke();
  ctx.strokeStyle = '#e63946'; ctx.lineWidth = 6; ctx.setLineDash(CANE_DASH); ctx.stroke(); ctx.setLineDash(NO_DASH);
  K.rr(x + 6, y - 6, w - 12, 8, 4, 'rgba(255,255,255,.95)');
  if (q.amp) K.line(x + w / 2, y + 18, x + w / 2, y + 36, 'rgba(255,255,255,.4)', 2);
}
const CANE_DASH = [7, 7];
const NO_DASH = [];
function drawIcicles(c) {
  if (c.broken || c.x > K.right + 20 || c.x + c.w < K.left - 20) return;
  const ctx = K.ctx, x = c.x, w = c.w, b = c.bottom;
  // a frosty eave hanging from above
  ctx.fillStyle = K.grad(0, K.top, 0, b - 30, ['rgba(80,60,120,0)', '#5a3a2a']);
  ctx.fillRect(x + 6, K.top, 10, b - 30 - K.top); ctx.fillRect(x + w - 16, K.top, 10, b - 30 - K.top);
  K.rr(x - 8, b - 44, w + 16, 22, 6, '#6b4426');
  K.rr(x - 10, b - 50, w + 20, 10, 5, '#ffffff');
  ctx.fillStyle = '#bfeaff';
  ctx.beginPath();
  for (let ix = x; ix < x + w - 4; ix += 16) {
    const len = 18 + hash(ix * 0.37) * 10;
    ctx.moveTo(ix, b - 24); ctx.lineTo(ix + 8, b - 24 + len); ctx.lineTo(ix + 16, b - 24);
  }
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.7)';
  for (let ix = x + 3; ix < x + w - 4; ix += 16) ctx.fillRect(ix, b - 24, 3, 8);
  // a little "duck!" sign
  if (c.x > RUN_X) K.text('⬇', x + w / 2, b - 70 + Math.sin(K.time * 8) * 4, { size: 22, color: '#bfeaff', alpha: 0.85 });
}
function drawRunner(s, x, y, run) {
  const ctx = K.ctx, p = s.p;
  const sliding = p.slide > 0 && p.ground;
  ctx.save();
  ctx.translate(x, y);
  if (sliding) { ctx.translate(-6, -10); ctx.rotate(-1.25); ctx.translate(0, 10); }
  ctx.scale(1 / Math.sqrt(p.sq), p.sq);
  if (p.flip) { ctx.translate(0, -32); ctx.rotate(p.flip); ctx.translate(0, 32); }
  const air = !p.ground && !s.preview;
  const sw = air ? 0.5 : Math.sin(run) * 0.75;
  const body = '#b8661f', dark = '#7a3e12', icing = '#ffffff';
  // legs
  for (const side of [-1, 1]) {
    ctx.save(); ctx.translate(side * 6, -20); ctx.rotate(sliding ? 0.3 * side : side * sw + (air ? side * 0.3 : 0));
    K.rr(-6, 0, 12, 22, 6, body, dark, 2);
    K.line(-4, 16, 4, 16, icing, 2);
    ctx.restore();
  }
  // arms
  for (const side of [-1, 1]) {
    ctx.save(); ctx.translate(side * 12, -40); ctx.rotate(-side * (0.9 + (air ? 1 : 0)) + side * sw * 0.6);
    K.rr(-5, -4, 10, 20, 5, body, dark, 2);
    K.line(-3, 11, 3, 11, icing, 2);
    ctx.restore();
  }
  // body and head
  K.rr(-14, -46, 28, 30, 11, body, dark, 2);
  K.circle(0, -38, 3, '#e63946'); K.circle(0, -28, 3, '#2fb36b');
  ctx.beginPath(); ctx.moveTo(-10, -20); for (let i = 0; i < 5; i++) ctx.lineTo(-10 + i * 5, i % 2 ? -17 : -21); ctx.strokeStyle = icing; ctx.lineWidth = 2; ctx.stroke();
  K.circle(0, -58, 15, body, dark, 2);
  K.circle(-5, -61, 2.6, '#ffffff'); K.circle(5, -61, 2.6, '#ffffff');
  K.circle(-5, -61, 1.2, '#2a1406'); K.circle(5, -61, 1.2, '#2a1406');
  ctx.beginPath(); ctx.arc(0, -56, 6, 0.3, Math.PI - 0.3); ctx.strokeStyle = icing; ctx.lineWidth = 2; ctx.stroke();
  // a jaunty scarf
  K.rr(-12, -46, 24, 6, 3, '#e63946');
  K.rr(4, -44, 6, 14 + (air ? 0 : Math.sin(run * 2) * 2), 3, '#e63946');
  ctx.restore();
}

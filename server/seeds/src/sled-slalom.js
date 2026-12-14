// TITLE: Sled Slalom
// A sled race down a snowy mountain to the village. Steer between the flag gates to build a combo,
// dodge trees, rocks and snowmen, hit ramps for airtime and tap to spin (but land straight!).
const FINISH_M = 3000; // metres to the village
const PX_PER_M = 20;
const SLED_Y = 290; // where the sled sits on screen; the slope scrolls up past it
const LANES = [70, 170, 270, 370, 470];
// new things on the slope as you get further down
const STAGES = [
  { m: 0, name: 'Gates and pines' },
  { m: 450, name: 'Ramps! Tap in the air to spin' },
  { m: 1000, name: 'Boost ice and rocks' },
  { m: 1600, name: 'Reindeer crossing!' },
  { m: 2250, name: 'The steep final run' },
];

K.game({
  title: 'Sled Slalom',
  icon: '🛷',
  how: 'Drag left and right (or hold ← →) to steer between the flags. Miss a gate or crash and you lose a heart. Ramps launch you: tap (or Space) in the air to spin, but finish the spin before you land!',
  view: 'portrait',
  lives: 3,
  scoreIcon: '🚩',
  music: 'jolly',
  snow: 40,
  loseIcon: '☃️',
  loseText: 'Wipeout!',
  winIcon: '🏁',
  winText: 'You reached the village!',

  init(s) {
    s.sled = { x: K.W / 2, vx: 0, tilt: 0, z: 0 };
    s.tx = null;
    s.dist = 0;
    s.speed = 260;
    s.objs = [];
    s.trail = [];
    s.nextY = 520;
    s.stage = 0;
    s.air = null;
    s.spin = null;
    s.boost = 0;
    s.crashT = 0;
    s.inv = 0;
    s.gates = 0;
    s.missed = 0;
    s.lines = [];
    s.finished = false;
    while (s.nextY < s.dist + 1300) spawnRow(s);
    // behind the title screen, show the course already rolling past
    if (!K.playing) { s.dist = 420; s.sled.tilt = 0.25; for (let i = 0; i < 40; i++) s.trail.push({ x: K.W / 2 - 60 + Math.sin(i / 7) * 60, y: 420 - i * 10, a: 0 }); s.trail.reverse(); }
  },

  tap(s, x) { if (s.air) trySpin(s); s.tx = x; },
  drag(s, x) { s.tx = x; },
  key(s, k) { if ((k === 'space' || k === 'up') && s.air) trySpin(s); },

  update(s, dt) {
    const sl = s.sled;
    const meters = s.dist / PX_PER_M;
    // stage milestones
    if (s.stage + 1 < STAGES.length && meters >= STAGES[s.stage + 1].m) {
      s.stage++;
      K.levelUp(STAGES[s.stage].name);
    }
    // speed: builds with distance, surges on boost ice, collapses after a crash
    const base = 300 + Math.min(380, meters * 0.13);
    let target = base * (s.boost > 0 ? 1.5 : 1);
    if (s.crashT > 0) target = base * 0.3;
    s.speed = K.lerp(s.speed, target, Math.min(1, dt * (s.crashT > 0 ? 6 : 1.2)));
    s.boost = Math.max(0, s.boost - dt);
    s.crashT = Math.max(0, s.crashT - dt);
    s.inv = Math.max(0, s.inv - dt);
    const before = s.dist;
    s.dist += s.speed * dt;
    if (!s.finished) K.score += (s.dist - before) / PX_PER_M * 0.2;

    // steering: drag target or arrow keys
    const maxLat = 560 + s.speed * 0.5;
    const kd = (K.key('right') ? 1 : 0) - (K.key('left') ? 1 : 0);
    let want;
    if (kd) { s.tx = null; want = kd * maxLat; }
    else if (s.tx != null) want = K.clamp((s.tx - sl.x) * 9, -maxLat, maxLat);
    else want = 0;
    if (s.crashT > 0) want *= 0.2;
    if (s.air) want *= 0.35; // not much steering in the air
    sl.vx = K.lerp(sl.vx, want, Math.min(1, dt * 10));
    sl.x = K.clamp(sl.x + sl.vx * dt, 40, K.W - 40);
    sl.tilt = K.lerp(sl.tilt, (sl.vx / maxLat) * 0.55, Math.min(1, dt * 10));

    // airtime and spins
    if (s.air) {
      s.air.t += dt;
      const k = s.air.t / s.air.dur;
      sl.z = Math.sin(Math.PI * Math.min(1, k)) * s.air.h;
      if (s.spin && s.spin.active) {
        s.spin.p += dt / 0.42;
        if (s.spin.p >= 1) {
          s.spin.p -= 1;
          s.spin.n++;
          K.sfx('combo', s.spin.n * 3);
          K.float(['', 'Spin!', 'Double!', 'Triple!', 'Quad!'][Math.min(4, s.spin.n)] || 'Wow!', sl.x, SLED_Y - 60 - sl.z, '#ffe08a', 26);
          if (s.spin.queued) s.spin.queued = false;
          else { s.spin.p = 0; s.spin.active = false; }
        }
      }
      if (k >= 1) land(s);
    }

    // sled trail
    if (!s.air && s.crashT <= 0) s.trail.push({ x: sl.x, y: s.dist, a: sl.tilt });
    else if (s.trail.length && s.trail[s.trail.length - 1]) s.trail.push(null);
    while (s.trail.length && (!s.trail[0] || s.trail[0].y < s.dist - SLED_Y - 40)) s.trail.shift();
    if (s.trail.length > 240) s.trail.splice(0, s.trail.length - 240);

    // spray while carving hard or boosting
    if (!s.air && (Math.abs(sl.vx) > 300 || s.boost > 0) && Math.random() < dt * 30) {
      K.burst(sl.x - Math.sign(sl.vx) * 14, SLED_Y + 18, { n: 2, color: s.boost > 0 ? ['#bfe8ff', '#ffffff'] : '#ffffff', speed: 120, angle: -Math.PI / 2 - Math.sign(sl.vx) * 1.2, spread: 0.5, gravity: 300, size: 5, life: 0.5 });
    }
    if (s.boost > 0 && Math.random() < dt * 25) s.lines.push({ x: K.rand(20, K.W - 20), y: K.H + 20, l: K.rand(60, 140), t: 0 });
    for (const l of s.lines) { l.t += dt; l.y -= s.speed * 2.2 * dt; }
    s.lines = s.lines.filter((l) => l.y + l.l > -20);

    // the slope
    while (!s.finished && s.nextY < s.dist + 1300) spawnRow(s);
    for (const o of s.objs) {
      if (o.vx) { o.x += o.vx * dt; if (o.x < 50 || o.x > K.W - 50) o.vx *= -1; o.flip = o.vx > 0; }
      if (o.done) continue;
      const dy = o.y - s.dist;
      if (o.type === 'gate' && dy <= 0) gateCheck(s, o);
      else if (o.type === 'ramp' && dy <= 0 && dy > -40) { if (Math.abs(sl.x - o.x) < o.w / 2 && !s.air && s.crashT <= 0) launch(s, o); }
      else if (o.type === 'boost' && Math.abs(dy) < 30 && Math.abs(sl.x - o.x) < o.w / 2 && !s.air) { o.done = true; s.boost = 2.2; K.sfx('power'); K.flash('#8fd3ff', 0.2); K.addScore(5, sl.x, SLED_Y - 40, '#bfe8ff'); K.shake(3); }
      else if (o.type === 'gift' && Math.abs(dy) < 26 && Math.abs(sl.x - o.x) < 30) {
        o.done = true; K.sfx('coin'); K.addScore(5, o.x, SLED_Y - 30);
        K.burst(o.x, SLED_Y, { n: 10, color: ['#ff4d6d', '#ffd27a', '#7dffb2'], speed: 160, shape: 'star' });
      } else if (o.type === 'finish' && dy <= 0) { o.done = true; finish(s); }
      else if (o.r && !s.air && s.inv <= 0 && Math.abs(dy) < o.r + 12 && Math.abs(sl.x - o.x) < o.r + 14) crash(s, o);
    }
    s.objs = s.objs.filter((o) => o.y - s.dist > -SLED_Y - 120);
  },

  draw(s, ctx) {
    drawSlope(s, ctx);
    // trail grooves
    ctx.strokeStyle = 'rgba(120,160,210,.45)'; ctx.lineWidth = 3;
    for (const side of [-9, 9]) {
      ctx.beginPath();
      let pen = false;
      for (const p of s.trail) {
        if (!p) { pen = false; continue; }
        const y = SLED_Y + 16 + (p.y - s.dist);
        if (!pen) { ctx.moveTo(p.x + side, y); pen = true; } else ctx.lineTo(p.x + side, y);
      }
      ctx.stroke();
    }
    // things on the slope, back to front
    const order = s.objs.slice().sort((a, b) => a.y - b.y);
    for (const o of order) if (o.type === 'boost' || o.type === 'ramp' || o.type === 'finish') drawObj(s, o, ctx);
    for (const o of order) if (!(o.type === 'boost' || o.type === 'ramp' || o.type === 'finish') && o.y - s.dist < 0) drawObj(s, o, ctx);
    drawSled(s, ctx);
    for (const o of order) if (!(o.type === 'boost' || o.type === 'ramp' || o.type === 'finish') && o.y - s.dist >= 0) drawObj(s, o, ctx);
    for (const l of s.lines) K.line(l.x, l.y, l.x, l.y + l.l, 'rgba(255,255,255,.7)', 3);
    drawHud(s, ctx);
  },
});

function stageAt(m) { let k = 0; for (let i = 0; i < STAGES.length; i++) if (m >= STAGES[i].m) k = i; return k; }

// one row of the course: a gate, a cluster of hazards, a ramp, boost ice or a line of gifts
function spawnRow(s) {
  const y = s.nextY, m = y / PX_PER_M, st = stageAt(m), prog = Math.min(1, m / FINISH_M);
  if (m >= FINISH_M) {
    s.objs.push({ type: 'finish', x: K.W / 2, y });
    s.finished = true;
    s.nextY = Infinity;
    return;
  }
  s.rowN = (s.rowN || 0) + 1;
  const roll = Math.random();
  // every other row is a gate, so the slalom rhythm never stops
  if (s.rowN % 2 === 1) {
    const gw = K.lerp(230, 140, prog) + K.rand(-10, 10);
    const x = s.rowN === 1 ? K.W / 2 : K.clamp((s.lastGate || K.W / 2) + K.rand(-200, 200), 40 + gw / 2, K.W - 40 - gw / 2);
    s.lastGate = x;
    s.objs.push({ type: 'gate', x, y, w: gw, color: s.rowN % 4 === 1 ? '#ff3b5c' : '#2f7fff' });
    if (Math.random() < 0.6) {
      // a pine just outside one pole makes the line tighter
      const side = Math.random() < 0.5 ? -1 : 1, tx = x + side * (gw / 2 + K.rand(50, 90));
      if (tx > 30 && tx < K.W - 30) s.objs.push({ type: 'tree', x: tx, y: y + K.rand(-20, 20), r: 22 });
    }
  } else if (st >= 1 && roll < 0.22) {
    const x = K.pick(LANES.slice(1, 4)) + K.rand(-30, 30);
    s.objs.push({ type: 'ramp', x, y, w: 96 });
    for (let k = 1; k <= 3; k++) s.objs.push({ type: 'gift', x, y: y + 70 + k * 55 });
  } else if (st >= 2 && roll < 0.38) {
    s.objs.push({ type: 'boost', x: K.pick(LANES) , y, w: 110 });
    if (Math.random() < 0.5) s.objs.push({ type: 'rock', x: K.pick(LANES), y: y + 120, r: 20 });
  } else if (st >= 3 && roll < 0.56) {
    const dir = Math.random() < 0.5 ? -1 : 1;
    s.objs.push({ type: 'deer', x: dir < 0 ? K.W - 60 : 60, y, r: 22, vx: dir * K.lerp(110, 190, prog), flip: dir > 0 });
  } else if (roll < 0.75) {
    // hazards in some lanes, always leaving two free
    const lanes = K.shuffle(LANES.slice()).slice(0, st >= 4 ? 3 : st >= 2 ? 2 : K.randi(1, 2));
    for (const lx of lanes) {
      const kind = st >= 2 && Math.random() < 0.35 ? 'rock' : Math.random() < 0.25 ? 'snowman' : 'tree';
      s.objs.push({ type: kind, x: lx + K.rand(-20, 20), y: y + K.rand(-30, 30), r: kind === 'tree' ? 22 : 20 });
    }
  } else {
    const x0 = K.pick(LANES), dir = x0 < K.W / 2 ? 1 : -1;
    for (let k = 0; k < 4; k++) s.objs.push({ type: 'gift', x: x0 + dir * k * 45, y: y + k * 40 });
  }
  s.nextY += K.lerp(300, 215, prog) + K.rand(-20, 30);
}

function gateCheck(s, o) {
  o.done = true;
  const sl = s.sled, off = Math.abs(sl.x - o.x);
  if (off < o.w / 2 - 6) {
    K.combo++;
    s.gates++;
    o.passed = 1;
    const perfect = off < o.w * 0.16;
    const pts = 10 * Math.min(K.combo, 10) + (perfect ? 15 : 0);
    K.addScore(pts, o.x, SLED_Y - 50, perfect ? '#ffe08a' : '#ffffff');
    K.sfx(perfect ? 'bell' : 'combo', K.combo);
    K.burst(o.x - o.w / 2, SLED_Y - 20, { n: 8, color: [o.color, '#ffffff'], speed: 140, shape: 'rect' });
    K.burst(o.x + o.w / 2, SLED_Y - 20, { n: 8, color: [o.color, '#ffffff'], speed: 140, shape: 'rect' });
    if (perfect) { K.float('Perfect!', sl.x, SLED_Y - 90, '#ffe08a', 26); K.burst(sl.x, SLED_Y, { n: 12, shape: 'star', color: ['#ffe08a', '#fff'], speed: 200, gravity: 0 }); }
    if (K.combo === 10 || K.combo === 25 || K.combo === 50) { K.banner(`${K.combo} gates in a row!`, 'Combo maxed: 100 a gate'); K.flash('#fff', 0.2); K.confetti(40); }
  } else {
    o.missed = 1;
    s.missed++;
    K.combo = 0;
    K.float('Missed the gate!', K.W / 2, SLED_Y - 70, '#ff9b9b', 28);
    K.hurt(o.x, SLED_Y);
  }
}

function launch(s, o) {
  o.done = true;
  const dur = 0.85 + s.speed / 1100;
  s.air = { t: 0, dur, h: 80 + s.speed * 0.06 };
  s.spin = null;
  K.sfx('jump');
  K.shake(3);
  K.burst(s.sled.x, SLED_Y + 10, { n: 16, color: '#ffffff', speed: 200, angle: -Math.PI / 2, spread: 1 });
  if (!s.toldSpin) { s.toldSpin = true; K.float('Tap to spin!', s.sled.x, SLED_Y - 110, '#ffffff', 30); }
}

function trySpin(s) {
  if (!s.spin) { s.spin = { p: 0, n: 0, active: true, queued: false }; K.sfx('whoosh'); return; }
  if (!s.spin.active) { s.spin.active = true; s.spin.p = 0; K.sfx('whoosh'); return; }
  s.spin.queued = true;
}

function land(s) {
  const sl = s.sled, sp = s.spin;
  s.air = null;
  sl.z = 0;
  const mid = sp && sp.active && sp.p > 0.15 && sp.p < 0.85;
  if (mid) {
    s.spin = null;
    K.float('Landed sideways!', sl.x, SLED_Y - 80, '#ff9b9b', 26);
    crash(s, null);
    return;
  }
  const n = sp ? sp.n + (sp.active && sp.p >= 0.85 ? 1 : 0) : 0;
  s.spin = null;
  K.shake(4);
  K.burst(sl.x, SLED_Y + 14, { n: 18, color: '#ffffff', speed: 220, angle: -Math.PI / 2, spread: 1.4 });
  if (n > 0) {
    const pts = 40 * n * (n + 1) / 2 * (1 + Math.min(K.combo, 10) * 0.1);
    K.addScore(Math.round(pts), sl.x, SLED_Y - 70, '#7dffb2');
    K.sfx(n >= 2 ? 'win' : 'power');
    K.banner(n >= 3 ? 'Triple spin!' : n === 2 ? 'Double spin!' : 'Clean spin!', `+${Math.round(pts)} trick bonus`);
    K.burst(sl.x, SLED_Y, { n: 20 + n * 6, shape: 'star', color: ['#7dffb2', '#ffe08a', '#ffffff'], speed: 280, gravity: 100 });
    if (n >= 2) K.flash('#c8ffe0', 0.25);
  } else K.sfx('pop');
}

function crash(s, o) {
  const sl = s.sled;
  s.crashT = 0.8;
  s.inv = 2.2;
  K.combo = 0;
  if (o) {
    o.done = true;
    o.hit = 1;
    K.burst(o.x, SLED_Y, { n: 18, color: o.type === 'rock' ? ['#9aa3b5', '#ffffff'] : o.type === 'tree' ? ['#2f7a4a', '#ffffff'] : ['#ffffff', '#ffd27a'], speed: 240 });
    if (o.type === 'snowman') o.smash = 1;
  }
  K.sfx('boom');
  K.slowmo(0.35, 0.4);
  K.hurt(sl.x, SLED_Y);
}

function finish(s) {
  K.sfx('bell');
  K.confetti(150);
  K.flash('#fff3c4', 0.4);
  const bonus = 200 + K.lives * 150;
  K.addScore(bonus, K.W / 2, SLED_Y - 80, '#ffe08a');
  K.banner('The village!', `+${bonus} finish bonus`);
  K.after(1.4, () => K.win('You reached the village!'));
}

// ── drawing ────────────────────────────────────────────
function hash(n) { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }

function drawSlope(s, ctx) {
  ctx.fillStyle = K.grad(0, K.top, 0, K.bottom, ['#e8f3ff', '#f7fbff', '#dcebf9']);
  ctx.fillRect(K.left, K.top, K.right - K.left, K.bottom - K.top);
  // moguls and shadows anchored to the slope
  const step = 120, first = Math.floor((s.dist - SLED_Y - 100) / step);
  for (let k = first; k < first + 12; k++) {
    const y = SLED_Y + k * step - s.dist;
    for (let j = 0; j < 2; j++) {
      const x = 60 + hash(k * 3 + j) * (K.W - 120);
      ctx.fillStyle = 'rgba(150,190,230,.18)';
      ctx.beginPath(); ctx.ellipse(x, y + j * 60, 40 + hash(k + j) * 30, 10, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // forest along both edges
  const tstep = 70, tf = Math.floor((s.dist - SLED_Y - 100) / tstep);
  // on wide screens the slope is a run through the woods: deep forest beyond the edges
  if (K.left < -20) {
    ctx.fillStyle = '#cfe0f0';
    ctx.fillRect(K.left, K.top, -K.left, K.bottom - K.top);
    ctx.fillRect(K.W, K.top, K.right - K.W, K.bottom - K.top);
  }
  for (let k = tf; k < tf + 18; k++) {
    const y = SLED_Y + k * tstep - s.dist;
    K.emoji('🌲', 18 + hash(k) * 16, y, 46 + hash(k + 9) * 16);
    K.emoji('🌲', K.W - 18 - hash(k + 4) * 16, y + 30, 46 + hash(k + 2) * 16);
    for (let c = 1; -c * 64 > K.left - 40; c++) K.emoji('🌲', -c * 64 + hash(k + c) * 20, y + (c % 2) * 35, 54);
    for (let c = 1; K.W + c * 64 < K.right + 40; c++) K.emoji('🌲', K.W + c * 64 - hash(k + c * 3) * 20, y + (c % 2) * 35, 54);
  }
}

function drawObj(s, o, ctx) {
  const y = SLED_Y + (o.y - s.dist);
  if (y < -80 || y > K.H + 80) return;
  if (o.type === 'gate') {
    const l = o.x - o.w / 2, r = o.x + o.w / 2;
    if (!o.done) { ctx.setLineDash([8, 10]); K.line(l, y, r, y, 'rgba(120,150,200,.35)', 2); ctx.setLineDash([]); }
    for (const px of [l, r]) {
      ctx.fillStyle = 'rgba(80,110,150,.25)'; ctx.beginPath(); ctx.ellipse(px + 4, y + 2, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
      K.line(px, y, px, y - 54, '#5a5a6a', 4);
      const wave = Math.sin(K.time * 8 + px) * 4;
      ctx.fillStyle = o.missed ? '#888' : o.color;
      ctx.beginPath(); ctx.moveTo(px, y - 54); ctx.lineTo(px + (px === l ? -1 : 1) * (30 + wave), y - 46); ctx.lineTo(px, y - 36); ctx.fill();
    }
    if (o.passed) K.glow(o.x, y - 20, 60, 'rgba(255,230,140,.5)', Math.max(0, 1 + (y - SLED_Y) / 200));
  } else if (o.type === 'tree') {
    ctx.fillStyle = 'rgba(80,110,150,.25)'; ctx.beginPath(); ctx.ellipse(o.x + 6, y + 10, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
    K.emoji('🌲', o.x, y - 18, 66, o.hit ? Math.sin(K.time * 30) * 0.08 : 0);
  } else if (o.type === 'rock') {
    ctx.fillStyle = 'rgba(80,110,150,.25)'; ctx.beginPath(); ctx.ellipse(o.x + 4, y + 8, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7b8496';
    ctx.beginPath(); ctx.moveTo(o.x - 26, y + 8); ctx.quadraticCurveTo(o.x - 26, y - 18, o.x - 4, y - 22); ctx.quadraticCurveTo(o.x + 24, y - 20, o.x + 26, y + 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(o.x - 4, y - 17, 15, 6, -0.1, 0, Math.PI * 2); ctx.fill();
  } else if (o.type === 'snowman') {
    if (o.smash) { K.circle(o.x - 12, y + 4, 10, '#fff'); K.circle(o.x + 10, y + 6, 12, '#f2f8ff'); K.emoji('🥕', o.x, y - 4, 20, 1); }
    else K.emoji('⛄', o.x, y - 16, 56);
  } else if (o.type === 'deer') {
    ctx.fillStyle = 'rgba(80,110,150,.25)'; ctx.beginPath(); ctx.ellipse(o.x, y + 12, 24, 7, 0, 0, Math.PI * 2); ctx.fill();
    K.emoji('🦌', o.x, y - 16 + Math.abs(Math.sin(K.time * 10)) * -4, 56, 0, 1, o.flip);
  } else if (o.type === 'gift') {
    if (o.done) return;
    K.emoji('🎁', o.x, y - 6 + Math.sin(K.time * 5 + o.y) * 4, 30);
  } else if (o.type === 'ramp') {
    ctx.fillStyle = 'rgba(80,110,150,.3)';
    ctx.fillRect(o.x - o.w / 2 + 6, y - 6, o.w, 14);
    ctx.fillStyle = K.grad(0, y - 40, 0, y, ['#ffffff', '#cfe3f5']);
    ctx.beginPath(); ctx.moveTo(o.x - o.w / 2, y + 4); ctx.lineTo(o.x - o.w / 2 + 10, y - 40); ctx.lineTo(o.x + o.w / 2 - 10, y - 40); ctx.lineTo(o.x + o.w / 2, y + 4); ctx.fill();
    K.rr(o.x - o.w / 2 + 10, y - 44, o.w - 20, 8, 4, '#ff9a3d');
    K.text('▲', o.x, y - 18, { size: 22, color: '#ff9a3d', shadow: false });
  } else if (o.type === 'boost') {
    K.rr(o.x - o.w / 2, y - 30, o.w, 60, 14, 'rgba(90,190,255,.55)', 'rgba(255,255,255,.8)', 2);
    const off = (K.time * 3) % 1;
    for (let k = 0; k < 3; k++) {
      const cy = y - 22 + ((k + off) / 3) * 44;
      ctx.beginPath(); ctx.moveTo(o.x - 22, cy - 6); ctx.lineTo(o.x, cy + 6); ctx.lineTo(o.x + 22, cy - 6);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
    }
    K.glow(o.x, y, 70, 'rgba(120,210,255,.5)');
  } else if (o.type === 'finish') {
    for (let k = 0; k < 14; k++) for (let j = 0; j < 2; j++) K.rr(30 + k * 34, y - 12 + j * 12, 34, 12, 0, (k + j) % 2 ? '#222' : '#fff');
    K.line(30, y + 12, 30, y - 110, '#8a5a3a', 8); K.line(K.W - 30, y + 12, K.W - 30, y - 110, '#8a5a3a', 8);
    K.rr(60, y - 130, K.W - 120, 50, 14, '#c8323c', '#ffd27a', 4);
    K.text('VILLAGE', K.W / 2, y - 105, { size: 32, color: '#fff3c4' });
    for (let k = 0; k < 4; k++) K.emoji(['🏠', '🎄', '🏡', '⛪'][k], 80 + k * 125, y + 120, 70);
  }
}

function drawSled(s, ctx) {
  const sl = s.sled, z = sl.z || 0;
  if (s.inv > 0 && s.crashT <= 0 && Math.floor(K.time * 14) % 2) return;
  // shadow stays on the snow
  ctx.fillStyle = `rgba(60,90,140,${0.3 - Math.min(0.2, z / 400)})`;
  ctx.beginPath(); ctx.ellipse(sl.x + z * 0.3, SLED_Y + 22, 26 - z * 0.05, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(sl.x, SLED_Y - z);
  const sc = 1 + z / 160;
  ctx.scale(sc, sc);
  let rot = sl.tilt;
  if (s.spin && s.spin.active) rot += s.spin.p * Math.PI * 2;
  if (s.crashT > 0) rot += (0.8 - s.crashT) * 14;
  ctx.rotate(rot);
  if (s.boost > 0) K.glow(0, 10, 50, 'rgba(120,210,255,.8)');
  // runners
  K.rr(-20, -30, 5, 62, 3, '#c0c6d0');
  K.rr(15, -30, 5, 62, 3, '#c0c6d0');
  ctx.strokeStyle = '#c0c6d0'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 30, 17, 0.1, Math.PI - 0.1); ctx.stroke();
  // wooden deck
  K.rr(-16, -28, 32, 56, 8, '#c8323c', '#7a1d24', 2);
  for (let k = 0; k < 3; k++) K.line(-12, -18 + k * 16, 12, -18 + k * 16, 'rgba(0,0,0,.18)', 2);
  // rider seen from above: scarf, red hat with a bobble
  K.circle(0, 2, 14, '#2f7fff');
  K.rr(-14, -6, 28, 7, 3, '#ffd23f');
  K.circle(0, -6, 11, '#f2c7a0');
  ctx.fillStyle = '#d42c3c'; ctx.beginPath(); ctx.arc(0, -8, 11, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  K.circle(0, -20, 5, '#ffffff');
  ctx.restore();
}

function drawHud(s, ctx) {
  const m = Math.min(FINISH_M, Math.floor(s.dist / PX_PER_M));
  K.text(`${m} m`, K.W / 2, 96, { size: 34, color: '#1d3a6a', shadow: 'rgba(255,255,255,.7)' });
  K.text(`${Math.round(s.speed / 7)} km/h`, K.W / 2, 128, { size: 18, color: s.boost > 0 ? '#2f9fff' : '#4a6a9a', shadow: false, weight: 700 });
  // progress to the village down the right edge
  const x = K.W - 12, y0 = 170, y1 = 780;
  K.rr(x - 5, y0, 10, y1 - y0, 5, 'rgba(30,60,110,.2)');
  K.rr(x - 5, y0, 10, (y1 - y0) * (m / FINISH_M), 5, '#ff9a3d');
  K.emoji('🏁', x - 4, y1 + 22, 26);
  K.circle(x, y0 + (y1 - y0) * (m / FINISH_M), 8, '#c8323c', '#ffffff', 2);
  if (K.combo >= 2) K.text(`Combo x${Math.min(K.combo, 10)}${K.combo > 10 ? '+' : ''}`, 18, 150, { size: 26, color: '#ff7b2e', align: 'left', stroke: '#ffffff', strokeWidth: 5, shadow: false });
  if (s.air && s.spin && s.spin.active) {
    const p = s.spin.p;
    ctx.beginPath(); ctx.arc(s.sled.x, SLED_Y - s.sled.z, 50, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
    ctx.strokeStyle = p > 0.85 ? '#7dffb2' : '#ffe08a'; ctx.lineWidth = 6; ctx.stroke();
  }
  if (!K.playing) return;
  if (s.dist < 900) K.text('Drag or ← → to steer between the flags', K.W / 2, 900, { size: 20, color: '#2a4a7a', weight: 700, shadow: false, alpha: Math.max(0, 1 - s.dist / 900) });
}

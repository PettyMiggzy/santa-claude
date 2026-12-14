// TITLE: Reindeer Roundup
// Your lead reindeer never stops trotting. Touch stray reindeer and they fall in line behind you, following
// your exact path. Steer the whole herd through the barn door: the bigger the herd, the bigger the multiplier.
// Trees, fences, swinging gates, rolling snowballs and your own tail end the run; snowballs can also cut
// your herd in two. Snow drifts slow you down; a sleigh bell lets you pass through your own herd for a while.
const F = { x0: 22, y0: 80, x1: 698, y1: 698 }; // the fenced field
const SP = 3; // px between trail samples
const GAPS = 10; // trail samples between herd members (30 px)
const TN = 2400; // trail ring size: room for ~75 followers
const BARN_W = 120, BARN_H = 84;
const DASH = [10, 7];
const NO_DASH = [];
const DECOR = [];
for (let y = -420; y < 1140; y += 46) for (let x = -440; x < 1160; x += 52) {
  const jx = x + ((y * 7 + x * 3) % 23), jy = y + ((x * 5) % 17);
  const inside = jx > F.x0 - 40 && jx < F.x1 + 40 && jy > F.y0 - 50 && jy < F.y1 + 40;
  if (!inside && ((x * 13 + y * 7) % 5 === 0)) DECOR.push({ x: jx, y: jy, s: 44 + ((x + y) % 3) * 10 });
}
DECOR.sort((a, b) => a.y - b.y);
const PC = { x: 380, y: 400, R: 130 }; // the title-screen herd trots round this circle

K.game({
  title: 'Reindeer Roundup',
  icon: '🦌',
  view: 'square',
  scoreIcon: '🦌',
  music: 'jolly',
  snow: 36,
  loseIcon: '🌲',
  loseText: 'The herd scattered!',
  how: 'Your reindeer never stops! Hold or drag where to go (or turn with ← →). Touch strays to grow a trailing herd, then lead them through the barn door. Bigger herds score multipliers! Avoid trees, fences, snowballs and your own herd.',

  init(s) {
    s.preview = K.phase !== 'play';
    s.lead = { x: 360, y: 610, a: -Math.PI / 2, r: 15, hop: 0 };
    s.tx = new Float32Array(TN);
    s.ty = new Float32Array(TN);
    s.th = 0; s.tc = 0;
    s.herd = []; s.strays = []; s.trees = []; s.fences = []; s.gates = []; s.drifts = [];
    s.balls = []; s.pickups = []; s.flyers = [];
    s.ghost = 0; s.safe = 1.6; s.delivered = 0; s.dead = false; s.inDrift = false;
    s.spawnT = 0.4; s.ballT = 16; s.pickT = 9; s.nope = 0; s.best = 0; s.splitT = 0;
    s.barn = { x: 0, y: 0, sc: 1, moving: false, pulse: 0 };
    s.prints = [];
    for (let i = 0; i < 70; i++) s.prints.push({ x: K.rand(F.x0, F.x1), y: K.rand(F.y0, F.y1), r: K.rand(1, 2.6) });
    if (s.preview) return previewScene(s);
    for (let i = 90; i > 0; i--) pushT(s, s.lead.x, s.lead.y + i * SP);
    s.lx = s.lead.x; s.ly = s.lead.y;
    placeBarn(s, 250, 160);
    for (let i = 0; i < 4; i++) addTree(s);
    for (let i = 0; i < 3; i++) addDrift(s);
    for (let i = 0; i < 3; i++) spawnStray(s, false);
  },

  update(s, dt) {
    if (s.dead) return;
    const L = s.lead;
    s.safe -= dt; s.nope -= dt; s.splitT -= dt;
    if (s.ghost > 0) { s.ghost -= dt; if (s.ghost <= 0) { K.float('Bell faded', L.x, L.y - 40, '#cfe8ff', 22); K.sfx('tick'); } }

    // steering: keys turn, a held pointer pulls the lead towards it
    const TR = 3.5;
    const turn = (K.key('right') ? 1 : 0) - (K.key('left') ? 1 : 0);
    if (turn) L.a += turn * TR * dt;
    else if (K.ptr.down) {
      const dx = K.ptr.x - L.x, dy = K.ptr.y - L.y;
      if (dx * dx + dy * dy > 500) L.a += K.clamp(angDiff(Math.atan2(dy, dx), L.a), -TR * dt, TR * dt);
    }

    // snow drifts bog you down
    let inD = false;
    for (const d of s.drifts) if (inDrift(d, L.x, L.y)) { inD = true; break; }
    if (inD && !s.inDrift) { K.sfx('whoosh'); K.float('Deep snow!', L.x, L.y - 36, '#6f9fe0', 20); }
    s.inDrift = inD;
    const pace = K.ramp(150, 205, 240) + K.level * 4 + Math.min(s.herd.length, 24) * 1.6;
    const sp = pace * (inD ? 0.5 : 1);
    L.x += Math.cos(L.a) * sp * dt;
    L.y += Math.sin(L.a) * sp * dt;
    L.hop += dt * (inD ? 8 : 13);
    if (inD && Math.random() < dt * 25) K.burst(L.x, L.y + 8, { n: 2, color: '#ffffff', speed: 90, size: 5, gravity: 200, life: 0.45 });
    advanceTrail(s);
    placeHerd(s);

    // ── crashes ──
    const r = L.r;
    if (L.x - r < F.x0 || L.x + r > F.x1 || L.y - r < F.y0 || L.y + r > F.y1) return crash(s, 'Over the fence!');
    for (const t of s.trees) if (K.dist(L.x, L.y, t.x, t.y) < t.r + r - 3) return crash(s, 'Bonk! A pine tree!');
    for (const f of s.fences) if (segDist(L.x, L.y, f.x0, f.y0, f.x1, f.y1) < r + 4) return crash(s, 'Tangled in a fence!');
    for (const g of s.gates) if (segDist(L.x, L.y, g.x, g.y, g.x + Math.cos(g.a) * g.len, g.y + Math.sin(g.a) * g.len) < r + 4) return crash(s, 'Whacked by a gate!');
    for (const b of s.balls) if (b.warn <= 0 && K.dist(L.x, L.y, b.x, b.y) < b.r + r - 4) return crash(s, 'Snowball splat!');
    if (s.ghost <= 0 && s.safe <= 0) {
      for (let i = 2; i < s.herd.length; i++) {
        const m = s.herd[i];
        if (m.blend > 0.9 && K.dist(L.x, L.y, m.x, m.y) < 22) return crash(s, 'Reindeer pile-up!');
      }
    }

    // ── the barn ──
    const B = s.barn;
    B.pulse += dt;
    if (!B.moving) {
      const doorX = B.x, doorY = B.y + BARN_H / 2 + 8;
      if (K.dist(L.x, L.y, doorX, doorY) < 34) {
        if (s.herd.length) return deliver(s);
        if (s.nope <= 0) {
          s.nope = 1; L.a += Math.PI; K.sfx('click');
          K.float('Fetch some reindeer first!', doorX, doorY - 70, '#ffe08a', 22);
        }
      } else if (L.x > B.x - BARN_W / 2 - r + 4 && L.x < B.x + BARN_W / 2 + r - 4 && L.y > B.y - BARN_H / 2 - 40 && L.y < B.y + BARN_H / 2 + r - 6) {
        // the barn wall just bumps you back out
        L.a = Math.atan2(L.y - B.y, L.x - B.x);
        L.x += Math.cos(L.a) * 8; L.y += Math.sin(L.a) * 8;
        if (s.nope <= 0) { s.nope = 0.5; K.sfx('hit'); K.shake(5); K.float('Bump!', L.x, L.y - 30, '#fff', 22); }
        K.combo = s.herd.length;
      }
    }

    // ── strays ──
    for (let i = s.strays.length - 1; i >= 0; i--) {
      const st = s.strays[i];
      moveStray(s, st, dt);
      if (st.age > 0.4 && K.dist(L.x, L.y, st.x, st.y) < r + 16) {
        s.strays.splice(i, 1);
        join(s, st);
      }
    }
    s.spawnT -= dt;
    const want = Math.floor(K.ramp(3, 6, 200)) + Math.min(3, Math.floor(K.level / 2));
    if (s.spawnT <= 0 && s.strays.length < want) { spawnStray(s, true); s.spawnT = K.ramp(2.2, 1.1, 200); }

    // ── flyers: delivered reindeer trotting into the barn ──
    for (let i = s.flyers.length - 1; i >= 0; i--) {
      const f = s.flyers[i];
      f.t -= dt;
      if (f.t > 0) continue;
      const dx = f.tx - f.x, dy = f.ty - f.y, d = Math.hypot(dx, dy);
      if (d < 12) {
        s.flyers.splice(i, 1);
        K.burst(f.tx, f.ty, { n: 4, color: ['#ffd27a', '#ffffff'], speed: 120, shape: 'star', size: 6 });
        if (i % 2 === 0) K.sfx('combo', Math.min(20, f.n));
      } else { f.x += dx / d * 520 * dt; f.y += dy / d * 520 * dt; f.sc = Math.max(0.4, f.sc - dt * 0.6); }
    }

    // ── rolling snowballs ──
    if (K.runTime > 18 || K.level >= 3) {
      s.ballT -= dt;
      if (s.ballT <= 0) { spawnBall(s); s.ballT = K.ramp(10, 3.6, 260) * K.rand(0.8, 1.2); }
    }
    for (let i = s.balls.length - 1; i >= 0; i--) {
      const b = s.balls[i];
      if (b.warn > 0) { b.warn -= dt; continue; }
      b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.spin * dt; b.r = Math.min(34, b.r + dt * 2);
      let gone = b.x < F.x0 - 80 || b.x > F.x1 + 80 || b.y < F.y0 - 80 || b.y > F.y1 + 80;
      for (const t of s.trees) if (!gone && K.dist(b.x, b.y, t.x, t.y) < t.r + b.r - 6) {
        gone = true; K.sfx('pop'); K.shake(4);
        K.burst(b.x, b.y, { n: 18, color: ['#ffffff', '#dceaff'], speed: 220, size: 7 });
      }
      if (!gone && s.splitT <= 0) for (let j = 0; j < s.herd.length; j++) {
        const m = s.herd[j];
        if (m.blend > 0.9 && K.dist(b.x, b.y, m.x, m.y) < b.r + 12) { splitHerd(s, j, b); break; }
      }
      for (const st of s.strays) if (K.dist(b.x, b.y, st.x, st.y) < b.r + 12) { st.flee = 0.8; st.fx = b.x; st.fy = b.y; }
      if (gone) s.balls.splice(i, 1);
    }
    for (const g of s.gates) g.a += g.w * dt;

    // ── pickups ──
    s.pickT -= dt;
    if (s.pickT <= 0 && s.pickups.length < 2) {
      const p = freeSpot(s, 26, 0);
      if (p) s.pickups.push({ x: p.x, y: p.y, kind: K.level >= 2 && K.chance(0.45) ? 'bell' : 'carrot', life: 12, sc: 0 });
      if (p) K.tween(s.pickups[s.pickups.length - 1], { sc: 1 }, 0.5, 'back');
      s.pickT = K.rand(7, 12);
    }
    for (let i = s.pickups.length - 1; i >= 0; i--) {
      const p = s.pickups[i];
      p.life -= dt;
      if (p.life <= 0) { s.pickups.splice(i, 1); continue; }
      if (K.dist(L.x, L.y, p.x, p.y) < r + 20) {
        s.pickups.splice(i, 1);
        if (p.kind === 'bell') {
          s.ghost = 6.5; K.sfx('bell'); K.flash('#bfe6ff', 0.3);
          say(s, 'Jingle time!', 'Trot right through your herd');
          K.burst(p.x, p.y, { n: 20, color: ['#ffe9a8', '#bfe6ff', '#ffffff'], speed: 240, shape: 'star' });
        } else {
          K.addScore(15, p.x, p.y - 20, '#ffb066'); K.sfx('coin');
          K.burst(p.x, p.y, { n: 12, color: ['#ff9a3c', '#6fcf5a'], speed: 180 });
          for (const m of s.herd) m.happy = 1;
        }
      }
    }
    for (const m of s.herd) if (m.happy > 0) m.happy -= dt;
  },

  draw(s) {
    if (s.preview && K.phase === 'title') previewTick(s, Math.min(K.dt, 0.05));
    const ctx = K.ctx;
    drawField(s);
    // hoof prints of the recent trail
    for (let k = GAPS; k < Math.min(s.tc, 460); k += 6) {
      const i = (s.th - k + TN) % TN;
      ctx.globalAlpha = 0.22 * (1 - k / 460);
      K.circle(s.tx[i] - 4, s.ty[i], 2.4, '#7d93b8');
      K.circle(s.tx[i] + 4, s.ty[i] + 2, 2.4, '#7d93b8');
    }
    ctx.globalAlpha = 1;
    for (const d of s.drifts) drawDrift(d);
    for (const f of s.fences) drawFence(f.x0, f.y0, f.x1, f.y1, false);
    for (const g of s.gates) drawFence(g.x, g.y, g.x + Math.cos(g.a) * g.len, g.y + Math.sin(g.a) * g.len, true);
    drawBarn(s);
    for (const p of s.pickups) {
      const blink = p.life < 2.5 && Math.sin(K.time * 20) > 0 ? 0.35 : 1;
      K.glow(p.x, p.y, 34, p.kind === 'bell' ? 'rgba(255,220,120,.7)' : 'rgba(255,160,80,.5)', 0.7);
      K.emoji(p.kind === 'bell' ? '🔔' : '🥕', p.x, p.y + Math.sin(K.time * 4 + p.x) * 4, 34 * p.sc, Math.sin(K.time * 6) * 0.15, blink);
    }
    for (const st of s.strays) drawStray(st);
    drawHerd(s);
    for (const f of s.flyers) K.emoji('🦌', f.x, f.y, 36 * f.sc, 0, 1, f.tx > f.x);
    for (const t of s.trees) {
      ctx.globalAlpha = 0.18;
      ctx.beginPath(); ctx.ellipse(t.x + 6, t.y + 8, t.r + 8, t.r * 0.55, 0, 0, Math.PI * 2); ctx.fillStyle = '#28406a'; ctx.fill();
      ctx.globalAlpha = 1;
      K.emoji(t.kind, t.x, t.y - t.size * 0.32, t.size);
    }
    for (const b of s.balls) drawBall(b);
    // pointer target
    if (K.playing && K.ptr.down && !s.dead) {
      ctx.globalAlpha = 0.5;
      K.circle(K.ptr.x, K.ptr.y, 16 + Math.sin(K.time * 10) * 3, null, '#ffffff', 3);
      ctx.globalAlpha = 1;
    }
    drawInfo(s);
    drawBand(s);
  },
});

// ── trail ───────────────────────────────────────────────
function pushT(s, x, y) {
  s.th = (s.th + 1) % TN;
  s.tx[s.th] = x; s.ty[s.th] = y;
  if (s.tc < TN) s.tc++;
}
function advanceTrail(s) {
  const L = s.lead;
  let dx = L.x - s.lx, dy = L.y - s.ly, d = Math.hypot(dx, dy);
  while (d >= SP) {
    s.lx += dx / d * SP; s.ly += dy / d * SP;
    pushT(s, s.lx, s.ly);
    dx = L.x - s.lx; dy = L.y - s.ly; d = Math.hypot(dx, dy);
  }
}
function placeHerd(s) {
  for (let i = 0; i < s.herd.length; i++) {
    const m = s.herd[i];
    const k = Math.min((i + 1) * GAPS, s.tc - 1);
    const idx = (s.th - k + TN) % TN, nx = s.tx[idx], ny = s.ty[idx];
    if (m.px != null) m.dir = nx - m.px > 0.05 ? 1 : nx - m.px < -0.05 ? -1 : m.dir;
    m.px = nx;
    m.x = K.lerp(m.jx, nx, m.blend);
    m.y = K.lerp(m.jy, ny, m.blend);
  }
}

// ── the herd ────────────────────────────────────────────
function join(s, st) {
  const m = { kind: st.kind, jx: st.x, jy: st.y, blend: 0, x: st.x, y: st.y, dir: st.dir, hop: K.rand(0, 6), happy: 0 };
  s.herd.push(m);
  K.tween(m, { blend: 1 }, 0.35, 'out');
  const n = s.herd.length;
  K.combo = n;
  K.sfx('combo', n);
  if (st.kind === 'gold') { K.sfx('sparkle'); K.float('Golden! x3', st.x, st.y - 40, '#ffd84a', 26); }
  K.burst(st.x, st.y, { n: 12, color: st.kind === 'gold' ? ['#ffd84a', '#fff3b0'] : ['#ffffff', '#ffd27a', '#c98b5a'], speed: 170, shape: 'star', size: 6 });
  K.float('+1', st.x, st.y - 24, '#ffffff', 24);
  if (n > s.best) s.best = n;
  if (n === 5 || n === 10 || n === 15 || n === 20 || n === 30) {
    say(s, 'Herd of ' + n + '!', 'x' + mult(n) + ' at the barn');
    K.flash('#fff6d0', 0.2);
  }
}
function mult(n) { return 1 + Math.floor(n / 4); }

function deliver(s) {
  const B = s.barn, n = s.herd.length;
  let base = 0;
  for (const m of s.herd) base += m.kind === 'gold' ? 30 : 10;
  const x = mult(n);
  const streak = n >= 3 ? s.streak = (s.streak || 0) + 1 : (s.streak = 0);
  const pts = base * x + (streak > 1 ? streak * 25 : 0);
  const doorX = B.x, doorY = B.y + BARN_H / 2;
  for (let i = 0; i < n; i++) {
    const m = s.herd[i];
    s.flyers.push({ x: m.x, y: m.y, tx: doorX, ty: doorY - 6, t: i * 0.05, sc: 1, n: i + 1 });
  }
  s.herd.length = 0;
  K.combo = 0;
  K.addScore(pts, doorX, B.y - BARN_H - 10, '#ffe08a');
  K.float(n + ' reindeer  x' + x, doorX, B.y - BARN_H - 50, '#ffffff', 24);
  if (streak > 1) K.float('Streak ' + streak + '!', doorX, B.y - BARN_H - 84, '#9ff0b4', 22);
  K.sfx(n >= 8 ? 'win' : 'bell');
  K.burst(doorX, doorY, { n: Math.min(40, 10 + n * 2), color: ['#ffd27a', '#ff6b6b', '#7dffb2', '#ffffff'], speed: 300, angle: -Math.PI / 2, spread: 1.2, shape: 'star' });
  K.shake(Math.min(14, 3 + n));
  if (n >= 15) { say(s, 'MEGA ROUNDUP!', '+' + pts); K.confetti(90); K.hitstop(0.08); }
  else if (n >= 8) { say(s, 'Big roundup!', '+' + pts); K.confetti(40); }
  s.delivered++;
  B.moving = true;
  K.tween(B, { sc: 1.15 }, 0.15, 'out', () => K.after(0.45, () => K.tween(B, { sc: 0 }, 0.25, 'in', () => {
    K.burst(B.x, B.y, { n: 16, color: '#ffffff', speed: 200 });
    placeBarn(s, 230, 0);
    K.sfx('pop');
    K.tween(B, { sc: 1 }, 0.5, 'back', () => { B.moving = false; });
  })));
  if (s.delivered % 2 === 0) levelUp(s);
  else addTree(s);
}

function levelUp(s) {
  const lv = K.level + 1;
  const subs = { 2: 'Fences go up!', 3: 'Swinging gates!', 4: 'Golden reindeer are shy!', 5: 'Snowballs everywhere!' };
  s.bandT = K.time + 1.6; K.levelUp(subs[lv] || 'Faster hooves!');
  addTree(s);
  if (lv >= 2) addFence(s);
  if (lv >= 3 && s.gates.length < 3 && (lv % 2 === 1)) addGate(s);
  if (lv % 2 === 0 && s.drifts.length < 6) addDrift(s);
  s.ballT = Math.min(s.ballT, 3);
}

function splitHerd(s, j, b) {
  const lost = s.herd.splice(j);
  s.splitT = 0.4;
  K.sfx('hit'); K.shake(10); K.flash('#ffffff', 0.25);
  K.float('Herd split! -' + lost.length, b.x, b.y - 40, '#ff8a8a', 26);
  for (const m of lost) {
    s.strays.push({ x: m.x, y: m.y, a: Math.atan2(m.y - b.y, m.x - b.x), kind: m.kind, age: 0, flee: 1, fx: b.x, fy: b.y, dir: m.dir, hop: K.rand(0, 6), sc: 1 });
    K.burst(m.x, m.y, { n: 5, color: '#ffffff', speed: 160 });
  }
  K.combo = s.herd.length;
}

function crash(s, why) {
  if (s.dead) return;
  s.dead = true;
  const L = s.lead;
  K.hitstop(0.12); K.shake(20); K.sfx('boom'); K.flash('#ffffff', 0.5);
  K.burst(L.x, L.y, { n: 30, color: ['#ffffff', '#dceaff', '#c98b5a'], speed: 320, size: 8 });
  K.burst(L.x, L.y, { n: 6, emoji: '💫', speed: 160, gravity: 0, life: 1 });
  for (const m of s.herd) {
    const a = K.rand(0, Math.PI * 2);
    K.tween(m, { x: m.x + Math.cos(a) * 120, y: m.y + Math.sin(a) * 120 }, 0.9, 'out');
    m.dir = Math.cos(a) > 0 ? 1 : -1;
  }
  s.spin = 0;
  K.tween(s, { spin: Math.PI * 4 }, 0.8, 'out');
  K.over(why);
}

// ── strays ──────────────────────────────────────────────
function spawnStray(s, poof) {
  const p = freeSpot(s, 20, 150);
  if (!p) return;
  const kind = K.level >= 2 && K.chance(K.ramp(0.1, 0.2, 200)) ? 'gold' : 'plain';
  const st = { x: p.x, y: p.y, a: K.rand(0, 6.28), kind, age: 0, flee: 0, dir: 1, hop: K.rand(0, 6), sc: poof ? 0 : 1 };
  s.strays.push(st);
  if (poof) {
    K.tween(st, { sc: 1 }, 0.4, 'back');
    K.burst(p.x, p.y, { n: 8, color: '#ffffff', speed: 120, size: 6 });
  }
}
function moveStray(s, st, dt) {
  st.age += dt; st.hop += dt * 6;
  const L = s.lead;
  let sp = 26;
  if (st.flee > 0) {
    st.flee -= dt; sp = 150;
    st.a = Math.atan2(st.y - st.fy, st.x - st.fx);
  } else if (st.kind === 'gold' && K.level >= 4 && K.dist(st.x, st.y, L.x, L.y) < 170) {
    sp = 95; // shy: trots away, but slower than you
    st.a = Math.atan2(st.y - L.y, st.x - L.x) + Math.sin(K.time * 3) * 0.5;
  } else st.a += K.rand(-2.5, 2.5) * dt;
  const m = 50;
  if (st.x < F.x0 + m || st.x > F.x1 - m || st.y < F.y0 + m || st.y > F.y1 - m) {
    const ca = Math.atan2(360 - st.y, 360 - st.x);
    st.a += K.clamp(angDiff(ca, st.a), -4 * dt, 4 * dt);
  }
  st.x += Math.cos(st.a) * sp * dt;
  st.y += Math.sin(st.a) * sp * dt;
  st.x = K.clamp(st.x, F.x0 + 18, F.x1 - 18);
  st.y = K.clamp(st.y, F.y0 + 18, F.y1 - 18);
  for (const t of s.trees) {
    const d = K.dist(st.x, st.y, t.x, t.y), min = t.r + 14;
    if (d < min && d > 0.01) { st.x = t.x + (st.x - t.x) / d * min; st.y = t.y + (st.y - t.y) / d * min; st.a += 1; }
  }
  const B = s.barn;
  if (Math.abs(st.x - B.x) < BARN_W / 2 + 14 && st.y > B.y - BARN_H / 2 - 40 && st.y < B.y + BARN_H / 2 + 14) { st.a += Math.PI * dt * 4; st.y = B.y + BARN_H / 2 + 14; }
  if (Math.abs(Math.cos(st.a)) > 0.2) st.dir = Math.cos(st.a) > 0 ? 1 : -1;
}

// ── level building ──────────────────────────────────────
function clearOf(s, x, y, r, leadGap) {
  const L = s.lead;
  if (x < F.x0 + r + 10 || x > F.x1 - r - 10 || y < F.y0 + r + 10 || y > F.y1 - r - 10) return false;
  if (leadGap) {
    const dx = x - L.x, dy = y - L.y, d = Math.hypot(dx, dy);
    if (d < leadGap) return false;
    // keep the lane straight ahead of the lead clear
    if (d < leadGap * 2 && (dx * Math.cos(L.a) + dy * Math.sin(L.a)) / d > 0.75) return false;
  }
  const B = s.barn;
  if (B.placed && Math.abs(x - B.x) < BARN_W / 2 + r + 20 && y > B.y - BARN_H / 2 - 60 - r && y < B.y + BARN_H / 2 + 110 + r) return false;
  for (const t of s.trees) if (K.dist(x, y, t.x, t.y) < t.r + r + 34) return false;
  for (const f of s.fences) if (segDist(x, y, f.x0, f.y0, f.x1, f.y1) < r + 36) return false;
  for (const g of s.gates) if (K.dist(x, y, g.x, g.y) < g.len + r + 30) return false;
  for (const d of s.drifts) if (K.dist(x, y, d.x, d.y) < d.rx * 0.6 + r) return false;
  return true;
}
function freeSpot(s, r, leadGap) {
  for (let i = 0; i < 60; i++) {
    const x = K.rand(F.x0 + r + 12, F.x1 - r - 12), y = K.rand(F.y0 + r + 12, F.y1 - r - 12);
    if (clearOf(s, x, y, r, leadGap == null ? 170 : leadGap)) return { x, y };
  }
  return null;
}
function addTree(s) {
  const p = freeSpot(s, 22, 200);
  if (!p) return;
  const t = { x: p.x, y: p.y, r: 20, size: 0, kind: K.chance(0.75) ? '🌲' : '🎄' };
  s.trees.push(t);
  K.tween(t, { size: K.rand(66, 82) }, 0.6, 'elastic');
}
function addDrift(s) {
  const p = freeSpot(s, 50, 200);
  if (p) s.drifts.push({ x: p.x, y: p.y, rx: K.rand(60, 90), ry: K.rand(36, 52) });
}
function addFence(s) {
  for (let i = 0; i < 30; i++) {
    const len = K.rand(110, 170), h = K.chance(0.5);
    const p = freeSpot(s, 30, 220);
    if (!p) return;
    const x0 = h ? p.x - len / 2 : p.x, x1 = h ? p.x + len / 2 : p.x, y0 = h ? p.y : p.y - len / 2, y1 = h ? p.y : p.y + len / 2;
    if (clearOf(s, x0, y0, 26, 200) && clearOf(s, x1, y1, 26, 200)) { s.fences.push({ x0, y0, x1, y1 }); return; }
  }
}
function addGate(s) {
  for (let i = 0; i < 30; i++) {
    const p = freeSpot(s, 70, 200);
    if (!p) return;
    s.gates.push({ x: p.x, y: p.y, len: 80, a: K.rand(0, 6.28), w: K.pick([-1, 1]) * K.rand(0.7, 1.1) });
    return;
  }
}
function placeBarn(s, gap, fixedY) {
  const B = s.barn;
  B.placed = false;
  for (let i = 0; i < 80; i++) {
    const x = fixedY ? K.pick([K.rand(F.x0 + 90, 230), K.rand(490, F.x1 - 90)]) : K.rand(F.x0 + 90, F.x1 - 90), y = fixedY ? K.rand(F.y0 + 110, F.y0 + 200) : K.rand(F.y0 + 100, F.y1 - 170);
    let ok = K.dist(x, y, s.lead.x, s.lead.y) > gap;
    if (ok) for (const t of s.trees) if (Math.abs(t.x - x) < BARN_W / 2 + 40 && t.y > y - BARN_H && t.y < y + BARN_H / 2 + 120) ok = false;
    if (ok) for (const f of s.fences) if (segDist(x, y + 40, f.x0, f.y0, f.x1, f.y1) < 110) ok = false;
    if (ok) for (const d of s.drifts) if (K.dist(x, y + 20, d.x, d.y) < d.rx + 90) ok = false;
    if (ok) for (const g of s.gates) if (K.dist(x, y + 40, g.x, g.y) < g.len + 90) ok = false;
    if (ok || i === 79) { B.x = x; B.y = y; break; }
  }
  B.placed = true;
  // a crowded field: clear the barn's plot rather than overlap it
  const inPlot = (x, y, pad) => Math.abs(x - B.x) < BARN_W / 2 + pad && y > B.y - BARN_H - pad && y < B.y + BARN_H / 2 + 100;
  s.trees = s.trees.filter((t) => !inPlot(t.x, t.y, 30));
  s.drifts = s.drifts.filter((d) => !inPlot(d.x, d.y, d.rx * 0.6));
  s.fences = s.fences.filter((f) => !inPlot(f.x0, f.y0, 20) && !inPlot(f.x1, f.y1, 20) && !inPlot((f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2, 20));
  s.gates = s.gates.filter((g) => !inPlot(g.x, g.y, g.len + 10));
  // nothing may hide in the barn's yard
  s.strays = s.strays.filter((st) => !(Math.abs(st.x - B.x) < BARN_W / 2 + 20 && st.y > B.y - BARN_H && st.y < B.y + BARN_H));
}
function spawnBall(s) {
  const side = K.randi(0, 3);
  let x, y, tx, ty;
  if (side === 0) { x = F.x0 - 30; y = K.rand(F.y0 + 60, F.y1 - 60); tx = F.x1 + 60; ty = K.rand(F.y0, F.y1); }
  else if (side === 1) { x = F.x1 + 30; y = K.rand(F.y0 + 60, F.y1 - 60); tx = F.x0 - 60; ty = K.rand(F.y0, F.y1); }
  else if (side === 2) { y = F.y0 - 30; x = K.rand(F.x0 + 60, F.x1 - 60); ty = F.y1 + 60; tx = K.rand(F.x0, F.x1); }
  else { y = F.y1 + 30; x = K.rand(F.x0 + 60, F.x1 - 60); ty = F.y0 - 60; tx = K.rand(F.x0, F.x1); }
  const d = Math.hypot(tx - x, ty - y), v = K.ramp(130, 230, 260) * K.rand(0.9, 1.15);
  s.balls.push({ x, y, vx: (tx - x) / d * v, vy: (ty - y) / d * v, r: 22, warn: 1.3, rot: 0, spin: v / 22 * (tx > x ? 1 : -1) });
  K.sfx('tick');
}

// ── title-screen scene ─────────────────────────────────
function previewScene(s) {
  const L = s.lead;
  L.x = PC.x; L.y = PC.y - PC.R; L.a = 0;
  for (let j = 220; j >= 1; j--) {
    const ph = -Math.PI / 2 - j * SP / PC.R;
    pushT(s, PC.x + Math.cos(ph) * PC.R, PC.y + Math.sin(ph) * PC.R);
  }
  pushT(s, L.x, L.y);
  s.lx = L.x; s.ly = L.y;
  [[90, 170], [640, 150], [96, 640], [640, 640], [180, 520]].forEach(([x, y]) => s.trees.push({ x, y, r: 20, size: 74, kind: '🌲' }));
  s.drifts.push({ x: 600, y: 470, rx: 70, ry: 40 });
  s.fences.push({ x0: 260, y0: 660, x1: 420, y1: 660 });
  s.barn.x = 150; s.barn.y = 330;
  for (let i = 0; i < 6; i++) s.herd.push({ kind: i === 3 ? 'gold' : 'plain', jx: 0, jy: 0, blend: 1, x: 0, y: 0, dir: 1, hop: i, happy: 0 });
  s.strays.push({ x: 600, y: 260, a: 2, kind: 'plain', age: 1, flee: 0, dir: -1, hop: 0, sc: 1 });
  s.strays.push({ x: 300, y: 600, a: 0, kind: 'gold', age: 1, flee: 0, dir: 1, hop: 2, sc: 1 });
  s.barn.placed = true;
  placeHerd(s);
}
function previewTick(s, dt) {
  const L = s.lead, v = 120;
  L.a += v / PC.R * dt;
  L.x += Math.cos(L.a) * v * dt; L.y += Math.sin(L.a) * v * dt;
  L.hop += dt * 13;
  advanceTrail(s);
  placeHerd(s);
}

// ── drawing ─────────────────────────────────────────────
function drawField(s) {
  const ctx = K.ctx;
  ctx.fillStyle = K.grad(0, K.top, 0, K.bottom, ['#cfdcf2', '#e6eefb', '#d4e1f5']);
  ctx.fillRect(K.left, K.top, K.right - K.left, K.bottom - K.top);
  ctx.fillStyle = K.grad(0, F.y0, 0, F.y1, ['#f4f8ff', '#e9f1fd']);
  ctx.fillRect(F.x0, F.y0, F.x1 - F.x0, F.y1 - F.y0);
  ctx.globalAlpha = 0.5;
  for (const p of s.prints) K.circle(p.x, p.y, p.r, '#d5e3f7');
  ctx.globalAlpha = 1;
  // a sparkle or two in the snow
  for (let i = 0; i < 6; i++) {
    const p = s.prints[i * 7];
    const a = Math.max(0, Math.sin(K.time * 2 + i * 1.7));
    if (a > 0.6) K.star(p.x, p.y, 5 * a, 4, '#ffffff', K.time);
  }
  // pines beyond the fence (seen on tall or wide screens)
  for (const d of DECOR) if (d.y > K.top - 60 && d.y < K.bottom + 60 && d.x > K.left - 60 && d.x < K.right + 60) K.emoji('🌲', d.x, d.y, d.s, 0, 0.9);
  // the outer fence
  const wood = '#8a5a34', dark = '#5e3b20';
  ctx.lineCap = 'round';
  for (const off of [-6, 4]) {
    ctx.beginPath(); ctx.rect(F.x0 + off * 0.5, F.y0 + off * 0.5, F.x1 - F.x0 - off, F.y1 - F.y0 - off);
    ctx.strokeStyle = off < 0 ? dark : wood; ctx.lineWidth = 5; ctx.stroke();
  }
  for (let x = F.x0; x <= F.x1; x += 48) { post(x, F.y0); post(x, F.y1); }
  for (let y = F.y0 + 48; y < F.y1; y += 48) { post(F.x0, y); post(F.x1, y); }
}
function post(x, y) {
  K.rr(x - 5, y - 9, 10, 16, 3, '#6b4426');
  K.rr(x - 6, y - 12, 12, 5, 2.5, '#ffffff');
}
function drawFence(x0, y0, x1, y1, gate) {
  const ctx = K.ctx;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.18; K.line(x0 + 5, y0 + 8, x1 + 5, y1 + 8, '#28406a', 10); ctx.globalAlpha = 1;
  K.line(x0, y0 - 4, x1, y1 - 4, '#6b4426', 6);
  K.line(x0, y0 + 4, x1, y1 + 4, '#8a5a34', 6);
  const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / 40));
  for (let i = 0; i <= n; i++) post(K.lerp(x0, x1, i / n), K.lerp(y0, y1, i / n));
  if (gate) {
    K.circle(x0, y0, 11, '#4b2e18', '#ffd27a', 3);
    K.circle(x1, y1, 6, '#e04040');
  }
}
function drawDrift(d) {
  const ctx = K.ctx;
  ctx.beginPath(); ctx.ellipse(d.x + 4, d.y + 8, d.rx, d.ry, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(120,150,200,.25)'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(d.x, d.y, d.rx, d.ry, 0, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(d.x - d.rx * 0.25, d.y - d.ry * 0.3, d.rx * 0.45, d.ry * 0.35, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(220,235,255,.9)'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(d.x + d.rx * 0.3, d.y + d.ry * 0.15, d.rx * 0.3, d.ry * 0.3, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(235,244,255,1)'; ctx.fill();
}
function drawBarn(s) {
  const B = s.barn, ctx = K.ctx;
  if (B.sc <= 0.01) return;
  ctx.save(); ctx.translate(B.x, B.y + BARN_H / 2); ctx.scale(B.sc, B.sc);
  const w = BARN_W, h = BARN_H;
  ctx.globalAlpha = 0.2; ctx.beginPath(); ctx.ellipse(6, 4, w * 0.62, 16, 0, 0, Math.PI * 2); ctx.fillStyle = '#28406a'; ctx.fill(); ctx.globalAlpha = 1;
  // yard path to the door
  ctx.fillStyle = 'rgba(200,170,120,.35)';
  ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(22, 0); ctx.lineTo(34, 70); ctx.lineTo(-34, 70); ctx.closePath(); ctx.fill();
  K.rr(-w / 2, -h, w, h, 4, '#c0392b');
  for (let x = -w / 2 + 12; x < w / 2; x += 14) K.line(x, -h + 4, x, -4, 'rgba(0,0,0,.12)', 2);
  // roof
  ctx.beginPath(); ctx.moveTo(-w / 2 - 10, -h + 4); ctx.lineTo(-w / 4, -h - 42); ctx.lineTo(w / 4, -h - 42); ctx.lineTo(w / 2 + 10, -h + 4); ctx.closePath();
  ctx.fillStyle = '#5a2a22'; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = '#ffffff'; ctx.lineJoin = 'round'; ctx.stroke();
  K.rr(-w / 2 - 12, -h - 50, w + 24, 12, 6, '#ffffff');
  // loft window with lantern
  const lit = s.herd.length > 0;
  K.rr(-13, -h - 26, 26, 22, 4, lit ? '#ffd877' : '#3b2030');
  if (lit) K.glow(0, -h - 15, 50 + Math.sin(B.pulse * 6) * 8, 'rgba(255,210,120,.7)');
  // the open door
  K.rr(-26, -54, 52, 54, 3, '#ffffff');
  K.rr(-22, -50, 44, 50, 2, lit ? '#ffcf6a' : '#3b2030');
  if (lit) K.glow(0, -20, 46, 'rgba(255,200,100,.8)', 0.6 + 0.4 * Math.sin(B.pulse * 5));
  K.line(-22, -50, 22, 0, 'rgba(255,255,255,.6)', 3); K.line(22, -50, -22, 0, 'rgba(255,255,255,.6)', 3);
  K.emoji('⭐', 0, -h - 60, 26, Math.sin(K.time * 2) * 0.2);
  K.emoji('🎀', -w / 2 + 14, -h + 14, 22);
  ctx.restore();
  if (lit && !B.moving) {
    const bob = Math.sin(K.time * 6) * 5;
    K.text('▼', B.x, B.y + BARN_H / 2 + 74 + bob, { size: 24, color: '#ffd84a', stroke: '#8a4a12', strokeWidth: 4 });
  }
}
function drawStray(st) {
  if (st.kind === 'gold') K.glow(st.x, st.y, 34, 'rgba(255,215,90,.9)', 0.8);
  const hop = Math.abs(Math.sin(st.hop)) * 3;
  const ctx = K.ctx;
  ctx.globalAlpha = 0.18; K.circle(st.x, st.y + 14, 12, '#28406a'); ctx.globalAlpha = 1;
  K.emoji('🦌', st.x, st.y - hop, 40 * (st.sc == null ? 1 : st.sc), 0, 1, st.dir > 0);
  if (st.kind === 'gold') K.emoji('✨', st.x + 14, st.y - 20, 16, K.time * 2);
  else K.emoji('❔', st.x + 12, st.y - 26 + Math.sin(K.time * 3 + st.hop) * 2, 14);
}
function drawHerd(s) {
  const ctx = K.ctx, L = s.lead, n = s.herd.length;
  const ghost = s.ghost > 0 ? (s.ghost < 1.5 && Math.sin(K.time * 18) > 0 ? 0.85 : 0.55) : 1;
  // the jingle rope linking the herd
  if (n) {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(L.x, L.y);
    const end = Math.min(n * GAPS, s.tc - 1);
    for (let k = 3; k <= end; k += 3) { const i = (s.th - k + TN) % TN; ctx.lineTo(s.tx[i], s.ty[i]); }
    ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.setLineDash(DASH); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
    ctx.setLineDash(NO_DASH);
    ctx.restore();
  }
  ctx.globalAlpha = ghost;
  for (let i = n - 1; i >= 0; i--) {
    const m = s.herd[i];
    const hop = Math.abs(Math.sin(L.hop + i * 0.7)) * 4 + (m.happy > 0 ? Math.abs(Math.sin(K.time * 14)) * 10 : 0);
    if (m.kind === 'gold') K.glow(m.x, m.y, 30, 'rgba(255,215,90,.9)', 0.7);
    K.emoji('🦌', m.x, m.y - hop, 40, Math.sin(L.hop + i) * 0.08, null, m.dir > 0);
  }
  // the lead
  const face = Math.cos(L.a) > 0;
  if (s.ghost > 0) { K.glow(L.x, L.y, 60, 'rgba(150,220,255,.9)', 0.8); }
  K.glow(L.x, L.y, 40, 'rgba(255,230,150,.7)', 0.5);
  ctx.globalAlpha = 0.2; K.circle(L.x, L.y + 16, 15, '#28406a'); ctx.globalAlpha = ghost;
  const hop = Math.abs(Math.sin(L.hop)) * 5;
  K.emoji('🦌', L.x, L.y - hop, 54, (s.spin || 0) + Math.sin(L.hop) * 0.08, null, face);
  K.emoji('🔔', L.x + (face ? -4 : 4), L.y + 8 - hop, 16);
  K.emoji('🎅', L.x + (face ? -6 : 6), L.y - 26 - hop, 22, 0, null, face);
  ctx.globalAlpha = 1;
  // a compass arrow towards the barn when you have a herd to deliver
  const B = s.barn;
  if (n && !B.moving && !s.dead) {
    const dx = B.x - L.x, dy = B.y + BARN_H / 2 + 20 - L.y, d = Math.hypot(dx, dy);
    if (d > 140) {
      const a = Math.atan2(dy, dx), ax = L.x + Math.cos(a) * 46, ay = L.y + Math.sin(a) * 46;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(a);
      ctx.globalAlpha = 0.55 + 0.3 * Math.sin(K.time * 8);
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -8); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fillStyle = '#ffb02e'; ctx.fill();
      ctx.restore();
    }
  }
}
function drawBall(b) {
  const ctx = K.ctx;
  if (b.warn > 0) {
    const x = K.clamp(b.x, F.x0 + 26, F.x1 - 26), y = K.clamp(b.y, F.y0 + 26, F.y1 - 26);
    const a = Math.sin(K.time * 18) > 0 ? 1 : 0.4;
    K.circle(x, y, 22, 'rgba(255,80,80,.25)');
    K.emoji('⚠️', x, y, 30, 0, a);
    return;
  }
  ctx.globalAlpha = 0.2; ctx.beginPath(); ctx.ellipse(b.x + 6, b.y + b.r * 0.8, b.r, b.r * 0.4, 0, 0, Math.PI * 2); ctx.fillStyle = '#28406a'; ctx.fill(); ctx.globalAlpha = 1;
  K.circle(b.x, b.y, b.r, '#ffffff', '#b9cdea', 3);
  ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot);
  ctx.strokeStyle = 'rgba(150,180,220,.7)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, b.r * 0.6, 0.3, 2.2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, b.r * 0.35, 3.5, 5.2); ctx.stroke();
  ctx.restore();
  K.circle(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.22, 'rgba(255,255,255,.9)');
}
function drawInfo(s) {
  if (s.preview && K.phase === 'title') return;
  const n = s.herd.length;
  if (n) {
    const label = 'Herd ' + n + '   x' + mult(n);
    K.rr(360 - 92, F.y1 - 46, 184, 36, 18, 'rgba(20,30,60,.55)');
    K.text(label, 360, F.y1 - 28, { size: 22, color: n >= 8 ? '#ffd84a' : '#ffffff' });
  }
  if (s.ghost > 0) K.text('🔔 ' + Math.ceil(s.ghost), F.x1 - 50, F.y1 - 28, { size: 22, color: '#bfe6ff' });
  if (K.runTime < 4 && !s.dead) {
    K.text(K.ptr.down ? 'Nice! Now touch a stray' : 'Hold where you want to go', 360, F.y0 + 40, { size: 24, color: '#2a3c66', shadow: 'rgba(255,255,255,.6)', alpha: Math.min(1, 4 - K.runTime) });
  }
}

// the kit's banners are white: give them a dusky band so they read on the snow
function say(s, big, small) { s.bandT = K.time + 1.6; K.banner(big, small); }
function drawBand(s) {
  const left = (s.bandT || 0) - K.time;
  if (left <= 0) return;
  const y = K.top + 0.38 * (K.bottom - K.top) + 34 / K.scale;
  const a = Math.min(1, left / 0.4, (1.6 - left) / 0.15) * 0.45;
  const ctx = K.ctx;
  ctx.globalAlpha = a;
  ctx.fillStyle = K.grad(0, y - 70 / K.scale, 0, y + 70 / K.scale, ['rgba(20,30,70,0)', '#142046', 'rgba(20,30,70,0)']);
  ctx.fillRect(K.left, y - 70 / K.scale, K.right - K.left, 140 / K.scale);
  ctx.globalAlpha = 1;
}

// ── math ────────────────────────────────────────────────
function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
function segDist(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy;
  const t = l2 ? K.clamp(((px - x0) * dx + (py - y0) * dy) / l2, 0, 1) : 0;
  return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t));
}
function inDrift(d, x, y) {
  const a = (x - d.x) / d.rx, b = (y - d.y) / d.ry;
  return a * a + b * b < 1;
}

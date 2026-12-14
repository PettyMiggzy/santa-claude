// TITLE: Bauble Burst
// Baubles hang from a garland. Fire baubles up from the launcher: three or more of a colour pop, and anything
// left dangling falls for a bonus. Presents only fall, never pop. Every few shots the garland drops a row.
// Chain popping shots for a combo (every third earns a boom bauble); a huge pop earns a rainbow bauble.
// Clear five boards to trim the tree; let a bauble cross the line and it all comes tumbling down.
const R = 25, COLS = 10, RH = R * Math.sqrt(3), GX0 = 20, GX1 = 520, MAXR = 19;
const LX = 270, LY = 872, LOSE_Y = 800, TOP0 = 100, SPD = 1500;
const COLORS = ['#e63946', '#f4b400', '#2fb36b', '#3a86ff', '#a66bf0', '#ff7eb6'];
const NAMES = ['red', 'gold', 'green', 'blue', 'purple', 'pink'];
const RAINBOW = 6, BOMB = 7, GIFT = 8;
const EVEN = [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]];
const ODD = [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]];
const LEVELS = [
  { rows: 5, colors: 4, per: 9, gifts: 0, shape: 'full', name: 'Warm-up' },
  { rows: 6, colors: 4, per: 8, gifts: 2, shape: 'tree', name: 'The little tree' },
  { rows: 7, colors: 5, per: 8, gifts: 3, shape: 'waves', name: 'Snowy holes' },
  { rows: 8, colors: 5, per: 7, gifts: 3, shape: 'arches', name: 'Candy arches' },
  { rows: 9, colors: 6, per: 6, gifts: 4, shape: 'full', name: 'The grand finale' },
];
const SNAP = { r: -1, c: -1 };
const DASH = [14, 10];
const GRADS = [];
const BOKEH = [];
for (let i = 0; i < 14; i++) BOKEH.push({ x: (i * 197) % 600 - 30, y: 140 + ((i * 331) % 640), r: 30 + (i * 37) % 60, c: ['rgba(255,190,90,.5)', 'rgba(255,90,110,.4)', 'rgba(120,220,160,.35)', 'rgba(140,170,255,.4)'][i % 4], p: i });
let stamp = 1;

K.game({
  title: 'Bauble Burst',
  icon: '🔮',
  view: 'portrait',
  scoreIcon: '✨',
  music: 'bright',
  snow: 24,
  winIcon: '🎄',
  loseIcon: '💥',
  winText: 'The tree is trimmed!',
  loseText: 'The baubles hit the floor!',
  how: 'Aim with your finger or mouse and let go to fire (or ← → to aim, Space to fire). Match 3+ colours to pop them; anything left hanging falls for a bonus. Tap the small bauble (or ↓) to swap. Clear 5 boards before the garland drops too low!',

  init(s) {
    s.preview = K.phase !== 'play';
    s.lv = 0; s.aim = -Math.PI / 2 + 0.25; s.shot = null; s.fx = []; s.fall = [];
    s.aiming = false; s.dead = false; s.wait = 0; s.kick = 0; s.cheer = 0; s.dangerT = 0; s.keyAim = 0;
    s.nextSc = 1; s.curSc = 1;
    buildLevel(s, 0);
  },

  tap(s, x, y) {
    if (s.dead) return;
    if (K.dist(x, y, LX - 96, LY + 30) < 46) { swap(s); s.aiming = false; return; }
    s.aiming = true; aimAt(s, x, y);
  },
  drag(s, x, y) { if (s.aiming) aimAt(s, x, y); },
  release(s, x, y) {
    if (!s.aiming) return;
    s.aiming = false; aimAt(s, x, y); fire(s);
  },
  key(s, k) {
    if (k === 'space' || k === 'up') fire(s);
    if (k === 'down' || k === 'x' || k === 'z') swap(s);
  },

  update(s, dt) {
    if (s.dead) return;
    const turn = (K.key('right') ? 1 : 0) - (K.key('left') ? 1 : 0);
    if (turn) { s.aim = K.clamp(s.aim + turn * 1.5 * dt, -Math.PI + 0.16, -0.16); s.keyAim = 2; }
    s.keyAim -= dt;
    if (s.wait > 0) {
      s.wait -= dt;
      if (s.wait <= 0 && s.nextLevel) { s.nextLevel = false; buildLevel(s, s.lv); }
    }
    const sh = s.shot;
    if (sh) {
      const steps = Math.ceil(SPD * dt / 7);
      for (let i = 0; i < steps && s.shot; i++) {
        sh.x += sh.vx * dt / steps; sh.y += sh.vy * dt / steps;
        if (sh.x < GX0 + R) { sh.x = 2 * (GX0 + R) - sh.x; sh.vx = -sh.vx; bounceFx(sh); }
        if (sh.x > GX1 - R) { sh.x = 2 * (GX1 - R) - sh.x; sh.vx = -sh.vx; bounceFx(sh); }
        if (sh.y - R <= s.ceilY || hitsGrid(s, sh.x, sh.y)) land(s, sh);
      }
      if (s.shot && Math.random() < dt * 40) K.burst(sh.x, sh.y, { n: 1, color: sh.k < 6 ? COLORS[sh.k] : '#ffffff', speed: 40, size: 5, gravity: 0, life: 0.3 });
    }
    stepFx(s, dt);
    // danger: the lowest bauble nearing the line
    let low = 0;
    for (let r = MAXR - 1; r >= 0; r--) { if (rowHas(s, r)) { low = cy(s, r) + R; break; } }
    s.danger = low > LOSE_Y - RH * 2;
    if (s.danger) { s.dangerT -= dt; if (s.dangerT <= 0) { s.dangerT = 0.6; K.sfx('tick'); } }
    if (s.cheer > 0) s.cheer -= dt;
  },

  draw(s) {
    const ctx = K.ctx;
    if (s.preview && K.phase === 'title') s.aim = -Math.PI / 2 + Math.sin(K.time * 0.9) * 0.7;
    if (s.dead || (s.preview && K.phase === 'title')) stepFx(s, Math.min(K.dt, 0.05));
    drawRoom(s);
    // the hanging baubles
    for (let r = 0; r < MAXR; r++) {
      const row = s.grid[r];
      for (let c = 0; c < row.length; c++) {
        const b = row[c];
        if (!b) continue;
        let x = cx(r, c), y = cy(s, r) + b.dy;
        if (b.wob > 0) { b.wob = Math.max(0, b.wob - K.dt * 2.5); x += Math.sin(K.time * 40 + c) * b.wob * 3; y += Math.cos(K.time * 37 + r) * b.wob * 2; }
        if (b.dy < -1 || r === 0) K.line(x, y - R, x, y - R - (r === 0 ? 10 : 4), 'rgba(255,230,160,.7)', 2);
        drawBauble(b.k, x, y, 1, 1);
      }
    }
    for (const f of s.fx) {
      if (f.t > 0) { drawBauble(f.k, f.x, f.y, 1 + Math.max(0, 0.08 - f.t) * 3, 1); continue; }
      const p = f.life / 0.18;
      drawBauble(f.k, f.x, f.y, 1 + p * 0.5, 1 - p);
    }
    for (const f of s.fall) drawBauble(f.k, f.x, f.y, 1, 1, f.rot);
    // the line of no return
    const dz = s.danger ? 0.6 + 0.4 * Math.sin(K.time * 12) : 0.35;
    ctx.save(); ctx.setLineDash(DASH);
    K.line(GX0, LOSE_Y, GX1, LOSE_Y, s.danger ? 'rgba(255,80,80,' + dz + ')' : 'rgba(255,255,255,.3)', 3);
    ctx.restore();
    if (!s.dead) drawGuide(s);
    if (s.shot) drawBauble(s.shot.k, s.shot.x, s.shot.y, 1, 1);
    drawLauncher(s);
    if (K.combo >= 2 && !s.dead) K.text('Combo x' + K.combo, LX, LOSE_Y - 26, { size: 26, color: '#ffe08a', stroke: 'rgba(60,20,0,.6)', strokeWidth: 5 });
    if (s.preview && K.phase === 'title') return;
    if (s.banner) K.text(s.banner, LX, s.ceilY - 34, { size: 18, color: '#fff3d6', alpha: 0.8 });
  },
});

// ── grid ────────────────────────────────────────────────
function rowLen(r) { return r % 2 ? COLS - 1 : COLS; }
function cx(r, c) { return GX0 + R + c * 2 * R + (r % 2 ? R : 0); }
function cy(s, r) { return s.ceilY + R + r * RH; }
function rowHas(s, r) { const row = s.grid[r]; for (let c = 0; c < row.length; c++) if (row[c]) return true; return false; }
function cell(s, r, c) { return r >= 0 && r < MAXR && c >= 0 && c < rowLen(r) ? s.grid[r][c] : null; }
function count(s) { let n = 0; for (const row of s.grid) for (const b of row) if (b) n++; return n; }

function inShape(shape, r, c, rows) {
  const x = cx(r, c);
  if (shape === 'tree') return Math.abs(x - 270) <= R * (1.3 + r * 1.25);
  if (shape === 'waves') return r === 0 || (c + r * 2) % 5 !== 0;
  if (shape === 'arches') return r === 0 || r >= rows - 2 || c % 3 !== 1;
  return true;
}
function buildLevel(s, i) {
  const L = LEVELS[i];
  s.grid = [];
  for (let r = 0; r < MAXR; r++) s.grid.push(new Array(rowLen(r)).fill(null));
  s.ceilY = TOP0;
  s.ncol = L.colors;
  s.per = Math.max(4, L.per - Math.floor(K.ramp(0, 2, 420)));
  s.left = s.per;
  s.banner = 'Board ' + (i + 1) + '/5 · ' + L.name;
  for (let r = 0; r < L.rows; r++) {
    for (let c = 0; c < rowLen(r); c++) {
      if (!inShape(L.shape, r, c, L.rows)) continue;
      let k = K.randi(0, L.colors - 1);
      // clump colours together so there is something to aim for
      const up = cell(s, r - 1, r % 2 ? c : Math.max(0, c - 1)), left = cell(s, r, c - 1);
      if (left && left.k < 6 && K.chance(0.45)) k = left.k;
      else if (up && up.k < 6 && K.chance(0.35)) k = up.k;
      s.grid[r][c] = { k, wob: 0, dy: 0, v: 0 };
    }
  }
  for (let g = 0; g < L.gifts; g++) {
    const r = K.randi(1, L.rows - 1), c = K.randi(0, rowLen(r) - 1);
    if (s.grid[r][c]) s.grid[r][c].k = GIFT;
  }
  dropFloaters(s, true);
  s.queue = [randColor(s), randColor(s)];
  if (!s.preview) {
    // the board swings in from above
    for (let r = 0; r < MAXR; r++) for (const b of s.grid[r]) if (b) { b.dy = -700 - r * 40; K.tween(b, { dy: 0 }, 0.7 + r * 0.05, 'back'); }
    K.sfx('whoosh');
  }
}
function randColor(s) {
  const have = [];
  for (const row of s.grid) for (const b of row) if (b && b.k < 6 && have.indexOf(b.k) < 0) have.push(b.k);
  return have.length ? K.pick(have) : K.randi(0, s.ncol - 1);
}
function refreshQueue(s) {
  const have = [];
  for (const row of s.grid) for (const b of row) if (b && b.k < 6 && have.indexOf(b.k) < 0) have.push(b.k);
  if (!have.length) return;
  for (let i = 0; i < 2; i++) if (s.queue[i] < 6 && have.indexOf(s.queue[i]) < 0) s.queue[i] = K.pick(have);
}
function neighbours(r, c, fn) {
  const offs = r % 2 ? ODD : EVEN;
  for (let i = 0; i < 6; i++) {
    const rr = r + offs[i][0], cc = c + offs[i][1];
    if (rr >= 0 && rr < MAXR && cc >= 0 && cc < rowLen(rr)) fn(rr, cc);
  }
}
function hasNeighbour(s, r, c) {
  const offs = r % 2 ? ODD : EVEN;
  for (let i = 0; i < 6; i++) if (cell(s, r + offs[i][0], c + offs[i][1])) return true;
  return false;
}
function hitsGrid(s, x, y) {
  const r0 = Math.round((y - s.ceilY - R) / RH);
  for (let r = Math.max(0, r0 - 1); r <= Math.min(MAXR - 1, r0 + 1); r++) {
    const c0 = Math.round((x - GX0 - R - (r % 2 ? R : 0)) / (2 * R));
    for (let c = c0 - 1; c <= c0 + 1; c++) {
      const b = cell(s, r, c);
      if (b) { const dx = cx(r, c) - x, dy = cy(s, r) - y; if (dx * dx + dy * dy < (2 * R * 0.86) * (2 * R * 0.86)) return true; }
    }
  }
  return false;
}
function snapCell(s, x, y) {
  const r0 = Math.round((y - s.ceilY - R) / RH);
  let best = 1e9;
  SNAP.r = -1;
  for (let r = Math.max(0, r0 - 1); r <= Math.min(MAXR - 1, r0 + 1); r++) {
    for (let c = 0; c < rowLen(r); c++) {
      if (s.grid[r][c]) continue;
      const dx = cx(r, c) - x, dy = cy(s, r) - y, d = dx * dx + dy * dy;
      if (d > 9 * R * R || d >= best) continue;
      if (r > 0 && !hasNeighbour(s, r, c)) continue;
      best = d; SNAP.r = r; SNAP.c = c;
    }
  }
  return SNAP.r >= 0 ? SNAP : null;
}
function flood(s, r, c, k) {
  stamp++;
  const out = [[r, c]];
  s.grid[r][c].v = stamp;
  for (let i = 0; i < out.length; i++) {
    neighbours(out[i][0], out[i][1], (rr, cc) => {
      const b = s.grid[rr][cc];
      if (b && b.v !== stamp && (b.k === k || b.k === RAINBOW)) { b.v = stamp; out.push([rr, cc]); }
    });
  }
  return out;
}
function dropFloaters(s, silent) {
  stamp++;
  const q = [];
  for (let c = 0; c < rowLen(0); c++) if (s.grid[0][c]) { s.grid[0][c].v = stamp; q.push([0, c]); }
  for (let i = 0; i < q.length; i++) {
    neighbours(q[i][0], q[i][1], (rr, cc) => {
      const b = s.grid[rr][cc];
      if (b && b.v !== stamp) { b.v = stamp; q.push([rr, cc]); }
    });
  }
  const dropped = [];
  for (let r = 0; r < MAXR; r++) for (let c = 0; c < rowLen(r); c++) {
    const b = s.grid[r][c];
    if (b && b.v !== stamp) {
      s.grid[r][c] = null;
      if (!silent) { dropped.push(b.k); s.fall.push({ x: cx(r, c), y: cy(s, r), vx: K.rand(-90, 90), vy: K.rand(-260, -60), k: b.k, rot: 0, vr: K.rand(-6, 6), d: 0 }); }
    }
  }
  return dropped;
}

// ── shooting ────────────────────────────────────────────
function aimAt(s, x, y) {
  s.aim = K.clamp(Math.atan2(Math.min(y - LY, -30), x - LX), -Math.PI + 0.16, -0.16);
}
function swap(s) {
  if (s.dead || s.shot) return;
  const q = s.queue;
  const t = q[0]; q[0] = q[1]; q[1] = t;
  K.sfx('click');
  s.curSc = 0.5; s.nextSc = 0.5;
  K.tween(s, { curSc: 1, nextSc: 1 }, 0.25, 'back');
}
function fire(s) {
  if (s.shot || s.wait > 0 || s.dead || s.preview) return;
  const k = s.queue[0];
  s.queue[0] = s.queue[1];
  s.queue[1] = randColor(s);
  const ca = Math.cos(s.aim), sa = Math.sin(s.aim);
  s.shot = { x: LX + ca * 40, y: LY + sa * 40, vx: ca * SPD, vy: sa * SPD, k };
  s.kick = 1; K.tween(s, { kick: 0 }, 0.25, 'out');
  s.curSc = 0.3; K.tween(s, { curSc: 1 }, 0.3, 'back');
  K.sfx('shoot');
  K.burst(LX + ca * 56, LY + sa * 56, { n: 8, color: ['#ffffff', '#ffe08a'], speed: 160, angle: s.aim, spread: 0.5, size: 5, gravity: 0 });
}
function bounceFx(sh) {
  K.sfx('tick');
  K.burst(sh.x < 270 ? GX0 : GX1, sh.y, { n: 6, color: ['#ffffff', '#ff6b6b'], speed: 140, size: 4, gravity: 0 });
}

function land(s, sh) {
  s.shot = null;
  const sp = snapCell(s, sh.x, sh.y);
  if (!sp) return lose(s);
  const r = sp.r, c = sp.c;
  const b = { k: sh.k, wob: 0, dy: 0, v: 0 };
  s.grid[r][c] = b;
  const x = cx(r, c), y = cy(s, r);
  // nudge the neighbourhood
  for (let rr = Math.max(0, r - 2); rr <= Math.min(MAXR - 1, r + 2); rr++) for (let cc = 0; cc < rowLen(rr); cc++) {
    const o = s.grid[rr][cc];
    if (o && Math.abs(cx(rr, cc) - x) < 3 * R) o.wob = 1;
  }
  let popped = [];
  if (b.k === BOMB) {
    for (let rr = Math.max(0, r - 3); rr <= Math.min(MAXR - 1, r + 3); rr++) for (let cc = 0; cc < rowLen(rr); cc++) {
      if (s.grid[rr][cc] && K.dist(cx(rr, cc), cy(s, rr), x, y) < R * 4.2) popped.push([rr, cc]);
    }
    K.sfx('boom'); K.shake(16); K.flash('#ffd27a', 0.4); K.hitstop(0.07);
    K.burst(x, y, { n: 30, color: ['#ffd27a', '#ff7b2e', '#ffffff'], speed: 420, shape: 'star', size: 8 });
    K.burst(x, y, { n: 3, emoji: '💥', speed: 60, gravity: 0, life: 0.5 });
  } else if (b.k === RAINBOW) {
    const seen = [];
    let any = false;
    neighbours(r, c, (rr, cc) => {
      const o = s.grid[rr][cc];
      if (!o || o.k >= 6 || seen.indexOf(o.k) >= 0) return;
      seen.push(o.k);
      const cl = flood(s, r, c, o.k);
      if (cl.length >= 3) { any = true; for (const p of cl) if (!popped.some((q) => q[0] === p[0] && q[1] === p[1])) popped.push(p); }
    });
    if (!any) b.k = seen.length ? seen[0] : randColor(s);
    else { K.sfx('sparkle'); K.burst(x, y, { n: 20, color: COLORS, speed: 300, shape: 'star' }); }
  } else if (b.k < 6) {
    const cl = flood(s, r, c, b.k);
    if (cl.length >= 3) popped = cl;
  }
  if (!popped.length) K.sfx('click');

  // pop, in a quick ripple
  let gifts = 0;
  popped.sort((a, q) => K.dist(cx(a[0], a[1]), cy(s, a[0]), x, y) - K.dist(cx(q[0], q[1]), cy(s, q[0]), x, y));
  popped.forEach((p, i) => {
    const o = s.grid[p[0]][p[1]];
    if (!o) return;
    if (o.k === GIFT) gifts++;
    s.grid[p[0]][p[1]] = null;
    s.fx.push({ x: cx(p[0], p[1]), y: cy(s, p[0]), k: o.k, t: i * 0.035, life: 0, n: i });
  });
  const dropped = popped.length ? dropFloaters(s, false) : [];
  for (const k of dropped) if (k === GIFT) gifts++;

  if (popped.length) {
    const pts = Math.round(popped.length * 10 * (1 + Math.min(K.combo, 10) * 0.5));
    K.combo++;
    K.addScore(pts, x, y - 30, '#ffe08a');
    if (K.combo >= 2) K.float('Combo x' + K.combo, x, y - 66, '#9ff0b4', 22);
    s.cheer = 0.8;
    if (K.combo % 3 === 0) earn(s, BOMB, 'Boom bauble!', K.combo + ' popping shots in a row');
  } else K.combo = 0;
  if (dropped.length) {
    const pts = dropped.length * 25 * (1 + Math.floor(dropped.length / 4));
    K.addScore(pts, x, y + 20, '#ffffff');
    K.float(dropped.length + ' fell!', x, y + 56, '#bfe6ff', 24);
    K.sfx('whoosh');
  }
  if (gifts) { K.addScore(gifts * 150, x, y - 100, '#ff9ad0'); K.float('🎁 x' + gifts, x + 40, y - 130, '#ffffff', 26); K.sfx('bell'); }
  const big = popped.length + dropped.length;
  if (big >= 10) {
    K.shake(10); K.hitstop(0.05); K.flash('#ffffff', 0.2);
    earn(s, RAINBOW, big >= 16 ? 'AVALANCHE!' : 'Bauble bonanza!', 'Rainbow bauble earned');
  } else if (big >= 6) K.shake(5);

  // the garland creeps lower every few shots
  s.left--;
  if (!count(s)) return clearBoard(s);
  refreshQueue(s);
  if (s.left <= 0) lowerCeiling(s);
  else checkLose(s);
}
function earn(s, k, big, small) {
  if (s.queue[1] === RAINBOW && k === BOMB) return;
  s.queue[1] = k;
  s.nextSc = 0.2; K.tween(s, { nextSc: 1 }, 0.5, 'elastic');
  K.banner(big, small);
  K.sfx('power');
}
function lowerCeiling(s) {
  s.left = s.per;
  K.tween(s, { ceilY: s.ceilY + RH }, 0.4, 'bounce', () => checkLose(s));
  K.shake(8); K.sfx('boom');
  K.float('The garland drops!', LX, s.ceilY + 60, '#ffb3b3', 26);
}
function checkLose(s) {
  if (s.dead) return;
  for (let r = MAXR - 1; r >= 0; r--) if (rowHas(s, r)) { if (cy(s, r) + R > LOSE_Y) lose(s); return; }
}
function lose(s) {
  if (s.dead) return;
  s.dead = true;
  K.hitstop(0.1); K.shake(16); K.flash('#ff3355', 0.35);
  for (let r = 0; r < MAXR; r++) for (let c = 0; c < rowLen(r); c++) {
    const b = s.grid[r][c];
    if (!b) continue;
    s.grid[r][c] = null;
    s.fall.push({ x: cx(r, c), y: cy(s, r), vx: K.rand(-120, 120), vy: K.rand(-300, 0), k: b.k, rot: 0, vr: K.rand(-6, 6), d: r * 0.04, quiet: true });
  }
  K.over();
}
function clearBoard(s) {
  s.lv++;
  const bonus = 300 * s.lv + s.left * 40;
  K.addScore(bonus, LX, 420, '#ffe08a');
  K.float('Board clear!', LX, 360, '#ffffff', 40);
  K.confetti(90); K.sfx('win'); K.flash('#fff6d0', 0.35);
  if (s.lv >= LEVELS.length) { s.dead = true; K.win('All 5 boards cleared!'); return; }
  K.levelUp('Board ' + (s.lv + 1) + ': ' + LEVELS[s.lv].name);
  s.wait = 1.6; s.nextLevel = true;
}

function stepFx(s, dt) {
  for (let i = s.fx.length - 1; i >= 0; i--) {
    const f = s.fx[i];
    if (f.t > 0) { f.t -= dt; if (f.t <= 0) popFx(f); continue; }
    f.life += dt;
    if (f.life > 0.18) s.fx.splice(i, 1);
  }
  for (let i = s.fall.length - 1; i >= 0; i--) {
    const f = s.fall[i];
    if (f.d > 0) { f.d -= dt; continue; }
    f.vy += 1500 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
    if (f.x < GX0 + R || f.x > GX1 - R) f.vx = -f.vx;
    if (f.y > 930) {
      s.fall.splice(i, 1);
      if (!f.quiet) K.burst(f.x, 920, { n: 6, color: f.k < 6 ? [COLORS[f.k], '#ffffff'] : ['#ff9ad0', '#ffffff'], speed: 200, angle: -Math.PI / 2, spread: 0.9, size: 5 });
    }
  }
}
function popFx(f) {
  if (f.n < 4 || f.n % 2 === 0) K.sfx('combo', Math.min(24, f.n + 1));
  K.burst(f.x, f.y, { n: f.n < 10 ? 9 : 4, color: f.k < 6 ? [COLORS[f.k], '#ffffff'] : ['#ffd27a', '#ffffff'], speed: 240, size: 6, shape: f.n % 3 ? 'circle' : 'star' });
}

// ── drawing ─────────────────────────────────────────────
function grad(k) {
  if (!GRADS[k]) {
    const g = K.ctx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R);
    const col = k === BOMB ? '#2b3260' : COLORS[k];
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, col);
    g.addColorStop(1, shade(col));
    GRADS[k] = g;
  }
  return GRADS[k];
}
function shade(hex) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.floor(v * 0.45).toString(16).padStart(2, '0');
  return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255);
}
function drawBauble(k, x, y, sc, alpha, rot) {
  const ctx = K.ctx;
  if (k === GIFT) { K.emoji('🎁', x, y, R * 2 * sc, rot || 0, alpha); return; }
  ctx.save();
  ctx.translate(x, y);
  if (sc !== 1) ctx.scale(sc, sc);
  if (rot) ctx.rotate(rot);
  ctx.globalAlpha *= alpha;
  // cap and loop
  K.rr(-6, -R - 4, 12, 7, 2, '#e8c36a');
  K.circle(0, -R - 6, 3, null, '#e8c36a', 2);
  ctx.beginPath(); ctx.arc(0, 0, R - 1, 0, Math.PI * 2);
  if (k === RAINBOW) {
    for (let i = 0; i < 6; i++) {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R - 1, i * Math.PI / 3 + K.time * 2, (i + 1) * Math.PI / 3 + K.time * 2); ctx.closePath();
      ctx.fillStyle = COLORS[i]; ctx.fill();
    }
    K.circle(0, 0, R * 0.45, '#ffffff');
    K.star(0, 0, R * 0.38, 5, '#ffd84a', K.time);
  } else {
    ctx.fillStyle = grad(k); ctx.fill();
    glyph(k);
  }
  if (k === BOMB) {
    K.glow(R * 0.3, -R * 0.9, 16, 'rgba(255,200,80,.9)', 0.6 + 0.4 * Math.sin(K.time * 20));
    K.star(R * 0.3, -R * 0.9, 6, 4, '#fff6b0', K.time * 8);
  }
  ctx.globalAlpha *= 0.75;
  ctx.beginPath(); ctx.ellipse(-R * 0.38, -R * 0.42, R * 0.22, R * 0.12, -0.7, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.restore();
}
// a little shape on every colour, so colours are easy to tell apart
function glyph(k) {
  const ctx = K.ctx, a = 'rgba(255,255,255,.75)';
  if (k === 0) K.star(0, 2, R * 0.38, 5, a);
  else if (k === 1) { K.circle(0, 2, R * 0.3, null, a, 3); K.circle(0, 2, R * 0.1, a); }
  else if (k === 2) { ctx.beginPath(); ctx.moveTo(0, -R * 0.35); ctx.lineTo(R * 0.32, R * 0.3); ctx.lineTo(-R * 0.32, R * 0.3); ctx.closePath(); ctx.fillStyle = a; ctx.fill(); }
  else if (k === 3) { for (let i = 0; i < 3; i++) { const t = i * Math.PI / 3; K.line(Math.cos(t) * R * 0.38, 2 + Math.sin(t) * R * 0.38, -Math.cos(t) * R * 0.38, 2 - Math.sin(t) * R * 0.38, a, 3); } }
  else if (k === 4) { ctx.beginPath(); ctx.moveTo(0, -R * 0.36); ctx.lineTo(R * 0.3, 2); ctx.lineTo(0, R * 0.4); ctx.lineTo(-R * 0.3, 2); ctx.closePath(); ctx.fillStyle = a; ctx.fill(); }
  else if (k === 5) { K.circle(-R * 0.15, -1, R * 0.17, a); K.circle(R * 0.15, -1, R * 0.17, a); ctx.beginPath(); ctx.moveTo(-R * 0.31, 3); ctx.lineTo(R * 0.31, 3); ctx.lineTo(0, R * 0.38); ctx.closePath(); ctx.fillStyle = a; ctx.fill(); }
  else if (k === BOMB) { K.text('!', 0, 2, { size: 26, color: '#ffd27a', shadow: false }); }
}
function drawRoom(s) {
  const ctx = K.ctx;
  ctx.fillStyle = K.grad(0, K.top, 0, K.bottom, ['#0f1838', '#1d2350', '#2b1d3d']);
  ctx.fillRect(K.left, K.top, K.right - K.left, K.bottom - K.top);
  for (const b of BOKEH) K.glow(b.x, b.y + Math.sin(K.time * 0.5 + b.p) * 8, b.r, b.c, 0.35 + 0.15 * Math.sin(K.time + b.p));
  // the floor and fireplace glow
  ctx.fillStyle = K.grad(0, 830, 0, K.bottom, ['#4a2a1a', '#2c160d']);
  ctx.fillRect(K.left, 830, K.right - K.left, K.bottom - 830);
  K.line(K.left, 830, K.right, 830, '#7a4a2a', 4);
  K.glow(LX, 900, 260, 'rgba(255,150,60,.25)');
  // candy-cane walls
  for (const x0 of [GX0 - 14, GX1]) {
    ctx.save(); ctx.beginPath(); ctx.rect(x0, K.top, 14, 830 - K.top); ctx.clip();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x0, K.top, 14, 830 - K.top);
    ctx.strokeStyle = '#e63946'; ctx.lineWidth = 7;
    ctx.beginPath();
    for (let y = Math.floor(K.top / 22) * 22 - 22; y < 850; y += 22) { ctx.moveTo(x0 - 4, y + 14); ctx.lineTo(x0 + 18, y); }
    ctx.stroke(); ctx.restore();
  }
  // the ceiling beam the garland hangs from
  const cY = s.ceilY;
  ctx.fillStyle = K.grad(0, K.top, 0, cY, ['#2a160c', '#5a3420']);
  ctx.fillRect(K.left, K.top, K.right - K.left, cY - K.top);
  for (let y = cY - 22; y > K.top; y -= 22) K.line(K.left, y, K.right, y, 'rgba(0,0,0,.25)', 2);
  // the garland with its countdown lights
  ctx.beginPath();
  for (let x = K.left; x <= K.right + 10; x += 10) ctx.lineTo(x, cY - 4 + Math.sin(x * 0.05) * 3);
  ctx.strokeStyle = '#1f6b3a'; ctx.lineWidth = 16; ctx.stroke();
  ctx.strokeStyle = '#2f8f4f'; ctx.lineWidth = 8; ctx.stroke();
  const n = s.per || 8;
  for (let i = 0; i < n; i++) {
    const x = GX0 + 30 + i * (GX1 - GX0 - 60) / Math.max(1, n - 1), y = cY - 10;
    const on = i < s.left;
    const warn = s.left === 1 && Math.sin(K.time * 14) > 0;
    const col = on ? (warn ? '#ff3b3b' : ['#ffd84a', '#ff6b6b', '#7dffb2', '#8fd3ff'][i % 4]) : '#3a3a48';
    if (on) K.glow(x, y, 18, col, 0.7);
    K.rr(x - 3, y - 8, 6, 5, 1, '#888');
    ctx.beginPath(); ctx.ellipse(x, y + 2, 5, 8, 0, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
  }
}
function drawGuide(s) {
  if (s.shot || s.wait > 0 || (s.preview && K.phase !== 'title')) return;
  const ctx = K.ctx;
  const len = s.aiming || s.keyAim > 0 || (s.preview && K.phase === 'title') ? [2000, 2000, 1300, 950, 800][s.lv] : 260;
  let x = LX + Math.cos(s.aim) * 40, y = LY + Math.sin(s.aim) * 40, vx = Math.cos(s.aim), vy = Math.sin(s.aim);
  let d = 0, hit = false;
  const k = s.queue[0], col = k < 6 ? COLORS[k] : '#ffffff';
  while (d < len) {
    x += vx * 6; y += vy * 6; d += 6;
    if (x < GX0 + R) { x = 2 * (GX0 + R) - x; vx = -vx; }
    if (x > GX1 - R) { x = 2 * (GX1 - R) - x; vx = -vx; }
    if (y - R <= s.ceilY || hitsGrid(s, x, y)) { hit = true; break; }
    if (d % 24 === 0) {
      ctx.globalAlpha = 0.85 * (1 - d / len);
      K.circle(x, y, 4, d % 48 === 0 ? col : '#ffffff');
    }
  }
  ctx.globalAlpha = 1;
  if (hit) {
    const sp = snapCell(s, x, y);
    if (sp) {
      ctx.globalAlpha = 0.5 + 0.2 * Math.sin(K.time * 8);
      K.circle(cx(sp.r, sp.c), cy(s, sp.r), R - 2, null, col, 3);
      ctx.globalAlpha = 1;
    }
  }
}
function drawLauncher(s) {
  const ctx = K.ctx;
  const a = s.aim, kick = s.kick * 10;
  // the elf helper
  const hop = s.cheer > 0 ? Math.abs(Math.sin(s.cheer * 12)) * 18 : Math.sin(K.time * 2) * 2;
  K.emoji('🧝', 420, 878 - hop, 62, s.cheer > 0 ? Math.sin(s.cheer * 20) * 0.15 : 0);
  if (s.cheer > 0) K.emoji('✨', 446, 840 - hop, 24, K.time * 4);
  // barrel
  ctx.save(); ctx.translate(LX, LY); ctx.rotate(a + Math.PI / 2);
  ctx.translate(0, kick);
  K.rr(-17, -62, 34, 60, 10, '#ffffff', '#b8c4d8', 2);
  ctx.save(); ctx.beginPath(); ctx.rect(-17, -62, 34, 60); ctx.clip();
  ctx.strokeStyle = '#e63946'; ctx.lineWidth = 7; ctx.beginPath();
  for (let i = -70; i < 10; i += 16) { ctx.moveTo(-20, i + 14); ctx.lineTo(20, i); }
  ctx.stroke(); ctx.restore();
  K.rr(-20, -66, 40, 10, 5, '#e8c36a');
  ctx.restore();
  // base
  K.circle(LX, LY + 22, 44, '#7a1f2b', '#e8c36a', 4);
  K.rr(LX - 52, LY + 40, 104, 22, 10, '#5a1520');
  const k = s.queue[0];
  if (!s.shot && !s.dead) drawBauble(k, LX, LY + 4, s.curSc, 1);
  // next, with a swap hint
  const nx = LX - 96, ny = LY + 30;
  K.circle(nx, ny, 30, 'rgba(0,0,0,.35)', 'rgba(255,255,255,.35)', 2);
  if (!s.dead) drawBauble(s.queue[1], nx, ny, 0.72 * s.nextSc, 1);
  K.text('⇄', nx + 30, ny + 26, { size: 18, color: '#ffe08a' });
  K.text('next', nx, ny - 44, { size: 14, color: 'rgba(255,255,255,.6)', shadow: false });
  if (!s.dead && !(s.preview && K.phase === 'title')) K.text('drop in ' + s.left, LX + 150, LY + 64, { size: 15, color: s.left <= 2 ? '#ff8a8a' : 'rgba(255,255,255,.65)', shadow: false });
}

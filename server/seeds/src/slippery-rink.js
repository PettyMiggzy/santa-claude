// TITLE: Slippery Rink
// A penguin on a frozen pond slides until something stops it. Reach the fish hole in as few moves as you can.
// New ice arrives as you go: snow drifts that catch you, open water, cracked ice that breaks behind you,
// arrow ice that turns you, and igloo tunnels that pop you out somewhere else.
// ── levels ─────────────────────────────────────────────
// . ice   P penguin   F fish hole   * snowflake   # rock   S snowman   T pine   = snow drift (stops you)
// ~ open water (splash!)   c cracked ice (breaks once you slide off it)   < > ^ v arrow ice   1 2 3 warp igloo pairs
const LEVELS = [
  { name: 'First Glide', tip: 'You slide until something stops you!', map: ['P....', '.....', '.....', '.....', '....F'] },
  { name: 'Rock Garden', tip: 'Rocks make great brakes.', map: ['P....#', '......', '..#...', '......', '#....F', '...#..'] },
  { name: 'Snowman Alley', tip: 'Snowmen stop you too. Plan ahead!', map: ['..#...', '...#..', 'PS...#', '..S...', '..S...', 'S..FS.'] },
  { name: 'Flake Field', tip: 'Snowflakes are a bonus: grab them all for an extra star.', map: ['..#*#..', 'P...#..', '##....#', '...#...', '#......', '....#..', '..F..#.'] },
  { name: 'Soft Snow', tip: 'Snow drifts catch you right where they are.', map: ['P.#.S..', '...=...', '.S.#...', '...###.', 'S..=...', 'S....SF', '..#...#'] },
  { name: 'Pine Grove', tip: 'Count your moves: fewer moves, more stars.', map: ['.T.T..P', 'TTT....', '.T..=.T', 'TT.*T.T', 'T.....T', 'F*.T...', '....T..', '.TT..T.'] },
  { name: 'Open Water', tip: 'Splash! Open water sends you back.', map: ['P....#', '.#....', '..~~..', '...##.', '#.....', '...~F#', '.#...#'] },
  { name: 'Ice Holes', tip: 'Find a path around the water.', map: ['....S..', 'P.S~..#', '...#...', '~#.....', '.......', '....S~.', '..#...~', '#.F..S#'] },
  { name: 'Cracked Ice', tip: 'Cracked ice breaks after you slide over it!', map: ['P.c#..', '....#.', '#....#', 'c.##..', '...#..', '.#F.c.', '#.#.##'] },
  { name: 'Thin Trail', tip: 'Once ice breaks it is water. Choose your order.', map: ['...T..P', '..c.T..', '..T.Tc#', '#*.#..#', '...T..c', 'c......', '.TFTcT.', '.T..#T.'] },
  { name: 'Arrow Ice', tip: 'Arrow ice turns you the way it points.', map: ['P...#>#', '.#....#', '...#...', '..#....', '.#..##.', '.^....#', '#..#..F'] },
  { name: 'Pinball Pond', tip: 'Arrows can make long trips in one move.', map: ['..#...S', 'P.vS...', '.....S.', '.S.<...', '......#', '*.>##.v', 'S..S...', '..#F...'] },
  { name: 'Igloo Tunnel', tip: 'Slide into an igloo to pop out of its twin!', map: ['P.....1', '...#...', '#....##', '#.#...#', '....#..', '1#.....', '.#F..#.'] },
  { name: 'Twin Igloos', tip: 'Igloos keep your direction when you pop out.', map: ['1..#..T', '.P..T..', '..T.2..', '#T.....', '...T.1.', '.2....#', '....T.F', '..##...'] },
  { name: 'Frozen Puzzle', tip: 'Everything you have learned, all on one pond.', map: ['P..c.#S#', '*#S...SS', '...S>.SS', '#..~..S.', '1.##..c.', '.#...#S.', '.=.SS.1.', '#...S.FS', '.#S#S...'] },
  { name: 'Grand Finale', tip: 'The last fish hole. Think it through!', map: ['TT.P...#', '#.c...vT', '.~S..S..', '#.T1...#', '#...TTTT', '..=..2##', '..T.#c..', '1#.S.#S.', '*T..T.2.', 'TF.....S'] },
];

const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const ARROWS = { '<': 'left', '>': 'right', '^': 'up', v: 'down' };
const PAIR_COLORS = { 1: '#ff6b8a', 2: '#7dffb2', 3: '#ffd27a' };

K.game({
  title: 'Slippery Rink',
  icon: '🐧',
  how: 'Swipe, tap beside the penguin, or press the arrow keys: it slides until it bumps into something. Reach the fish hole in the fewest moves for 3 stars and grab every snowflake for a bonus star. Z undoes, R restarts.',
  view: 'portrait',
  scoreIcon: '⭐',
  music: 'calm',
  snow: 30,
  winIcon: '🐟',
  winText: 'Every penguin is fed!',

  init(s) {
    s.li = 0;
    s.boardY = 0;
    s.fx = [];
    s.allFlakes = 0;
    loadLevel(s, 0, true);
  },

  tap(s, x, y) {
    s.swiped = false;
    s.onBtn = false;
    if (s.mode === 'won') { s.onBtn = true; if (s.wonT > 0.6) nextLevel(s); return; }
    for (const b of buttons()) {
      if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) { s.onBtn = true; s.press = { id: b.id, t: 0.15 }; pressButton(s, b.id); return; }
    }
  },
  swipe(s, dir) { s.swiped = true; if (!s.onBtn) move(s, dir); },
  release(s, x, y) {
    if (s.swiped || s.onBtn) return;
    // a tap on the board slides toward the tapped side of the penguin
    const cs = s.cs, px = s.pen.px, py = s.pen.py + s.boardY;
    const dx = x - px, dy = y - py;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < cs * 0.45) return;
    move(s, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  },
  key(s, k) {
    if (s.mode === 'won') { if (s.wonT > 0.6) nextLevel(s); return; }
    if (DIRS[k]) move(s, k);
    else if (k === 'z' || k === 'u' || k === 'Backspace') pressButton(s, 'undo');
    else if (k === 'r') pressButton(s, 'restart');
    else if (k === 'h') pressButton(s, 'hint');
  },

  update(s, dt) {
    const p = s.pen;
    p.squash = K.lerp(p.squash, 1, Math.min(1, dt * 12));
    p.blink -= dt;
    if (p.blink < -0.12) p.blink = K.rand(2, 4);
    if (s.press) { s.press.t -= dt; if (s.press.t <= 0) s.press = null; }
    for (const f of s.fx) f.t += dt;
    s.fx = s.fx.filter((f) => f.t < f.life);
    if (s.mode === 'slide') stepSlide(s, dt);
    else if (s.mode === 'splash') {
      s.splashT -= dt;
      if (s.splashT <= 0) {
        restoreSnap(s, s.hist.pop());
        s.mode = 'idle';
        p.squash = 1.5;
        K.sfx('pop');
        K.burst(p.px, p.py + s.boardY, { n: 12, color: ['#bfe8ff', '#ffffff'], speed: 160 });
        K.float('Brrr!', p.px, p.py + s.boardY - 40, '#bfe8ff', 26);
      }
    } else if (s.mode === 'won') {
      s.wonT += dt;
      if (s.wonT > 5) nextLevel(s);
    }
    if (s.mode === 'idle' && s.queued) { const q = s.queued; s.queued = null; move(s, q); }
  },

  draw(s, ctx) {
    K.backdrop('aurora');
    drawHills(ctx);
    const lv = s.lv, cs = s.cs;
    ctx.save();
    ctx.translate(0, s.boardY);
    // the frozen pond: a snowbank frame around the ice
    K.rr(s.bx - 24, s.by - 8, lv.w * cs + 48, lv.h * cs + 40, 30, 'rgba(20,50,90,.28)');
    K.rr(s.bx - 18, s.by - 18, lv.w * cs + 36, lv.h * cs + 36, 26, '#f4fbff');
    K.rr(s.bx - 18, s.by - 18, lv.w * cs + 36, lv.h * cs + 36, 26, null, 'rgba(120,170,220,.6)', 3);
    for (let i = 0; i < lv.w + 1; i++) { K.circle(s.bx + i * cs, s.by - 16, 12, '#ffffff'); K.circle(s.bx + i * cs, s.by + lv.h * cs + 16, 12, '#ffffff'); }
    K.rr(s.bx - 4, s.by - 4, lv.w * cs + 8, lv.h * cs + 8, 12, '#9cc8e8');
    for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) drawTile(s, x, y);
    if (s.hintDir && s.mode === 'idle') drawHint(s);
    for (const f of s.fx) drawFx(f);
    drawPenguin(s);
    ctx.restore();
    drawHeader(s);
    drawButtons(s);
    if (s.mode === 'won') drawWin(s);
  },
});


function parseLevel(def) {
  const h = def.map.length, w = def.map[0].length;
  const c = [], warp = {}, igloos = {};
  let start = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let ch = def.map[y][x];
    const i = y * w + x;
    if (ch === 'P') { start = i; ch = '.'; }
    if (ch >= '1' && ch <= '3') (igloos[ch] = igloos[ch] || []).push(i);
    c.push(ch);
  }
  for (const k in igloos) { const [a, b] = igloos[k]; warp[a] = b; warp[b] = a; }
  return { w, h, c, warp, start, name: def.name, tip: def.tip };
}

function solidAt(g, x, y) {
  if (x < 0 || y < 0 || x >= g.w || y >= g.h) return true;
  const ch = g.c[y * g.w + x];
  return ch === '#' || ch === 'S' || ch === 'T';
}

// One slide. Returns null if the penguin can't move that way, else the cells it passes through and how it ends.
function slide(g, start, dir) {
  let x = start % g.w, y = Math.floor(start / g.w), d = dir;
  if (solidAt(g, x + DIRS[d][0], y + DIRS[d][1])) return null;
  const steps = [], broken = [], seen = {};
  for (let guard = 0; guard < 500; guard++) {
    const nx = x + DIRS[d][0], ny = y + DIRS[d][1];
    if (solidAt(g, nx, ny)) return { steps, end: 'stop', at: y * g.w + x, broken };
    const here = y * g.w + x;
    if (g.c[here] === 'c' && broken.indexOf(here) < 0) broken.push(here);
    x = nx; y = ny;
    const i = y * g.w + x, ch = g.c[i];
    if (ch === '~' || broken.indexOf(i) >= 0) { steps.push({ i, ev: 'water' }); return { steps, end: 'water', at: i, broken }; }
    if (ch === 'F') { steps.push({ i, ev: 'goal' }); return { steps, end: 'goal', at: i, broken }; }
    if (ch === '=') { steps.push({ i, ev: 'drift' }); return { steps, end: 'stop', at: i, broken }; }
    if (ARROWS[ch]) { d = ARROWS[ch]; steps.push({ i, ev: 'arrow', d }); }
    else if (g.warp[i] != null) {
      const j = g.warp[i];
      steps.push({ i, ev: 'warpIn' });
      x = j % g.w; y = Math.floor(j / g.w);
      steps.push({ i: j, ev: 'warpOut', d });
    } else steps.push({ i, ev: 'slide' });
    const key = x + ',' + y + d;
    if (seen[key]) return { steps, end: 'stop', at: y * g.w + x, broken };
    seen[key] = 1;
  }
  return { steps, end: 'stop', at: y * g.w + x, broken };
}

// Breadth-first search over (position, broken ice). Returns the shortest list of moves to the fish, or null.
function solve(g, start) {
  const key = (p, c) => p + '|' + c.join('');
  const q = [{ p: start, c: g.c.slice(), path: [] }];
  const seen = { [key(start, g.c)]: 1 };
  for (let qi = 0; qi < q.length && qi < 60000; qi++) {
    const n = q[qi];
    for (const d in DIRS) {
      const r = slide({ w: g.w, h: g.h, c: n.c, warp: g.warp }, n.p, d);
      if (!r || r.end === 'water') continue;
      if (r.end === 'goal') return n.path.concat(d);
      const c = n.c.slice();
      for (const b of r.broken) c[b] = '~';
      const k = key(r.at, c);
      if (seen[k]) continue;
      seen[k] = 1;
      q.push({ p: r.at, c, path: n.path.concat(d) });
    }
  }
  return null;
}

// ── level flow ─────────────────────────────────────────
function loadLevel(s, li, quiet) {
  s.li = li;
  s.lv = parseLevel(LEVELS[li]);
  const lv = s.lv;
  s.cs = Math.floor(Math.min(68, 480 / lv.w, 600 / lv.h));
  s.bx = Math.round((K.W - lv.w * s.cs) / 2);
  s.by = Math.round(170 + (600 - lv.h * s.cs) / 2);
  s.g = { w: lv.w, h: lv.h, c: lv.c.slice(), warp: lv.warp };
  s.flakes = lv.c.filter((ch) => ch === '*').length;
  s.got = [];
  s.p = lv.start;
  s.moves = 0;
  s.hist = [];
  s.hintDir = null;
  s.usedHint = false;
  s.opt = solve(s.g, s.p).length;
  s.mode = 'idle';
  s.queued = null;
  s.pen = { px: 0, py: 0, rot: 0, squash: 1, flip: false, scale: 1, blink: 2 };
  placePenguin(s);
  if (!quiet) {
    s.boardY = 900;
    K.tween(s, { boardY: 0 }, 0.6, 'back');
  }
}

function nextLevel(s) {
  if (s.li + 1 >= LEVELS.length) {
    s.mode = 'done';
    K.win(`All ${LEVELS.length} fish holes found!`);
    return;
  }
  s.mode = 'busy';
  K.sfx('whoosh');
  K.tween(s, { boardY: -1000 }, 0.35, 'in', () => {
    loadLevel(s, s.li + 1);
    K.levelUp(s.lv.name);
  });
}

function cellXY(s, i) {
  const x = i % s.lv.w, y = Math.floor(i / s.lv.w);
  return { x: s.bx + (x + 0.5) * s.cs, y: s.by + (y + 0.5) * s.cs };
}

function placePenguin(s) {
  const c = cellXY(s, s.p);
  s.pen.px = c.x; s.pen.py = c.y; s.pen.rot = 0; s.pen.scale = 1;
}

function snap(s) { return { p: s.p, c: s.g.c.slice(), got: s.got.slice(), moves: s.moves }; }
function restoreSnap(s, sn) {
  s.p = sn.p; s.g.c = sn.c; s.got = sn.got; s.moves = sn.moves;
  placePenguin(s);
}

function move(s, dir) {
  if (s.mode === 'slide' || s.mode === 'splash') { s.queued = dir; return; }
  if (s.mode !== 'idle') return;
  const r = slide(s.g, s.p, dir);
  if (!r) {
    // bonk: nowhere to go
    s.pen.squash = 0.75;
    s.pen.flip = dir === 'left' ? true : dir === 'right' ? false : s.pen.flip;
    K.tone(140, 0.08, 'sine', 0.2, 90);
    return;
  }
  s.hist.push(snap(s));
  s.moves++;
  s.hintDir = null;
  if (dir === 'left' || dir === 'right') s.pen.flip = dir === 'left';
  s.mode = 'slide';
  s.anim = { r, k: 0, t: 0, speed: 9, from: s.p, dir, broken: r.broken.slice() };
  s.pen.squash = 1.25;
  K.sfx('whoosh');
}

// glide cell to cell, firing each cell's event as the penguin arrives
function stepSlide(s, dt) {
  const a = s.anim, p = s.pen;
  a.speed = Math.min(26, a.speed + dt * 50);
  a.t += dt * a.speed;
  while (a.t >= 1 && s.mode === 'slide') {
    a.t -= 1;
    if (a.k >= a.r.steps.length) { finishSlide(s); return; }
    arrive(s, a.r.steps[a.k]);
    a.k++;
    if (a.k >= a.r.steps.length || s.mode !== 'slide') { if (s.mode === 'slide') finishSlide(s); return; }
  }
  if (s.mode !== 'slide') return;
  const step = a.r.steps[a.k];
  const f = cellXY(s, a.from), t = cellXY(s, step.i);
  p.px = K.lerp(f.x, t.x, a.t);
  p.py = K.lerp(f.y, t.y, a.t);
  const d = DIRS[a.dir];
  p.rot = d[0] * 0.25;
  if (Math.random() < dt * 30) s.fx.push({ kind: 'spray', x: p.px - d[0] * s.cs * 0.3, y: p.py - d[1] * s.cs * 0.3 + s.cs * 0.25, vx: -d[0] * 40 + K.rand(-20, 20), vy: -d[1] * 40 - K.rand(10, 40), t: 0, life: 0.45 });
}

function arrive(s, st) {
  const a = s.anim;
  // the cracked ice we just left gives way
  const left = a.from;
  if (a.broken.indexOf(left) >= 0 && s.g.c[left] === 'c') breakIce(s, left);
  a.from = st.i;
  const c = cellXY(s, st.i);
  s.p = st.i;
  s.pen.px = c.x; s.pen.py = c.y;
  if (s.g.c[st.i] === '*' && s.got.indexOf(st.i) < 0) {
    s.got.push(st.i);
    K.sfx('sparkle');
    K.burst(c.x, c.y + s.boardY, { n: 14, color: ['#ffffff', '#bfe8ff', '#8fd3ff'], shape: 'star', speed: 220, gravity: 100 });
    K.float(s.got.length === s.flakes ? 'All snowflakes!' : '❄️', c.x, c.y + s.boardY - 30, '#e6f7ff', s.got.length === s.flakes ? 28 : 30);
    if (s.got.length === s.flakes) K.flash('#bfe8ff', 0.2);
  }
  if (st.ev === 'arrow') {
    a.dir = st.d;
    if (st.d === 'left' || st.d === 'right') s.pen.flip = st.d === 'left';
    K.tone(660, 0.07, 'triangle', 0.15, 990);
    s.fx.push({ kind: 'ring', x: c.x, y: c.y, t: 0, life: 0.35, color: '#8fe3ff' });
    a.speed += 4;
  } else if (st.ev === 'warpIn') {
    K.sfx('pop');
    s.fx.push({ kind: 'ring', x: c.x, y: c.y, t: 0, life: 0.4, color: PAIR_COLORS[s.g.c[st.i]] });
    // pop straight out of the twin igloo
    const out = a.r.steps[a.k + 1];
    a.k++;
    a.from = out.i;
    s.p = out.i;
    const o = cellXY(s, out.i);
    s.pen.px = o.x; s.pen.py = o.y;
    s.pen.squash = 1.4;
    K.tone(380, 0.18, 'sine', 0.2, 900);
    K.burst(o.x, o.y + s.boardY, { n: 16, color: [PAIR_COLORS[s.g.c[out.i]], '#ffffff'], speed: 200, gravity: 0 });
    s.fx.push({ kind: 'ring', x: o.x, y: o.y, t: 0, life: 0.4, color: PAIR_COLORS[s.g.c[out.i]] });
  } else if (st.ev === 'water') {
    s.mode = 'splash';
    s.splashT = 0.9;
    s.pen.scale = 0.001;
    K.sfx('hit');
    K.shake(8);
    K.burst(c.x, c.y + s.boardY, { n: 26, color: ['#2f7fd1', '#8fd3ff', '#ffffff'], speed: 280, angle: -Math.PI / 2, spread: 1.1 });
    s.fx.push({ kind: 'ring', x: c.x, y: c.y, t: 0, life: 0.8, color: '#bfe8ff' });
    K.float('Splash!', c.x, c.y + s.boardY - 30, '#8fd3ff', 30);
    s.queued = null;
  } else if (st.ev === 'goal') {
    win(s, c);
  } else if (st.ev === 'drift') {
    K.burst(c.x, c.y + s.boardY, { n: 14, color: '#ffffff', speed: 160, angle: -Math.PI / 2, spread: 1.2 });
    K.tone(220, 0.12, 'triangle', 0.15, 120);
  } else if (Math.random() < 0.5) K.sfx('tick');
}

function finishSlide(s) {
  const a = s.anim, p = s.pen;
  if (a.broken.indexOf(a.from) >= 0 && s.g.c[a.from] === 'c' && a.from !== s.p) breakIce(s, a.from);
  s.mode = 'idle';
  placePenguin(s);
  p.squash = 0.7;
  const d = DIRS[a.dir];
  K.shake(3);
  K.tone(110, 0.1, 'sine', 0.3, 70);
  K.burst(p.px + d[0] * s.cs * 0.45, p.py + d[1] * s.cs * 0.45 + s.boardY, { n: 10, color: '#ffffff', speed: 140, gravity: 200 });
}

function breakIce(s, i) {
  s.g.c[i] = '~';
  const c = cellXY(s, i);
  K.tone(900, 0.06, 'square', 0.08, 300);
  K.burst(c.x, c.y + s.boardY, { n: 12, color: ['#e6f7ff', '#bfe8ff', '#6fb6e8'], shape: 'rect', speed: 160 });
  s.fx.push({ kind: 'ring', x: c.x, y: c.y, t: 0, life: 0.5, color: '#bfe8ff' });
}

function win(s, c) {
  s.mode = 'won';
  s.wonT = 0;
  s.queued = null;
  K.tween(s.pen, { scale: 0.01 }, 0.35, 'in');
  K.sfx('coin');
  K.after(0.15, () => K.sfx('win'));
  K.shake(6);
  K.hitstop(0.05);
  K.burst(c.x, c.y + s.boardY, { n: 28, color: ['#2f7fd1', '#8fd3ff', '#ffffff'], speed: 300, angle: -Math.PI / 2, spread: 1 });
  K.burst(c.x, c.y + s.boardY, { n: 6, emoji: '🐟', speed: 320, angle: -Math.PI / 2, spread: 0.8, size: 9 });
  const slack = Math.max(2, Math.ceil(s.opt * 0.4));
  let stars = s.moves <= s.opt ? 3 : s.moves <= s.opt + slack ? 2 : 1;
  if (s.usedHint) stars = Math.min(stars, 2);
  const bonus = s.flakes > 0 && s.got.length === s.flakes ? 1 : 0;
  s.allFlakes += bonus;
  s.result = { stars, bonus, shown: 0, pop: [0, 0, 0, 0] };
  for (let i = 0; i < stars + bonus; i++) {
    K.after(0.45 + i * 0.28, () => {
      s.result.shown = i + 1;
      s.result.pop[i] = 1.8;
      K.tween(s.result.pop, { [i]: 1 }, 0.35, 'back');
      K.sfx('combo', i * 3 + 2);
      K.addScore(1, K.W / 2 + (i - (stars + bonus - 1) / 2) * 80, 420);
      K.burst(K.W / 2 + (i - (stars + bonus - 1) / 2) * 80, 470, { n: 16, color: i < stars ? ['#ffd27a', '#fff3c4'] : ['#bfe8ff', '#ffffff'], shape: 'star', speed: 240 });
    });
  }
  if (stars === 3) K.after(0.45 + stars * 0.28, () => { K.flash('#fff3c4', 0.25); K.confetti(40); });
}

function buttons() {
  return [
    { id: 'undo', x: 30, y: 852, w: 150, h: 70, icon: '↩️', label: 'Undo' },
    { id: 'hint', x: 195, y: 852, w: 150, h: 70, icon: '💡', label: 'Hint' },
    { id: 'restart', x: 360, y: 852, w: 150, h: 70, icon: '🔄', label: 'Restart' },
  ];
}

function pressButton(s, id) {
  if (s.mode !== 'idle' && s.mode !== 'slide') return;
  if (s.mode === 'slide') { if (id === 'hint') return; finishNow(s); }
  K.sfx('click');
  if (id === 'undo') {
    if (!s.hist.length) { K.tone(160, 0.08, 'sine', 0.15); return; }
    restoreSnap(s, s.hist.pop());
    s.pen.squash = 1.3;
    s.hintDir = null;
    K.burst(s.pen.px, s.pen.py + s.boardY, { n: 8, color: '#bfe8ff', speed: 120, gravity: 0 });
  } else if (id === 'restart') {
    if (!s.hist.length) return;
    restoreSnap(s, s.hist[0]);
    s.hist = [];
    s.hintDir = null;
    s.pen.squash = 1.4;
    K.sfx('whoosh');
    K.burst(s.pen.px, s.pen.py + s.boardY, { n: 14, color: ['#bfe8ff', '#ffffff'], speed: 180, gravity: 0 });
  } else if (id === 'hint') {
    const path = solve(s.g, s.p);
    if (!path) { K.float('Stuck! Try Undo', K.W / 2, 820, '#ffd0d0', 26); K.sfx('hit'); return; }
    s.hintDir = path[0];
    if (!s.usedHint) K.float('Hints cap you at 2 stars', K.W / 2, 820, '#ffe08a', 22);
    s.usedHint = true;
    K.sfx('bell');
  }
}

// a button press mid-slide snaps the slide to its end first
function finishNow(s) {
  const a = s.anim;
  for (const b of a.broken) if (b !== a.r.at && s.g.c[b] === 'c') s.g.c[b] = '~';
  for (const st of a.r.steps) if (s.g.c[st.i] === '*' && s.got.indexOf(st.i) < 0) s.got.push(st.i);
  if (a.r.end === 'water') { restoreSnap(s, s.hist.pop()); s.mode = 'idle'; return; }
  if (a.r.end === 'goal') return;
  s.p = a.r.at;
  s.mode = 'idle';
  placePenguin(s);
}

// ── drawing ────────────────────────────────────────────
function drawHills(ctx) {
  ctx.fillStyle = '#1c4a63';
  ctx.beginPath();
  ctx.moveTo(K.left, 300);
  for (let x = K.left; x <= K.right + 40; x += 40) ctx.lineTo(x, 250 - Math.abs(Math.sin(x * 0.011)) * 90 - Math.sin(x * 0.03) * 12);
  ctx.lineTo(K.right, 400); ctx.lineTo(K.left, 400); ctx.fill();
  K.ground(330, '#cfe6f7');
  const n = Math.ceil((K.right - K.left) / 80);
  for (let i = 0; i < n; i++) K.emoji('🌲', K.left + (i + 0.3 + ((i * 37) % 5) / 10) * 80, 318 + (i % 3) * 7, 40 + (i % 2) * 8);
}

function drawTile(s, x, y) {
  const cs = s.cs, X = s.bx + x * cs, Y = s.by + y * cs, i = y * s.lv.w + x, ch = s.g.c[i];
  const cx = X + cs / 2, cy = Y + cs / 2, t = K.time;
  if (ch === '~') {
    K.rr(X + 1, Y + 1, cs - 2, cs - 2, 8, '#1d5d99');
    for (let k = 0; k < 2; k++) {
      const wy = Y + cs * (0.35 + k * 0.3) + Math.sin(t * 2 + x + k) * 2;
      K.line(X + cs * 0.2, wy, X + cs * 0.45, wy - 3, 'rgba(160,215,255,.6)', 2);
      K.line(X + cs * 0.5, wy - 2, X + cs * 0.78, wy + 1, 'rgba(160,215,255,.4)', 2);
    }
    return;
  }
  K.rr(X + 1, Y + 1, cs - 2, cs - 2, 8, (x + y) % 2 ? '#d9f1ff' : '#cbe8fb');
  K.line(X + cs * 0.18, Y + cs * 0.34, X + cs * 0.4, Y + cs * 0.16, 'rgba(255,255,255,.75)', 3);
  if (ch === 'c') {
    K.rr(X + 1, Y + 1, cs - 2, cs - 2, 8, 'rgba(120,160,190,.35)');
    const ctx = K.ctx;
    ctx.strokeStyle = '#5a88aa'; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(cx - cs * 0.35, cy - cs * 0.1); ctx.lineTo(cx - cs * 0.1, cy + cs * 0.05); ctx.lineTo(cx + 2, cy - cs * 0.25);
    ctx.moveTo(cx - cs * 0.1, cy + cs * 0.05); ctx.lineTo(cx + cs * 0.12, cy + cs * 0.3); ctx.lineTo(cx + cs * 0.35, cy + cs * 0.2);
    ctx.moveTo(cx + 2, cy - cs * 0.25); ctx.lineTo(cx + cs * 0.3, cy - cs * 0.3);
    ctx.stroke();
  } else if (ch === '#') {
    const ctx = K.ctx;
    ctx.beginPath();
    ctx.ellipse(cx, cy + cs * 0.3, cs * 0.38, cs * 0.1, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(40,80,120,.25)'; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - cs * 0.38, cy + cs * 0.3); ctx.quadraticCurveTo(cx - cs * 0.42, cy - cs * 0.1, cx - cs * 0.12, cy - cs * 0.3);
    ctx.quadraticCurveTo(cx + cs * 0.2, cy - cs * 0.42, cx + cs * 0.36, cy - cs * 0.05); ctx.quadraticCurveTo(cx + cs * 0.44, cy + cs * 0.25, cx + cs * 0.3, cy + cs * 0.32);
    ctx.closePath(); ctx.fillStyle = '#7b8496'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx - cs * 0.06, cy - cs * 0.22, cs * 0.24, cs * 0.1, -0.2, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
    K.circle(cx + cs * 0.12, cy + cs * 0.05, cs * 0.06, 'rgba(255,255,255,.25)');
  } else if (ch === 'S') K.emoji('⛄', cx, cy - cs * 0.05, cs * 0.85);
  else if (ch === 'T') K.emoji('🌲', cx, cy - cs * 0.06, cs * 0.88);
  else if (ch === 'F') {
    const ctx = K.ctx;
    ctx.beginPath(); ctx.ellipse(cx, cy + 3, cs * 0.4, cs * 0.3, 0, 0, Math.PI * 2); ctx.fillStyle = '#f4fbff'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx, cy + 4, cs * 0.32, cs * 0.22, 0, 0, Math.PI * 2); ctx.fillStyle = '#0f3e6e'; ctx.fill();
    const r = (t * 0.8) % 1;
    ctx.beginPath(); ctx.ellipse(cx, cy + 4, cs * 0.3 * r, cs * 0.2 * r, 0, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(150,210,255,${1 - r})`; ctx.lineWidth = 2; ctx.stroke();
    const hop = Math.max(0, Math.sin(t * 2.5 + i));
    K.emoji('🐟', cx, cy - hop * cs * 0.3, cs * 0.45, -0.6 + hop * 0.6);
    K.glow(cx, cy, cs * 0.8, 'rgba(120,200,255,.35)');
  } else if (ch === '=') {
    const ctx = K.ctx;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(cx, cy + cs * 0.12, cs * 0.42, cs * 0.24, 0, Math.PI, 0); ctx.fill();
    K.circle(cx - cs * 0.15, cy + cs * 0.02, cs * 0.2, '#ffffff');
    K.circle(cx + cs * 0.14, cy + cs * 0.05, cs * 0.17, '#f2f8ff');
    K.rr(cx - cs * 0.42, cy + cs * 0.1, cs * 0.84, cs * 0.14, 6, '#e6f2fb');
    if (Math.sin(t * 3 + i) > 0.9) K.star(cx + cs * 0.2, cy - cs * 0.1, 5, 4, '#ffffff');
  } else if (ARROWS[ch]) {
    const ctx = K.ctx, d = DIRS[ARROWS[ch]];
    K.rr(X + 4, Y + 4, cs - 8, cs - 8, 10, '#8fd8ff');
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.atan2(d[1], d[0]));
    const off = (t * 1.5) % 1;
    for (let k = 0; k < 2; k++) {
      const ox = (k - 0.5 + off * 0.5) * cs * 0.28;
      ctx.beginPath(); ctx.moveTo(ox - cs * 0.1, -cs * 0.2); ctx.lineTo(ox + cs * 0.1, 0); ctx.lineTo(ox - cs * 0.1, cs * 0.2);
      ctx.strokeStyle = k ? '#ffffff' : 'rgba(255,255,255,.6)'; ctx.lineWidth = cs * 0.09; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
    }
    ctx.restore();
  } else if (ch >= '1' && ch <= '3') {
    const ctx = K.ctx, col = PAIR_COLORS[ch];
    K.glow(cx, cy, cs * 0.7, col, 0.45 + 0.2 * Math.sin(t * 4));
    ctx.beginPath(); ctx.arc(cx, cy + cs * 0.22, cs * 0.38, Math.PI, 0); ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(120,160,200,.6)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy + cs * 0.22, cs * 0.26, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy + cs * 0.22, cs * 0.13, Math.PI, 0); ctx.fillStyle = '#28325a'; ctx.fill();
    K.circle(cx + cs * 0.3, cy - cs * 0.3, cs * 0.12, col);
    K.text(ch, cx + cs * 0.3, cy - cs * 0.3, { size: cs * 0.18, color: '#1a1a2e', shadow: false });
  }
  if (ch === '*' && s.got.indexOf(i) < 0) K.emoji('❄️', cx, cy + Math.sin(t * 3 + i) * 3, cs * 0.5, t * 0.8);
}

function drawPenguin(s) {
  const p = s.pen, ctx = K.ctx, cs = s.cs;
  if (p.scale < 0.02) return;
  ctx.save();
  ctx.translate(p.px, p.py + cs * 0.28);
  ctx.beginPath(); ctx.ellipse(0, 0, cs * 0.3 * p.scale, cs * 0.08 * p.scale, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(30,70,110,.3)'; ctx.fill();
  ctx.rotate(p.rot);
  ctx.scale(p.scale / p.squash, p.scale * p.squash);
  K.emoji('🐧', 0, -cs * 0.34, cs * 0.82, 0, 1, p.flip);
  ctx.restore();
  if (s.mode === 'idle' && s.moves === 0 && s.li === 0) {
    const b = Math.sin(K.time * 4) * 6;
    K.text('swipe!', p.px, p.py - cs * 0.85 + b, { size: 22, color: '#ffffff', stroke: '#2a5a8a', strokeWidth: 4 });
  }
}

function drawHint(s) {
  const d = DIRS[s.hintDir], p = s.pen, cs = s.cs;
  const pulse = (K.time * 2) % 1;
  for (let k = 1; k <= 2; k++) {
    const x = p.px + d[0] * cs * (0.4 + k * 0.45 + pulse * 0.2), y = p.py + d[1] * cs * (0.4 + k * 0.45 + pulse * 0.2);
    K.circle(x, y, cs * 0.12, `rgba(255,224,138,${0.9 - k * 0.25})`, '#7a4a12', 2);
  }
}

function drawFx(f) {
  const a = 1 - f.t / f.life;
  if (f.kind === 'spray') K.circle(f.x + f.vx * f.t, f.y + f.vy * f.t + 80 * f.t * f.t, 4 * a + 1, `rgba(255,255,255,${a})`);
  else if (f.kind === 'ring') {
    const ctx = K.ctx;
    ctx.save(); ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(f.x, f.y, 10 + (1 - a) * 40, 0, Math.PI * 2);
    ctx.strokeStyle = f.color; ctx.lineWidth = 4 * a + 1; ctx.stroke(); ctx.restore();
  }
}

function drawHeader(s) {
  K.text(`${s.li + 1}. ${s.lv.name}`, K.W / 2, 88, { size: 34, color: '#ffe6a8', stroke: '#1d3a5a', strokeWidth: 6 });
  const goal = s.moves <= s.opt ? '#7dffb2' : s.moves <= s.opt + Math.max(2, Math.ceil(s.opt * 0.4)) ? '#ffe08a' : '#ffb0a0';
  K.rr(K.W / 2 - 200, 112, 400, 40, 20, 'rgba(8,20,40,.45)');
  K.text(`Moves ${s.moves}`, K.W / 2 - 110, 133, { size: 22, color: goal });
  K.text(`⭐⭐⭐ in ${s.opt}`, K.W / 2 + 15, 133, { size: 20, color: '#ffffff' });
  if (s.flakes) K.text(`❄️ ${s.got.length}/${s.flakes}`, K.W / 2 + 140, 133, { size: 20, color: s.got.length === s.flakes ? '#bfe8ff' : '#ffffff' });
  K.text(s.lv.tip, K.W / 2, 812, { size: 20, color: '#1d3a5a', weight: 800, shadow: false });
}

function drawButtons(s) {
  for (const b of buttons()) {
    const down = s.press && s.press.id === b.id;
    const dim = b.id !== 'hint' && !s.hist.length;
    const y = b.y + (down ? 4 : 0);
    K.rr(b.x, b.y + 6, b.w, b.h, 22, 'rgba(10,30,60,.55)');
    K.rr(b.x, y, b.w, b.h, 22, b.id === 'hint' ? '#ffe08a' : '#eaf6ff', '#ffffff', 2);
    K.emoji(b.icon, b.x + 34, y + b.h / 2, 30, 0, dim ? 0.4 : 1);
    K.text(b.label, b.x + 92, y + b.h / 2, { size: 21, color: dim ? '#8aa0b8' : '#1d3a5a', shadow: false });
  }
}

function drawWin(s) {
  const r = s.result, t = Math.min(1, s.wonT * 3);
  const ctx = K.ctx;
  ctx.save();
  ctx.globalAlpha = t * 0.55; ctx.fillStyle = '#05101f'; ctx.fillRect(K.left, K.top, K.right - K.left, K.bottom - K.top);
  ctx.restore();
  const y = 300 + (1 - K.ease.back(t)) * 200;
  K.rr(50, y, 440, 300, 34, '#f4fbff', '#ffd27a', 5);
  K.text(r.stars === 3 ? 'Perfect slide!' : 'Fish found!', K.W / 2, y + 52, { size: 40, color: '#1d3a5a', shadow: false });
  const n = r.stars + r.bonus;
  for (let i = 0; i < Math.max(3, n); i++) {
    const x = K.W / 2 + (i - (Math.max(3, n) - 1) / 2) * 80;
    const on = i < r.shown;
    const isBonus = i >= r.stars && i < n;
    K.star(x, y + 130, 34, 5, '#c9d7e4');
    if (on) {
      ctx.save(); ctx.translate(x, y + 130); ctx.scale(r.pop[i] || 1, r.pop[i] || 1);
      K.star(0, 0, 34, 5, isBonus ? '#8fd3ff' : '#ffc93d');
      K.star(-4, -4, 14, 5, 'rgba(255,255,255,.6)');
      ctx.restore();
    }
  }
  K.text(`${s.moves} moves · best is ${s.opt}${r.bonus ? ' · ❄️ bonus!' : ''}`, K.W / 2, y + 200, { size: 22, color: '#3a5a7a', shadow: false, weight: 700 });
  if (s.wonT > 0.8) K.text(s.li + 1 >= LEVELS.length ? 'Tap to finish' : 'Tap for the next pond', K.W / 2, y + 252, { size: 24, color: '#2f7fd1', alpha: 0.6 + 0.4 * Math.sin(K.time * 5), shadow: false });
}

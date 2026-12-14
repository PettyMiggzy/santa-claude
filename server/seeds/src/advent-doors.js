// TITLE: Advent Doors
// An advent calendar of 24 little games, one behind each door. The calendar follows the player's own date: in
// December every door up to today is open (today's glows), and after the 24th, or outside December, all of them are.
// Eight quick games (catch, pop, chimney drop, present tower, echo bells, peekaboo elves, sorting, dodging) come
// back three times, each time harder and with a new trick; door 24 is a medley of three. Every game lasts about 20
// seconds and earns up to three stars. Nothing is saved: it is a fresh calendar each visit.
const DOOR_W = 104, DOOR_H = 110, GX = 41, GY = 196, GAPX = 14, GAPY = 12;
const ORDER = [7, 15, 2, 21, 11, 18, 4, 24, 13, 1, 9, 20, 16, 6, 23, 3, 12, 19, 8, 22, 5, 14, 17, 10];
const DOOR_COL = ['#c8323c', '#2a8a4f', '#d9a12c', '#3a6fc4'];
const TYPES = ['catch', 'pop', 'chimney', 'stack', 'bells', 'whack', 'sort', 'dodge'];
const NAMES = ['Gift Catch', 'Bauble Pop', 'Chimney Drop', 'Present Tower', 'Echo Bells', 'Peekaboo Elves', 'Red or Green?', 'Icicle Dodge',
  'Cookie Catch', 'Frosty Pop', 'Smoky Rooftops', 'Wobbly Tower', 'Bell Choir', "Don't Wake the Owl", 'Ribbon Sort', 'Icicle Alley',
  'Toy Rain', 'Bauble Storm', 'Rooftop Rush', 'Sky-High Gifts', 'Carillon', 'Elf Frenzy', 'Sack Swap', 'Christmas Eve Medley'];
const INFO = {
  catch: { icon: '🎁', unit: 'caught', thr: [8, 14, 20], how: ['Drag to move the sack and catch the presents.', 'Catch the cookies, but not the lumps of coal!', 'Toys fall fast now. Coal costs you one.'] },
  pop: { icon: '🔴', unit: 'popped', thr: [10, 18, 26], how: ['Tap the baubles before they float away.', 'Frosty baubles need two taps.', 'Don\'t pop the coal balloons!'] },
  chimney: { icon: '🏠', unit: 'delivered', thr: [5, 9, 13], how: ['Tap to drop a present down each chimney.', 'Skip the chimneys with smoke!', 'The town rushes by. Aim ahead!'] },
  stack: { icon: '🎁', unit: 'high', thr: [6, 10, 14], how: ['Tap to drop each present on the tower. Overhangs fall off!', 'Faster now. Line them up perfectly to keep them wide.', 'Very fast. How high can it go?'] },
  bells: { icon: '🔔', unit: 'rounds', thr: [3, 5, 7], how: ['Watch the bells, then tap them in the same order.', 'Quicker tunes this time.', 'Quickest tunes, one mistake ends it!'] },
  whack: { icon: '🧝', unit: 'found', thr: [8, 14, 20], how: ['Tap the elves when they peek out of the windows.', 'Tap elves, but don\'t wake the owl!', 'Elves everywhere! Gold elves score three.'] },
  sort: { icon: '🛷', unit: 'sorted', thr: [8, 14, 20], how: ['Tap left for red presents, right for green ones.', 'Look at the ribbon on striped presents: it says which sack!', 'Watch out: the sacks swap sides!'] },
  dodge: { icon: '🛷', unit: 'stars', thr: [6, 10, 14], how: ['Drag the sled to catch stars and dodge icicles.', 'More icicles, falling faster.', 'Icicle alley! Three bumps and you\'re out.'] },
  medley: { icon: '🌟', unit: 'points', thr: [16, 26, 36], how: ['Three games in a row: catch, pop and sort. Go!'] },
};

// ── the date decides which doors are open ─────────────
const NOW = new Date();
const DEC = NOW.getMonth() === 11, DAY = NOW.getDate();
const TODAY = DEC && DAY <= 24 ? DAY : 0;
const isOpen = (n) => !TODAY || n <= TODAY;
const best = {}; // stars per door for this visit

K.game({
  title: 'Advent Doors',
  icon: '🎁',
  how: TODAY ? 'One little game behind every door. Today is door ' + TODAY + '! Earlier doors can be played again.' : 'One little game behind every door, and all 24 are open. Collect all 72 stars!',
  view: 'portrait',
  scoreIcon: '⭐',
  music: 'jolly',
  snow: 40,
  button: 'Open the calendar',

  init(s) {
    s.mode = 'cal'; s.open = null; s.g = null; s.fx = 0; s.hintT = 0;
    K.score = Object.values(best).reduce((a, b) => a + b, 0);
  },
  tap(s, x, y) {
    if (s.mode === 'cal') return pickDoor(s, x, y);
    if (s.mode === 'intro') { if (s.introT < 1.4) s.introT = Math.min(s.introT, 0.6); return; }
    if (s.mode === 'result') { if (s.resT > 0.7) { s.mode = 'cal'; K.sfx('click'); } return; }
    if (s.mode === 'game' && M[s.g.type].tap) M[s.g.type].tap(s.g, x, y);
  },
  drag(s, x, y) { if (s.mode === 'game' && M[s.g.type].drag) M[s.g.type].drag(s.g, x, y); },
  release(s, x, y) { if (s.mode === 'game' && M[s.g.type].release) M[s.g.type].release(s.g, x, y); },
  swipe(s, d) { if (s.mode === 'game' && M[s.g.type].swipe) M[s.g.type].swipe(s.g, d); },
  key(s, k) {
    if (s.mode === 'game' && M[s.g.type].key) M[s.g.type].key(s.g, k);
    else if ((s.mode === 'result' || s.mode === 'intro') && (k === 'space' || k === 'enter')) this.tap(s, 0, 0);
  },

  update(s, dt) {
    s.hintT += dt;
    if (s.open) { s.open.t += dt; if (s.open.t > 0.6) { startDoor(s, s.open.n); s.open = null; } }
    if (s.mode === 'intro') { s.introT -= dt; if (s.introT <= 0) { s.mode = 'game'; K.sfx('power'); } }
    else if (s.mode === 'game') {
      const g = s.g;
      g.t -= dt; g.el += dt;
      M[g.type].update(g, dt);
      if (g.t <= 3 && Math.floor(g.t) !== Math.floor(g.t + dt) && g.t > 0) K.sfx('tick');
      if (g.t <= 0 || g.done) endGame(s);
    } else if (s.mode === 'result') s.resT += dt;
  },

  draw(s) {
    if (s.mode === 'cal' || !s.g) drawCalendar(s);
    else {
      M[s.g.type].draw(s.g);
      drawGameHud(s, s.g);
      if (s.mode === 'intro') drawIntro(s);
      if (s.mode === 'result') drawResult(s);
    }
  },
});

// ── calendar ─────────────────────────────────────────
function doorRect(i) { const c = i % 4, r = Math.floor(i / 4); return { x: GX + c * (DOOR_W + GAPX), y: GY + r * (DOOR_H + GAPY) }; }
function pickDoor(s, x, y) {
  if (s.open) return;
  for (let i = 0; i < 24; i++) {
    const d = doorRect(i), n = ORDER[i];
    if (x < d.x || x > d.x + DOOR_W || y < d.y || y > d.y + DOOR_H) continue;
    if (!isOpen(n)) {
      K.sfx('click'); K.shake(5);
      K.float('Opens on ' + n + ' December', d.x + DOOR_W / 2, d.y - 10, '#cfe6ff', 22);
      return;
    }
    s.open = { n, i, t: 0 };
    K.sfx('whoosh'); K.sfx('bell');
    K.burst(d.x + DOOR_W / 2, d.y + DOOR_H / 2, { n: 30, color: ['#ffd23f', '#ffffff', '#ff6b6b', '#7dffb2'], speed: 300, shape: 'star' });
    return;
  }
}
function drawCalendar(s) {
  K.backdrop('night');
  const ctx = K.ctx;
  // the board: a big wooden house with a snowy roof
  ctx.beginPath(); ctx.moveTo(14, 182); ctx.lineTo(270, 70); ctx.lineTo(526, 182); ctx.closePath(); ctx.fillStyle = '#7a3a22'; ctx.fill();
  ctx.lineWidth = 12; ctx.strokeStyle = '#fff'; ctx.lineJoin = 'round'; ctx.stroke();
  K.rr(26, 176, 488, 758, 16, '#9a5a32', '#5a3418', 5);
  for (let y = 190; y < 930; y += 30) K.line(30, y, 510, y, 'rgba(0,0,0,.1)', 2);
  // wreath on the roof
  K.circle(270, 128, 26, null, '#2a8a4f', 12); for (let a = 0; a < 6; a++) K.circle(270 + Math.cos(a) * 26, 128 + Math.sin(a) * 26, 4, '#ff4d6d');
  K.emoji('🎀', 270, 152, 24);
  const lbl = TODAY ? 'Today is ' + TODAY + ' December' : DEC ? 'Merry Christmas! Every door is open' : 'Every door is open';
  for (let i = 0; i < 24; i++) drawDoor(s, i);
  K.text(lbl, 270, 948 - 2, { size: 19, color: '#ffe6a8', stroke: 'rgba(0,0,0,.45)', strokeWidth: 5 });
  if (!K.playing) { ctx.fillStyle = 'rgba(8,10,34,.6)'; ctx.fillRect(0, 0, 540, 960); }
  if (K.playing && TODAY && s.hintT > 1 && !Object.keys(best).length) {
    const i = ORDER.indexOf(TODAY), d = doorRect(i);
    K.emoji('👆', d.x + DOOR_W / 2 + 10, d.y + DOOR_H + 14 + Math.sin(K.time * 6) * 6, 40);
  }
}
function drawDoor(s, i) {
  const d = doorRect(i), n = ORDER[i], open = isOpen(n), today = n === TODAY;
  const played = best[n] != null, col = DOOR_COL[n % 4];
  const ctx = K.ctx;
  const wig = today && !played ? Math.sin(K.time * 8) * 0.03 : 0;
  ctx.save(); ctx.translate(d.x + DOOR_W / 2, d.y + DOOR_H / 2); ctx.rotate(wig);
  const x = -DOOR_W / 2, y = -DOOR_H / 2;
  // the opening behind the door
  K.rr(x, y, DOOR_W, DOOR_H, 10, '#2a140b');
  const opening = s.open && s.open.n === n ? Math.min(1, s.open.t / 0.45) : 0;
  if (played || opening) {
    K.glow(0, 0, 70, 'rgba(255,210,120,.5)');
    K.emoji(INFO[typeOf(n)].icon, 0, -10, 40);
    if (played) for (let k = 0; k < 3; k++) K.star(-24 + k * 24, 32, 9, 5, k < best[n] ? '#ffd23f' : 'rgba(255,255,255,.22)');
  }
  if (!played) {
    // the door itself swings open on its left hinge
    const w = DOOR_W * (1 - opening * 0.85);
    if (today && !opening) K.glow(0, 0, 90, 'rgba(255,230,140,.9)', 0.6 + 0.3 * Math.sin(K.time * 5));
    K.rr(x, y, w, DOOR_H, 10, open ? col : '#5a6a80', 'rgba(0,0,0,.35)', 2);
    if (w > 40) {
      K.rr(x + 8, y + 8, w - 16, DOOR_H - 16, 8, null, 'rgba(255,255,255,.25)', 2);
      K.text(String(n), x + w / 2, -4, { size: 40, color: open ? '#fff8e6' : 'rgba(230,240,255,.6)', stroke: 'rgba(0,0,0,.3)', strokeWidth: 5, weight: 900 });
      if (!open) K.emoji('❄️', x + w / 2, 30, 20);
      else if (today) K.text('TODAY', x + w / 2, 32, { size: 14, color: '#ffe08a', weight: 900, shadow: false });
      K.circle(x + w - 14, 8, 4, '#ffd23f');
    }
  } else {
    // already played: the door stands open
    K.rr(x, y, 16, DOOR_H, 6, col);
    K.text(String(n), x + DOOR_W - 16, y + 14, { size: 14, color: 'rgba(255,255,255,.6)', shadow: false });
  }
  ctx.restore();
}
function typeOf(n) { return n === 24 ? 'medley' : TYPES[(n - 1) % 8]; }
function tierOf(n) { return n === 24 ? 2 : Math.floor((n - 1) / 8); }

// ── a door's game ────────────────────────────────────
function startDoor(s, n) {
  const type = typeOf(n), tier = tierOf(n);
  const g = { n, type: type === 'medley' ? 'catch' : type, medley: type === 'medley' ? 0 : -1, tier, t: 20, dur: 20, el: 0, n2: 0, total: 0, done: false, items: [] };
  g.thr = INFO[type].thr.map((v) => Math.round(v * [1, 1.15, 1.3][tier] * (type === 'medley' ? 1 / 1.3 : 1)));
  if (g.medley >= 0) { g.t = g.dur = 12; }
  if (g.type === 'bells') { g.t = g.dur = 40; }
  g.count = 0;
  M[g.type].init(g);
  s.g = g; s.mode = 'intro'; s.introT = 2.4;
  K.music(g.type === 'bells' ? null : 'bright');
}
function endGame(s) {
  const g = s.g;
  if (g.medley >= 0 && g.medley < 2) {
    // the medley moves on to its next game, keeping the count
    g.medley++;
    g.type = ['catch', 'pop', 'sort'][g.medley];
    g.items = []; g.done = false; g.t = g.dur = 12; g.el = 0;
    M[g.type].init(g);
    s.mode = 'intro'; s.introT = 1.6;
    K.sfx('power'); K.banner('Next: ' + ['', 'Pop!', 'Sort!'][g.medley]);
    return;
  }
  const stars = g.thr.filter((v) => g.count >= v).length;
  const before = best[g.n] || 0;
  best[g.n] = Math.max(before, stars);
  K.score = Object.values(best).reduce((a, b) => a + b, 0);
  s.mode = 'result'; s.resT = 0; s.stars = stars; s.newStars = Math.max(0, stars - before);
  K.music('jolly');
  if (stars) { K.sfx('win'); K.confetti(30 + stars * 30); } else K.sfx('lose');
  for (let k = 0; k < stars; k++) K.after(0.25 + k * 0.25, () => { K.sfx('combo', k * 3 + 2); K.shake(4); K.burst(270 + (k - 1) * 90, 450, { n: 20, color: ['#ffd23f', '#fff'], speed: 260, shape: 'star' }); });
  if (Object.keys(best).length === (TODAY || 24) && Object.values(best).every((v) => v === 3)) K.after(1.2, () => K.banner('Every door, three stars!', 'Merry Christmas!'));
}
function drawGameHud(s, g) {
  const k = K.clamp(g.t / g.dur, 0, 1);
  K.rr(20, 72, 500, 12, 6, 'rgba(0,0,0,.35)');
  K.rr(20, 72, Math.max(12, 500 * k), 12, 6, k > 0.3 ? '#7dffb2' : '#ff8a6b');
  const name = NAMES[g.n - 1];
  K.text(g.n + ' · ' + name, 270, 104, { size: 18, color: '#fff', stroke: 'rgba(0,0,0,.4)', strokeWidth: 4 });
  // the count and the three star marks
  K.text(String(g.count), 270, 146, { size: 40, color: '#ffe08a', stroke: 'rgba(0,0,0,.45)', strokeWidth: 6, weight: 900 });
  for (let i = 0; i < 3; i++) {
    const got = g.count >= g.thr[i];
    K.star(380 + i * 34, 142, 13, 5, got ? '#ffd23f' : 'rgba(255,255,255,.25)');
    K.text(String(g.thr[i]), 380 + i * 34, 166, { size: 12, color: 'rgba(255,255,255,.75)', shadow: false });
  }
  if (g.lives != null) K.text(g.lives > 0 ? '❤️'.repeat(g.lives) : '', 30, 142, { size: 22, align: 'left', shadow: false });
}
function drawIntro(s) {
  const g = s.g, first = g.medley <= 0;
  K.ctx.save(); K.ctx.globalAlpha = 0.82; K.ctx.fillStyle = '#0a0f2a'; K.ctx.fillRect(K.left, K.top, K.right - K.left, K.bottom - K.top); K.ctx.restore();
  K.emoji(g.medley === 0 ? INFO.medley.icon : INFO[g.type].icon, 270, 330, 84, Math.sin(K.time * 3) * 0.1);
  K.text(first ? NAMES[g.n - 1] : ['', 'Now: pop!', 'Now: sort!'][g.medley], 270, 430, { size: 36, color: '#ffe6a8', stroke: '#7a3b12', strokeWidth: 6 });
  wrap(g.medley === 0 ? INFO.medley.how[0] + ' ' + INFO.catch.how[2] : INFO[g.type].how[g.tier], 270, 490, 420, 22, '#fff');
  const t = s.introT;
  const word = t > 1.2 ? 'Ready…' : t > 0.6 ? 'Set…' : 'Go!';
  K.text(word, 270, 650, { size: 56, color: '#fff', stroke: 'rgba(0,0,0,.4)', strokeWidth: 6, alpha: 0.6 + 0.4 * Math.sin(K.time * 8) });
  if (t > 1.2) K.text('Tap to skip', 270, 720, { size: 16, color: 'rgba(255,255,255,.5)', shadow: false });
}
function drawResult(s) {
  const g = s.g;
  K.ctx.save(); K.ctx.globalAlpha = Math.min(0.85, s.resT * 3); K.ctx.fillStyle = '#0a0f2a'; K.ctx.fillRect(K.left, K.top, K.right - K.left, K.bottom - K.top); K.ctx.restore();
  K.text(s.stars === 3 ? 'Perfect!' : s.stars === 2 ? 'Lovely!' : s.stars === 1 ? 'Nice!' : 'So close!', 270, 330, { size: 52, color: '#ffe6a8', stroke: '#7a3b12', strokeWidth: 7 });
  for (let k = 0; k < 3; k++) {
    const show = s.resT > 0.25 + k * 0.25 && k < s.stars;
    const sc = show ? K.ease.back(Math.min(1, (s.resT - 0.25 - k * 0.25) * 4)) : 1;
    K.star(270 + (k - 1) * 90, 450, 38 * sc, 5, show ? '#ffd23f' : 'rgba(255,255,255,.18)');
  }
  K.text(g.count + ' ' + INFO[g.medley >= 0 ? 'medley' : g.type].unit, 270, 540, { size: 28, color: '#fff' });
  if (s.newStars) K.text('+' + s.newStars + ' new star' + (s.newStars > 1 ? 's' : ''), 270, 584, { size: 22, color: '#7dffb2' });
  if (s.resT > 0.7) K.text('Tap to go back to the calendar', 270, 700, { size: 20, color: '#cfe0ff', alpha: 0.6 + 0.4 * Math.sin(K.time * 4) });
}
function wrap(str, x, y, w, size, col) {
  const ctx = K.ctx; ctx.font = '700 ' + size + 'px ui-rounded,"Nunito",system-ui,sans-serif';
  const words = str.split(' '); let line = '', yy = y;
  for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (ctx.measureText(t).width > w && line) { K.text(line, x, yy, { size, color: col, weight: 700 }); line = wd; yy += size * 1.35; } else line = t; }
  if (line) K.text(line, x, yy, { size, color: col, weight: 700 });
}
function gain(g, n, x, y, col) {
  g.count = Math.max(0, g.count + n);
  K.float((n > 0 ? '+' : '') + n, x, y, col || (n > 0 ? '#ffe08a' : '#ff9a9a'), 30);
}

// ── the eight little games ───────────────────────────
const M = {
  catch: {
    init(g) { g.x = 270; g.tx = 270; g.spawn = 0.3; g.sq = 0; },
    tap(g, x) { g.tx = x; }, drag(g, x) { g.tx = x; },
    key(g, k) { if (k === 'left') g.tx = g.x - 90; if (k === 'right') g.tx = g.x + 90; },
    update(g, dt) {
      g.x = K.lerp(g.x, K.clamp(g.tx, 60, 480), 1 - Math.pow(0.0002, dt));
      g.sq = Math.max(0, g.sq - dt * 5);
      g.spawn -= dt;
      if (g.spawn <= 0) {
        g.spawn = [0.62, 0.5, 0.42][g.tier] * K.rand(0.8, 1.2);
        const r = Math.random(), coal = [0, 0.18, 0.26][g.tier];
        const kind = r < 0.06 ? 'gold' : r < 0.06 + coal ? 'coal' : 'gift';
        const em = kind === 'gold' ? '🌟' : kind === 'coal' ? '' : K.pick([['🎁'], ['🍪', '🧁', '🍩'], ['🧸', '🚂', '🎁', '🪀']][g.tier]);
        g.items.push({ x: K.rand(50, 490), y: 150, vy: [250, 320, 400][g.tier] * K.rand(0.85, 1.2), kind, em, rot: K.rand(-1, 1) });
      }
      for (const it of g.items) {
        it.y += it.vy * dt; it.rot += dt * 2;
        if (!it.gone && it.y > 790 && it.y < 860 && Math.abs(it.x - g.x) < 72) {
          it.gone = true; g.sq = 1;
          if (it.kind === 'coal') { gain(g, -1, it.x, it.y - 30); K.sfx('hit'); K.shake(10); K.flash('#ff3355', 0.25); K.burst(it.x, it.y, { n: 14, color: ['#333', '#666'], speed: 200 }); }
          else { gain(g, it.kind === 'gold' ? 3 : 1, it.x, it.y - 30); K.sfx(it.kind === 'gold' ? 'power' : 'coin'); K.burst(it.x, it.y, { n: it.kind === 'gold' ? 24 : 10, color: ['#ffd23f', '#fff', '#ff6b6b'], speed: 220, shape: 'star' }); K.shake(2); }
        }
        if (it.y > 1000) it.gone = true;
      }
      g.items = g.items.filter((it) => !it.gone);
    },
    draw(g) {
      K.backdrop('night'); K.ground(870, '#e9f2ff');
      for (const it of g.items) {
        if (it.kind === 'coal') { K.circle(it.x, it.y, 20, '#2b2b30'); K.circle(it.x - 6, it.y - 6, 6, '#4a4a52'); }
        else K.emoji(it.em, it.x, it.y, it.kind === 'gold' ? 50 : 46, it.rot * 0.3);
      }
      const ctx = K.ctx;
      ctx.save(); ctx.translate(g.x, 836); ctx.scale(1 + g.sq * 0.15, 1 - g.sq * 0.12);
      ctx.beginPath(); ctx.moveTo(-64, -34); ctx.quadraticCurveTo(-72, 30, 0, 34); ctx.quadraticCurveTo(72, 30, 64, -34); ctx.closePath();
      ctx.fillStyle = '#b8302c'; ctx.fill(); ctx.strokeStyle = '#7a1a18'; ctx.lineWidth = 4; ctx.stroke();
      K.rr(-68, -42, 136, 14, 7, '#f2e6c0'); K.emoji('⭐', 0, 4, 26);
      ctx.restore();
    },
  },
  pop: {
    init(g) { g.spawn = 0.2; },
    tap(g, x, y) {
      let hit = null;
      for (const it of g.items) if (!it.gone && Math.hypot(x - it.x, y - it.y) < it.r + 16) hit = it;
      if (!hit) { K.sfx('click'); return; }
      if (hit.kind === 'ice' && !hit.cracked) { hit.cracked = true; K.sfx('click'); K.burst(hit.x, hit.y, { n: 8, color: ['#dff4ff', '#fff'], speed: 160, shape: 'rect', size: 5 }); return; }
      hit.gone = true;
      if (hit.kind === 'coal') { gain(g, -2, hit.x, hit.y - 30); K.sfx('hit'); K.shake(10); K.burst(hit.x, hit.y, { n: 16, color: ['#333', '#777'], speed: 240 }); return; }
      gain(g, hit.kind === 'gold' ? 3 : 1, hit.x, hit.y - 30);
      K.sfx(hit.kind === 'gold' ? 'power' : 'pop'); K.shake(2);
      K.burst(hit.x, hit.y, { n: hit.kind === 'gold' ? 26 : 14, color: [hit.col, '#ffffff'], speed: 260, shape: hit.kind === 'gold' ? 'star' : 'circle' });
    },
    update(g, dt) {
      g.spawn -= dt;
      if (g.spawn <= 0) {
        g.spawn = [0.55, 0.45, 0.38][g.tier] * K.rand(0.8, 1.2);
        const r = Math.random();
        const kind = r < 0.05 ? 'gold' : g.tier >= 1 && r < 0.2 ? 'ice' : g.tier >= 2 && r < 0.36 ? 'coal' : 'ball';
        g.items.push({ x: K.rand(60, 480), y: 1000, vy: [120, 160, 200][g.tier] * K.rand(0.85, 1.25), r: kind === 'gold' ? 30 : 34, kind, col: kind === 'gold' ? '#ffd23f' : K.pick(['#e2363c', '#2a9d55', '#3a86e0', '#8a46d6', '#f2b632']), ph: K.rand(0, 6) });
      }
      for (const it of g.items) { it.y -= it.vy * dt; it.x += Math.sin(K.time * 2 + it.ph) * 30 * dt; if (it.y < 150) it.gone = true; }
      g.items = g.items.filter((it) => !it.gone);
    },
    draw(g) {
      K.backdrop('dusk');
      for (const it of g.items) {
        K.line(it.x, it.y + it.r, it.x + Math.sin(K.time * 3 + it.ph) * 8, it.y + it.r + 40, 'rgba(255,255,255,.5)', 1.5);
        if (it.kind === 'coal') { K.circle(it.x, it.y, it.r, '#2b2b30'); K.circle(it.x - 9, it.y - 6, 4, '#fff'); K.circle(it.x + 9, it.y - 6, 4, '#fff'); K.line(it.x - 8, it.y + 10, it.x + 8, it.y + 10, '#fff', 2); continue; }
        K.circle(it.x, it.y, it.r, K.grad(it.x - it.r, it.y - it.r, it.x + it.r, it.y + it.r, ['#ffffff', it.col, it.col]));
        K.rr(it.x - 8, it.y - it.r - 8, 16, 10, 3, '#e8c46a');
        K.circle(it.x - it.r * 0.35, it.y - it.r * 0.35, it.r * 0.2, 'rgba(255,255,255,.6)');
        if (it.kind === 'gold') K.glow(it.x, it.y, 60, 'rgba(255,220,100,.6)');
        if (it.kind === 'ice') { K.circle(it.x, it.y, it.r + 2, 'rgba(210,240,255,' + (it.cracked ? 0.3 : 0.65) + ')', '#fff', 2); if (it.cracked) { K.line(it.x - 14, it.y - 10, it.x + 4, it.y + 2, '#fff', 2); K.line(it.x + 4, it.y + 2, it.x + 16, it.y - 12, '#fff', 2); } }
      }
    },
  },
  chimney: {
    init(g) { g.houses = []; g.next = 560; g.cool = 0; g.sx = 150; for (let i = 0; i < 4; i++) addHouse(g); },
    tap(g) { if (g.cool > 0) return; g.cool = 0.28; g.items.push({ x: g.sx, y: 250, vy: 120, rot: 0 }); K.sfx('whoosh'); },
    key(g, k) { if (k === 'space' || k === 'down') this.tap(g); },
    update(g, dt) {
      const sp = [170, 220, 280][g.tier];
      g.cool -= dt;
      for (const h of g.houses) h.x -= sp * dt;
      g.houses = g.houses.filter((h) => h.x + h.w > -40);
      g.next -= sp * dt;
      while (g.next < 760) addHouse(g);
      for (const it of g.items) {
        it.vy += 1500 * dt; it.y += it.vy * dt; it.rot += dt * 4;
        for (const h of g.houses) {
          const cx = h.x + h.w * h.cr;
          if (!it.gone && it.y >= h.top && it.y < h.top + 40 && Math.abs(it.x - cx) < 26) {
            it.gone = true;
            if (h.smoke) { gain(g, -1, cx, h.top - 30); K.sfx('hit'); K.shake(8); K.burst(cx, h.top, { n: 16, color: ['#ff7b2e', '#555'], speed: 200, angle: -Math.PI / 2 }); }
            else if (h.done) { K.sfx('click'); }
            else {
              h.done = true; const perfect = Math.abs(it.x - cx) < 9;
              gain(g, perfect ? 2 : 1, cx, h.top - 30, perfect ? '#ffd23f' : '#fff');
              K.sfx(perfect ? 'combo' : 'coin', 6); K.shake(3);
              K.burst(cx, h.top, { n: perfect ? 24 : 12, color: ['#ffd23f', '#fff', '#7dffb2'], speed: 240, angle: -Math.PI / 2, spread: 0.9, shape: 'star' });
            }
          } else if (!it.gone && it.x > h.x && it.x < h.x + h.w && it.y > h.roof) { it.gone = true; K.sfx('pop'); K.burst(it.x, it.y, { n: 8, color: '#fff', speed: 140 }); }
        }
        if (it.y > 980) it.gone = true;
      }
      g.items = g.items.filter((it) => !it.gone);
    },
    draw(g) {
      K.backdrop('night'); K.ground(880, '#dfeaff');
      for (const h of g.houses) {
        const cx = h.x + h.w * h.cr;
        K.rr(cx - 22, h.top, 44, h.roof - h.top + 20, 3, '#8d4a3a'); K.rr(cx - 27, h.top - 8, 54, 12, 4, '#fff');
        if (h.smoke) for (let i = 0; i < 3; i++) { const t = (K.time * 0.8 + i / 3) % 1; K.circle(cx + Math.sin(t * 6) * 6, h.top - 20 - t * 70, 10 + t * 12, 'rgba(200,200,215,' + 0.6 * (1 - t) + ')'); }
        if (h.done) K.glow(cx, h.top, 50, 'rgba(255,220,120,.7)');
        K.rr(h.x + 8, h.roof + 20, h.w - 16, 880 - h.roof - 20, 4, h.col);
        const ctx = K.ctx; ctx.beginPath(); ctx.moveTo(h.x - 6, h.roof + 26); ctx.lineTo(h.x + h.w / 2, h.roof - 30); ctx.lineTo(h.x + h.w + 6, h.roof + 26); ctx.closePath(); ctx.fillStyle = '#3a2a4a'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 7; ctx.stroke();
        K.rr(h.x + h.w * 0.25, h.roof + 50, 30, 32, 4, h.done ? '#ffd877' : '#2b3157');
        K.rr(h.x + h.w * 0.6, h.roof + 50, 30, 32, 4, h.done ? '#ffd877' : '#2b3157');
      }
      for (const it of g.items) K.emoji('🎁', it.x, it.y, 38, it.rot);
      const by = 230 + Math.sin(K.time * 3) * 10;
      K.emoji('🦌', g.sx + 90, by - 6, 50, 0, null, true);
      K.emoji('🎅', g.sx - 4, by - 18, 50); K.emoji('🛷', g.sx, by + 10, 76, 0, null, true);
      K.ctx.save(); K.ctx.setLineDash([4, 10]); K.line(g.sx, by + 40, g.sx, 860, 'rgba(255,255,255,.15)', 2); K.ctx.restore();
    },
  },
  stack: {
    init(g) { g.tower = [{ x: 180, w: 180, col: '#c8323c' }]; g.cur = { x: 20, w: 180, dir: 1 }; g.cam = 0; g.camT = 0; g.perfect = 0; },
    tap(g) {
      const top = g.tower[g.tower.length - 1], c = g.cur;
      const l = Math.max(top.x, c.x), r = Math.min(top.x + top.w, c.x + c.w);
      if (r - l <= 4) { g.done = true; K.sfx('boom'); K.shake(16); K.banner('Toppled!'); g.items.push({ x: c.x, w: c.w, y: 0, vy: 0, fall: true, col: '#888' }); return; }
      let nx = l, nw = r - l;
      if (Math.abs(c.x - top.x) < 7) { nx = top.x; nw = top.w; g.perfect++; K.sfx('combo', g.perfect + 4); K.flash('#fff', 0.2); K.burst(270, 600, { n: 20, color: ['#ffd23f', '#fff'], speed: 260, shape: 'star' }); }
      else {
        g.perfect = 0; K.sfx('pop');
        // the overhang falls away
        const cutX = c.x < top.x ? c.x : r, cutW = c.w - nw;
        if (cutW > 0) g.items.push({ x: cutX, w: cutW, y: towerY(g, g.tower.length), vy: 0, fall: true, col: c.col || '#2a8a4f' });
      }
      const col = ['#c8323c', '#2a8a4f', '#d9a12c', '#3a6fc4', '#8a46d6'][g.tower.length % 5];
      g.tower.push({ x: nx, w: nw, col, pop: 0.5 });
      K.tween(g.tower[g.tower.length - 1], { pop: 1 }, 0.25, 'back');
      g.count = g.tower.length - 1;
      K.float('+1', nx + nw / 2, towerY(g, g.tower.length - 1) - 30, '#ffe08a', 28);
      K.shake(3);
      g.cur = { x: c.dir > 0 ? 20 : 520 - nw, w: nw, dir: c.dir > 0 ? 1 : -1, col: ['#c8323c', '#2a8a4f', '#d9a12c', '#3a6fc4', '#8a46d6'][(g.tower.length) % 5] };
      if (g.tower.length > 8) g.camT = (g.tower.length - 8) * 46;
    },
    key(g, k) { if (k === 'space') this.tap(g); },
    update(g, dt) {
      const c = g.cur, sp = [230, 300, 380][g.tier] + g.tower.length * 8;
      c.x += c.dir * sp * dt;
      if (c.x < 10) { c.x = 10; c.dir = 1; } if (c.x + c.w > 530) { c.x = 530 - c.w; c.dir = -1; }
      g.cam = K.lerp(g.cam, g.camT, 1 - Math.pow(0.01, dt));
      for (const it of g.items) { it.vy += 1400 * dt; it.y += it.vy * dt; }
      g.items = g.items.filter((it) => it.y < 1200);
    },
    draw(g) {
      K.backdrop('aurora'); K.ground(880 + g.cam, '#e9f2ff');
      for (let i = 0; i < g.tower.length; i++) { const b = g.tower[i]; gift(b.x, towerY(g, i), b.w, b.col, b.pop); }
      if (!g.done) gift(g.cur.x, towerY(g, g.tower.length), g.cur.w, g.cur.col || '#2a8a4f', 1);
      for (const it of g.items) gift(it.x, it.y, it.w, it.col, 1);
      if (g.perfect >= 2) K.text('Perfect x' + g.perfect, 270, 210, { size: 28, color: '#ffd27a' });
    },
  },
  bells: {
    init(g) { g.seq = [K.randi(0, 3)]; g.phase = 'show'; g.i = 0; g.wait = 0.8; g.lit = [0, 0, 0, 0]; g.lives = g.tier === 0 ? 2 : 1; },
    tap(g, x, y) {
      if (g.phase !== 'input') return;
      let b = -1; BELLS.forEach((p, i) => { if (Math.hypot(x - p.x, y - p.y) < 90) b = i; });
      if (b < 0) return;
      ring(g, b);
      if (b === g.seq[g.i]) {
        g.i++;
        if (g.i >= g.seq.length) { g.count++; K.float('+1', 270, 530, '#ffe08a', 34); K.sfx('combo', g.count + 3); K.burst(270, 530, { n: 22, color: ['#ffd23f', '#fff'], speed: 240, shape: 'star' }); g.seq.push(K.randi(0, 3)); g.phase = 'show'; g.i = 0; g.wait = 0.9; }
      } else {
        g.lives--; K.sfx('hit'); K.shake(10); K.flash('#ff3355', 0.25);
        if (g.lives <= 0) g.done = true;
        else { K.float('Listen again', 270, 530, '#ffd0d0', 28); g.phase = 'show'; g.i = 0; g.wait = 1; }
      }
    },
    update(g, dt) {
      for (let i = 0; i < 4; i++) g.lit[i] = Math.max(0, g.lit[i] - dt * 3);
      if (g.phase === 'show') {
        g.wait -= dt;
        if (g.wait <= 0) {
          if (g.i < g.seq.length) { ring(g, g.seq[g.i]); g.i++; g.wait = [0.62, 0.48, 0.36][g.tier]; }
          else { g.phase = 'input'; g.i = 0; }
        }
      }
    },
    draw(g) {
      K.backdrop('cosy');
      K.text(g.phase === 'show' ? 'Listen…' : 'Your turn!', 270, 230, { size: 30, color: g.phase === 'show' ? '#cfe0ff' : '#7dffb2' });
      BELLS.forEach((p, i) => {
        const l = g.lit[i];
        if (l) K.glow(p.x, p.y, 140, p.glow, l);
        const ctx = K.ctx; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(K.time * 30) * 0.15 * l); ctx.scale(1 + l * 0.1, 1 + l * 0.1);
        ctx.beginPath(); ctx.moveTo(-20, -60); ctx.quadraticCurveTo(-58, -50, -60, 20); ctx.lineTo(-74, 50); ctx.lineTo(74, 50); ctx.lineTo(60, 20); ctx.quadraticCurveTo(58, -50, 20, -60); ctx.closePath();
        ctx.fillStyle = K.grad(-70, -60, 70, 60, ['#ffffff', p.col, p.dark]); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 3; ctx.stroke();
        K.circle(0, 58, 14, p.dark); K.rr(-12, -74, 24, 16, 6, '#c8283a');
        ctx.restore();
      });
    },
  },
  whack: {
    init(g) { g.win = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) g.win.push({ x: 135 + c * 135, y: 360 + r * 170, who: null, t: 0, up: 0 }); g.spawn = 0.4; },
    tap(g, x, y) {
      for (const w of g.win) {
        if (Math.abs(x - w.x) > 58 || Math.abs(y - w.y) > 66) continue;
        if (!w.who || w.hit) { K.sfx('click'); return; }
        w.hit = true; w.t = Math.min(w.t, 0.2);
        if (w.who === 'owl') { gain(g, -1, w.x, w.y - 60); K.sfx('hit'); K.shake(8); K.float('Shh!', w.x, w.y - 100, '#cfe0ff', 26); }
        else { gain(g, w.who === 'gold' ? 3 : 1, w.x, w.y - 60); K.sfx(w.who === 'gold' ? 'power' : 'pop'); K.shake(3); K.burst(w.x, w.y, { n: 16, color: ['#2a9d55', '#ff4d6d', '#fff', '#ffd23f'], speed: 240, shape: 'star' }); }
        return;
      }
    },
    update(g, dt) {
      g.spawn -= dt;
      if (g.spawn <= 0) {
        g.spawn = [0.75, 0.58, 0.45][g.tier] * K.rand(0.8, 1.2);
        const free = g.win.filter((w) => !w.who);
        if (free.length) {
          const w = K.pick(free), r = Math.random();
          w.who = r < 0.07 ? 'gold' : g.tier >= 1 && r < 0.3 ? 'owl' : 'elf';
          w.t = [1.25, 1.0, 0.82][g.tier]; w.up = 0; w.hit = false;
        }
      }
      for (const w of g.win) {
        if (!w.who) continue;
        w.t -= dt; w.up = Math.min(1, w.up + dt * 6);
        if (w.t <= 0) { w.up -= dt * 12; if (w.up <= 0) { w.who = null; w.up = 0; } }
      }
    },
    draw(g) {
      K.backdrop('night');
      K.rr(40, 240, 460, 640, 10, '#c8574a', '#7a2e26', 5);
      for (let y = 250; y < 880; y += 22) K.line(40, y, 500, y, 'rgba(0,0,0,.08)', 2);
      const ctx = K.ctx; ctx.beginPath(); ctx.moveTo(20, 248); ctx.lineTo(270, 170); ctx.lineTo(520, 248); ctx.closePath(); ctx.fillStyle = '#3a2a4a'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; ctx.stroke();
      for (const w of g.win) {
        K.rr(w.x - 55, w.y - 62, 110, 124, 8, '#1a2050', '#f2ead8', 6);
        ctx.save(); ctx.beginPath(); ctx.rect(w.x - 52, w.y - 59, 104, 118); ctx.clip();
        if (w.who) {
          const y = w.y + 70 - Math.max(0, w.up) * 90;
          if (w.who === 'owl') K.emoji('🦉', w.x, y, 64);
          else { K.emoji('🧝', w.x, y, 66); if (w.who === 'gold') { K.glow(w.x, y - 30, 50, 'rgba(255,220,100,.8)'); K.emoji('⭐', w.x, y - 44, 28); } }
          if (w.hit) K.emoji('💫', w.x + 26, y - 30, 26, K.time * 4);
        } else K.glow(w.x, w.y, 50, 'rgba(255,210,120,.25)');
        ctx.restore();
        K.line(w.x, w.y - 59, w.x, w.y + 59, '#f2ead8', 4);
      }
    },
  },
  sort: {
    init(g) { g.spawn = 0.1; g.swap = false; g.swapT = 7; g.flip = 0; },
    tap(g, x) { sortFront(g, x < 270 ? 0 : 1); },
    swipe(g, d) { if (d === 'left' || d === 'right') sortFront(g, d === 'left' ? 0 : 1, true); },
    key(g, k) { if (k === 'left') sortFront(g, 0); if (k === 'right') sortFront(g, 1); },
    update(g, dt) {
      g.spawn -= dt;
      if (g.spawn <= 0) {
        g.spawn = [1.0, 0.82, 0.7][g.tier] * K.rand(0.9, 1.1);
        const red = K.chance(0.5), striped = g.tier >= 1 && K.chance(0.35);
        g.items.push({ x: 270, y: 200, red, striped, rot: 0, fly: null });
      }
      if (g.tier >= 2) { g.swapT -= dt; if (g.swapT <= 0) { g.swapT = 7; g.swap = !g.swap; g.flip = 1; K.banner('Swap!'); K.sfx('whoosh'); K.shake(6); } }
      g.flip = Math.max(0, g.flip - dt * 2);
      const sp = [150, 190, 230][g.tier];
      for (const it of g.items) {
        if (it.fly) { it.fly.t += dt; const k = Math.min(1, it.fly.t / 0.3); it.x = K.lerp(it.fly.x0, it.fly.x1, k); it.y = K.lerp(it.fly.y0, 800, k) - Math.sin(k * Math.PI) * 80; it.rot += dt * 10; if (k >= 1) it.gone = true; continue; }
        it.y += sp * dt;
        if (it.y > 760) { it.gone = true; gain(g, -1, 270, 740); K.sfx('hit'); K.shake(6); }
      }
      g.items = g.items.filter((it) => !it.gone);
    },
    draw(g) {
      K.backdrop('cosy');
      // the chute
      K.rr(215, 170, 110, 610, 20, 'rgba(0,0,0,.25)', 'rgba(255,255,255,.2)', 2);
      for (let y = 190; y < 770; y += 40) K.line(225, y + ((K.time * 120) % 40), 315, y + ((K.time * 120) % 40), 'rgba(255,255,255,.08)', 3);
      // the sacks
      for (const side of [0, 1]) {
        const red = (side === 0) !== g.swap, x = side === 0 ? 105 : 435;
        const col = red ? '#c8323c' : '#2a8a4f';
        const ctx = K.ctx; ctx.save(); ctx.translate(x, 830); ctx.scale(1 - g.flip * 0.3, 1);
        ctx.beginPath(); ctx.moveTo(-70, -50); ctx.quadraticCurveTo(-86, 50, 0, 56); ctx.quadraticCurveTo(86, 50, 70, -50); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 4; ctx.stroke();
        K.rr(-74, -60, 148, 16, 8, '#f2e6c0');
        K.text(red ? 'RED' : 'GREEN', 0, 6, { size: 22, color: '#fff', weight: 900 });
        ctx.restore();
        K.text(side === 0 ? '◀ tap left' : 'tap right ▶', x, 920, { size: 16, color: 'rgba(255,255,255,.6)', shadow: false });
      }
      const front = g.items.find((it) => !it.fly);
      for (const it of g.items) {
        const box = it.striped ? (it.red ? '#2a8a4f' : '#c8323c') : it.red ? '#c8323c' : '#2a8a4f';
        const rib = it.striped ? (it.red ? '#ff4d5d' : '#3bd36b') : '#ffd23f';
        const ctx = K.ctx; ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot);
        if (it === front) K.glow(0, 0, 70, 'rgba(255,255,255,.35)');
        K.rr(-36, -30, 72, 60, 8, box, 'rgba(0,0,0,.3)', 2);
        if (it.striped) for (let k = -2; k <= 2; k++) K.rr(-36 + 8 + (k + 2) * 13, -30, 5, 60, 2, 'rgba(255,255,255,.35)');
        K.rr(-36, -6, 72, 12, 2, rib); K.rr(-6, -30, 12, 60, 2, rib);
        K.circle(-10, -34, 10, rib); K.circle(10, -34, 10, rib);
        ctx.restore();
      }
    },
  },
  dodge: {
    init(g) { g.x = 270; g.tx = 270; g.spawn = 0.5; g.sspawn = 0.3; g.lives = 3; g.inv = 0; },
    tap(g, x) { g.tx = x; }, drag(g, x) { g.tx = x; },
    key(g, k) { if (k === 'left') g.tx = g.x - 90; if (k === 'right') g.tx = g.x + 90; },
    update(g, dt) {
      g.x = K.lerp(g.x, K.clamp(g.tx, 50, 490), 1 - Math.pow(0.0003, dt));
      g.inv = Math.max(0, g.inv - dt);
      g.spawn -= dt; g.sspawn -= dt;
      if (g.spawn <= 0) { g.spawn = [0.5, 0.4, 0.31][g.tier] * K.rand(0.8, 1.2); g.items.push({ x: K.rand(40, 500), y: 150, vy: [300, 380, 470][g.tier] * K.rand(0.9, 1.15), kind: 'ice' }); }
      if (g.sspawn <= 0) { g.sspawn = 0.85 * K.rand(0.8, 1.2); g.items.push({ x: K.rand(50, 490), y: 150, vy: 260, kind: K.chance(0.1) ? 'gold' : 'star' }); }
      for (const it of g.items) {
        it.y += it.vy * dt;
        if (!it.gone && Math.abs(it.x - g.x) < (it.kind === 'ice' ? 34 : 52) && Math.abs(it.y - 840) < 40) {
          it.gone = true;
          if (it.kind === 'ice') { if (g.inv <= 0) { g.lives--; g.inv = 1; K.sfx('hit'); K.shake(12); K.flash('#ff3355', 0.3); K.burst(it.x, it.y, { n: 16, color: ['#dff4ff', '#9fd6ff'], speed: 240, shape: 'rect' }); if (g.lives <= 0) { g.done = true; K.banner('Bonk!'); } } }
          else { gain(g, it.kind === 'gold' ? 3 : 1, it.x, it.y - 40); K.sfx(it.kind === 'gold' ? 'power' : 'coin'); K.burst(it.x, it.y, { n: 14, color: ['#ffd23f', '#fff'], speed: 220, shape: 'star' }); }
        }
        if (it.y > 1000) it.gone = true;
      }
      g.items = g.items.filter((it) => !it.gone);
    },
    draw(g) {
      K.backdrop('ice'); K.ground(880, '#eef6ff');
      const ctx = K.ctx;
      for (const it of g.items) {
        if (it.kind === 'ice') { ctx.beginPath(); ctx.moveTo(it.x - 14, it.y - 40); ctx.lineTo(it.x + 14, it.y - 40); ctx.lineTo(it.x, it.y + 22); ctx.closePath(); ctx.fillStyle = K.grad(it.x - 14, 0, it.x + 14, 0, ['#ffffff', '#9fd6ff', '#5aa8e0']); ctx.fill(); }
        else { if (it.kind === 'gold') K.glow(it.x, it.y, 50, 'rgba(255,220,100,.7)'); K.star(it.x, it.y, it.kind === 'gold' ? 24 : 18, 5, '#ffd23f', K.time * 2); }
      }
      ctx.save(); ctx.globalAlpha = g.inv > 0 && Math.sin(K.time * 40) > 0 ? 0.4 : 1;
      K.emoji('🧝', g.x - 6, 812, 44); K.emoji('🛷', g.x, 846, 80, 0, null, true);
      ctx.restore();
    },
  },
};
const BELLS = [
  { x: 160, y: 400, col: '#ff5a6e', dark: '#a01c30', glow: 'rgba(255,90,110,.8)', f: 523 },
  { x: 380, y: 400, col: '#4fd17f', dark: '#1d7a42', glow: 'rgba(80,210,130,.8)', f: 659 },
  { x: 160, y: 640, col: '#ffd23f', dark: '#a87a10', glow: 'rgba(255,210,60,.8)', f: 784 },
  { x: 380, y: 640, col: '#5aa8ff', dark: '#1f5aa0', glow: 'rgba(90,170,255,.8)', f: 1047 },
];
function ring(g, b) { g.lit[b] = 1; K.tone(BELLS[b].f, 0.5, 'triangle', 0.22); K.tone(BELLS[b].f * 2, 0.3, 'sine', 0.08); K.burst(BELLS[b].x, BELLS[b].y + 40, { n: 8, color: [BELLS[b].col, '#fff'], speed: 160, shape: 'star' }); }
function addHouse(g) {
  const w = K.rand(130, 170), roof = K.rand(640, 690);
  const smoke = g.tier >= 1 && K.chance(g.tier === 2 ? 0.3 : 0.25);
  g.houses.push({ x: g.next, w, roof, top: roof - 80, cr: K.rand(0.3, 0.7), smoke, col: K.pick(['#c84a3f', '#3f7fc9', '#4a9a5c', '#a0623a', '#7a52b8']) });
  g.next += w + K.rand(50, [140, 110, 90][g.tier]);
}
function towerY(g, i) { return 840 - i * 46 + g.cam; }
function gift(x, y, w, col, pop) {
  const ctx = K.ctx; ctx.save(); ctx.translate(x + w / 2, y + 21); ctx.scale(1, pop == null ? 1 : pop);
  K.rr(-w / 2, -21, w, 42, 6, col, 'rgba(0,0,0,.3)', 2);
  K.rr(-w / 2, -4, w, 8, 2, '#ffd23f'); if (w > 20) K.rr(-4, -21, 8, 42, 2, '#ffd23f');
  ctx.restore();
}
function sortFront(g, side) {
  const it = g.items.find((q) => !q.fly);
  if (!it) return;
  // a striped present goes to the sack its ribbon matches
  const isRed = it.striped ? !it.red : it.red;
  const redSide = g.swap ? 1 : 0;
  const ok = (side === redSide) === isRed;
  it.fly = { t: 0, x0: it.x, y0: it.y, x1: side === 0 ? 105 : 435 };
  if (ok) { gain(g, 1, it.x, it.y - 40); K.sfx('combo', g.count % 12 + 2); K.burst(side === 0 ? 105 : 435, 780, { n: 12, color: ['#ffd23f', '#fff'], speed: 200, shape: 'star' }); K.shake(2); }
  else { gain(g, -1, it.x, it.y - 40); K.sfx('hit'); K.shake(8); K.flash('#ff3355', 0.2); }
}

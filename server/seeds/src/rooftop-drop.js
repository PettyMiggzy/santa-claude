// TITLE: Rooftop Drop
// The sleigh glides over a sleeping town. Tap to drop a gift down a chimney. Dead-centre drops chain a combo.
// Chimneys puffing smoke have a fire lit: a gift down those is singed. Miss a dark house and it loses its present.
K.game({
  title: 'Rooftop Drop',
  icon: '🎁',
  how: 'Tap (or Space) to drop a gift down each chimney. Hit the centre for combos. Skip the smoking ones!',
  view: 'landscape',
  lives: 3,
  scoreIcon: '🎁',
  music: 'jolly',
  loseText: 'The town woke up!',

  init(s) {
    s.sleigh = { x: 220, y: 130, bob: 0, tilt: 0 };
    s.speed = 190; // px/s the town scrolls
    s.houses = [];
    s.gifts = [];
    s.nextX = 560;
    s.delivered = 0;
    s.puffs = [];
    s.cool = 0;
    for (let i = 0; i < 5; i++) addHouse(s);
  },

  tap(s) { drop(s); },
  key(s, k) { if (k === 'space' || k === 'down') drop(s); },

  update(s, dt) {
    s.speed = K.ramp(190, 380, 120);
    const dx = s.speed * dt;
    s.sleigh.bob += dt;
    s.sleigh.y = 130 + Math.sin(s.sleigh.bob * 2.2) * 14;
    s.sleigh.tilt = Math.sin(s.sleigh.bob * 2.2 + 1) * 0.06;
    s.cool -= dt;

    for (const h of s.houses) {
      h.x -= dx;
      if (h.smoke && Math.random() < dt * 8) s.puffs.push({ x: h.cx(), y: h.top - 30, r: K.rand(8, 14), life: 0 });
      // a dark house that slid past the sleigh without its present
      if (!h.done && !h.smoke && h.x + h.w < s.sleigh.x - 120) {
        h.done = true;
        h.sad = true;
        K.combo = 0;
        K.float('Missed!', s.sleigh.x - 60, h.top - 40, '#ff8a8a');
        K.hurt();
      }
    }
    s.houses = s.houses.filter((h) => h.x + h.w > K.left - 60);
    s.nextX -= dx;
    while (s.nextX < K.right + 400) addHouse(s);

    for (const p of s.puffs) { p.life += dt; p.y -= 40 * dt; p.x -= dx * 0.6; p.r += 10 * dt; }
    s.puffs = s.puffs.filter((p) => p.life < 1.4);

    for (const g of s.gifts) {
      g.vy += 900 * dt;
      g.x += (g.vx - s.speed) * dt;
      g.y += g.vy * dt;
      g.rot += g.vr * dt;
      if (g.y > 476) {
        g.gone = true;
        K.burst(g.x, 474, { color: '#ffffff', n: 10, speed: 120, angle: -Math.PI / 2, spread: 1.2 });
        continue;
      }
      if (g.done) continue;
      for (const h of s.houses) {
        const c = h.cx();
        // into the chimney mouth
        if (g.y >= h.top - 4 && g.y <= h.top + 30 && Math.abs(g.x - c) < h.cw / 2 + 2 && g.vy > 0) {
          g.done = true;
          g.gone = true;
          landed(s, h, Math.abs(g.x - c) / (h.cw / 2));
          break;
        }
        // bounced off a roof
        if (g.x > h.x && g.x < h.x + h.w && g.y > h.roofY(g.x)) {
          g.done = true;
          g.vy = -260;
          g.vx = s.speed + K.rand(-60, 60);
          g.vr = K.rand(-10, 10);
          K.sfx('pop');
          K.burst(g.x, g.y, { color: '#ffffff', n: 8, speed: 140 });
          break;
        }
      }
    }
    s.gifts = s.gifts.filter((g) => !g.gone && g.y < K.bottom + 60);
  },

  draw(s) {
    K.backdrop('night');
    // far hills and a sleepy skyline that drifts slower than the town
    const par = (K.runTime || K.time) * (s.speed || 190) * 0.25;
    for (let i = -1; i < 8; i++) {
      const x = ((i * 180 - par) % 1440 + 1440) % 1440 - 180;
      K.rr(x, 330 - (i % 3) * 26, 120, 260, 6, '#1a2358');
      for (let w = 0; w < 4; w++) if ((i * 7 + w) % 3 === 0) K.rr(x + 20 + (w % 2) * 50, 360 - (i % 3) * 26 + Math.floor(w / 2) * 50, 22, 26, 3, 'rgba(255,214,120,.35)');
    }
    K.ground(470, '#dfeaff');
    for (const h of s.houses) drawHouse(h);
    for (const p of s.puffs) K.circle(p.x, p.y, p.r, `rgba(200,200,215,${0.5 * (1 - p.life / 1.4)})`);
    for (const g of s.gifts) K.emoji('🎁', g.x, g.y, 34, g.rot);
    drawSleigh(s.sleigh);
    if (K.combo >= 2) K.text(`Combo x${K.combo}`, K.W / 2, 60, { size: 30, color: '#ffe08a', stroke: 'rgba(0,0,0,.4)' });
  },
});

function addHouse(s) {
  const w = K.rand(130, 190);
  const wallTop = K.rand(330, 380);
  const peak = wallTop - K.rand(55, 80);
  const smoke = s.delivered > 3 && Math.random() < K.ramp(0.12, 0.33, 120);
  const cwid = K.ramp(46, 30, 120) + K.rand(-4, 4);
  const cxRel = K.rand(0.25, 0.75);
  const x = s.nextX;
  const h = {
    x, w, wallTop, peak, smoke, cw: cwid, cxRel,
    color: K.pick(['#c9483f', '#3f7fc9', '#4a9a5c', '#a0623a', '#7a52b8']),
    lit: [K.chance(0.5), K.chance(0.5), K.chance(0.5)],
    golden: !smoke && Math.random() < 0.12,
    done: false,
  };
  h.cx = () => h.x + h.w * h.cxRel;
  h.roofY = (px) => h.peak + (Math.abs(px - (h.x + h.w / 2)) / (h.w / 2)) * (h.wallTop - h.peak);
  h.top = h.roofY(h.x + h.w * h.cxRel) - 40;
  if (smoke) h.done = true; // nobody waits up for a gift there
  s.houses.push(h);
  s.nextX = x + w + K.ramp(K.rand(70, 160), K.rand(40, 110), 120);
}

function drop(s) {
  if (s.cool > 0) return;
  s.cool = 0.22;
  s.gifts.push({ x: s.sleigh.x - 10, y: s.sleigh.y + 28, vx: s.speed, vy: 40, rot: 0, vr: K.rand(-3, 3) });
  K.sfx('whoosh');
}

function landed(s, h, off) {
  const x = h.cx(), y = h.top;
  if (h.smoke) {
    K.combo = 0;
    K.sfx('hit');
    K.burst(x, y, { color: ['#ff7b2e', '#ffd27a', '#555'], n: 22, speed: 220, angle: -Math.PI / 2, spread: 0.8 });
    K.float('Singed!', x, y - 30, '#ff9b6b');
    K.hurt();
    return;
  }
  if (h.done) {
    K.addScore(1, x, y - 20, '#cde');
    return;
  }
  h.done = true;
  h.happy = true;
  s.delivered++;
  const perfect = off < 0.35;
  if (perfect) K.combo++; else K.combo = 0;
  let pts = (perfect ? 3 : 1) * (h.golden ? 3 : 1) + Math.min(K.combo, 10);
  K.addScore(pts, x, y - 30, perfect ? '#ffe08a' : '#ffffff');
  if (perfect) {
    K.sfx('combo', K.combo);
    K.burst(x, y, { color: ['#ffd27a', '#ffffff', '#7dffb2'], n: 26, speed: 260, angle: -Math.PI / 2, spread: 0.9, shape: 'star' });
    if (K.combo === 5 || K.combo === 10 || K.combo === 20) { K.banner(`${K.combo} perfect!`, 'Santa is impressed'); K.flash('#fff', 0.25); }
  } else {
    K.sfx('coin');
    K.burst(x, y, { color: ['#ffffff', '#8fd3ff'], n: 12, speed: 160, angle: -Math.PI / 2 });
  }
  if (h.golden) { K.sfx('bell'); K.float('Golden house x3', x, y - 70, '#ffd27a', 24); }
  if (s.delivered % 15 === 0) K.levelUp('The sleigh speeds up');
}

function drawHouse(h) {
  const x = h.x, w = h.w;
  // chimney
  const cx = h.cx();
  K.rr(cx - h.cw / 2, h.top, h.cw, h.roofY(cx) - h.top + 10, 3, '#8d4a3a');
  K.rr(cx - h.cw / 2 - 5, h.top - 6, h.cw + 10, 12, 4, '#6e362a');
  K.rr(cx - h.cw / 2 - 5, h.top - 10, h.cw + 10, 6, 3, '#ffffff');
  if (h.happy) K.glow(cx, h.top - 10, 40, 'rgba(255,220,120,.6)', 0.6 + 0.4 * Math.sin(K.time * 6));
  // walls
  K.rr(x + 8, h.wallTop, w - 16, 470 - h.wallTop + 20, 4, h.color);
  // roof
  const ctx = K.ctx;
  ctx.beginPath();
  ctx.moveTo(x - 4, h.wallTop + 6);
  ctx.lineTo(x + w / 2, h.peak);
  ctx.lineTo(x + w + 4, h.wallTop + 6);
  ctx.closePath();
  ctx.fillStyle = h.golden ? '#e2b340' : '#3a2a4a';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#ffffff';
  ctx.lineJoin = 'round';
  ctx.stroke();
  // windows
  for (let i = 0; i < 2; i++) {
    const wx = x + w * (0.28 + i * 0.44) - 14, wy = h.wallTop + 28;
    const on = h.happy || h.lit[i];
    K.rr(wx, wy, 28, 30, 4, on ? '#ffd877' : '#2b3157');
    if (on) K.glow(wx + 14, wy + 15, 34, 'rgba(255,210,120,.45)');
    K.line(wx + 14, wy, wx + 14, wy + 30, h.color, 3);
  }
  K.rr(x + w / 2 - 14, 470 - 44, 28, 44, 6, '#5a3320');
  if (h.golden) K.emoji('⭐', x + w / 2, h.peak - 18, 26, Math.sin(K.time * 3) * 0.2);
  if (h.happy) K.emoji('💛', x + w / 2, h.peak - 22 - Math.sin(K.time * 4) * 4, 22);
  if (h.sad) K.emoji('😴', x + w / 2, h.peak - 20, 24);
}

function drawSleigh(sl) {
  const ctx = K.ctx;
  ctx.save();
  ctx.translate(sl.x, sl.y);
  ctx.rotate(sl.tilt);
  // reins to the reindeer team out in front
  for (let i = 0; i < 2; i++) {
    const rx = 90 + i * 70, ry = -6 + Math.sin(K.time * 9 + i) * 6;
    K.line(30, -4, rx - 12, ry + 6, '#ffd27a', 2);
    K.emoji('🦌', rx, ry, 44, Math.sin(K.time * 9 + i) * 0.12, null, true);
  }
  K.glow(178, -14 + Math.sin(K.time * 9 + 1) * 6, 22, 'rgba(255,60,60,.9)', 0.6 + 0.4 * Math.sin(K.time * 5));
  K.emoji('🎁', -30, -12, 30);
  K.emoji('🎅', -4, -22, 46);
  K.emoji('🛷', 0, 8, 70, 0, null, true);
  ctx.restore();
}

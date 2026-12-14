// TITLE: Twice as Cosy
// Two copies of a cosy winter picture, one above the other. Some things changed in the bottom one: tap them (in
// either picture) before the clock runs out. Six hand-drawn scenes, each picking its differences at random. Wrong taps
// cost time; quick finds in a row score more. A sneaky elf hides in every scene for bonus time. Later scenes turn the
// lights out (a lantern follows your finger) and flip the bottom picture like a mirror.
const PW = 500, PH = 342, PX = 20, PA = 98, PB = 470;

K.game({
  title: 'Twice as Cosy',
  icon: '🔍',
  how: 'The bottom picture has a few things changed. Tap every difference before time runs out. Wrong taps cost time. Spot the hiding elf for a bonus!',
  view: 'portrait',
  scoreIcon: '🔍',
  music: 'calm',
  snow: 18,
  loseIcon: '⏰',
  loseText: 'Out of time!',

  init(s) {
    s.round = 0; s.marks = []; s.fx = [];
    s.lx = PW / 2; s.ly = PH / 2;
    startRound(s, 0, !K.playing);
  },

  tap(s, x, y) {
    if (s.mode !== 'play') return;
    const h = hitPanel(s, x, y);
    if (!h) return;
    if (s.dark) { s.lx = h.lx; s.ly = h.ly; }
    s.down = { x, y, h, t: K.time };
  },
  drag(s, x, y) {
    const h = hitPanel(s, x, y);
    if (h && s.dark) { s.lx = h.lx; s.ly = h.ly; }
  },
  release(s, x, y) {
    const d = s.down; s.down = null;
    if (!d || s.mode !== 'play') return;
    // in the dark a drag only moves the lantern; a short tap looks
    if (s.dark && Math.hypot(x - d.x, y - d.y) > 24) return;
    look(s, d.h, d.x, d.y);
  },

  update(s, dt) {
    for (const f of s.fx) f.t += dt;
    s.fx = s.fx.filter((f) => f.t < f.life);
    if (s.mode === 'play') {
      s.time -= dt; s.idle += dt;
      if (s.time < 10 && Math.floor(s.time) !== Math.floor(s.time + dt)) K.sfx('tick');
      if (s.time <= 0) { s.time = 0; s.mode = 'out'; K.over(); }
    } else if (s.mode === 'clear') {
      s.clearT -= dt;
      if (s.clearT <= 0) startRound(s, s.round + 1);
    }
    s.streakT = Math.max(0, s.streakT - dt);
  },

  draw(s) {
    K.backdrop(['#2a1530', '#41203a', '#2a1530']);
    const sc = SCENES[s.sceneI];
    // wooden frames around the two pictures
    for (const py of [PA, PB]) {
      K.rr(PX - 10, py - 10, PW + 20, PH + 20, 16, '#8a5a32', '#5a3418', 4);
      K.rr(PX - 4, py - 4, PW + 8, PH + 8, 10, '#3d2210');
    }
    drawPanel(s, sc, PA, false, s.same);
    drawPanel(s, sc, PB, s.mirror, s.diffSet);
    // the round's line, and how many are left
    K.text(sc.name, K.W / 2, 78, { size: 20, color: '#ffe6a8', stroke: 'rgba(0,0,0,.35)', strokeWidth: 4 });
    const n = s.diffs.length, y = 856;
    for (let i = 0; i < n; i++) {
      const x = K.W / 2 + (i - (n - 1) / 2) * 40, got = i < s.found;
      K.circle(x, y, 14, got ? '#ffd23f' : 'rgba(255,255,255,.12)', got ? '#fff6c0' : 'rgba(255,255,255,.35)', 2);
      if (got) K.text('✓', x, y + 1, { size: 18, color: '#5a3a00', shadow: false, weight: 900 });
    }
    const T = s.limit, k = K.clamp(s.time / T, 0, 1);
    K.rr(60, 888, 420, 16, 8, 'rgba(0,0,0,.4)');
    K.rr(60, 888, Math.max(16, 420 * k), 16, 8, k > 0.35 ? '#7dffb2' : k > 0.15 ? '#ffd23f' : '#ff6b6b');
    K.text('⏱ ' + Math.ceil(s.time), 60, 922, { size: 18, color: s.time < 10 ? '#ff9a9a' : '#f3e6d6', align: 'left', shadow: false });
    K.text(s.mirror && s.dark ? 'Mirror + lantern' : s.mirror ? 'Mirror picture' : s.dark ? 'Lights out: drag the lantern' : 'Round ' + (s.round + 1), 480, 922, { size: 16, color: '#f3e6d6', align: 'right', shadow: false });
    for (const f of s.fx) drawFx(s, f);
    if (s.mode === 'clear') {
      const a = Math.min(1, (1.8 - s.clearT) * 3);
      K.text('All found!', K.W / 2, PB - 14, { size: 40, color: '#fff2b8', stroke: '#7a3b12', strokeWidth: 7, alpha: a });
    }
    if (K.playing && s.round === 0 && s.found === 0 && s.mode === 'play' && K.runTime > 1 && K.runTime < 9) {
      K.text('Something changed down here…', K.W / 2, PB + PH + 8 - 10, { size: 18, color: '#fff', alpha: 0.6 + 0.4 * Math.sin(K.time * 5) });
    }
  },
});

// ── rounds ────────────────────────────────────────────
const PLAN = [
  { n: 4, t: 75 }, { n: 5, t: 70 }, { n: 5, t: 65 }, { n: 5, t: 70, dark: true }, { n: 6, t: 65, mirror: true }, { n: 6, t: 60, mirror: true },
];
function startRound(s, r, preview) {
  s.round = r;
  s.sceneI = r % SCENES.length;
  // after the first six, every scene comes back harder: more changes, less time, night scenes in the dark, mirrors
  const p = PLAN[r] || { n: Math.min(8, 6 + Math.floor((r - 6) / 3)), t: Math.max(42, 62 - (r - 6) * 3), dark: [0, 1, 3].includes(s.sceneI), mirror: r % 2 === 0 || s.sceneI === 3 };
  const sc = SCENES[s.sceneI];
  s.diffs = K.shuffle(sc.diffs.slice()).slice(0, p.n);
  s.diffSet = new Set(s.diffs.map((d) => d.id));
  s.same = new Set();
  s.found = 0; s.limit = p.t; s.time = p.t; s.dark = !!p.dark; s.mirror = !!p.mirror; s.idle = 0; s.streakT = 0;
  s.elf = K.pick(sc.elves); s.elfFound = false;
  s.marks = []; s.mode = 'play'; s.lx = PW / 2; s.ly = PH / 2;
  if (preview) { s.marks.push({ x: s.diffs[0].x, y: s.diffs[0].y, r: s.diffs[0].r }); s.found = 1; }
  if (r > 0) {
    const sub = p.dark && p.mirror ? 'Lantern and mirror!' : p.dark ? 'Lights out! Drag the lantern' : p.mirror ? 'The bottom picture is a mirror' : p.n + ' differences';
    K.levelUp(sc.name + ' · ' + sub);
  }
}
function hitPanel(s, x, y) {
  for (const [py, mir] of [[PA, false], [PB, s.mirror]]) {
    if (x >= PX && x <= PX + PW && y >= py && y <= py + PH) {
      const lx = mir ? PW - (x - PX) : x - PX;
      return { lx, ly: y - py, panel: py === PA ? 0 : 1 };
    }
  }
  return null;
}
function look(s, h, x, y) {
  if (s.dark && Math.hypot(h.lx - s.lx, h.ly - s.ly) > 110) return;
  // the elf hiding in both pictures
  const e = s.elf;
  if (!s.elfFound && Math.hypot(h.lx - e.x, h.ly - e.y) < 30) {
    s.elfFound = true; s.time += 6;
    K.addScore(150, x, y - 30, '#7dffb2');
    K.sfx('power'); K.banner('You found the elf!', '+6 seconds');
    K.burst(x, y, { n: 24, color: ['#3bb36b', '#ff4d6d', '#fff'], speed: 260, shape: 'star' });
    return;
  }
  const d = s.diffs.find((q) => !q.got && Math.hypot(h.lx - q.x, h.ly - q.y) < q.r + 12);
  if (d) {
    d.got = true; s.found++; s.idle = 0;
    s.marks.push({ x: d.x, y: d.y, r: d.r, t: K.time });
    const quick = s.streakT > 0;
    K.combo = quick ? K.combo + 1 : 1;
    s.streakT = 5;
    const pts = 100 + (K.combo - 1) * 50;
    K.addScore(pts, x, y - 34, quick ? '#ffd27a' : '#ffffff');
    if (K.combo >= 2) K.float('Quick eyes x' + K.combo, x, y - 74, '#ffd27a', 24);
    K.sfx('combo', s.found + K.combo);
    K.sfx('sparkle');
    for (const py of [PA, PB]) {
      const mir = py === PB && s.mirror;
      const px = PX + (mir ? PW - d.x : d.x);
      K.burst(px, py + d.y, { n: 16, color: ['#ffd23f', '#ffffff', '#ff8fc4'], speed: 200, shape: 'star', size: 6 });
    }
    K.shake(3);
    if (s.found >= s.diffs.length) {
      s.mode = 'clear'; s.clearT = 1.8;
      const bonus = Math.ceil(s.time) * 10;
      K.addScore(bonus, K.W / 2, PB + PH / 2, '#7dffb2');
      K.float('Time bonus +' + bonus, K.W / 2, PB + PH / 2 + 40, '#7dffb2', 26);
      K.sfx('win'); K.confetti(70); K.flash('#fff6c8', 0.3);
    }
  } else {
    s.time = Math.max(0, s.time - 4); K.combo = 0; s.streakT = 0;
    s.fx.push({ kind: 'miss', x, y, t: 0, life: 0.6 });
    K.sfx('hit'); K.shake(7);
    K.float('-4s', x, y - 30, '#ff9a9a', 26);
  }
}

// ── drawing a picture ────────────────────────────────
function drawPanel(s, sc, py, mirror, D) {
  const ctx = K.ctx;
  ctx.save();
  ctx.beginPath(); ctx.rect(PX, py, PW, PH); ctx.clip();
  ctx.translate(PX, py);
  if (mirror) { ctx.translate(PW, 0); ctx.scale(-1, 1); }
  sc.draw(D);
  drawElf(s.elf);
  if (s.dark) {
    const g = ctx.createRadialGradient(s.lx, s.ly, 10, s.lx, s.ly, 120);
    g.addColorStop(0, 'rgba(255,220,150,0)'); g.addColorStop(0.55, 'rgba(10,8,25,.15)'); g.addColorStop(1, 'rgba(4,4,14,.95)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, PW, PH);
  }
  for (const m of s.marks) {
    const k = m.t ? Math.min(1, (K.time - m.t) * 4) : 1;
    ctx.save(); ctx.translate(m.x, m.y); ctx.scale(K.ease.back(k), K.ease.back(k));
    K.circle(0, 0, m.r + 6, null, '#ffd23f', 4); K.circle(0, 0, m.r + 6, null, 'rgba(255,255,255,.7)', 1.5);
    ctx.restore();
  }
  if (s.elfFound) K.circle(s.elf.x, s.elf.y, 22, null, '#7dffb2', 3);
  // a gentle hint after a long search
  if (s.mode === 'play' && s.idle > 18) {
    const d = s.diffs.find((q) => !q.got);
    if (d) K.glow(d.x + Math.sin(K.time) * 30, d.y + Math.cos(K.time * 1.3) * 24, 70, 'rgba(255,240,180,.5)', 0.4 + 0.3 * Math.sin(K.time * 4));
  }
  ctx.restore();
  K.rr(PX, py, PW, PH, 4, null, 'rgba(0,0,0,.4)', 2);
}
function drawElf(e) {
  const ctx = K.ctx;
  ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.rot || 0); ctx.scale(0.8, 0.8);
  K.circle(0, 2, 8, '#ffd2b0');
  ctx.beginPath(); ctx.moveTo(-9, -2); ctx.lineTo(9, -2); ctx.lineTo(3, -20); ctx.closePath(); ctx.fillStyle = '#2f9a57'; ctx.fill();
  K.circle(3, -20, 3, '#fff'); K.rr(-10, -4, 20, 4, 2, '#e23b4a');
  K.circle(-3, 2, 1.3, '#222'); K.circle(3, 2, 1.3, '#222');
  ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-12, -4); ctx.lineTo(-8, 4); ctx.moveTo(8, 0); ctx.lineTo(12, -4); ctx.lineTo(8, 4); ctx.fillStyle = '#ffd2b0'; ctx.fill();
  ctx.restore();
}
function drawFx(s, f) {
  if (f.kind === 'miss') {
    const a = 1 - f.t / f.life;
    K.ctx.save(); K.ctx.globalAlpha = a;
    K.circle(f.x, f.y, 22 + f.t * 20, null, '#ff5a6e', 4);
    K.line(f.x - 10, f.y - 10, f.x + 10, f.y + 10, '#ff5a6e', 4); K.line(f.x + 10, f.y - 10, f.x - 10, f.y + 10, '#ff5a6e', 4);
    K.ctx.restore();
  }
}

// ── tiny drawing helpers for the scenes (scene units: 500 x 342) ────────
const E = (ch, x, y, sz, rot, flip) => K.emoji(ch, x, y, sz, rot || 0, null, flip);
function tri(x0, y0, x1, y1, x2, y2, fill) { const c = K.ctx; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x2, y2); c.closePath(); c.fillStyle = fill; c.fill(); }
function pine(x, y, h, col, topper) {
  K.rr(x - 5, y - 10, 10, 14, 2, '#6b4226');
  for (let i = 0; i < 3; i++) { const w = h * (0.55 - i * 0.12), yy = y - 8 - i * h * 0.26; tri(x - w, yy, x + w, yy, x, yy - h * 0.42, col || '#1f7a45'); }
  for (let i = 0; i < 3; i++) { const w = h * (0.55 - i * 0.12), yy = y - 8 - i * h * 0.26; K.line(x - w, yy, x + w, yy, 'rgba(255,255,255,.75)', 2.5); }
  if (topper) K.star(x, y - 8 - 2 * h * 0.26 - h * 0.42, 7, 5, topper);
}
function snowman(x, y, sc, D, pre) {
  const ctx = K.ctx;
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
  K.circle(0, -18, 22, '#fff', '#c9d6ea', 2); K.circle(0, -50, 16, '#fff', '#c9d6ea', 2); K.circle(0, -74, 12, '#fff', '#c9d6ea', 2);
  K.circle(-4, -77, 1.8, '#222'); K.circle(4, -77, 1.8, '#222');
  if (!D.has(pre + 'nose')) tri(0, -74, 13, -72, 0, -70, '#ff8a2a');
  K.rr(-14, -64, 28, 6, 3, D.has(pre + 'scarf') ? '#3a86e0' : '#e23b4a'); K.rr(6, -62, 6, 16, 3, D.has(pre + 'scarf') ? '#3a86e0' : '#e23b4a');
  if (!D.has(pre + 'hat')) { K.rr(-13, -90, 26, 4, 2, '#222'); K.rr(-9, -106, 18, 17, 2, '#2b2b36'); }
  K.circle(0, -46, 2, '#222'); K.circle(0, -38, 2, '#222');
  K.line(-14, -52, -32, D.has(pre + 'arm') ? -40 : -62, '#6b4226', 2.5); K.line(14, -52, 32, -62, '#6b4226', 2.5);
  ctx.restore();
}

// ── the six scenes: draw(D) paints the picture; anything named in D is drawn changed ──
const SCENES = [
  {
    name: 'The Fireside',
    elves: [{ x: 452, y: 252, rot: 0.2 }, { x: 196, y: 98 }, { x: 70, y: 112, rot: -0.2 }],
    diffs: [
      { id: 'moon', x: 70, y: 66, r: 18 }, { id: 'frame', x: 218, y: 70, r: 34 }, { id: 'stock', x: 360, y: 150, r: 20 },
      { id: 'clock', x: 400, y: 104, r: 18 }, { id: 'star', x: 110, y: 132, r: 16 }, { id: 'orn', x: 128, y: 216, r: 12 },
      { id: 'gift', x: 150, y: 292, r: 20 }, { id: 'cat', x: 262, y: 300, r: 28 }, { id: 'teddy', x: 470, y: 272, r: 20 }, { id: 'logs', x: 365, y: 238, r: 26 },
    ],
    draw(D) {
      const ctx = K.ctx;
      ctx.fillStyle = '#7a3540'; ctx.fillRect(0, 0, PW, 262);
      for (let x = 0; x < PW; x += 28) { ctx.fillStyle = 'rgba(255,220,200,.07)'; ctx.fillRect(x, 0, 12, 262); }
      ctx.fillStyle = '#8a5a3a'; ctx.fillRect(0, 262, PW, 80);
      for (let y = 272; y < PH; y += 18) K.line(0, y, PW, y, 'rgba(0,0,0,.15)', 2);
      ctx.beginPath(); ctx.ellipse(262, 306, 150, 30, 0, 0, 7); ctx.fillStyle = '#2f7a4a'; ctx.fill(); ctx.beginPath(); ctx.ellipse(262, 306, 120, 22, 0, 0, 7); ctx.fillStyle = '#c23a45'; ctx.fill();
      // window
      K.rr(22, 28, 100, 96, 6, '#16205a', '#f2ead8', 6);
      for (let i = 0; i < 7; i++) K.circle(34 + ((i * 29 + K.time * 10) % 80), 36 + ((i * 23 + K.time * 22) % 80), 2, '#fff');
      if (!D.has('moon')) E('🌙', 70, 66, 26);
      K.line(72, 30, 72, 122, '#f2ead8', 4); K.line(24, 76, 120, 76, '#f2ead8', 4);
      // picture on the wall
      ctx.save(); ctx.translate(218, 70); ctx.rotate(D.has('frame') ? 0.18 : 0);
      K.rr(-32, -26, 64, 52, 4, '#e8c46a'); K.rr(-26, -20, 52, 40, 2, '#9fd6ff');
      tri(-26, 20, -4, -10, 18, 20, '#ffffff'); tri(-6, 20, 12, -2, 26, 20, '#dbe8f8');
      ctx.restore();
      // fireplace
      K.rr(290, 118, 150, 144, 4, '#a3473a'); for (let y = 128; y < 262; y += 14) for (let x = 290 + ((y / 14) % 2) * 12; x < 440; x += 24) K.rr(x + 1, y, 22, 12, 2, 'rgba(0,0,0,.12)');
      K.rr(278, 112, 174, 16, 4, '#5a3418');
      K.rr(318, 176, 94, 86, 40, '#221010');
      const fl = Math.sin(K.time * 12) * 3;
      if (!D.has('logs')) { K.rr(330, 244, 70, 12, 5, '#6b4226'); }
      K.rr(334, 236, 64, 12, 5, '#7a4a2a');
      K.glow(365, 226, 60, 'rgba(255,150,50,.8)');
      tri(340, 240, 365, 196 + fl, 390, 240, '#ff8a2a'); tri(352, 240, 365, 212 - fl, 378, 240, '#ffd23f');
      // stockings
      for (const [i, sx] of [[0, 316], [1, 360], [2, 404]]) {
        const col = i === 1 ? (D.has('stock') ? '#3a86e0' : '#2f9a57') : '#d8343f';
        K.rr(sx - 8, 128, 16, 26, 3, col); K.rr(sx - 8, 146, 24, 12, 6, col); K.rr(sx - 10, 124, 20, 8, 3, '#fff');
      }
      E(D.has('clock') ? '🕯️' : '⏰', 400, 102, 26);
      E('🕯️', 300, 100, 20);
      // the tree
      pine(110, 280, 150, '#1f7a45', D.has('star') ? null : '#ffd23f');
      const orn = [[90, 250, '#ff4d6d'], [134, 248, '#ffd23f'], [98, 214, '#4dc9ff'], [128, 216, D.has('orn') ? '#ffd23f' : '#ff4d6d'], [112, 180, '#c99bff'], [82, 270, '#7dff8a'], [140, 270, '#4dc9ff']];
      for (const [ox, oy, oc] of orn) K.circle(ox, oy, 6, oc, 'rgba(0,0,0,.2)', 1);
      E('🎁', 80, 296, 30); if (!D.has('gift')) E('🎁', 150, 296, 26, 0.15);
      E('🐈', 262, 300, 40, 0, D.has('cat'));
      if (!D.has('teddy')) E('🧸', 470, 272, 32);
    },
  },
  {
    name: 'Snowy Street',
    elves: [{ x: 196, y: 214 }, { x: 476, y: 226 }, { x: 120, y: 196, rot: 0.3 }],
    diffs: [
      { id: 'win', x: 60, y: 186, r: 16 }, { id: 'door', x: 404, y: 238, r: 18 }, { id: 'chim', x: 128, y: 104, r: 16 },
      { id: 'sm_hat', x: 292, y: 175, r: 16 }, { id: 'sm_scarf', x: 296, y: 220, r: 16 }, { id: 'lamp', x: 228, y: 120, r: 18 },
      { id: 'sled', x: 160, y: 300, r: 26 }, { id: 'bird', x: 470, y: 280, r: 16 }, { id: 'wreath', x: 96, y: 226, r: 14 }, { id: 'moonst', x: 300, y: 40, r: 18 },
    ],
    draw(D) {
      const ctx = K.ctx;
      ctx.fillStyle = K.grad(0, 0, 0, 260, ['#1b2760', '#4b3f8c', '#b0638c']); ctx.fillRect(0, 0, PW, PH);
      for (let i = 0; i < 18; i++) K.circle((i * 89) % PW, (i * 37) % 120, 1.4, 'rgba(255,255,255,.8)');
      E('🌕', 440, 46, 34);
      if (!D.has('moonst')) K.star(300, 40, 9, 4, '#fff6c0', 0.3);
      // houses
      K.rr(20, 150, 150, 112, 4, '#c84a3f'); tri(10, 154, 95, 92, 180, 154, '#3a2a4a'); K.line(10, 154, 95, 92, '#fff', 5); K.line(95, 92, 180, 154, '#fff', 5);
      if (!D.has('chim')) { K.rr(118, 92, 20, 34, 2, '#7a3a30'); K.rr(114, 88, 28, 8, 3, '#fff'); }
      K.rr(44, 172, 32, 30, 3, D.has('win') ? '#2b3157' : '#ffd877'); K.rr(118, 172, 32, 30, 3, '#ffd877');
      K.rr(84, 212, 26, 50, 3, '#5a3320');
      if (!D.has('wreath')) { K.circle(97, 226, 9, null, '#2f9a57', 5); K.circle(97, 219, 2.5, '#e23b4a'); }
      K.rr(330, 160, 150, 102, 4, '#3f6fc9'); tri(320, 164, 405, 110, 490, 164, '#3a2a4a'); K.line(320, 164, 405, 110, '#fff', 5); K.line(405, 110, 490, 164, '#fff', 5);
      K.rr(346, 182, 30, 28, 3, '#ffd877'); K.rr(436, 182, 30, 28, 3, '#ffd877');
      K.rr(391, 214, 26, 48, 3, D.has('door') ? '#2f9a57' : '#c84a3f'); K.circle(412, 240, 2, '#ffd23f');
      // lamp post
      K.rr(224, 128, 8, 134, 3, '#2b2b36'); K.rr(214, 108, 28, 22, 6, '#2b2b36');
      if (!D.has('lamp')) { K.glow(228, 120, 50, 'rgba(255,220,120,.8)'); K.rr(219, 112, 18, 14, 4, '#ffe8a0'); } else K.rr(219, 112, 18, 14, 4, '#4a4a5a');
      pine(196, 262, 90, '#1f7a45');
      ctx.fillStyle = '#eef5ff'; ctx.fillRect(0, 258, PW, 90); K.line(0, 258, PW, 258, '#fff', 3);
      snowman(294, 270, 1.05, D, 'sm_');
      // fence
      for (let x = 340; x < 500; x += 22) K.rr(x, 268, 10, 34, 3, '#a8764a');
      K.rr(334, 276, 166, 6, 2, '#8a5a32');
      if (!D.has('bird')) E('🐦', 470, 262, 22);
      if (!D.has('sled')) { K.rr(126, 292, 70, 12, 5, '#c23a45'); K.line(122, 310, 200, 310, '#5a3320', 3); K.line(200, 310, 206, 302, '#5a3320', 3); }
      E('🎄', 30, 296, 30);
    },
  },
  {
    name: "Santa's Workbench",
    elves: [{ x: 444, y: 130 }, { x: 34, y: 230 }, { x: 260, y: 56, rot: -0.2 }],
    diffs: [
      { id: 'train', x: 90, y: 92, r: 20 }, { id: 'robot', x: 172, y: 92, r: 20 }, { id: 'balloon', x: 330, y: 70, r: 20 },
      { id: 'cal', x: 440, y: 64, r: 22 }, { id: 'pot', x: 300, y: 232, r: 14 }, { id: 'hammer', x: 120, y: 238, r: 20 },
      { id: 'lampw', x: 240, y: 150, r: 20 }, { id: 'hat', x: 46, y: 176, r: 18 }, { id: 'drum', x: 98, y: 166, r: 18 }, { id: 'box', x: 420, y: 230, r: 22 },
    ],
    draw(D) {
      const ctx = K.ctx;
      ctx.fillStyle = '#9a6a40'; ctx.fillRect(0, 0, PW, PH);
      for (let x = 0; x < PW; x += 34) K.line(x, 0, x, PH, 'rgba(0,0,0,.14)', 3);
      // window
      K.rr(370, 120, 110, 80, 6, '#1d2a63', '#f2ead8', 6); for (let i = 0; i < 6; i++) K.circle(384 + ((i * 31) % 90), 130 + ((i * 19 + K.time * 20) % 60), 2, '#fff');
      // shelves
      K.rr(20, 112, 240, 10, 3, '#5a3418'); K.rr(20, 186, 160, 10, 3, '#5a3418');
      E(D.has('train') ? '🚗' : '🚂', 90, 92, 34); if (!D.has('robot')) E('🤖', 172, 92, 32); E('🧸', 230, 92, 30);
      if (!D.has('drum')) E('🥁', 98, 166, 28); E('⚽', 146, 168, 24);
      // balloon on a string
      K.line(330, 92, 334, 140, '#fff', 1.5); ctx.beginPath(); ctx.ellipse(330, 70, 18, 22, 0, 0, 7); ctx.fillStyle = D.has('balloon') ? '#3a86e0' : '#e23b4a'; ctx.fill(); K.circle(324, 62, 5, 'rgba(255,255,255,.5)');
      // calendar
      K.rr(410, 30, 60, 66, 4, '#fff'); K.rr(410, 30, 60, 16, 4, '#d8343f');
      K.text(D.has('cal') ? '24' : '25', 440, 72, { size: 26, color: '#333', shadow: false });
      // elf hat on a hook
      K.circle(46, 152, 3, '#ccc'); tri(32, 192, 60, 192, 46, 158, D.has('hat') ? '#d8343f' : '#2f9a57'); K.circle(46, 158, 4, '#fff'); K.rr(30, 188, 32, 6, 3, '#fff');
      // hanging lamp
      K.line(240, 0, 240, 132, '#333', 2);
      ctx.beginPath(); ctx.moveTo(220, 150); ctx.lineTo(228, 132); ctx.lineTo(252, 132); ctx.lineTo(260, 150); ctx.closePath(); ctx.fillStyle = '#2f9a57'; ctx.fill();
      if (!D.has('lampw')) K.glow(240, 170, 80, 'rgba(255,230,150,.6)');
      // bench
      K.rr(0, 252, PW, 22, 3, '#6e4122'); ctx.fillStyle = '#5a3418'; ctx.fillRect(0, 274, PW, 70);
      E('🔨', 120, 238, 30, D.has('hammer') ? 1.2 : 0.3);
      for (const [px, col] of [[270, '#ffd23f'], [300, D.has('pot') ? '#7dff8a' : '#ff4d6d'], [330, '#4dc9ff']]) { K.rr(px - 12, 222, 24, 30, 4, col); K.rr(px - 13, 218, 26, 6, 3, '#ddd'); }
      if (!D.has('box')) E('🎁', 420, 230, 34);
      E('✂️', 200, 244, 22, 0.6);
    },
  },
  {
    name: 'Cabin in the Woods',
    elves: [{ x: 66, y: 248 }, { x: 420, y: 70, rot: 0.3 }, { x: 300, y: 278 }],
    diffs: [
      { id: 'owl', x: 448, y: 92, r: 18 }, { id: 'deer', x: 110, y: 262, r: 26 }, { id: 'cwin', x: 214, y: 186, r: 16 },
      { id: 'cwreath', x: 270, y: 196, r: 14 }, { id: 'wood', x: 344, y: 250, r: 22 }, { id: 'lant', x: 404, y: 218, r: 16 },
      { id: 'cmoon', x: 64, y: 50, r: 22 }, { id: 'smoke', x: 296, y: 70, r: 22 }, { id: 'bm_hat', x: 470, y: 222, r: 14 }, { id: 'tstar', x: 40, y: 140, r: 12 },
    ],
    draw(D) {
      const ctx = K.ctx;
      ctx.fillStyle = K.grad(0, 0, 0, PH, ['#0a1236', '#1b2766', '#2c3a7a']); ctx.fillRect(0, 0, PW, PH);
      for (let i = 0; i < 22; i++) K.circle((i * 73) % PW, (i * 29) % 140, 1.3, '#fff');
      E(D.has('cmoon') ? '🌕' : '🌙', 64, 50, 34);
      pine(40, 250, 120, '#164d33', D.has('tstar') ? null : '#ffd23f');
      pine(470, 250, 130, '#164d33');
      // owl on a branch
      K.line(400, 104, 480, 104, '#5a3418', 5); if (!D.has('owl')) E('🦉', 448, 88, 30);
      // cabin
      K.rr(170, 150, 170, 110, 4, '#8a5432');
      for (let y = 158; y < 260; y += 14) K.line(170, y, 340, y, 'rgba(0,0,0,.2)', 2);
      tri(158, 156, 255, 96, 352, 156, '#5a2e1c'); K.line(158, 156, 255, 96, '#fff', 6); K.line(255, 96, 352, 156, '#fff', 6);
      K.rr(286, 90, 22, 36, 2, '#6e4a3a');
      if (!D.has('smoke')) for (let i = 0; i < 4; i++) { const t = (K.time * 0.4 + i * 0.25) % 1; K.circle(298 + Math.sin(t * 6) * 6 + i * 2, 80 - t * 60, 7 + t * 8, 'rgba(220,220,235,' + (0.5 * (1 - t)) + ')'); }
      K.rr(196, 172, 36, 30, 3, D.has('cwin') ? '#2b3157' : '#ffd877'); if (!D.has('cwin')) K.glow(214, 187, 36, 'rgba(255,210,120,.6)');
      K.rr(256, 196, 30, 64, 3, '#4a2a18');
      if (!D.has('cwreath')) { K.circle(271, 210, 8, null, '#2f9a57', 4); K.circle(271, 204, 2.2, '#e23b4a'); }
      ctx.fillStyle = '#e8eef8'; ctx.fillRect(0, 258, PW, 90); K.line(0, 258, PW, 258, '#fff', 3);
      E('🦌', 110, 256, 44, 0, D.has('deer'));
      // woodpile
      const logs = D.has('wood') ? [[330, 252], [356, 252]] : [[330, 252], [356, 252], [343, 238]];
      for (const [lx, ly] of logs) { K.circle(lx, ly, 11, '#8a5a32', '#5a3418', 2); K.circle(lx, ly, 4, '#c08a5a'); }
      // lantern post
      K.rr(400, 220, 6, 50, 2, '#333'); K.rr(394, 206, 18, 18, 4, D.has('lant') ? '#7dd3ff' : '#ffd877'); K.glow(403, 215, 40, D.has('lant') ? 'rgba(120,200,255,.6)' : 'rgba(255,210,120,.6)');
      snowman(470, 290, 0.7, D, 'bm_');
    },
  },
  {
    name: 'Gingerbread Kitchen',
    elves: [{ x: 476, y: 140 }, { x: 160, y: 40, rot: 0.2 }, { x: 30, y: 300 }],
    diffs: [
      { id: 'g1', x: 120, y: 232, r: 18 }, { id: 'g3', x: 220, y: 232, r: 18 }, { id: 'mug', x: 330, y: 214, r: 16 },
      { id: 'oven', x: 420, y: 274, r: 26 }, { id: 'jar', x: 470, y: 182, r: 18 }, { id: 'pan', x: 300, y: 54, r: 22 },
      { id: 'wsnow', x: 100, y: 84, r: 22 }, { id: 'clockh', x: 210, y: 64, r: 18 }, { id: 'pin', x: 380, y: 226, r: 24 }, { id: 'milk', x: 280, y: 208, r: 16 },
    ],
    draw(D) {
      const ctx = K.ctx;
      ctx.fillStyle = '#f3e6cf'; ctx.fillRect(0, 0, PW, PH);
      for (let y = 0; y < 200; y += 26) for (let x = (y / 26) % 2 * 13; x < PW; x += 26) K.rr(x + 1, y + 1, 24, 24, 3, 'rgba(120,170,200,.18)');
      // window with a snowman outside
      K.rr(40, 30, 120, 100, 6, '#9fd6ff', '#fff', 6); ctx.fillStyle = '#fff'; ctx.fillRect(43, 104, 114, 23);
      if (!D.has('wsnow')) E('⛄', 100, 86, 34);
      K.line(100, 32, 100, 128, '#fff', 4);
      // clock
      K.circle(210, 64, 22, '#fff', '#8a5a32', 4);
      K.line(210, 64, 210, 48, '#333', 3); K.line(210, 64, D.has('clockh') ? 198 : 222, D.has('clockh') ? 70 : 70, '#333', 3);
      // hanging pans
      K.rr(260, 22, 120, 5, 2, '#8a8a99');
      if (!D.has('pan')) { K.line(300, 26, 300, 40, '#555', 2); K.circle(300, 58, 18, '#4a4a55', '#2b2b36', 3); }
      K.line(350, 26, 350, 44, '#555', 2); K.circle(350, 62, 16, '#b87333', '#7a4a1a', 3);
      // counter
      K.rr(0, 240, 360, 16, 3, '#c9a27a'); ctx.fillStyle = '#7a4a2a'; ctx.fillRect(0, 256, 360, 90);
      for (let x = 30; x < 360; x += 90) K.rr(x, 270, 70, 60, 4, null, 'rgba(0,0,0,.25)', 2);
      // tray of gingerbread folk
      K.rr(84, 238, 170, 8, 3, '#888');
      for (const [i, gx] of [[0, 120], [1, 170], [2, 220]]) {
        const id = 'g' + (i + 1);
        K.circle(gx, 214, 9, '#b8692e'); K.rr(gx - 9, 221, 18, 17, 5, '#b8692e'); K.rr(gx - 17, 223, 34, 6, 3, '#b8692e');
        K.circle(gx - 3, 212, 1.6, '#fff'); K.circle(gx + 3, 212, 1.6, '#fff');
        if (!(D.has(id) && i === 0)) K.circle(gx, 228, 2, '#ff4d6d');
        if (!(D.has(id) && i === 2)) K.line(gx - 6, 218, gx + 6, 218, '#fff', 1.5);
        if (D.has('g3') && i === 2) K.circle(gx, 228, 2, '#4dc9ff');
      }
      // mug and milk
      K.rr(318, 206, 24, 30, 5, D.has('mug') ? '#3a86e0' : '#e23b4a'); K.circle(345, 220, 7, null, D.has('mug') ? '#3a86e0' : '#e23b4a', 3);
      if (!D.has('milk')) E('🥛', 280, 216, 28);
      // rolling pin
      ctx.save(); ctx.translate(380, 230); ctx.rotate(D.has('pin') ? 0.5 : 0); K.rr(-28, -6, 56, 12, 6, '#e0b070'); K.rr(-38, -3, 12, 6, 3, '#a07040'); K.rr(26, -3, 12, 6, 3, '#a07040'); ctx.restore();
      // oven
      K.rr(370, 240, 120, 102, 6, '#d8d8e0'); K.rr(384, 258, 92, 66, 6, '#333');
      K.rr(392, 266, 76, 50, 4, D.has('oven') ? '#2b2b36' : '#ffb347'); if (!D.has('oven')) K.glow(430, 290, 50, 'rgba(255,170,60,.6)');
      // cookie jar
      K.rr(452, 170, 36, 40, 8, 'rgba(220,240,255,.7)', '#9ab', 2); K.rr(450, 162, 40, 10, 4, D.has('jar') ? '#2f9a57' : '#e23b4a');
      K.circle(462, 196, 6, '#b8692e'); K.circle(476, 190, 6, '#b8692e');
    },
  },
  {
    name: 'Frozen Pond',
    elves: [{ x: 380, y: 140 }, { x: 40, y: 200 }, { x: 250, y: 300, rot: 0.3 }],
    diffs: [
      { id: 'p1', x: 190, y: 246, r: 20 }, { id: 'p2', x: 300, y: 262, r: 20 }, { id: 'flag', x: 446, y: 140, r: 16 },
      { id: 'fish', x: 124, y: 286, r: 16 }, { id: 'cloud', x: 160, y: 50, r: 30 }, { id: 'sun', x: 420, y: 50, r: 24 },
      { id: 'balls', x: 34, y: 290, r: 20 }, { id: 'tree2', x: 330, y: 150, r: 24 }, { id: 'igdoor', x: 440, y: 208, r: 16 }, { id: 'cloud2', x: 278, y: 30, r: 28 },
    ],
    draw(D) {
      const ctx = K.ctx;
      ctx.fillStyle = K.grad(0, 0, 0, 200, ['#7cc4ff', '#bfe4ff', '#e8f6ff']); ctx.fillRect(0, 0, PW, PH);
      if (!D.has('sun')) { K.glow(420, 50, 70, 'rgba(255,240,170,.8)'); K.circle(420, 50, 22, '#fff2a8'); }
      const cloud = (x, y) => { K.circle(x, y, 16, '#fff'); K.circle(x + 18, y - 6, 20, '#fff'); K.circle(x + 38, y, 15, '#fff'); };
      if (!D.has('cloud')) cloud(140, 52);
      if (!D.has('cloud2')) cloud(260, 34);
      ctx.fillStyle = '#e1eefc'; ctx.beginPath(); ctx.moveTo(0, 170); ctx.quadraticCurveTo(120, 110, 250, 160); ctx.quadraticCurveTo(380, 120, 500, 170); ctx.lineTo(500, 342); ctx.lineTo(0, 342); ctx.fill();
      pine(60, 190, 80, '#1f7a45'); pine(100, 186, 64, '#2a8a50');
      if (!D.has('tree2')) pine(330, 180, 70, '#1f7a45');
      pine(370, 186, 54, '#2a8a50');
      // igloo
      ctx.beginPath(); ctx.arc(440, 230, 48, Math.PI, 0); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#c9d6ea'; ctx.lineWidth = 2; ctx.stroke();
      for (let i = 1; i < 4; i++) K.line(392 + i * 2, 230 - i * 12, 488 - i * 2, 230 - i * 12, '#c9d6ea', 1.5);
      if (!D.has('igdoor')) { ctx.beginPath(); ctx.arc(440, 230, 16, Math.PI, 0); ctx.fillStyle = '#4a5a7a'; ctx.fill(); }
      K.line(446, 182, 446, 150, '#555', 2); tri(446, 132, 446, 148, 470, 140, D.has('flag') ? '#3a86e0' : '#e23b4a');
      // the pond
      ctx.beginPath(); ctx.ellipse(230, 270, 190, 50, 0, 0, 7); ctx.fillStyle = '#a9dcf5'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke();
      K.line(120, 262, 180, 258, 'rgba(255,255,255,.7)', 2); K.line(260, 280, 330, 276, 'rgba(255,255,255,.7)', 2);
      ctx.beginPath(); ctx.ellipse(124, 292, 22, 8, 0, 0, 7); ctx.fillStyle = '#2a6a9a'; ctx.fill();
      if (!D.has('fish')) E('🐟', 124, 282, 22, -0.4);
      if (!D.has('p1')) { E('🐧', 190, 240, 40); K.rr(178, 246, 24, 5, 2, '#e23b4a'); }
      if (!D.has('p2')) E('🐧', 300, 256, 36, 0, true);
      // snowball pile
      const balls = D.has('balls') ? [[24, 300], [44, 300]] : [[24, 300], [44, 300], [34, 284]];
      for (const [bx, by] of balls) K.circle(bx, by, 10, '#fff', '#c9d6ea', 2);
    },
  },
];

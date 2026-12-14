// TITLE: Snowman Choir
// Four snowmen sing carols. Hold anywhere and slide up and down: the lead snowman sings that pitch (and slide left or
// right to change his vowel: oo, ah, ee). Carol notes drift in from the right; sing them as they cross the line.
// Good notes in a row bring the rest of the choir in, each singing his own harmony under you. From the third carol
// the notes are coloured by vowel: sing the right vowel for double points. Long golden notes set off a snow shower.
// Missed notes cool the audience; five carols (all public domain) win a standing ovation. All sound is synthesized.
const ROWS = 11, SKY_T = 132, SKY_B = 596, ROW_H = (SKY_B - SKY_T) / (ROWS - 1), NOWX = 150;
const DEG = { G4: 0, A4: 1, B4: 2, C5: 3, D5: 4, E5: 5, F5: 6, G5: 7, A5: 8, B5: 9, C6: 10 };
const STEPS = [0, 2, 4, 5, 7, 9, 11];
const NAMES = ['G', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'A', 'B', 'C'];
const VOWELS = { u: { name: 'oo', col: '#7fc8ff', at: 0.12 }, a: { name: 'ah', col: '#ffd45e', at: 0.5 }, i: { name: 'ee', col: '#ff8fc4', at: 0.88 } };
// formants (Hz) for oo, oh, ah, eh, ee; the vowel slider blends between them
const FORM = [[330, 760, 2600], [460, 860, 2800], [760, 1200, 2900], [470, 1850, 2700], [300, 2250, 3000]];
const CHORDS = { C: [0, 4, 7], F: [5, 9, 0], G: [7, 11, 2], Am: [9, 0, 4], Dm: [2, 5, 9] };
const SINGERS = [
  { name: 'Flurry', x: 112, sc: 0.86, scarf: '#e23b4a', hat: 'top', pan: -0.5 },
  { name: 'Puff', x: 236, sc: 0.8, scarf: '#3bb36b', hat: 'muffs', pan: -0.15 },
  { name: 'Slush', x: 356, sc: 0.9, scarf: '#4a8ae8', hat: 'beanie', pan: 0.2 },
  { name: 'Big Drift', x: 468, sc: 1.02, scarf: '#9b59d0', hat: 'tall', pan: 0.5 },
];
// melodies in C: "note beats", '-' is a rest. Every carol here is centuries old and in the public domain.
const CAROLS = [
  { name: 'Jingle Bells', bpm: 100, bar: 4, pxb: 104, vow: '',
    m: 'E5 1,E5 1,E5 2,E5 1,E5 1,E5 2,E5 1,G5 1,C5 1.5,D5 .5,E5 4,F5 1,F5 1,F5 1,F5 1,F5 1,E5 1,E5 1,E5 1,E5 1,D5 1,D5 1,E5 1,D5 2,G5 2,E5 1,E5 1,E5 2,E5 1,E5 1,E5 2,E5 1,G5 1,C5 1.5,D5 .5,E5 4,F5 1,F5 1,F5 1,F5 1,F5 1,E5 1,E5 1,E5 1,G5 1,G5 1,F5 1,D5 1,C5 4' },
  { name: 'Good King Wenceslas', bpm: 108, bar: 4, pxb: 112, vow: '',
    m: 'C5 1,C5 1,C5 1,D5 1,C5 1,C5 1,G4 2,A4 1,G4 1,A4 1,B4 1,C5 2,C5 2,C5 1,C5 1,C5 1,D5 1,C5 1,C5 1,G4 2,A4 1,G4 1,A4 1,B4 1,C5 2,C5 2' },
  { name: 'Deck the Halls', bpm: 112, bar: 4, pxb: 124, vow: 'uuaa',
    m: 'G5 1.5,F5 .5,E5 1,D5 1,C5 1,D5 1,E5 1,C5 1,D5 .5,E5 .5,F5 .5,D5 .5,E5 1.5,D5 .5,C5 1,B4 1,C5 2,- 2,G5 1.5,F5 .5,E5 1,D5 1,C5 1,D5 1,E5 1,C5 1,D5 .5,E5 .5,F5 .5,D5 .5,E5 1.5,D5 .5,C5 1,B4 1,C5 4' },
  { name: 'We Wish You a Merry Christmas', bpm: 120, bar: 3, pxb: 128, vow: 'aaiiuu',
    m: '- 2,G4 1,C5 1,C5 .5,D5 .5,C5 .5,B4 .5,A4 1,A4 1,A4 1,D5 1,D5 .5,E5 .5,D5 .5,C5 .5,B4 1,G4 1,G4 1,E5 1,E5 .5,F5 .5,E5 .5,D5 .5,C5 1,A4 1,G4 .5,G4 .5,A4 1,D5 1,B4 1,C5 3' },
  { name: 'Joy to the World', bpm: 96, bar: 4, pxb: 136, vow: 'aiua',
    m: 'C6 1,B5 .75,A5 .25,G5 1.5,F5 .5,E5 1,D5 1,C5 2,- 1,G5 1,A5 1.5,A5 .5,B5 1.5,B5 .5,C6 3,- 1,C6 .5,C6 .5,B5 .5,A5 .5,G5 .5,G5 .75,F5 .25,E5 1,C6 .5,C6 .5,B5 .5,A5 .5,G5 .5,G5 .75,F5 .25,E5 1,- 1,C6 1,B5 .75,A5 .25,G5 1.5,F5 .5,E5 1,D5 1,C5 4' },
];
// parse a melody into notes and pick a chord for every bar (the one whose tones the melody leans on most)
for (const [ci, c] of CAROLS.entries()) {
  c.notes = []; let t = 0;
  for (const tok of c.m.split(',')) {
    const [nm, d] = tok.trim().split(' ');
    const dur = parseFloat(d);
    if (nm !== '-') c.notes.push({ t, d: dur, deg: DEG[nm] });
    t += dur;
  }
  c.len = t;
  const bars = Math.ceil(t / c.bar);
  c.chords = [];
  for (let b = 0; b < bars; b++) {
    let best = 'C', bs = -1;
    for (const [nm, tones] of Object.entries(CHORDS)) {
      let sc = nm === 'C' ? 0.3 : nm === 'G' ? 0.2 : nm === 'F' ? 0.1 : 0;
      for (const n of c.notes) {
        const o = Math.min(n.t + n.d, (b + 1) * c.bar) - Math.max(n.t, b * c.bar);
        if (o > 0 && tones.includes(((degSemi(n.deg) % 12) + 12) % 12)) sc += o * (n.t === b * c.bar ? 1.5 : 1);
      }
      if (sc > bs) { bs = sc; best = nm; }
    }
    c.chords.push(best);
  }
  c.chords[bars - 1] = 'C';
  c.notes.forEach((n, i) => {
    n.v = c.vow ? c.vow[Math.floor(n.t / c.bar) % c.vow.length] : '';
    n.gold = ci >= 1 && n.d >= 2;
    n.i = i;
  });
}
function degSemi(d) {
  const lo = Math.floor(d), f = d - lo;
  const s = (k) => { const q = k - 3, o = Math.floor(q / 7); return 12 * o + STEPS[((q % 7) + 7) % 7]; };
  return s(lo) + (s(lo + 1) - s(lo)) * f;
}
const degY = (d) => SKY_B - d * ROW_H;
const hz = (semi) => 523.25 * Math.pow(2, semi / 12);

// ── the choir's voices: sawtooth through three formant filters, with vibrato ─────────
let VO = null;
function voices() {
  if (VO) return VO;
  const A = K.audioOut && K.audioOut();
  if (!A) return null;
  const c = A.ctx;
  const bus = c.createGain(); bus.gain.value = 0.9; bus.connect(A.out);
  const list = SINGERS.map((sg, i) => {
    const out = c.createGain(); out.gain.value = 0;
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = sg.pan; out.connect(p); p.connect(bus); } else out.connect(bus);
    const pre = c.createGain(); pre.gain.value = 0.55;
    const o1 = c.createOscillator(), o2 = c.createOscillator();
    o1.type = o2.type = 'sawtooth'; o2.detune.value = 6;
    const lfo = c.createOscillator(), lg = c.createGain();
    lfo.frequency.value = 5 + i * 0.35; lg.gain.value = 0;
    lfo.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency);
    o1.connect(pre); o2.connect(pre);
    const fil = [0, 1, 2].map((k) => {
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = [5, 8, 11][k];
      const g = c.createGain(); g.gain.value = [2.4, 1.3, 0.55][k];
      pre.connect(f); f.connect(g); g.connect(out);
      return f;
    });
    o1.start(); o2.start(); lfo.start();
    return { out, o1, o2, lg, fil, f: 0, lvl: 0, low: i >= 2 ? 0.82 : 1 };
  });
  VO = { A, c, bus, list, noise: null };
  const n = Math.floor(c.sampleRate * 0.25), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  VO.noise = buf;
  return VO;
}
function setVoice(i, f, vowel, level) {
  const V = VO; if (!V) return;
  const v = V.list[i], t = V.c.currentTime;
  if (f > 0) { v.o1.frequency.setTargetAtTime(f, t, 0.025); v.o2.frequency.setTargetAtTime(f, t, 0.025); v.lg.gain.setTargetAtTime(f * 0.011, t, 0.2); }
  const k = Math.max(0, Math.min(3.999, vowel * 4)), a = Math.floor(k), fr = k - a;
  for (let j = 0; j < 3; j++) v.fil[j].frequency.setTargetAtTime((FORM[a][j] + (FORM[a + 1][j] - FORM[a][j]) * fr) * v.low, t, 0.04);
  v.out.gain.setTargetAtTime(level, t, level > v.lvl ? 0.04 : 0.09);
  v.lvl = level;
}
function blip(f, when, dur, type, vol) {
  const V = VO; if (!V || K.muted) return;
  const c = V.c, t = c.currentTime + Math.max(0, when);
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(V.bus); o.start(t); o.stop(t + dur + 0.05);
}
function bells(when, vol) {
  const V = VO; if (!V || K.muted) return;
  const c = V.c, t = c.currentTime + Math.max(0, when);
  const s = c.createBufferSource(); s.buffer = V.noise;
  const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6000;
  const g = c.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(V.bus); s.start(t);
}

K.game({
  title: 'Snowman Choir',
  icon: '☃️',
  how: 'Hold anywhere and slide up and down to sing; slide sideways to change the vowel. Sing the carol notes as they cross the line and the whole choir joins in!',
  view: 'portrait',
  scoreIcon: '🎵',
  music: 'none',
  snow: 40,
  winIcon: '👏',
  winText: 'Standing ovation!',
  loseIcon: '🌙',
  loseText: 'The audience went home to bed',

  init(s) {
    s.ci = 0; s.choir = 1; s.run = 0; s.cheer = 100; s.trail = []; s.fx = [];
    s.sing = false; s.px = 270; s.py = degY(5); s.deg = 5; s.vowel = 0.5; s.kb = 5;
    s.jump = [0, 0, 0, 0]; s.wince = [0, 0, 0, 0]; s.mouth = [0, 0, 0, 0]; s.join = [0, 0, 0, 0];
    s.shown = 0; s.hintT = 0; s.good = 0;
    startCarol(s, 0);
    if (!K.playing) { s.beat = 3.2; s.sing = true; s.choir = 4; s.py = degY(5); for (let i = 0; i < 40; i++) s.trail.push({ x: NOWX - i * 6, y: degY(5) + Math.sin(i * 0.3) * 6, on: true }); }
  },
  tap(s, x, y) { s.sing = true; s.px = x; s.py = y; voices(); },
  drag(s, x, y) { s.px = x; s.py = y; },
  release(s) { s.sing = false; },
  key(s, k) {
    if (k === 'up') s.kb = Math.min(10, s.kb + 1);
    if (k === 'down') s.kb = Math.max(0, s.kb - 1);
    if (k === 'left') s.vowel = Math.max(0, s.vowel - 0.38);
    if (k === 'right') s.vowel = Math.min(1, s.vowel + 0.38);
    voices();
  },

  update(s, dt) {
    const c = CAROLS[s.ci], bsec = 60 / c.bpm;
    const prev = s.beat;
    s.beat += dt / bsec;
    // what you're singing: the finger's height is the pitch (with a soft pull to the nearest note), its side the vowel
    const keyb = K.key('space');
    const singing = (s.sing && K.ptr.down) || keyb;
    if (keyb && !(s.sing && K.ptr.down)) { s.py = K.lerp(s.py, degY(s.kb), 1 - Math.pow(0.0001, dt)); }
    else if (s.sing) s.vowel = K.clamp((s.px - 30) / (K.W - 60), 0, 1);
    const raw = K.clamp((SKY_B - s.py) / ROW_H, -0.4, 10.4);
    const near = Math.round(raw);
    s.deg = near + (raw - near) * 0.3;
    s.on = singing;
    // the choir: you lead, the others harmonise under you once they've joined
    if (voices()) {
      const ls = degSemi(K.clamp(s.deg, 0, 10));
      const bar = Math.max(0, Math.floor(s.beat / c.bar));
      const chord = CHORDS[c.chords[Math.min(bar, c.chords.length - 1)]];
      const alto = degSemi(K.clamp(s.deg, 0, 10) - 2);
      let tenor = ls - 8, bt = 99;
      for (let o = -2; o <= 1; o++) for (const tn of chord) { const cand = tn + 12 * o; if (cand < ls - 3 && Math.abs(cand - (ls - 8)) < bt) { bt = Math.abs(cand - (ls - 8)); tenor = cand; } }
      let bass = chord[0] - 24; if (bass > -17) bass -= 12;
      const lv = singing ? 0.34 : 0;
      setVoice(0, hz(ls), s.vowel, lv);
      setVoice(1, hz(alto), s.vowel, s.choir > 1 ? lv * 0.62 : 0);
      setVoice(2, hz(tenor), s.vowel, s.choir > 2 ? lv * 0.55 : 0);
      setVoice(3, hz(bass), s.vowel * 0.7, s.choir > 3 ? lv * 0.7 : 0);
      backing(s, c, prev, s.beat, bsec);
    }
    for (let i = 0; i < 4; i++) {
      const active = s.on && (i < s.choir);
      s.mouth[i] = K.lerp(s.mouth[i], active ? 1 : 0, Math.min(1, dt * 14));
      s.jump[i] = Math.max(0, s.jump[i] - dt * 2.5);
      s.wince[i] = Math.max(0, s.wince[i] - dt * 2);
      s.join[i] = Math.max(0, s.join[i] - dt);
    }
    // judge the notes as they cross the line
    for (const n of c.notes) {
      if (n.done) continue;
      // a little forgiveness at both ends of a note
      const lead = 0.15 / bsec, tail = Math.min(0.12 / bsec, n.d * 0.3);
      if (s.beat >= n.t - lead && s.beat < n.t + n.d + tail) {
        if (singing && Math.abs(s.deg - n.deg) < 0.55) {
          n.hit = (n.hit || 0) + dt;
          if (VOWELS[n.v] && vowelOf(s.vowel) === n.v) n.vhit = (n.vhit || 0) + dt;
          if (Math.random() < dt * 30) K.burst(NOWX, degY(n.deg), { n: 1, color: [n.gold ? '#ffd23f' : '#ffffff', '#bfe6ff'], speed: 120, angle: Math.PI, spread: 0.7, gravity: 0, size: 5, shape: 'star', life: 0.5 });
        }
      } else if (s.beat >= n.t + n.d + tail) judge(s, c, n, bsec);
    }
    // your sung line drifts left with the music
    const dx = (s.beat - prev) * c.pxb;
    for (const p of s.trail) p.x -= dx;
    s.trail.push({ x: NOWX, y: degY(s.deg), on: singing, g: false });
    while (s.trail.length && s.trail[0].x < K.left - 10) s.trail.shift();
    if (s.trail.length > 260) s.trail.shift();
    for (const f of s.fx) f.t += dt;
    s.fx = s.fx.filter((f) => f.t < 1);
    s.hintT += dt;
    if (s.beat > c.len + 3) {
      if (s.ci + 1 >= CAROLS.length) { s.beat = -999; K.confetti(160); K.win(); return; }
      s.ci++;
      startCarol(s, s.ci);
      K.levelUp(CAROLS[s.ci].name + (s.ci === 2 ? ' · sing the colours!' : ''));
      K.confetti(50);
    }
  },

  draw(s) {
    const c = CAROLS[s.ci];
    if (VO && !K.playing) for (let i = 0; i < 4; i++) if (VO.list[i].lvl > 0) setVoice(i, 0, 0.5, 0);
    K.backdrop('aurora');
    // the song sheet: one faint line per note of the scale
    for (let d = 0; d < ROWS; d++) {
      const y = degY(d), cRow = NAMES[d] === 'C';
      K.line(K.left, y, K.right, y, cRow ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.07)', cRow ? 2 : 1);
    }
    for (let d = 0; d < ROWS; d++) K.text(NAMES[d], 16, degY(d), { size: 13, color: 'rgba(255,255,255,.35)', shadow: false });
    // the "now" line where you sing
    K.ctx.save(); K.ctx.globalAlpha = 0.5; K.line(NOWX, SKY_T - 34, NOWX, SKY_B + 30, '#bfe6ff', 3); K.ctx.restore();
    K.glow(NOWX, (SKY_T + SKY_B) / 2, 120, 'rgba(120,200,255,.18)');
    // notes
    const vowels = !!c.vow;
    for (const n of c.notes) {
      const x0 = NOWX + (n.t - s.beat) * c.pxb, w = Math.max(16, n.d * c.pxb - 8), y = degY(n.deg);
      if (x0 > K.right + 20 || x0 + w < K.left - 20) continue;
      const col = vowels ? VOWELS[n.v].col : n.gold ? '#ffd23f' : '#f3f6ff';
      const a = n.done ? (n.ok ? 0.9 : 0.22) : 0.92;
      K.ctx.save(); K.ctx.globalAlpha = a;
      if (n.gold && !n.done) K.glow(x0 + w / 2, y, w * 0.7, 'rgba(255,210,80,.35)');
      K.rr(x0, y - 13, w, 26, 13, n.done && !n.ok ? 'rgba(160,170,200,.5)' : col, 'rgba(0,0,0,.25)', 2);
      K.rr(x0 + 4, y - 9, w - 8, 7, 4, 'rgba(255,255,255,.35)');
      if (n.ok) K.glow(x0 + w / 2, y, 40, 'rgba(255,255,255,.4)');
      K.ctx.restore();
      if (vowels && x0 > NOWX - 20 && !n.done) K.text(VOWELS[n.v].name, x0 + Math.min(w / 2, 26), y + 1, { size: 15, color: '#2a1a40', shadow: false, weight: 900 });
      else if (n.gold && !n.done) K.star(x0 + 13, y, 9, 5, '#fff7d0', K.time * 2);
    }
    // the line you sang
    const ctx = K.ctx;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const pass of [[14, 'rgba(140,210,255,.22)'], [5, '#e8f7ff']]) {
      ctx.beginPath(); let pen = false;
      for (const p of s.trail) { if (p.on) { if (!pen) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); pen = true; } else pen = false; }
      ctx.lineWidth = pass[0]; ctx.strokeStyle = pass[1]; ctx.stroke();
    }
    ctx.restore();
    // your voice: a little comet on the line
    const cy = degY(s.deg);
    if (s.on) {
      K.glow(NOWX, cy, 60, 'rgba(180,230,255,.8)');
      K.star(NOWX, cy, 15 + Math.sin(K.time * 20) * 2, 5, '#ffffff', K.time * 3);
      K.text(NAMES[K.clamp(Math.round(s.deg), 0, 10)], NOWX + 30, cy - 24, { size: 16, color: '#dff4ff', shadow: false });
    } else K.circle(NOWX, cy, 8, 'rgba(255,255,255,.35)');
    for (const f of s.fx) K.text(f.txt, NOWX + 110, f.y - f.t * 50, { size: 28, color: f.col, alpha: 1 - f.t, stroke: 'rgba(0,0,0,.4)', strokeWidth: 5, shadow: false });
    // count-in
    if (s.beat < 0 && s.beat > -4) { const k = 1 - ((-s.beat) % 1); K.text(s.beat < -1 ? String(Math.ceil(-s.beat - 1)) : 'Sing!', K.W / 2 + 50, 300, { size: 64 + k * 16, color: '#fff3c4', stroke: 'rgba(0,0,0,.35)', strokeWidth: 6, alpha: 0.4 + 0.6 * k }); }
    drawTop(s, c);
    drawVowelStrip(s, vowels);
    drawStage(s);
    if (K.playing && s.good < 2 && s.hintT > 1 && !s.on) {
      const n = c.notes.find((q) => !q.done) || c.notes[0];
      const hy = degY(n.deg);
      K.text('Hold here to sing', NOWX + 110, hy - 46, { size: 22, color: '#fff', alpha: 0.7 + 0.3 * Math.sin(K.time * 5) });
      K.emoji('👆', NOWX + 24, hy + 34 + Math.sin(K.time * 6) * 6, 44);
    }
  },
});

function vowelOf(v) { return v < 0.34 ? 'u' : v < 0.67 ? 'a' : 'i'; }
function startCarol(s, ci) {
  s.ci = ci; s.beat = -4.5; s.evBar = -1; s.evNote = 0; s.evBeat = -5;
  for (const n of CAROLS[ci].notes) { n.done = false; n.ok = false; n.hit = 0; n.vhit = 0; }
}
// carol backing on a music box: chord pad and bass each bar, sleigh bells on the off-beats, the tune softly underneath
function backing(s, c, b0, b1, bsec) {
  if (b1 < -4) return;
  const ahead = 0.12 / bsec;
  while (s.evBeat + 1 <= b1 + ahead) {
    s.evBeat++;
    const bt = s.evBeat, when = (bt - b1) * bsec;
    if (bt < 0) { if (bt >= -4) blip(bt === -1 ? 1568 : 1046, when, 0.12, 'sine', 0.12); continue; }
    if (bt >= c.len) continue;
    const inBar = ((bt % c.bar) + c.bar) % c.bar, bar = Math.floor(bt / c.bar);
    const ch = CHORDS[c.chords[Math.min(bar, c.chords.length - 1)]];
    if (inBar === 0) {
      for (const tn of ch) blip(hz(tn - 12), when, bsec * c.bar * 0.95, 'triangle', 0.05);
      blip(hz(ch[0] - 24), when, bsec * 1.6, 'triangle', 0.2);
    } else if (c.bar === 4 && inBar === 2) blip(hz(ch[2] - 24 - (ch[2] > 5 ? 12 : 0)), when, bsec * 1.4, 'triangle', 0.14);
    if (inBar !== 0) bells(when, 0.16);
  }
  for (; s.evNote < c.notes.length && c.notes[s.evNote].t <= b1 + ahead; s.evNote++) {
    const n = c.notes[s.evNote];
    if (n.t < b0 - 0.5) continue;
    const f = hz(degSemi(n.deg));
    const soft = s.on && Math.abs(s.deg - n.deg) < 0.5;
    blip(f * 2, (n.t - b1) * bsec, Math.min(0.9, n.d * bsec), 'sine', soft ? 0.03 : 0.08);
  }
}
function judge(s, c, n, bsec) {
  n.done = true;
  const durS = n.d * bsec;
  const frac = durS < 0.3 ? ((n.hit || 0) > 0.06 ? 1 : 0) : Math.min(1, (n.hit || 0) / (durS * 0.92));
  const y = degY(n.deg);
  if (frac >= 0.42) {
    n.ok = true; s.good++;
    const perfect = frac >= 0.8;
    const vow = VOWELS[n.v] && (n.vhit || 0) >= (n.hit || 0) * 0.5;
    K.combo++; s.run++;
    let pts = 10 * s.choir * (perfect ? 2 : 1) * (vow ? 2 : 1);
    if (n.gold && perfect) { pts += 50; K.confetti(40); K.flash('#fff4c0', 0.25); for (let i = 0; i < 4; i++) s.jump[i] = 1; K.shake(6); }
    K.addScore(pts);
    K.burst(NOWX, y, { n: perfect ? 16 : 8, color: vow ? [VOWELS[n.v].col, '#fff'] : ['#ffffff', '#bfe6ff', '#ffe08a'], speed: perfect ? 240 : 150, shape: 'star', gravity: 120, size: 6 });
    if (perfect) K.shake(2);
    s.fx = s.fx.filter((f) => f.t > 0.35);
    s.fx.push({ txt: (n.gold && perfect ? 'Snow shower!' : vow ? 'Right vowel!' : perfect ? 'Perfect!' : 'Sweet!') + ' +' + pts, y: y - 40, t: 0, col: vow ? VOWELS[n.v].col : perfect ? '#fff3a6' : '#ffffff' });
    s.cheer = Math.min(100, s.cheer + 3);
    s.jump[0] = Math.max(s.jump[0], perfect ? 0.8 : 0.4);
    if (s.run >= 4 && s.choir < 4) {
      s.join[s.choir] = 1; s.jump[s.choir] = 1;
      K.banner(SINGERS[s.choir].name + ' joins in!', 'x' + (s.choir + 1) + ' points');
      s.choir++; s.run = 0;
      K.sfx('sparkle');
      K.burst(SINGERS[s.choir - 1].x, 720, { n: 24, color: ['#fff', '#ffe08a', '#bfe6ff'], speed: 260, shape: 'star' });
    }
  } else {
    K.combo = 0; s.run = 0;
    if (s.choir > 1) { s.choir--; s.wince[s.choir] = 1; }
    s.wince[0] = 1;
    s.cheer -= s.ci === 0 ? 7 : durS < 0.4 ? 6 : 10;
    s.fx.push({ txt: 'Missed', y: y - 30, t: 0, col: '#a9b8d8' });
    K.shake(5);
    if (VO && !K.muted) blip(98, 0, 0.18, 'sine', 0.12);
    if (s.cheer <= 0) { s.cheer = 0; K.over(); }
  }
}

// ── drawing ───────────────────────────────────────────
function drawTop(s, c) {
  K.text(c.name, K.W / 2, 92, { size: 24, color: '#fff2c8', stroke: 'rgba(0,0,0,.35)', strokeWidth: 5 });
  const prog = K.clamp(s.beat / c.len, 0, 1);
  K.rr(150, 112, 240, 6, 3, 'rgba(255,255,255,.15)');
  K.rr(150, 112, Math.max(6, 240 * prog), 6, 3, '#bfe6ff');
  K.text((s.ci + 1) + ' / ' + CAROLS.length, 404, 115, { size: 13, color: 'rgba(255,255,255,.55)', align: 'left', shadow: false });
  // the audience's cheer
  const x = K.W - 150, y = 138;
  K.text('Cheer', x - 10, y + 7, { size: 14, color: 'rgba(255,255,255,.7)', align: 'right', shadow: false });
  K.rr(x, y, 130, 14, 7, 'rgba(0,0,0,.35)');
  const col = s.cheer > 50 ? '#7dffb2' : s.cheer > 25 ? '#ffd23f' : '#ff6b6b';
  if (s.cheer > 0) K.rr(x, y, Math.max(14, 1.3 * s.cheer), 14, 7, col);
  if (s.choir > 1) K.text('Choir x' + s.choir, 22, 138 + 7, { size: 16, color: '#ffe08a', align: 'left', shadow: false });
}
function drawVowelStrip(s, on) {
  const y = 640;
  const a = on ? 1 : 0.45;
  K.ctx.save(); K.ctx.globalAlpha = a;
  K.rr(30, y - 18, K.W - 60, 36, 18, 'rgba(10,20,45,.55)', 'rgba(255,255,255,.15)', 2);
  for (const k of ['u', 'a', 'i']) {
    const v = VOWELS[k], x = 30 + v.at * (K.W - 60);
    const cur = vowelOf(s.vowel) === k;
    K.text(v.name, x, y + 1, { size: cur ? 22 : 17, color: cur ? v.col : 'rgba(255,255,255,.55)', shadow: false, weight: 900 });
  }
  const mx = 30 + s.vowel * (K.W - 60);
  K.circle(mx, y + 22, 5, '#fff');
  K.ctx.restore();
}
function drawStage(s) {
  K.ground(860, '#e7f1ff');
  K.ctx.save(); K.ctx.globalAlpha = 0.5;
  for (let i = 0; i < 7; i++) K.glow(40 + i * 77, 920, 70, 'rgba(255,220,150,.35)');
  K.ctx.restore();
  for (let i = 3; i >= 0; i--) drawSnowman(s, i);
}
function drawSnowman(s, i) {
  const sg = SINGERS[i], active = i < s.choir, ctx = K.ctx;
  const bob = (s.on && active ? Math.sin(K.time * 6 + i) * 3 : Math.sin(K.time * 1.5 + i) * 1.5) - s.jump[i] * 26 * Math.sin(s.jump[i] * Math.PI);
  const sway = (s.on && active ? Math.sin(K.time * 3 + i * 0.7) * 0.05 : 0) + (s.wince[i] ? Math.sin(K.time * 40) * 0.06 * s.wince[i] : 0);
  ctx.save(); ctx.translate(sg.x, 878 + bob); ctx.rotate(sway); ctx.scale(sg.sc, sg.sc);
  ctx.globalAlpha = active ? 1 : 0.8;
  ctx.save(); ctx.globalAlpha *= 0.25; ctx.beginPath(); ctx.ellipse(0, 6 - bob / sg.sc, 60, 12, 0, 0, 7); ctx.fillStyle = '#5a7aa8'; ctx.fill(); ctx.restore();
  const ball = (y, r) => { K.circle(0, y, r, K.grad(-r, y - r, r, y + r, ['#ffffff', '#e4eefc', '#b9cbe6'])); K.circle(0, y, r, null, 'rgba(120,150,200,.4)', 2); };
  ball(-44, 50); ball(-118, 38); ball(-178, 30);
  // scarf
  K.rr(-34, -152, 68, 14, 7, sg.scarf); K.rr(10, -150, 14, 40, 6, sg.scarf);
  for (let k = 0; k < 3; k++) K.circle(0, -128 + k * 22 + (k ? 0 : 6), 4.5, '#2b2b36');
  // face
  const hy = -178, open = s.mouth[i];
  const happy = s.on && active;
  if (happy) { ctx.strokeStyle = '#2b2b36'; ctx.lineWidth = 3; for (const ex of [-11, 11]) { ctx.beginPath(); ctx.arc(ex, hy - 6, 5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); } }
  else { K.circle(-11, hy - 7, 4, '#2b2b36'); K.circle(11, hy - 7, 4, '#2b2b36'); }
  ctx.beginPath(); ctx.moveTo(-2, hy); ctx.lineTo(22, hy + 4); ctx.lineTo(-2, hy + 7); ctx.closePath(); ctx.fillStyle = '#ff8a2a'; ctx.fill();
  const v = s.vowel;
  const mw = (v < 0.34 ? 5 : v < 0.67 ? 9 : 13) * (0.4 + 0.6 * open) + 3, mh = (v < 0.34 ? 7 : v < 0.67 ? 11 : 4) * open + 1.5;
  if (open > 0.05) { ctx.beginPath(); ctx.ellipse(0, hy + 16, mw, mh, 0, 0, 7); ctx.fillStyle = '#3a2230'; ctx.fill(); if (mh > 5) { ctx.beginPath(); ctx.ellipse(0, hy + 16 + mh * 0.45, mw * 0.6, mh * 0.35, 0, 0, 7); ctx.fillStyle = '#e05a6a'; ctx.fill(); } }
  else for (let k = -2; k <= 2; k++) K.circle(k * 5, hy + 15 + Math.abs(k) * -1.2, 2, '#2b2b36');
  if (s.on && active) K.circle(-20, hy + 6, 5, 'rgba(255,120,140,.35)'), K.circle(20, hy + 6, 5, 'rgba(255,120,140,.35)');
  // hats
  if (sg.hat === 'top' || sg.hat === 'tall') {
    const th = sg.hat === 'tall' ? 52 : 40;
    K.rr(-34, hy - 32, 68, 10, 5, '#22222c'); K.rr(-22, hy - 30 - th, 44, th, 5, '#2b2b36'); K.rr(-22, hy - 44, 44, 9, 0, sg.hat === 'tall' ? '#ffd23f' : '#c92f3d');
    if (sg.hat === 'top') K.emoji('🌿', 16, hy - 46, 20, 0.4);
  } else if (sg.hat === 'muffs') {
    ctx.beginPath(); ctx.arc(0, hy - 4, 31, Math.PI * 1.05, Math.PI * 1.95); ctx.strokeStyle = '#3bb36b'; ctx.lineWidth = 5; ctx.stroke();
    K.circle(-30, hy - 2, 11, '#ff8fc4'); K.circle(30, hy - 2, 11, '#ff8fc4');
  } else {
    ctx.beginPath(); ctx.moveTo(-29, hy - 14); ctx.quadraticCurveTo(0, hy - 64, 29, hy - 14); ctx.closePath(); ctx.fillStyle = '#4a8ae8'; ctx.fill();
    K.rr(-31, hy - 20, 62, 11, 5, '#ffffff'); K.circle(0, hy - 50, 9, '#ffffff');
  }
  if (sg.hat === 'tall') { ctx.beginPath(); ctx.moveTo(0, -150); ctx.lineTo(-14, -158); ctx.lineTo(-14, -142); ctx.closePath(); ctx.moveTo(0, -150); ctx.lineTo(14, -158); ctx.lineTo(14, -142); ctx.closePath(); ctx.fillStyle = '#2b2b36'; ctx.fill(); }
  // stick arms: raised while singing
  const up = s.on && active ? 1 : 0;
  ctx.strokeStyle = '#6b4226'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(side * 30, -120); ctx.lineTo(side * 66, -120 - 30 * up - (1 - up) * -14 + Math.sin(K.time * 6 + side) * 6 * up); ctx.stroke(); }
  ctx.restore();
  if (s.on && active) for (let k = 0; k < 2; k++) {
    const t = (K.time * 0.9 + k * 0.5 + i * 0.27) % 1;
    K.text(k ? '♪' : '♫', sg.x + 26 + t * 30, 690 - t * 70 + bob, { size: 24, color: '#fff', alpha: 1 - t, shadow: false });
  }
  if (!active && K.playing) K.text('needs ' + (4 - s.run) + ' more', sg.x, 900, { size: 14, color: 'rgba(40,60,100,.65)', shadow: false, alpha: i === s.choir ? 1 : 0 });
  if (s.join[i] > 0) K.glow(sg.x, 760, 120, 'rgba(255,240,180,.8)', s.join[i]);
  K.text(sg.name, sg.x, 940, { size: 15, color: active ? '#355' : 'rgba(40,60,100,.45)', shadow: false });
}

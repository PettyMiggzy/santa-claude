/* Elf Kit: the little game engine every Santa's Workshop toy runs on. One global, K.
   A toy calls K.game({...}) once. The kit owns the canvas, scaling, input, title / game over screens,
   HUD, sound, music, particles and juice; the toy only writes its own gameplay. No network, no storage. */
(function () {
  'use strict';
  var VIEWS = { portrait: [540, 960], landscape: [960, 540], square: [720, 720] };
  var cv = document.createElement('canvas');
  var ctx = cv.getContext('2d');
  var ui = document.createElement('div');
  ui.id = 'k-ui';
  var hud = document.createElement('div');
  hud.id = 'k-hud';
  var css =
    'html,body{margin:0;height:100%;overflow:hidden;background:#0b1026;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}' +
    'canvas{position:fixed;inset:0;width:100vw;height:100vh;display:block}' +
    '#k-ui,#k-hud{position:fixed;inset:0;pointer-events:none;font-family:ui-rounded,"SF Pro Rounded","Nunito","Segoe UI",system-ui,sans-serif;color:#fff7ea}' +
    '#k-hud{display:flex;justify-content:space-between;align-items:flex-start;padding:max(10px,env(safe-area-inset-top)) 12px 0;gap:8px}' +
    '.k-chip{background:rgba(8,10,30,.45);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);border:1px solid rgba(255,255,255,.16);border-radius:999px;padding:6px 14px;font-weight:800;font-size:18px;min-width:44px;text-align:center;white-space:nowrap;transition:transform .12s}' +
    '.k-chip.bump{transform:scale(1.25)}' +
    '.k-mid{display:flex;gap:8px}.k-r{display:flex;gap:8px;pointer-events:auto}' +
    '.k-btn-s{pointer-events:auto;cursor:pointer;border:1px solid rgba(255,255,255,.2);background:rgba(8,10,30,.45);color:#fff;border-radius:999px;width:40px;height:40px;font-size:18px;display:grid;place-items:center;padding:0}' +
    '.k-screen{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;pointer-events:auto;background:radial-gradient(ellipse at center,rgba(5,8,25,.35),rgba(5,8,25,.78));animation:kfade .35s ease}' +
    '.k-icon{font-size:84px;line-height:1;filter:drop-shadow(0 8px 18px rgba(0,0,0,.45));animation:kbob 2.4s ease-in-out infinite}' +
    '.k-title{margin:14px 0 6px;font-size:clamp(32px,8vw,56px);font-weight:900;letter-spacing:-.01em;line-height:1.05;color:#ffe6a8;text-shadow:0 3px 0 #b5522c,0 8px 22px rgba(0,0,0,.55)}' +
    '.k-how{max-width:440px;margin:6px 0 0;font-size:17px;line-height:1.45;opacity:.92}' +
    '.k-big{font-size:clamp(44px,12vw,76px);font-weight:900;color:#fff;margin:4px 0;text-shadow:0 6px 20px rgba(0,0,0,.5)}' +
    '.k-sub{font-size:16px;opacity:.85;margin:2px 0}' +
    '.k-go{margin-top:22px;border:0;cursor:pointer;font:900 22px ui-rounded,"Nunito",system-ui,sans-serif;color:#3a1600;background:linear-gradient(#ffe08a,#ffb53d);padding:16px 40px;border-radius:999px;box-shadow:0 6px 0 #b8621b,0 14px 30px rgba(0,0,0,.4);animation:kpulse 1.6s ease-in-out infinite;min-height:56px}' +
    '.k-go:active{transform:translateY(4px);box-shadow:0 2px 0 #b8621b}' +
    // short frames (a phone held sideways): everything on the start and end screens has to fit above the fold
    '@media (max-height:380px){.k-icon{font-size:34px;line-height:1}.k-title{margin:4px 0 2px;font-size:28px}.k-how{font-size:15px;line-height:1.3;max-width:640px;margin:2px 0 0}.k-go{margin-top:10px;padding:8px 30px;min-height:46px;font-size:19px}}' +
    '.k-new{display:inline-block;margin-top:6px;padding:4px 12px;border-radius:999px;background:#ff4d6d;font-weight:900;font-size:14px;animation:kpulse 1s infinite}' +
    '.k-banner{position:absolute;left:0;right:0;top:38%;text-align:center;font-weight:900;font-size:clamp(30px,8vw,54px);color:#fff;text-shadow:0 4px 0 rgba(0,0,0,.35),0 10px 30px rgba(0,0,0,.5);-webkit-text-stroke:2px rgba(40,10,30,.55);paint-order:stroke fill;animation:kban 1.6s ease forwards;pointer-events:none}' +
    '.k-banner small{display:block;font-size:.42em;font-weight:700;opacity:.9;margin-top:4px}' +
    '@keyframes kfade{from{opacity:0}to{opacity:1}}@keyframes kbob{50%{transform:translateY(-10px) rotate(-4deg)}}' +
    '@keyframes kpulse{50%{transform:scale(1.06)}}@keyframes kban{0%{opacity:0;transform:scale(.6)}15%{opacity:1;transform:scale(1.08)}25%{transform:scale(1)}80%{opacity:1}100%{opacity:0;transform:translateY(-30px)}}';
  var st = document.createElement('style');
  st.textContent = css;

  // ── helpers ──────────────────────────────────────────
  var M = Math;
  function rand(a, b) { if (b === undefined) { b = a; a = 0; } return a + M.random() * (b - a); }
  function randi(a, b) { return M.floor(rand(a, b + 1)); }
  function pick(a) { return a[M.floor(M.random() * a.length)]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function dist(a, b, c, d) { if (typeof a === 'object') { d = b.y; c = b.x; b = a.y; a = a.x; } return M.hypot(c - a, d - b); }
  function hit(a, b) { return dist(a.x, a.y, b.x, b.y) < (a.r || 0) + (b.r || 0); }
  function rectHit(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
  function chance(p) { return M.random() < p; }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = M.floor(M.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  var ease = {
    linear: function (t) { return t; },
    in: function (t) { return t * t; },
    out: function (t) { return 1 - (1 - t) * (1 - t); },
    inOut: function (t) { return t < 0.5 ? 2 * t * t : 1 - M.pow(-2 * t + 2, 2) / 2; },
    back: function (t) { var c = 1.70158; return 1 + (c + 1) * M.pow(t - 1, 3) + c * M.pow(t - 1, 2); },
    elastic: function (t) { return t === 0 || t === 1 ? t : M.pow(2, -10 * t) * M.sin((t * 10 - 0.75) * (2 * M.PI / 3)) + 1; },
    bounce: function (t) { var n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; },
  };

  // ── audio: everything synthesized ────────────────────
  var ac = null, master = null, musicGain = null, muted = false;
  function audio() {
    if (ac) return ac;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
      musicGain = ac.createGain(); musicGain.gain.value = 0.22; musicGain.connect(master);
    } catch (e) { ac = null; }
    return ac;
  }
  function tone(f, dur, type, vol, slide, when, dest) {
    if (!ac || muted) return;
    var t = ac.currentTime + (when || 0);
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(M.max(20, slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, hp, when) {
    if (!ac || muted) return;
    var t = ac.currentTime + (when || 0);
    var n = M.floor(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (M.random() * 2 - 1) * (1 - i / n);
    var s = ac.createBufferSource(); s.buffer = b;
    var f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 800;
    var g = ac.createGain(); g.gain.value = vol || 0.25;
    s.connect(f); f.connect(g); g.connect(master); s.start(t);
  }
  var SFX = {
    coin: function () { tone(988, 0.08, 'square', 0.15); tone(1319, 0.22, 'square', 0.15, 0, 0.07); },
    pop: function () { tone(520, 0.09, 'sine', 0.3, 1100); },
    jump: function () { tone(300, 0.18, 'square', 0.12, 720); },
    hit: function () { noise(0.22, 0.35, 300); tone(160, 0.25, 'sawtooth', 0.18, 50); },
    lose: function () { tone(440, 0.18, 'triangle', 0.25); tone(330, 0.18, 'triangle', 0.25, 0, 0.18); tone(220, 0.45, 'triangle', 0.25, 110, 0.36); },
    win: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.22, 'square', 0.13, 0, i * 0.1); }); tone(1568, 0.5, 'triangle', 0.15, 0, 0.42); },
    power: function () { for (var i = 0; i < 6; i++) tone(400 + i * 140, 0.07, 'square', 0.1, 0, i * 0.045); },
    whoosh: function () { noise(0.3, 0.18, 1800); },
    bell: function () { tone(1760, 0.6, 'sine', 0.18); tone(2637, 0.4, 'sine', 0.08); tone(880, 0.8, 'sine', 0.08); },
    click: function () { tone(1200, 0.03, 'square', 0.08); },
    tick: function () { tone(1800, 0.025, 'square', 0.06); },
    combo: function (n) { tone(660 * M.pow(1.0595, M.min(24, n || 1) * 2), 0.12, 'square', 0.13); },
    boom: function () { noise(0.5, 0.45, 80); tone(90, 0.5, 'sine', 0.35, 30); },
    shoot: function () { tone(880, 0.1, 'square', 0.09, 220); },
    sparkle: function () { for (var i = 0; i < 5; i++) tone(1500 + M.random() * 1500, 0.12, 'sine', 0.06, 0, i * 0.05); },
  };
  function sfx(name, n) { audio(); if (SFX[name]) SFX[name](n); }

  // music: little public-domain carols on a music box, with a soft bass. note names -> freq
  function nf(n) { if (!n || n === '-') return 0; var m = /^([A-G])(#|b)?(\d)$/.exec(n); var k = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (m[3] - 4) * 12; return 440 * M.pow(2, k / 12); }
  var SONGS = {
    // Jingle Bells (J. Pierpont, 1857)
    jolly: { bpm: 168, wave: 'triangle', n: 'E5 E5 E5 - E5 E5 E5 - E5 G5 C5 D5 E5 - - - F5 F5 F5 F5 F5 E5 E5 E5 E5 D5 D5 E5 D5 - G5 - E5 E5 E5 - E5 E5 E5 - E5 G5 C5 D5 E5 - - - F5 F5 F5 F5 F5 E5 E5 E5 G5 G5 F5 D5 C5 - - -', b: 'C3 - G3 - C3 - G3 - C3 - G3 - C3 - G3 - F3 - C3 - C3 - G3 - D3 - G3 - G3 - B2 - C3 - G3 - C3 - G3 - C3 - G3 - C3 - G3 - F3 - C3 - C3 - G3 - G3 - G3 - C3 - C3 -' },
    // Deck the Halls (Welsh traditional)
    bright: { bpm: 150, wave: 'square', n: 'G5 - F5 E5 D5 - C5 - D5 - E5 - C5 - - - D5 E5 F5 D5 E5 - D5 C5 B4 - C5 - - - - - G5 - F5 E5 D5 - C5 - D5 - E5 - C5 - - - D5 E5 F5 D5 E5 - D5 C5 B4 - C5 - - - - -', b: 'C3 - - - G3 - - - C3 - - - A2 - - - F2 - - - C3 - G2 - G2 - C3 - G2 - C3 - C3 - - - G3 - - - C3 - - - A2 - - - F2 - - - C3 - G2 - G2 - C3 - G2 - C3 -' },
    // O Christmas Tree (German traditional)
    calm: { bpm: 96, wave: 'sine', n: 'C5 - F5 F5 F5 - G5 - A5 A5 A5 - - - A5 G5 A5 Bb5 E5 - G5 - F5 - - - - - C6 C6 A5 D6 - C6 C6 Bb5 - Bb5 - Bb5 G5 C6 - Bb5 Bb5 A5 - - - - -', b: 'F3 - - - C3 - - - F3 - - - - - - - F3 - - - C3 - - - F3 - - - - - - - F3 - - - Bb2 - - - F3 - - - C3 - - - F3 - - - - - - -' },
    // God Rest Ye Merry Gentlemen (English traditional): a spookier, minor groove
    mystery: { bpm: 132, wave: 'triangle', n: 'E5 - E5 - B5 - B5 - A5 - G5 - F#5 - E5 - D5 - E5 - F#5 - G5 - A5 - B5 - - - - - E5 - E5 - B5 - B5 - A5 - G5 - F#5 - E5 - D5 - E5 - F#5 - G5 - A5 - B5 - - - - -', b: 'E3 - B2 - E3 - B2 - C3 - G2 - D3 - A2 - B2 - - - D3 - - - E3 - B2 - E3 - - - E3 - B2 - E3 - B2 - C3 - G2 - D3 - A2 - B2 - - - D3 - - - E3 - B2 - E3 - - -' },
  };
  var musicOn = null, musicTimer = 0, musicStep = 0, musicNext = 0;
  function music(name) {
    musicOn = name && SONGS[name] ? name : null; musicStep = 0; musicNext = 0;
  }
  function musicTick() {
    if (!ac || !musicOn || muted || paused) return;
    var s = SONGS[musicOn], notes = s.n.split(' '), bass = s.b.split(' '), step = 60 / s.bpm / 2;
    if (!musicNext) musicNext = ac.currentTime + 0.05;
    while (musicNext < ac.currentTime + 0.25) {
      var when = musicNext - ac.currentTime;
      var f = nf(notes[musicStep % notes.length]), fb = nf(bass[musicStep % bass.length]);
      if (f) { tone(f, step * 1.8, s.wave, 0.5, 0, when, musicGain); tone(f * 2, step * 0.9, 'sine', 0.12, 0, when, musicGain); }
      if (fb) tone(fb, step * 1.6, 'triangle', 0.55, 0, when, musicGain);
      musicStep++; musicNext += step;
    }
  }

  // ── emoji sprites (cached, so hundreds per frame stay fast) ──
  var emojiCache = {};
  function emojiImg(ch, px) {
    var key = ch + '|' + px;
    var c = emojiCache[key];
    if (c) return c;
    c = document.createElement('canvas');
    var s = M.ceil(px * 1.35);
    c.width = c.height = s;
    var x = c.getContext('2d');
    x.font = px + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(ch, s / 2, s / 2 + px * 0.06);
    emojiCache[key] = c;
    return c;
  }

  // ── state ────────────────────────────────────────────
  var K = (window.K = {});
  var G = null; // the toy's config
  var S = null; // the current run's state
  var W = 540, H = 960, scale = 1, ox = 0, oy = 0, dpr = 1, sw = 0, sh = 0;
  var phase = 'title', paused = false, last = 0, slowT = 0, slowF = 1, stopT = 0;
  var parts = [], floats = [], tweens = [], timers = [], flashA = 0, flashC = '#fff', shakeA = 0;
  var keys = {}, keysHit = {}, ptr = { x: 0, y: 0, down: false, hit: false, up: false, sx: 0, sy: 0, st: 0, dx: 0, dy: 0 };
  var swipe = null, best = 0, newBest = false, ambient = [];
  var chips = {};

  function resize() {
    dpr = M.min(window.devicePixelRatio || 1, 2);
    sw = window.innerWidth; sh = window.innerHeight;
    cv.width = M.round(sw * dpr); cv.height = M.round(sh * dpr);
    scale = M.min(sw / W, sh / H);
    ox = (sw - W * scale) / 2; oy = (sh - H * scale) / 2;
    K.left = -ox / scale; K.top = -oy / scale; K.right = W + ox / scale; K.bottom = H + oy / scale;
  }
  function toView(cx, cy) { return { x: (cx - ox) / scale, y: (cy - oy) / scale }; }

  // ── input ────────────────────────────────────────────
  function onDown(e) {
    audio(); if (ac && ac.state === 'suspended') ac.resume();
    var p = toView(e.clientX, e.clientY);
    ptr.x = p.x; ptr.y = p.y; ptr.down = true; ptr.hit = true; ptr.sx = p.x; ptr.sy = p.y; ptr.st = K.time; ptr.dx = ptr.dy = 0;
    if (phase === 'play' && !paused) {
      if (G.tap) G.tap(S, p.x, p.y);
    }
  }
  function onMove(e) {
    var p = toView(e.clientX, e.clientY);
    ptr.dx += p.x - ptr.x; ptr.dy += p.y - ptr.y; ptr.x = p.x; ptr.y = p.y; ptr.moved = true;
    if (phase === 'play' && !paused && ptr.down && G.drag) G.drag(S, p.x, p.y);
  }
  function onUp(e) {
    if (!ptr.down) return;
    var p = toView(e.clientX, e.clientY);
    ptr.down = false; ptr.up = true;
    var dx = p.x - ptr.sx, dy = p.y - ptr.sy, d = M.hypot(dx, dy);
    if (d > 40 && K.time - ptr.st < 0.5) {
      swipe = M.abs(dx) > M.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      if (phase === 'play' && !paused && G.swipe) G.swipe(S, swipe);
    }
    if (phase === 'play' && !paused && G.release) G.release(S, p.x, p.y);
  }
  var KEYMAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down', A: 'left', D: 'right', W: 'up', S: 'down', ' ': 'space', Enter: 'enter', Escape: 'esc', p: 'p' };
  function onKey(e, down) {
    var k = KEYMAP[e.key] || e.key;
    if (['left', 'right', 'up', 'down', 'space'].indexOf(k) >= 0) e.preventDefault();
    if (down) {
      audio(); if (ac && ac.state === 'suspended') ac.resume();
      if (!keys[k]) keysHit[k] = true;
      if ((k === 'enter' || k === 'space') && (phase === 'title' || phase === 'over')) return start();
      if ((k === 'esc' || k === 'p') && phase === 'play') return pause(!paused);
      if (phase === 'play' && !paused && G.key) G.key(S, k);
    }
    keys[k] = down;
  }

  // ── juice ────────────────────────────────────────────
  function burst(x, y, o) {
    o = o || {};
    var n = M.min(o.n || 16, M.max(0, 600 - parts.length)); // a cap keeps big bursts from stalling phones
    for (var i = 0; i < n; i++) {
      var a = o.angle != null ? o.angle + rand(-(o.spread || 0.6), o.spread || 0.6) : rand(0, M.PI * 2);
      var sp = rand(0.35, 1) * (o.speed || 260);
      parts.push({ x: x, y: y, vx: M.cos(a) * sp, vy: M.sin(a) * sp, life: 0, max: rand(0.5, 1) * (o.life || 0.8), size: rand(0.6, 1.2) * (o.size || 7), color: Array.isArray(o.color) ? pick(o.color) : o.color || pick(['#ffd27a', '#ff6b6b', '#7dffb2', '#8fd3ff', '#ffffff']), g: o.gravity == null ? 500 : o.gravity, emoji: o.emoji ? (Array.isArray(o.emoji) ? pick(o.emoji) : o.emoji) : null, rot: rand(0, 6), vr: rand(-8, 8), shape: o.shape || 'circle' });
    }
  }
  function confetti(n) { n = M.min(n || 80, M.max(0, 600 - parts.length)); for (var i = 0; i < n; i++) parts.push({ x: rand(0, W), y: rand(-80, -10), vx: rand(-60, 60), vy: rand(80, 260), life: 0, max: rand(2, 3.5), size: rand(5, 10), color: pick(['#ff4d6d', '#ffd27a', '#7dffb2', '#8fd3ff', '#c99bff', '#fff']), g: 60, rot: rand(0, 6), vr: rand(-10, 10), shape: 'rect' }); }
  function float(text, x, y, color, size) { floats.push({ text: String(text), x: x, y: y, life: 0, color: color || '#fff', size: size || 30 }); }
  function shake(a) { shakeA = M.max(shakeA, a == null ? 10 : a); }
  function flash(c, a) { flashC = c || '#fff'; flashA = a == null ? 0.5 : a; }
  function slowmo(dur, f) { slowT = dur || 0.4; slowF = f || 0.3; }
  function hitstop(dur) { stopT = dur || 0.06; }
  function tween(obj, props, dur, ez, done) {
    var from = {}; for (var k in props) from[k] = obj[k];
    var tw = { obj: obj, from: from, to: props, dur: dur || 0.3, t: 0, ease: typeof ez === 'function' ? ez : ease[ez || 'out'], done: done };
    tweens.push(tw); return tw;
  }
  function after(sec, fn) { timers.push({ t: sec, fn: fn }); }
  function every(sec, fn) { var o = { t: sec, every: sec, fn: fn }; timers.push(o); return o; }

  // ── drawing helpers (view coordinates) ───────────────
  function emoji(ch, x, y, size, rot, alpha, flip) {
    var px = M.max(8, M.round((size || 48) * scale * dpr / 4) * 4);
    var img = emojiImg(ch, M.min(px, 512));
    var s = (size || 48) * 1.35;
    ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (flip) ctx.scale(-1, 1); if (alpha != null) ctx.globalAlpha *= alpha;
    ctx.drawImage(img, -s / 2, -s / 2, s, s); ctx.restore();
  }
  function text(str, x, y, o) {
    o = o || {};
    ctx.save();
    ctx.font = (o.weight || 800) + ' ' + (o.size || 28) + 'px ui-rounded,"SF Pro Rounded","Nunito","Segoe UI",system-ui,sans-serif';
    ctx.textAlign = o.align || 'center'; ctx.textBaseline = o.baseline || 'middle';
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    if (o.shadow !== false) { ctx.fillStyle = o.shadow || 'rgba(0,0,0,.35)'; ctx.fillText(str, x, y + M.max(2, (o.size || 28) * 0.08)); }
    if (o.stroke) { ctx.lineWidth = o.strokeWidth || 6; ctx.strokeStyle = o.stroke; ctx.lineJoin = 'round'; ctx.strokeText(str, x, y); }
    ctx.fillStyle = o.color || '#fff'; ctx.fillText(str, x, y); ctx.restore();
  }
  function rr(x, y, w, h, r, fill, stroke, lw) {
    ctx.beginPath(); r = M.min(r || 0, w / 2, h / 2);
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = lw || 2; ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function circle(x, y, r, fill, stroke, lw) {
    ctx.beginPath(); ctx.arc(x, y, M.max(0, r), 0, M.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = lw || 2; ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function glow(x, y, r, color, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.globalAlpha *= a == null ? 1 : a; ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
  }
  function grad(x0, y0, x1, y1, stops) {
    var g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(function (c, i) { g.addColorStop(i / M.max(1, stops.length - 1), c); });
    return g;
  }
  function line(x0, y0, x1, y1, color, w) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.strokeStyle = color || '#fff'; ctx.lineWidth = w || 2; ctx.lineCap = 'round'; ctx.stroke(); }
  function star(x, y, r, points, fill, rot) {
    points = points || 5; ctx.beginPath();
    for (var i = 0; i < points * 2; i++) { var a = (i * M.PI) / points + (rot || 0) - M.PI / 2, rr2 = i % 2 ? r * 0.45 : r; ctx.lineTo(x + M.cos(a) * rr2, y + M.sin(a) * rr2); }
    ctx.closePath(); ctx.fillStyle = fill || '#ffd27a'; ctx.fill();
  }

  // built-in backdrops, drawn across the whole screen (letterbox included)
  var stars = [];
  for (var i = 0; i < 90; i++) stars.push({ x: M.random(), y: M.random() * 0.7, r: M.random() * 1.6 + 0.4, p: M.random() * 6 });
  var hills = [M.random() * 6, M.random() * 6];
  function backdrop(kind) {
    var L = K.left, T = K.top, R = K.right, B = K.bottom, w = R - L, h = B - T, c;
    kind = kind || 'night';
    var sky = { night: ['#0b1340', '#1d2a63', '#3b3f8f'], dusk: ['#2b1b5a', '#a3417a', '#ffb36b'], day: ['#5fb7ff', '#a8dcff', '#e9f7ff'], aurora: ['#04121f', '#0b2c3d', '#123b4a'], cosy: ['#2a120c', '#5a2a18', '#8a4a22'], candy: ['#ff9ac2', '#ffc7de', '#fff0f6'], ice: ['#0c2a4a', '#2f6fa3', '#9fd6ff'] }[kind] || kind;
    ctx.fillStyle = grad(0, T, 0, B, Array.isArray(sky) ? sky : ['#0b1340', '#1d2a63']); ctx.fillRect(L, T, w, h);
    if (kind === 'night' || kind === 'aurora' || kind === 'ice') {
      for (var i = 0; i < stars.length; i++) { var s = stars[i]; ctx.globalAlpha = 0.35 + 0.65 * M.abs(M.sin(K.time * 1.3 + s.p)); circle(L + s.x * w, T + s.y * h, s.r, '#fff'); }
      ctx.globalAlpha = 1;
    }
    if (kind === 'aurora') for (var j = 0; j < 3; j++) { ctx.save(); ctx.globalAlpha = 0.18; ctx.globalCompositeOperation = 'lighter'; ctx.beginPath(); for (var x = L; x <= R; x += 20) ctx.lineTo(x, T + h * (0.22 + j * 0.06) + M.sin(x * 0.006 + K.time * 0.6 + j) * 40); ctx.lineTo(R, T); ctx.lineTo(L, T); ctx.fillStyle = ['#3dffa8', '#59d8ff', '#b06bff'][j]; ctx.fill(); ctx.restore(); }
    if (kind === 'night') { glow(L + w * 0.8, T + h * 0.14, 120, 'rgba(255,240,200,.35)'); circle(L + w * 0.8, T + h * 0.14, 34, '#fff3d2'); }
    if (kind === 'day') { glow(L + w * 0.18, T + h * 0.12, 140, 'rgba(255,250,200,.6)'); }
  }
  function ground(y, color, top) {
    var L = K.left, R = K.right;
    ctx.beginPath(); ctx.moveTo(L, K.bottom);
    for (var x = L; x <= R + 20; x += 20) ctx.lineTo(x, y + M.sin(x * 0.012 + hills[0]) * 10 + M.sin(x * 0.031 + hills[1]) * 5);
    ctx.lineTo(R, K.bottom); ctx.closePath(); ctx.fillStyle = color || '#eef6ff'; ctx.fill();
    if (top !== false) { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3; ctx.stroke(); }
  }
  // ambient snowfall in front of the scene
  function snow(n) { ambient = []; for (var i = 0; i < (n == null ? 60 : n); i++) ambient.push({ x: rand(K.left, K.right), y: rand(K.top, K.bottom), r: rand(1, 3.2), v: rand(20, 60), p: rand(0, 6) }); }
  function drawSnow(dt) {
    for (var i = 0; i < ambient.length; i++) {
      var f = ambient[i]; f.y += f.v * dt; f.x += M.sin(K.time + f.p) * 12 * dt;
      if (f.y > K.bottom + 5) { f.y = K.top - 5; f.x = rand(K.left, K.right); }
      ctx.globalAlpha = 0.75; circle(f.x, f.y, f.r, '#fff');
    }
    ctx.globalAlpha = 1;
  }

  // ── HUD + screens ────────────────────────────────────
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function escH(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function chip(id, txt) {
    var c = chips[id];
    if (!c) return;
    if (c.textContent !== txt) { c.textContent = txt; c.classList.add('bump'); setTimeout(function () { c.classList.remove('bump'); }, 120); }
  }
  function buildHud() {
    hud.innerHTML = '';
    var l = el('div', 'k-mid'), m = el('div', 'k-mid'), r = el('div', 'k-r');
    chips = {};
    if (G.kind !== 'card') {
      chips.score = el('div', 'k-chip', (G.scoreIcon || '⭐') + ' 0'); l.appendChild(chips.score);
      if (G.time) { chips.time = el('div', 'k-chip', '' + G.time); m.appendChild(chips.time); }
      if (G.lives) { chips.lives = el('div', 'k-chip', ''); r.appendChild(chips.lives); }
    }
    var mute = el('button', 'k-btn-s', muted ? '🔇' : '🔊'); mute.setAttribute('aria-label', 'Sound on or off');
    mute.onclick = function (e) { e.stopPropagation(); muted = !muted; mute.textContent = muted ? '🔇' : '🔊'; if (master) master.gain.value = muted ? 0 : 0.55; };
    r.appendChild(mute);
    hud.appendChild(l); hud.appendChild(m); hud.appendChild(r);
  }
  function updHud() {
    if (G.kind === 'card' || phase !== 'play') return;
    chip('score', (G.scoreIcon || '⭐') + ' ' + M.floor(K.score));
    if (chips.time) chip('time', '⏱ ' + M.max(0, M.ceil(K.timeLeft)));
    if (chips.lives) chip('lives', K.lives > 0 ? new Array(M.min(6, K.lives) + 1).join(G.lifeIcon || '❤️') : '💔');
  }
  function screen(inner, btn, onGo) {
    ui.innerHTML = '';
    var s = el('div', 'k-screen', inner);
    if (btn) { var b = el('button', 'k-go', escH(btn)); b.onclick = function (e) { e.stopPropagation(); audio(); if (ac && ac.state === 'suspended') ac.resume(); sfx('click'); onGo(); }; s.appendChild(b); }
    ui.appendChild(s);
  }
  function titleScreen() {
    phase = 'title';
    screen('<div class="k-icon">' + escH(G.icon || '🎁') + '</div><div class="k-title">' + escH(G.title || 'Santa Toy') + '</div>' + (G.how ? '<p class="k-how">' + escH(G.how) + '</p>' : ''), G.kind === 'card' ? (G.button || 'Open') : (G.button || 'Play'), start);
  }
  function banner(big, small) { var b = el('div', 'k-banner', escH(big) + (small ? '<small>' + escH(small) + '</small>' : '')); ui.appendChild(b); setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 1700); }

  // ── flow ─────────────────────────────────────────────
  function start() {
    ui.innerHTML = '';
    phase = 'play'; paused = false; newBest = false;
    parts = []; floats = []; tweens = []; timers = [];
    K.score = 0; K.lives = G.lives || 0; K.timeLeft = G.time || 0; K.runTime = 0; K.combo = 0; K.level = 1;
    S = {};
    K.state = S;
    buildHud(); hud.style.visibility = 'visible';
    if (G.music !== 'none') music(G.music || 'jolly');
    try { if (G.init) G.init(S); } catch (e) { report(e); }
    updHud();
  }
  function end(win, msg) {
    if (phase !== 'play') return;
    phase = 'ending';
    var sc = M.floor(K.score);
    if (G.kind !== 'card' && sc > best) { newBest = best > 0 || sc > 0; best = sc; }
    if (win) { sfx('win'); confetti(120); } else { sfx('lose'); shake(14); }
    music(null);
    after(win ? 0.9 : 0.7, function () {
      phase = 'over'; hud.style.visibility = 'hidden';
      var inner = '<div class="k-icon">' + escH(win ? G.winIcon || '🏆' : G.loseIcon || '☃️') + '</div>' +
        '<div class="k-title">' + escH(msg || (win ? 'You did it!' : 'Game over')) + '</div>';
      if (G.kind !== 'card') inner += '<div class="k-big">' + sc + '</div><div class="k-sub">Best ' + best + '</div>' + (newBest && sc === best && sc > 0 ? '<div class="k-new">NEW BEST!</div>' : '');
      screen(inner, G.kind === 'card' ? 'Again' : 'Play again', start);
    });
  }
  function pause(on) {
    if (phase !== 'play') return;
    paused = on;
    if (on) screen('<div class="k-title">Paused</div>', 'Resume', function () { ui.innerHTML = ''; paused = false; });
    else ui.innerHTML = '';
  }

  // ── main loop ────────────────────────────────────────
  function frame(now) {
    requestAnimationFrame(frame);
    var raw = M.min(0.05, (now - (last || now)) / 1000); last = now;
    K.time += raw;
    if (sw !== window.innerWidth || sh !== window.innerHeight) resize();
    var dt = raw;
    if (stopT > 0) { stopT -= raw; dt = 0; }
    if (slowT > 0) { slowT -= raw; dt *= slowF; }
    if (paused) dt = 0;
    K.dt = dt;
    musicTick();

    if (phase === 'play' && dt > 0) {
      K.runTime += dt;
      if (G.time) { K.timeLeft -= dt; if (K.timeLeft <= 0) { K.timeLeft = 0; if (G.timeUp) G.timeUp(S); else end(true, G.timeUpText || "Time's up!"); } }
      try { if (G.update) G.update(S, dt); } catch (e) { report(e); }
    }
    var tdt = phase === 'play' ? dt : phase === 'title' ? 0 : raw;
    if (tdt > 0) {
      for (var i = timers.length - 1; i >= 0; i--) { var tm = timers[i]; tm.t -= tdt; if (tm.t <= 0) { if (tm.every) tm.t += tm.every; else timers.splice(i, 1); try { tm.fn(); } catch (e) { report(e); } } }
      for (i = tweens.length - 1; i >= 0; i--) { var tw = tweens[i]; tw.t += tdt; var p = M.min(1, tw.t / tw.dur), e2 = tw.ease(p); for (var k in tw.to) tw.obj[k] = tw.from[k] + (tw.to[k] - tw.from[k]) * e2; if (p >= 1) { tweens.splice(i, 1); if (tw.done) tw.done(); } }
    }
    var pdt = dt || (phase === 'play' ? 0 : raw);
    for (i = parts.length - 1; i >= 0; i--) { var q = parts[i]; q.life += pdt; if (q.life >= q.max) { parts.splice(i, 1); continue; } q.vy += q.g * pdt; q.vx *= 1 - 1.2 * pdt; q.x += q.vx * pdt; q.y += q.vy * pdt; q.rot += q.vr * pdt; }
    for (i = floats.length - 1; i >= 0; i--) { var fl = floats[i]; fl.life += raw; fl.y -= 60 * raw; if (fl.life > 0.9) floats.splice(i, 1); }
    shakeA *= M.pow(0.001, raw); flashA = M.max(0, flashA - raw * 2.5);

    // draw
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, sw, sh);
    var sx = shakeA > 0.3 ? rand(-shakeA, shakeA) : 0, sy = shakeA > 0.3 ? rand(-shakeA, shakeA) : 0;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * (ox + sx), dpr * (oy + sy));
    try {
      if (S && G.draw) G.draw(S, ctx);
      else backdrop(G.backdrop || 'night');
    } catch (e) { report(e); }
    for (i = 0; i < parts.length; i++) {
      q = parts[i]; var a = 1 - q.life / q.max;
      ctx.globalAlpha = a;
      if (q.emoji) emoji(q.emoji, q.x, q.y, q.size * 3, q.rot);
      else if (q.shape === 'rect') { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.fillStyle = q.color; ctx.fillRect(-q.size / 2, -q.size / 4, q.size, q.size / 2); ctx.restore(); }
      else if (q.shape === 'star') star(q.x, q.y, q.size, 5, q.color, q.rot);
      else circle(q.x, q.y, q.size * (0.4 + 0.6 * a), q.color);
    }
    ctx.globalAlpha = 1;
    if (G.snow !== false) drawSnow(raw);
    for (i = 0; i < floats.length; i++) { fl = floats[i]; text(fl.text, fl.x, fl.y, { size: fl.size * (fl.life < 0.12 ? 0.6 + fl.life * 3.3 : 1), color: fl.color, alpha: 1 - M.max(0, fl.life - 0.5) / 0.4, stroke: 'rgba(0,0,0,.45)', strokeWidth: 5, shadow: false }); }
    if (flashA > 0) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = flashA; ctx.fillStyle = flashC; ctx.fillRect(0, 0, sw, sh); ctx.globalAlpha = 1; }
    ptr.hit = false; ptr.up = false; ptr.dx = ptr.dy = 0; swipe = null; keysHit = {};
    updHud();
  }
  var reported = 0;
  function report(e) { if (reported++ < 3 && window.console) console.error('toy error:', e); }

  // ── public API ───────────────────────────────────────
  Object.defineProperties(K, {
    W: { get: function () { return W; } }, H: { get: function () { return H; } }, scale: { get: function () { return scale; } },
    playing: { get: function () { return phase === 'play' && !paused; } }, phase: { get: function () { return phase; } },
    best: { get: function () { return best; } },
    muted: { get: function () { return muted; } },
  });
  Object.assign(K, {
    time: 0, dt: 0, score: 0, lives: 0, timeLeft: 0, runTime: 0, combo: 0, level: 1,
    ctx: ctx, ptr: ptr, ease: ease,
    left: 0, right: 540, top: 0, bottom: 960,
    rand: rand, randi: randi, pick: pick, clamp: clamp, lerp: lerp, dist: dist, hit: hit, rectHit: rectHit, chance: chance, shuffle: shuffle,
    key: function (k) { return !!keys[k]; },
    pressed: function (k) { return !!keysHit[k]; },
    tapped: function () { return ptr.hit; },
    swiped: function () { return swipe; },
    // -1, 0 or 1: arrow keys / A D, or holding a finger on the left or right half of the screen
    dirX: function () { var d = (keys.right ? 1 : 0) - (keys.left ? 1 : 0); if (!d && ptr.down) d = ptr.x < W / 2 ? -1 : 1; return d; },
    dirY: function () { return (keys.down ? 1 : 0) - (keys.up ? 1 : 0); },
    addScore: function (n, x, y, color) {
      K.score += n;
      if (x != null) float((n > 0 ? '+' : '') + n, x, y, color || '#ffe08a');
    },
    hurt: function (x, y) {
      if (!G.lives) return end(false);
      K.lives--; sfx('hit'); shake(12); flash('#ff3355', 0.35); hitstop(0.08);
      if (x != null) burst(x, y, { color: ['#ff4d6d', '#ffffff'], n: 20 });
      if (K.lives <= 0) end(false, G.loseText);
      return K.lives;
    },
    over: function (msg) { end(false, msg || G.loseText); },
    win: function (msg) { end(true, msg || G.winText); },
    levelUp: function (sub) { K.level++; sfx('power'); banner('Level ' + K.level, sub); flash('#fff', 0.25); },
    banner: banner,
    // grows from a to b over `secs` seconds of play (difficulty ramps)
    ramp: function (a, b, secs) { return lerp(a, b, clamp(K.runTime / (secs || 60), 0, 1)); },
    sfx: sfx, tone: function (f, d, type, vol, slide) { audio(); tone(f, d || 0.15, type || 'square', vol || 0.15, slide); }, music: music,
    // for toys that build their own instruments or voices: the kit's audio context and its output (so mute still works)
    audioOut: function () { audio(); return ac ? { ctx: ac, out: master } : null; },
    burst: burst, confetti: confetti, float: float, shake: shake, flash: flash, slowmo: slowmo, hitstop: hitstop,
    tween: tween, after: after, every: every,
    emoji: emoji, text: text, rr: rr, circle: circle, glow: glow, grad: grad, line: line, star: star,
    backdrop: backdrop, ground: ground, snow: snow,
    game: function (cfg) {
      G = cfg || {};
      var v = VIEWS[G.view] || (Array.isArray(G.view) ? G.view : VIEWS.portrait);
      W = v[0]; H = v[1];
      document.title = G.title || 'Santa Toy';
      document.head.appendChild(st);
      document.body.appendChild(cv); document.body.appendChild(hud); document.body.appendChild(ui);
      resize();
      if (G.snow !== false) snow(G.snow === true || G.snow == null ? 50 : G.snow);
      window.addEventListener('resize', resize);
      cv.addEventListener('pointerdown', onDown);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
      window.addEventListener('keydown', function (e) { onKey(e, true); });
      window.addEventListener('keyup', function (e) { onKey(e, false); });
      window.addEventListener('blur', function () { keys = {}; if (phase === 'play' && G.kind !== 'card') pause(true); });
      document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      buildHud(); hud.style.visibility = 'hidden';
      // a preview of the scene sits behind the title screen
      // (on the next tick, so data the toy declares below its K.game call already exists)
      titleScreen();
      setTimeout(function () {
        if (phase !== 'title') return;
        S = {}; K.state = S;
        try { if (G.init) G.init(S); } catch (e) { report(e); S = null; }
        timers = []; tweens = []; parts = []; music(null);
      }, 0);
      if (G.autostart) setTimeout(start, 0);
      requestAnimationFrame(frame);
    },
  });
})();

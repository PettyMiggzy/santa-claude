// Santa Claude's presence: the AI itself, living in the hero. One star of light
// (his starburst eye) in a dark winter sky, with stardust and snow around it.
// It wakes up, blinks, follows you, leans in while you type, spins while he
// thinks, stretches with his voice and flushes red when you're naughty.
// One WebGL canvas (a full-screen shader for the star + points for the particles).
import { voiceLevel } from './sound.js';

const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec2 uC; uniform float uS; uniform float uPx;
uniform vec2 uLook; uniform float uEnergy; uniform float uThink; uniform float uListen;
uniform float uMood; uniform float uBlink; uniform float uSpin; uniform sampler2D uStar; uniform float uTexOn; uniform float uWake; uniform float uFlare;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ v += a*noise(p); p *= 2.03; a *= 0.5; } return v; }
void main(){
  vec2 p = (gl_FragCoord.xy - uC) / uS;
  float t = uTime;
  float nice = smoothstep(-0.7, 0.7, uMood);
  vec3 warm = mix(vec3(0.85, 0.08, 0.07), vec3(1.0, 0.55, 0.28), nice);
  // night sky with a slow aurora
  vec3 col = mix(vec3(0.016, 0.018, 0.03), vec3(0.03, 0.026, 0.04), gl_FragCoord.y / uRes.y);
  float au = fbm(vec2(p.x*0.45 + t*0.025, p.y*0.9 - t*0.018));
  float band = smoothstep(0.42, 0.95, au) * exp(-pow(p.y - 0.9, 2.0) * 0.35);
  col += warm * band * 0.11 * (0.45 + 0.55*uWake);
  col += vec3(0.25, 0.35, 0.6) * smoothstep(0.55, 1.0, fbm(p*0.7 - t*0.01)) * 0.035;
  // breath of light behind the star
  float d0 = length(p * vec2(0.8, 1.0));
  col += warm * exp(-d0*d0*1.1) * (0.07 + 0.10*uEnergy + 0.05*uListen) * uWake;

  float open = clamp(uWake, 0.0, 1.0);
  float grow = mix(0.14, 1.0, open);   // waking: the star unfolds from a small spark (no blinking)

  // ── the star: Santa Claude's one eye ──
  // it leans toward whatever it's watching, tilts with it, and its rays
  // stretch and jitter while he speaks
  vec2 s = p - uLook * vec2(0.34, 0.24);
  float tilt = -uLook.x * 0.22;
  s = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt)) * s;
  s /= grow;
  s *= 1.0 + 0.03*sin(t*1.6) * (1.0 - uThink);   // idle: a slow breath
  s /= 1.0 + 0.06*uEnergy;
  float sr = length(s);
  float a = atan(s.y, s.x);
  const float N = 12.0;
  float rot = uSpin;   // turned in JS: a slow drift, faster and smooth while thinking
  float k = (a + rot) * N / 6.2831853;
  float id0 = floor(k + 0.5);
  float ray = 1e3;
  for (int j = -1; j <= 1; j++) {
    float id = id0 + float(j);
    float idm = mod(id, N);
    float ang = id * 6.2831853 / N - rot + (hash(vec2(idm, 7.0)) - 0.5) * 0.12;
    vec2 d = vec2(cos(ang), sin(ang));
    float x = dot(s, d);
    float y = dot(s, vec2(-d.y, d.x));
    float len = 0.56 + 0.30*hash(vec2(idm, 3.0))
              + 0.04*sin(t*1.3 + idm*2.1)
              + uThink * 0.18 * (0.5 + 0.5*sin(idm * 6.2831853 / N * 2.0 - t*5.0))   // thinking: a ripple runs round the rays
              + uEnergy * 0.24 * (0.5 + 0.5*sin(t*10.0 + idm*1.9))
              + 0.06*uListen;
    float r0 = 0.10;
    float h = clamp((x - r0) / (len - r0), 0.0, 1.0);
    float w = mix(0.075, 0.042, h);
    ray = min(ray, length(vec2(x - (r0 + h*(len - r0)), y)) - w);
  }
  float aa = uPx * 1.5;
  float body = 1.0 - smoothstep(-aa, aa, ray);
  float hub = 1.0 - smoothstep(0.17 - aa, 0.17 + aa, sr);
  float shape = max(body, hub);
  vec3 coral = vec3(0.85, 0.47, 0.34);
  vec3 hot = vec3(1.0, 0.13, 0.08);
  vec3 starC = mix(hot, coral, nice);
  starC = mix(starC, vec3(1.0, 0.1, 0.06), uFlare * 0.8);
  float si = (0.25 + 0.75*open);
  float lift = 1.0 + 0.55*uEnergy + 0.2*uThink + 0.8*uFlare;
  // the painted star (Venice art): turned by uSpin, and each direction stretches with the same breath / ripple / talk
  // wave, so it moves like a living thing instead of a stamp
  vec2 sp = mat2(cos(rot), -sin(rot), sin(rot), cos(rot)) * s;
  float ta = atan(sp.y, sp.x);
  float wv = 0.035*sin(t*1.3 + ta*3.0)
           + uThink * 0.20 * (0.5 + 0.5*sin(ta*2.0 - t*5.0))
           + uEnergy * 0.22 * (0.5 + 0.5*sin(t*10.0 + ta*5.0))
           + 0.06*uListen;
  vec2 tuv = 0.5 + sp / (1.0 + wv) * 0.494;
  float inside = step(0.0, tuv.x) * step(tuv.x, 1.0) * step(0.0, tuv.y) * step(tuv.y, 1.0);
  vec3 tex = texture2D(uStar, vec2(tuv.x, 1.0 - tuv.y)).rgb * inside;
  vec3 tint = mix(vec3(1.3, 0.42, 0.32), vec3(1.0), nice);
  tint = mix(tint, vec3(1.4, 0.25, 0.2), uFlare * 0.8);
  vec3 painted = col + tex * tint * 1.35 * si * (0.95 + 0.35*uEnergy);
  vec3 drawn = mix(col, starC * (0.9 + 0.25*uEnergy), shape * si) + starC * exp(-max(ray, 0.0) * 9.0) * 0.18 * lift * si;
  col = mix(drawn, painted, uTexOn);
  col += starC * exp(-sr * 1.6) * 0.10 * lift * uWake;
  col += vec3(1.0, 0.95, 0.88) * exp(-sr*sr*90.0) * (0.55 + 0.6*uEnergy) * si * (1.0 - 0.6*uTexOn);

  // finish: soft tone map, vignette, film grain
  col = 1.0 - exp(-col * 1.25);
  vec2 uv = gl_FragCoord.xy / uRes;
  col *= 0.55 + 0.45 * smoothstep(1.25, 0.25, length((uv - 0.5) * vec2(1.1, 1.3)));
  col += (hash(gl_FragCoord.xy + fract(t)*91.0) - 0.5) * 0.018;
  gl_FragColor = vec4(col, 1.0);
}`;

const VERT_FULL = `attribute vec2 aP; void main(){ gl_Position = vec4(aP, 0.0, 1.0); }`;

const VERT_PTS = `
precision highp float;
attribute vec4 aSeed;
uniform vec2 uRes; uniform float uTime; uniform vec2 uC; uniform float uS; uniform float uDpr;
uniform vec2 uPtr; uniform float uSnow; uniform float uEnergy; uniform float uThink; uniform float uListen; uniform float uMood; uniform float uWake;
varying float vA; varying vec3 vCol;
void main(){
  float t = uTime;
  vec2 pos; float size; float alpha;
  float nice = smoothstep(-0.7, 0.7, uMood);
  if (aSeed.w < 0.3) {
    // stardust orbiting the eyes; pulled in while listening, blown out by his voice
    float th = aSeed.x * 6.2831853 + t * (0.04 + 0.16*aSeed.y) * (1.0 + 3.5*uThink);
    float R = (0.95 + 1.7*aSeed.z) * (1.0 - 0.32*uListen) + uEnergy * 0.45 * aSeed.y;
    pos = uC + vec2(cos(th) * R * 1.55, sin(th) * R * 0.62 + sin(t*0.7 + aSeed.x*20.0) * 0.06) * uS;
    size = (1.0 + 1.8*aSeed.y) * uDpr * (1.0 + uEnergy*0.6);
    alpha = (0.25 + 0.55*aSeed.z) * (0.3 + 0.7*uWake) * (0.6 + 0.4*sin(t*2.0 + aSeed.y*30.0));
    vCol = mix(vec3(1.0, 0.35, 0.28), vec3(1.0, 0.86, 0.66), mix(aSeed.y, 1.0, nice*0.6));
  } else {
    // snow, three depths
    float z = aSeed.z;
    float fall = 0.012 + 0.035*z;
    vec2 n = vec2(fract(aSeed.x + sin(t*0.25*(0.5+z) + aSeed.y*40.0) * 0.012), fract(aSeed.y - t*fall));
    pos = n * (uRes + 40.0*uDpr) - 20.0*uDpr;
    vec2 d = pos - uPtr;
    float dl = length(d) + 0.001;
    pos += d / dl * max(0.0, 110.0*uDpr - dl) * 0.55 * (0.4 + z);
    vec2 dc = pos - uC;
    pos += dc / (length(dc) + 1.0) * uEnergy * 18.0 * uDpr * z;
    size = (0.8 + 2.6*z*z) * uDpr;
    // only some flakes fall at a time: a light dusting, then now and then a real snowfall
    float share = (aSeed.w - 0.3) / 0.7;
    alpha = (0.12 + 0.55*z) * smoothstep(share, share + 0.08, uSnow);
    vCol = vec3(0.92, 0.94, 1.0);
  }
  vA = alpha;
  gl_PointSize = size;
  gl_Position = vec4(pos / uRes * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG_PTS = `
precision mediump float;
varying float vA; varying vec3 vCol;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vCol * a * vA, a * vA);
}`;

function program(gl, vs, fs) {
  const mk = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  };
  const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i).name;
    u[name] = gl.getUniformLocation(p, name);
  }
  return { p, u };
}

const lerp = (a, b, k) => a + (b - a) * k;

/**
 * @param {HTMLCanvasElement} canvas  fills the hero
 * @param {{anchor: HTMLElement, input?: HTMLInputElement, reduced?: boolean}} opts
 *   anchor: the empty box the eyes sit in (its center is the eyes' center)
 */
export function initPresence(canvas, { anchor, input, reduced = false } = {}) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
  if (!gl) {
    canvas.classList.add('no-gl');
    return null;
  }
  const full = program(gl, VERT_FULL, FRAG);
  // the painted star texture; until it loads the drawn star stands in
  let texOn = 0;
  const starTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, starTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]));
  const starImg = new Image();
  starImg.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, starTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, starImg);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    texOn = 1;
  };
  starImg.src = '/img/v2/star-eye.webp';
  const pts = program(gl, VERT_PTS, FRAG_PTS);
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  const small = matchMedia('(max-width: 700px)').matches;
  const COUNT = small ? 900 : 1700;
  const seeds = new Float32Array(COUNT * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  const seedBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf);
  gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);

  // ── state: targets (set by events) and smoothed values (drawn) ──
  const S = { look: [0, 0], energy: 0, think: 0, listen: 0, mood: 0.3, blink: 0, wake: 0, flare: 0, cx: 0, cy: 0, sc: 1 };
  const T = { look: [0, 0], think: 0, mood: 0.3 };
  let baseMood = 0.3;
  let moodKick = 0;
  let talking = false;
  let tokenKick = 0;
  let lastPtr = -1e9;
  let lastKey = -1e9;
  let ptr = [-9999, -9999];
  let focused = false;
  let awake = !document.getElementById('splash'); // asleep behind the splash until it lifts
  let wakeAt = awake ? -10 : null;
  let nextBlink = 2.5;
  // snow comes and goes: mostly a few flakes, then a snowfall for ~25s every minute or two
  let snow = 0.12;
  let snowUntil = 0;
  let nextSnow = 14 + Math.random() * 20;
  let blinkT = -1, spin = 0;

  let W = 0;
  let H = 0;
  let dpr = 1;
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.35);
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width * dpr));
    H = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
  }
  function anchorTarget() {
    const c = canvas.getBoundingClientRect();
    const a = anchor.getBoundingClientRect();
    const x = (a.left + a.width / 2 - c.left) * dpr;
    const y = (c.bottom - (a.top + a.height / 2)) * dpr; // GL y is up
    const sc = Math.min(a.width * 0.32, a.height * 0.5, 210) * dpr;
    return [x, y, sc];
  }
  size();
  [S.cx, S.cy, S.sc] = anchorTarget();
  new ResizeObserver(() => size()).observe(canvas);
  addEventListener('resize', size);

  // ── inputs ──
  addEventListener('pointermove', (e) => {
    const c = canvas.getBoundingClientRect();
    ptr = [(e.clientX - c.left) * dpr, (c.bottom - e.clientY) * dpr];
    if (e.pointerType === 'mouse') lastPtr = performance.now() / 1000;
  }, { passive: true });
  addEventListener('pointerdown', (e) => {
    const c = canvas.getBoundingClientRect();
    ptr = [(e.clientX - c.left) * dpr, (c.bottom - e.clientY) * dpr];
    lastPtr = performance.now() / 1000;
  }, { passive: true });
  if (input) {
    input.addEventListener('focus', () => (focused = true));
    input.addEventListener('blur', () => (focused = false));
    input.addEventListener('input', () => {
      lastKey = performance.now() / 1000;
      S.energy = Math.min(1, S.energy + 0.08);
    });
  }
  addEventListener('santa:think', (e) => (T.think = e.detail ? 1 : 0));
  addEventListener('santa:token', () => (tokenKick = 1));
  addEventListener('santa:talk', (e) => (talking = !!e.detail));
  addEventListener('santa:nice', (e) => (baseMood = (Number(e.detail) - 50) / 50));
  addEventListener('santa:mood', (e) => (moodKick = Math.max(-1.6, Math.min(1.6, Number(e.detail) * 0.5))));
  addEventListener('santa:act', (e) => {
    if (e.detail === 'naughty') S.flare = 1;
    if (e.detail === 'cheer' || e.detail === 'wave') S.energy = 1;
  });
  addEventListener('santa:entered', () => {
    awake = true;
    wakeAt = performance.now() / 1000;
  });

  // ── drawing ──
  let visible = true;
  new IntersectionObserver((es) => (visible = es[0].isIntersecting)).observe(canvas);
  const t0 = performance.now();
  let prev = t0;
  let raf = 0;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!visible || document.hidden) {
      prev = now;
      return;
    }
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    const t = ((now - t0) / 1000) * (reduced ? 0.35 : 1);
    const sec = now / 1000;

    // where the eyes sit (moves up when the chat starts)
    const [ax, ay, asc] = anchorTarget();
    const kPos = 1 - Math.exp(-dt * 4);
    S.cx = lerp(S.cx, ax, kPos);
    S.cy = lerp(S.cy, ay, kPos);
    S.sc = lerp(S.sc, asc, kPos);

    // where they look
    const typing = sec - lastKey < 1.4;
    if (focused || typing) {
      T.look = [0, -0.9];
    } else if (sec - lastPtr < 4) {
      T.look = [
        Math.max(-1, Math.min(1, (ptr[0] - S.cx) / (W * 0.4))),
        Math.max(-1, Math.min(1, (ptr[1] - S.cy) / (H * 0.4))),
      ];
    } else {
      T.look = [Math.sin(t * 0.31) * 0.6 + Math.sin(t * 0.83) * 0.2, Math.sin(t * 0.23 + 1.3) * 0.35];
    }
    const kLook = 1 - Math.exp(-dt * (typing ? 10 : 6));
    S.look[0] = lerp(S.look[0], T.look[0], kLook);
    S.look[1] = lerp(S.look[1], T.look[1], kLook);

    // listening, thinking, speaking
    S.listen = lerp(S.listen, typing ? 1 : focused ? 0.45 : 0, 1 - Math.exp(-dt * 5));
    S.think = lerp(S.think, T.think, 1 - Math.exp(-dt * 4));
    let e = 0;
    if (talking) {
      const lv = voiceLevel();
      e = lv > 0.02 ? Math.min(1, lv * 1.6) : 0.35 + 0.3 * Math.sin(t * 9) * Math.sin(t * 3.7); // browser voice has no level
    }
    e = Math.max(e, tokenKick * 0.55);
    tokenKick *= Math.exp(-dt * 7);
    S.energy = e > S.energy ? lerp(S.energy, e, 1 - Math.exp(-dt * 25)) : lerp(S.energy, e, 1 - Math.exp(-dt * 4));
    S.flare *= Math.exp(-dt * 0.9);
    moodKick *= Math.exp(-dt * 0.35);
    S.mood = lerp(S.mood, Math.max(-1, Math.min(1, baseMood + moodKick)), 1 - Math.exp(-dt * 2));

    // waking up, then blinking now and then
    if (awake && wakeAt !== null) {
      const w = (sec - wakeAt) / 1.4;
      S.wake = w <= 0 ? S.wake : Math.min(1, w < 0.35 ? w * 1.6 : w < 0.5 ? 0.56 - (w - 0.35) * 2 : 0.26 + (w - 0.5) * 1.5);
    } else if (!awake) {
      S.wake = 0.08 + 0.03 * Math.sin(t * 0.9); // asleep: a sliver of light
    }
    if (S.wake >= 1 && !reduced) {
      if (false && blinkT < 0 && t > nextBlink) blinkT = 0;   // no blinking: the star breathes and ripples instead
      if (blinkT >= 0) {
        blinkT += dt;
        const ph = blinkT / 0.16;
        S.blink = ph < 1 ? Math.sin(ph * Math.PI) : 0;
        if (ph >= 1) {
          blinkT = -1;
          nextBlink = t + (Math.random() < 0.2 ? 0.12 : 2.5 + Math.random() * 4.5); // sometimes a double blink
        }
      }
    }
    const blinkNow = S.blink;
    if (t > nextSnow) {
      snowUntil = t + 22 + Math.random() * 10;
      nextSnow = snowUntil + 50 + Math.random() * 50;
    }
    snow = lerp(snow, t < snowUntil ? 1 : 0.12, 1 - Math.exp(-dt * 0.35));

    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.useProgram(full.p);
    const u = full.u;
    gl.uniform2f(u.uRes, W, H);
    gl.uniform1f(u.uTime, t);
    gl.uniform2f(u.uC, S.cx, S.cy);
    gl.uniform1f(u.uS, S.sc);
    gl.uniform1f(u.uPx, 1.2 / S.sc);
    gl.uniform2f(u.uLook, S.look[0], S.look[1]);
    gl.uniform1f(u.uEnergy, S.energy);
    gl.uniform1f(u.uThink, S.think);
    gl.uniform1f(u.uListen, S.listen);
    gl.uniform1f(u.uMood, S.mood);
    if (u.uBlink) gl.uniform1f(u.uBlink, blinkNow);
    spin += dt * (0.06 + 0.9 * S.think + 0.3 * S.energy);
    gl.uniform1f(u.uSpin, spin);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, starTex);
    if (u.uStar) gl.uniform1i(u.uStar, 0);
    if (u.uTexOn) gl.uniform1f(u.uTexOn, texOn);
    gl.uniform1f(u.uWake, S.wake);
    gl.uniform1f(u.uFlare, S.flare);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    const aP = gl.getAttribLocation(full.p, 'aP');
    gl.enableVertexAttribArray(aP);
    gl.vertexAttribPointer(aP, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(aP);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(pts.p);
    const v = pts.u;
    gl.uniform2f(v.uRes, W, H);
    gl.uniform1f(v.uTime, t);
    gl.uniform2f(v.uC, S.cx, S.cy);
    gl.uniform1f(v.uS, S.sc);
    gl.uniform1f(v.uDpr, dpr);
    gl.uniform2f(v.uPtr, ptr[0], ptr[1]);
    gl.uniform1f(v.uSnow, reduced ? 0.15 : snow);
    gl.uniform1f(v.uEnergy, S.energy);
    gl.uniform1f(v.uThink, S.think);
    gl.uniform1f(v.uListen, S.listen);
    gl.uniform1f(v.uMood, S.mood);
    gl.uniform1f(v.uWake, S.wake);
    gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf);
    const aS = gl.getAttribLocation(pts.p, 'aSeed');
    gl.enableVertexAttribArray(aS);
    gl.vertexAttribPointer(aS, 4, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.POINTS, 0, COUNT);
    gl.disableVertexAttribArray(aS);
  }
  raf = requestAnimationFrame(frame);
  canvas.classList.add('live');
  return { stop: () => cancelAnimationFrame(raf), state: S };
}

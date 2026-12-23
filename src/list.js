// The Nice List page: join form, your card, the wall of names, and Santa's live flight over the night Earth.
import './style.css';
import './list.css';
import * as THREE from 'three';
import { SITE, link } from './config.js';
import { STOPS, HOURS, at, vec } from './flight.js';

const $ = (s) => document.querySelector(s);
const L = SITE.nice, KEY = 'santa.nice', calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const closes = Date.parse(L.closesAt), takeoff = Date.parse(L.takeoff), landing = Date.parse(L.landing);
let skew = 0; // server clock minus this device's clock, so a wrong phone clock can't open or close the list
const now = () => Date.now() + skew;
const store = { get: () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, set: (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode */ } } };
let mine = store.get(), data = { count: 0, names: [] };

const tg = $('[data-link=telegram]');
if (link('telegram')) tg.href = link('telegram'); else tg.hidden = true;

/* ── countdown ─────────────────────────────────────────── */
let wasClosed = null;
function tick() {
  const left = Math.max(0, closes - now()), s = Math.floor(left / 1000), closed = left === 0;
  $('[data-d]').textContent = Math.floor(s / 86400);
  $('[data-dw]').textContent = Math.floor(s / 86400) === 1 ? 'day' : 'days';
  $('[data-h]').textContent = Math.floor((s % 86400) / 3600);
  $('[data-m]').textContent = Math.floor((s % 3600) / 60);
  $('[data-s]').textContent = s % 60;
  $('[data-clock]').classList.toggle('hot', s < 3 * 3600);
  if (closed !== wasClosed) {
    wasClosed = closed;
    $('[data-clock]').hidden = closed;
    $('[data-join]').hidden = closed || !!mine;
    $('[data-more]').hidden = closed;
    $('.nl-fine').hidden = closed;
    $('[data-when]').textContent = closed ? 'The list is closed. These are the names, for good.' : 'Closes for good at midnight on Christmas Eve (New York)';
    gold();
  }
}

function gold() {
  const el = $('[data-gold]'), left = L.gold - data.count;
  el.hidden = !loaded || wasClosed || left <= 0;
  el.textContent = `Gold cards left: ${left} of ${L.gold}`;
}

/* ── the list ──────────────────────────────────────────── */
let loaded = false;
async function load() {
  try {
    const r = await fetch('/api/nice');
    if (!r.ok) return;
    data = await r.json();
    if (Math.abs(data.now - Date.now()) > 60_000) skew = data.now - Date.now(); // the answer can be a few seconds old
    loaded = true;
    draw();
  } catch { /* offline: keep what is there */ }
}
function draw() {
  $('[data-count]').textContent = data.count.toLocaleString('en-US');
  gold();
  const ol = $('[data-names]');
  ol.replaceChildren(...data.names.map(({ n, name }) => {
    const li = document.createElement('li'), i = document.createElement('i'), b = document.createElement('span');
    i.textContent = n; b.textContent = name; li.append(i, b);
    if (n <= L.gold) li.classList.add('g');
    if (mine?.n === n) li.classList.add('me');
    return li;
  }));
  const note = $('[data-wall-note]');
  note.textContent = !data.count ? 'Nobody yet. Be No. 1.' : data.count > data.names.length ? `The newest ${data.names.length}. Santa reads the names out as he flies.` : 'Santa reads the names out as he flies. Yours too.';
}

/* ── your card ─────────────────────────────────────────── */
function showMine(fresh) {
  document.body.classList.toggle('has', !!mine);
  $('[data-mine]').hidden = !mine;
  $('[data-join]').hidden = !!mine || !!wasClosed;
  if (!mine) return;
  const png = `/api/nice?n=${mine.n}&og=1`, page = `${location.origin}/list/${mine.n}`;
  const text = `I'm No. ${mine.n} on Santa's Nice List 🎅\n\n${wasClosed ? 'The list is closed for good.' : 'It closes for good at midnight on Christmas Eve.'} ${SITE.ticker}`;
  const im = $('[data-card-img]');
  im.src = png; im.alt = `${mine.name}, No. ${mine.n} on Santa's Nice List`;
  $('[data-x]').href = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(page)}`;
  const save = $('[data-save]'); save.href = png; save.download = `santa-nice-list-${mine.n}.png`;
  const sh = $('[data-share]');
  sh.hidden = !navigator.share;
  // fetch the picture first: phones only open the share sheet right after a tap
  let file = null;
  if (navigator.share) fetch(png).then((r) => r.blob()).then((b) => { file = new File([b], save.download, { type: 'image/png' }); }).catch(() => {});
  sh.onclick = () => {
    const files = file && navigator.canShare?.({ files: [file] }) ? { files: [file] } : {};
    navigator.share({ text: `${text}\n${page}`, ...files }).catch(() => {});
  };
  if (fresh) { const c = $('[data-card]'); c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); }
}
const card = $('[data-card]');
card.addEventListener('pointermove', (e) => {
  if (calm || e.pointerType === 'touch') return;
  const r = card.getBoundingClientRect();
  card.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 14}deg`);
  card.style.setProperty('--rx', `${(0.5 - (e.clientY - r.top) / r.height) * 12}deg`);
});
card.addEventListener('pointerleave', () => { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });

const form = $('[data-join]'), err = $('[data-err]'), input = $('#nl-name');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = form.querySelector('button'), name = input.value.trim();
  if (!name || btn.disabled) return;
  err.hidden = true; btn.disabled = true; btn.textContent = 'Writing it down…';
  try {
    const r = await fetch('/api/nice', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Santa dropped his pen. Try again.');
    mine = { n: j.n, name: j.name };
    store.set(mine);
    data.count = Math.max(data.count, j.n);
    data.names = [mine, ...data.names.filter((x) => x.n !== j.n)];
    loaded = true;
    draw(); showMine(true); shout(mine, true);
    new Audio('/audio/hohoho.mp3').play().catch(() => {});
  } catch (x) {
    err.textContent = /fetch|network|load/i.test(x.message) ? 'No connection. Try again.' : x.message;
    err.hidden = false;
  }
  btn.disabled = false; btn.textContent = 'Get my number';
});
$('[data-more]').addEventListener('click', () => { $('[data-mine]').hidden = true; form.hidden = false; document.body.classList.remove('has'); input.value = ''; input.focus(); });

/* ── the flight ────────────────────────────────────────── */
const LAP = 150_000; // before takeoff and after landing he does a quick lap of the world
function where(t) {
  if (t >= takeoff && t < landing) return { live: true, ...at((t - takeoff) / 3600e3) };
  return { live: false, ...at(((t % LAP) / LAP) * HOURS) };
}
const until = (ms) => { const m = Math.max(1, Math.round(ms / 60e3)), h = Math.floor(m / 60); return h ? `${h} h ${m % 60} min` : `${m} min`; };
function status(w, t) {
  const el = $('[data-now]'), b = document.createElement('b');
  let html;
  if (w.live) {
    const eta = takeoff + w.to.h * 3600e3 - t;
    b.textContent = w.from.city;
    html = ['Live: just left ', b, w.to === w.from ? '' : `. Next stop ${w.to.city} in ${until(eta)}`];
  } else if (t < takeoff) { b.textContent = until(takeoff - t); html = ['Practice lap. Real flight in ', b]; }
  else { b.textContent = 'He made it home.'; html = [b, ' This is his victory lap.']; }
  el.replaceChildren(...html);
}

const shoutEl = $('[data-shout]');
let shoutTimer = 0, turn = 0, hold = 0;
function shout(who, me) {
  if (!who) return;
  shoutEl.hidden = false; shoutEl.classList.remove('on');
  clearTimeout(shoutTimer);
  shoutTimer = setTimeout(() => {
    shoutEl.querySelector('small').textContent = me ? `No. ${who.n}, that's you` : `No. ${who.n}`;
    shoutEl.querySelector('b').textContent = who.name;
    shoutEl.classList.toggle('gold', who.n <= L.gold);
    shoutEl.classList.add('on');
  }, 350);
  hold = performance.now() + (me ? 9000 : 0);
}
setInterval(() => {
  if (document.hidden || performance.now() < hold || !data.names.length) return;
  if (mine && turn++ % 8 === 3) return shout(mine, true);
  shout(data.names[turn++ % data.names.length], false);
}, 4200);

function flight() {
  const host = $('[data-globe]'), canvas = $('[data-canvas]'), fly = $('[data-fly]');
  let gl;
  try { gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' }); } catch { fly.style.transform = 'translate(50vw, 20vh)'; return; }
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100), big = innerWidth * devicePixelRatio > 1500;
  const tex = new THREE.TextureLoader().load(`/img/list/earth-${big ? '4k' : '2k'}.webp`);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(1, 96, 64).rotateY(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { map: { value: tex } },
      vertexShader: 'varying vec2 u; varying vec3 n, v; void main(){ u=uv; n=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
      // the photo is very dark: lift it, make the city lights glow warm, and light the edge like air
      fragmentShader: `uniform sampler2D map; varying vec2 u; varying vec3 n, v;
        void main(){ vec3 c=texture2D(map,u).rgb; float warm=smoothstep(0.015,0.16,c.r-c.b*0.55);
          vec3 col=pow(c,vec3(0.86))*2.1 + vec3(1.0,0.68,0.30)*warm*3.4;
          float rim=pow(1.0-max(dot(n,v),0.0),3.0);
          col+=vec3(0.16,0.48,1.0)*rim*1.05; gl_FragColor=vec4(col,1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  const air = new THREE.Mesh(new THREE.SphereGeometry(1.16, 64, 48), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n, v; void main(){ n=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
    fragmentShader: 'varying vec3 n, v; void main(){ float a=pow(clamp(-dot(n,v)*1.9,0.0,1.0),3.2); gl_FragColor=vec4(vec3(0.22,0.52,1.0)*a*0.75,a); }',
  }));
  const world = new THREE.Group(); world.add(earth); scene.add(world, air);

  // stars
  const sp = new Float32Array(1500);
  for (let i = 0; i < sp.length; i += 3) { const a = Math.random() * 6.283, y = Math.random() * 2 - 1, r = Math.sqrt(1 - y * y) * 30; sp[i] = Math.cos(a) * r; sp[i + 1] = y * 30; sp[i + 2] = Math.sin(a) * r; }
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sp, 3)), new THREE.PointsMaterial({ color: 0xcfdcff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.75 }));
  scene.add(stars);

  // his route: a faint gold line for the whole flight, a bright one for the part he has flown
  const N = 900, pts = Array.from({ length: N + 1 }, (_, i) => { const p = at((i / N) * HOURS).p; return new THREE.Vector3(...p).multiplyScalar(1.012); });
  const tube = (r, color, opacity) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N, r, 5), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  const plan = tube(0.0011, 0x7fb6ff, 0.22), done = tube(0.0026, 0xffc45a, 0.95), glow = tube(0.0085, 0xff8a2a, 0.2);
  world.add(plan, done, glow);
  const per = done.geometry.index.count / N;
  const dot = document.createElement('canvas'); dot.width = dot.height = 32;
  const dc = dot.getContext('2d'), dg = dc.createRadialGradient(16, 16, 0, 16, 16, 16);
  dg.addColorStop(0, '#fff'); dg.addColorStop(0.35, '#fff'); dg.addColorStop(1, 'rgba(255,255,255,0)'); dc.fillStyle = dg; dc.fillRect(0, 0, 32, 32);
  const dots = new THREE.Points(new THREE.BufferGeometry().setFromPoints(STOPS.map((s) => new THREE.Vector3(...vec(s.lat, s.lon)).multiplyScalar(1.013))), new THREE.PointsMaterial({ color: 0xffe2a0, map: new THREE.CanvasTexture(dot), size: 5 * Math.min(2, devicePixelRatio), sizeAttenuation: false, transparent: true, depthWrite: false }));
  world.add(dots);

  let W = 0, H = 0, tall = false;
  const low = () => !tall && H < 520;
  function size() {
    W = host.clientWidth; H = host.clientHeight; tall = W < 821 && H > W;
    gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(W, H, false);
    cam.aspect = W / H;
    // where the Earth sits: right half on wide screens, upper part on phones
    const V = Math.min(H, innerHeight), lo = low(), cx = tall ? 0.5 : lo ? 0.75 : 0.7, cy = tall ? (V * 0.36 + 14) / H : lo ? 0.86 : (V * 0.62) / H;
    cam.setViewOffset(W, H, (0.5 - cx) * W, (0.5 - cy) * H, W, H);
    const r = tall ? Math.min(W * 0.52, V * 0.27) : Math.min(W * 0.3, V * (lo ? 0.6 : 0.47)); // its radius in pixels
    cam.position.set(0, 0, 1 / Math.sin(Math.atan((r / (H / 2)) * Math.tan((16 * Math.PI) / 180))));
    cam.updateProjectionMatrix();
    host.style.setProperty('--fw', `${Math.round(Math.min(r * 1.25, W * (lo ? 0.32 : 0.72)))}px`);
  }
  new ResizeObserver(size).observe(host); size();

  // drag to look around; it swings back to Santa
  let yaw = 0, drag = null;
  host.addEventListener('pointerdown', (e) => { drag = e.clientX; });
  addEventListener('pointermove', (e) => { if (drag != null) { yaw += (e.clientX - drag) * 0.006; drag = e.clientX; } });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { drag = null; });

  const P = new THREE.Vector3(), Q = new THREE.Vector3(), q = new THREE.Quaternion(), turnQ = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
  let first = true, ltr = false, side = 0, turnAt = 0, seen = true, last = 0;
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(host);
  function frame(ms) {
    requestAnimationFrame(frame);
    if (!seen || document.hidden || ms - last < 15) return;
    last = ms;
    const t = now(), w = where(t);
    if (drag == null) yaw *= 0.97;
    // turn the Earth so the place under Santa faces us, a little above the middle, north up
    const lat = Math.asin(w.p[1]), lon = Math.atan2(w.p[0], w.p[2]), sway = calm ? 0 : Math.sin(ms / 7000) * 0.1;
    q.setFromAxisAngle(X, lat - 0.5).multiply(turnQ.setFromAxisAngle(Y, -lon + sway + yaw));
    if (first) { world.quaternion.copy(q); first = false; } else world.quaternion.slerp(q, 0.06);
    stars.quaternion.copy(world.quaternion);
    const f = Math.min(1, Math.max(0, (w.from.h + (w.to.h - w.from.h) * w.k) / HOURS)), upto = Math.floor(f * N) * per;
    done.geometry.setDrawRange(0, upto); glow.geometry.setDrawRange(0, upto);
    gl.render(scene, cam);
    // Santa rides just above that place
    P.set(...w.p).applyQuaternion(world.quaternion);
    const vis = P.z > -0.1;
    Q.set(...vec(w.to.lat, w.to.lon)).applyQuaternion(world.quaternion);
    side += ((Q.x - P.x > 0 ? 1 : -1) - side) * 0.03;
    if (Math.abs(side) > 0.35 && side > 0 !== ltr && ms > turnAt) { ltr = side > 0; turnAt = ms + 6000; fly.classList.toggle('ltr', ltr); }
    P.multiplyScalar(1.03).project(cam);
    const fw = fly.offsetWidth, fh = fly.offsetHeight, x = (P.x * 0.5 + 0.5) * W, y = (0.5 - P.y * 0.5) * H + (calm ? 0 : Math.sin(ms / 420) * 4);
    fly.style.opacity = vis ? 1 : 0;
    fly.style.transform = `translate(${x - fw * (ltr ? 0.2 : 0.8)}px, ${y - fh * 0.98}px)`;
    const sw = shoutEl.offsetWidth, sx = Math.min(W - sw - 10, Math.max(tall ? 10 : W * 0.44, x - sw / 2));
    shoutEl.style.transform = `translate(${sx}px, ${Math.max(low() ? 12 : 66, y - fh * 0.98 - shoutEl.offsetHeight - 4)}px)`;
  }
  requestAnimationFrame(frame);
  setInterval(() => status(where(now()), now()), 1000); status(where(now()), now());
}

tick(); setInterval(tick, 1000);
showMine(false); flight(); load();
setInterval(() => { if (!document.hidden) load(); }, 20_000);

// The holders' tree: a spiral of lights wound into a cone, ornaments in the tier
// colours, and Santa's star on top. Garlands chase upward while Santa talks.
// Tap it to make a wish: a burst of sparks and sleigh bells.
import { sfx } from './sound.js';

const TIERS = ['#ffd59a', '#ff6a4d', '#7fd3ff', '#ffffff'];

export function initTree(canvas, { reduced = false } = {}) {
  if (!canvas) return;
  const g = canvas.getContext('2d');
  let W = 0;
  let H = 0;
  let dpr = 1;
  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    W = canvas.width = Math.round(r.width * dpr);
    H = canvas.height = Math.round(r.height * dpr);
  };
  size();
  new ResizeObserver(size).observe(canvas);

  // lights along two spirals, ornaments scattered on the cone
  const lights = [];
  const LC = ['#ff8a5c', '#ffcf8a', '#fff1dc'];
  for (let s = 0; s < 3; s++) for (let i = 0; i < 210; i++) lights.push({ u: i / 210, s, c: LC[s] });
  const orns = [];
  for (let i = 0; i < 26; i++) orns.push({ u: 0.12 + Math.random() * 0.82, a: Math.random() * Math.PI * 2, c: TIERS[i % TIERS.length], r: 0.6 + Math.random() * 0.6 });
  const sparks = [];
  let talking = false;
  let speed = 0.06;
  let wish = 0;
  addEventListener('santa:talk', (e) => (talking = !!e.detail));

  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * dpr;
    const y = (e.clientY - r.top) * dpr;
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (1 + Math.random() * 4) * dpr;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2 * dpr, life: 1, c: TIERS[i % 4] });
    }
    wish = 1;
    sfx('bells');
    canvas.dispatchEvent(new CustomEvent('wish', { bubbles: true }));
  });

  let visible = false;
  new IntersectionObserver((es) => (visible = es[0].isIntersecting)).observe(canvas);
  let prev = performance.now();
  let phase = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || document.hidden) return (prev = now);
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    const t = now / 1000;
    speed += ((talking ? 0.5 : 0.06) + wish * 0.6 - speed) * Math.min(1, dt * 3);
    phase += dt * (reduced ? speed * 0.3 : speed);
    wish *= Math.exp(-dt * 1.5);

    g.clearRect(0, 0, W, H);
    const cx = W / 2;
    const top = H * 0.2;
    const base = H * 0.9;
    const maxR = Math.min(W * 0.36, (base - top) * 0.42);
    const spin = t * 0.35;
    const P = (u, ang) => {
      // u: 0 at the bottom, 1 at the top
      const y = base - u * (base - top);
      const rr = maxR * (1 - u) ** 1.05;
      return [cx + Math.cos(ang) * rr, y + Math.sin(ang) * rr * 0.22, Math.sin(ang)];
    };
    g.globalCompositeOperation = 'lighter';
    // soft glow inside the cone
    const glow = g.createRadialGradient(cx, base - (base - top) * 0.35, 0, cx, base - (base - top) * 0.35, maxR * 1.3);
    glow.addColorStop(0, `rgba(255,120,80,${0.10 + 0.08 * speed})`);
    glow.addColorStop(1, 'rgba(255,120,80,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);
    // lights, back to front
    for (const L of lights) {
      const ang = L.u * Math.PI * 2 * 7 + spin + L.s * ((Math.PI * 2) / 3);
      const [x, y, z] = P(L.u, ang);
      const chase = 0.5 + 0.5 * Math.sin((L.u * 30 - phase * 40) );
      const front = 0.35 + 0.65 * (z * 0.5 + 0.5);
      const a = (0.18 + 0.82 * chase ** 4) * front;
      const rad = (0.8 + 1.3 * chase) * dpr * (0.7 + 0.5 * front);
      g.fillStyle = L.c;
      g.globalAlpha = a;
      g.beginPath();
      g.arc(x, y, rad, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = a * 0.25;
      g.beginPath();
      g.arc(x, y, rad * 2.6, 0, Math.PI * 2);
      g.fill();
    }
    // ornaments
    for (const o of orns) {
      const [x, y, z] = P(o.u, o.a + spin);
      const front = z * 0.5 + 0.5;
      g.globalAlpha = 0.3 + 0.7 * front;
      g.fillStyle = o.c;
      g.beginPath();
      g.arc(x, y, (2.5 + 2.5 * o.r) * dpr * (0.7 + 0.4 * front), 0, Math.PI * 2);
      g.fill();
    }
    // Santa's star on top
    const sy = top - 6 * dpr;
    const sr = maxR * 0.2 * (1 + 0.08 * Math.sin(t * 2) + 0.25 * wish);
    g.globalAlpha = 1;
    const sg = g.createRadialGradient(cx, sy, 0, cx, sy, sr * 3);
    sg.addColorStop(0, 'rgba(255,240,220,0.9)');
    sg.addColorStop(0.25, 'rgba(255,140,100,0.35)');
    sg.addColorStop(1, 'rgba(255,140,100,0)');
    g.fillStyle = sg;
    g.beginPath();
    g.arc(cx, sy, sr * 3, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#e07a5c';
    g.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + t * 0.2;
      const len = sr * (0.75 + 0.35 * ((i * 7) % 5) / 4);
      g.lineWidth = sr * 0.2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * sr * 0.18, sy + Math.sin(a) * sr * 0.18);
      g.lineTo(cx + Math.cos(a) * len, sy + Math.sin(a) * len);
      g.stroke();
    }
    g.fillStyle = '#fff4e6';
    g.beginPath();
    g.arc(cx, sy, sr * 0.2, 0, Math.PI * 2);
    g.fill();
    // wish sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.06 * dpr;
      s.life -= dt * 0.9;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      g.globalAlpha = s.life;
      g.fillStyle = s.c;
      g.beginPath();
      g.arc(s.x, s.y, 2 * dpr * s.life + 0.5, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  requestAnimationFrame(frame);
}

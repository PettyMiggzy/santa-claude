// The sleigh flies across the hero sky now and then: the robot reindeer team gallops out front (an animated loop),
// glowing reins run back to Santa's sleigh (Santa swipes his holograms, also animated). Each pass picks its own
// direction, height, speed and arc. The two animated images only download right before the first pass.
export function initFlyby(el, { reduced = false } = {}) {
  if (!el || reduced) return;
  const hero = el.parentElement, inner = el.querySelector('.fb-in');
  const imgs = [...el.querySelectorAll('img[data-src]')];
  let busy = false, loaded = null;
  const load = () => loaded || (loaded = Promise.all(imgs.map((im) => new Promise((ok) => {
    im.onload = im.onerror = ok; im.src = im.dataset.src;
  }))));
  const trail = document.createElement('i'); trail.className = 'trail'; inner.appendChild(trail);
  async function fly() {
    if (busy || document.hidden) return;
    const r = hero.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return; // off screen: skip this one
    busy = true;
    await load();
    const w = el.offsetWidth || 500, h = el.offsetHeight || w * 0.45;
    const head = document.querySelector('.top')?.offsetHeight || 64;
    const ltr = Math.random() < 0.5;                    // the art faces left; flying right mirrors it
    inner.classList.toggle('ltr', ltr);
    const y0 = head + 2 + Math.random() * Math.max(0, Math.min(40, r.height * 0.1 - h * 0.25));
    const arc = Math.random() < 0.5 ? -Math.random() * Math.min(y0 - head, h * 0.12) : Math.random() * h * 0.1;   // never under the header
    const dur = 8500 + Math.random() * 5000;
    const t0 = performance.now();
    let lastSpark = 0;
    function step(now) {
      const k = Math.min(1, (now - t0) / dur);
      const p = ltr ? k : 1 - k;
      const x = -w - 40 + p * (r.width + w + 80);
      const y = y0 + Math.sin(k * Math.PI) * arc + Math.sin(now / 300) * 3;
      const tilt = (ltr ? 1 : -1) * Math.cos(k * Math.PI) * Math.sign(arc) * -2.5;
      el.style.opacity = String(Math.min(1, k * 12, (1 - k) * 12));
      el.style.transform = `translate(${x}px, ${y}px) rotate(${tilt}deg)`;
      if (now - lastSpark > 80) {                       // sparks fall off the runners
        lastSpark = now;
        const s = document.createElement('i');
        s.className = 'spark';
        s.style.left = `${78 + Math.random() * 20}%`;
        s.style.top = `${86 + Math.random() * 8}%`;
        s.style.setProperty('--dx', `${30 + Math.random() * 60}px`);
        s.style.setProperty('--dy', `${10 + Math.random() * 40}px`);
        inner.appendChild(s);
        setTimeout(() => s.remove(), 1500);
      }
      if (k < 1) requestAnimationFrame(step);
      else { el.style.opacity = '0'; busy = false; }
    }
    requestAnimationFrame(step);
  }
  const loop = () => setTimeout(() => { fly(); loop(); }, 30000 + Math.random() * 40000);
  addEventListener('santa:entered', () => setTimeout(fly, 4000), { once: true });
  if (!document.getElementById('splash')) setTimeout(fly, 4000);
  loop();
  return { fly };
}

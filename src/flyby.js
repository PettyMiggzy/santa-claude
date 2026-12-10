// The sleigh crosses the hero sky every so often (right to left, the way the
// reindeer face), bobbing on a gentle arc and shedding sparks behind it.
export function initFlyby(el, { reduced = false } = {}) {
  if (!el || reduced) return;
  const hero = el.parentElement;
  let busy = false;
  function fly() {
    if (busy || document.hidden) return;
    const r = hero.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return; // off screen: skip this one
    busy = true;
    const w = el.offsetWidth || 500;
    const h = w * (601 / 1400);
    const head = document.querySelector('.top')?.offsetHeight || 64;
    const y0 = head + 6 + r.height * Math.random() * 0.06;
    const dur = 9000 + Math.random() * 3000;
    const t0 = performance.now();
    let lastSpark = 0;
    function step(now) {
      const k = Math.min(1, (now - t0) / dur);
      const x = r.width + 40 - k * (r.width + w + 80);
      const y = y0 + Math.sin(k * Math.PI) * h * 0.18 + Math.sin(now / 260) * 4;
      const tilt = Math.cos(k * Math.PI) * -3 + Math.sin(now / 400) * 1.2;
      const fade = Math.min(1, k * 10, (1 - k) * 10);
      el.style.opacity = String(0.9 * fade);
      el.style.transform = `translate(${x}px, ${y}px) rotate(${tilt}deg)`;
      if (now - lastSpark > 70) {
        lastSpark = now;
        const s = document.createElement('i');
        s.className = 'spark';
        s.style.left = `${80 + Math.random() * 18}%`;
        s.style.top = `${45 + Math.random() * 35}%`;
        s.style.setProperty('--dx', `${30 + Math.random() * 60}px`);
        s.style.setProperty('--dy', `${10 + Math.random() * 40}px`);
        el.appendChild(s);
        setTimeout(() => s.remove(), 1500);
      }
      if (k < 1) requestAnimationFrame(step);
      else {
        el.style.opacity = '0';
        busy = false;
      }
    }
    requestAnimationFrame(step);
  }
  const loop = () => setTimeout(() => { fly(); loop(); }, 38000 + Math.random() * 30000);
  addEventListener('santa:entered', () => setTimeout(fly, 5000), { once: true });
  if (!document.getElementById('splash')) setTimeout(fly, 5000);
  loop();
  return { fly };
}

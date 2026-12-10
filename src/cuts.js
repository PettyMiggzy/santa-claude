// PFP cut-outs: pick a background colour, tap a Santa to download him on it
// (or as a transparent PNG). The picture is put together in the browser.
export function initCuts(root = document) {
  const grid = root.querySelector('[data-cuts]');
  if (!grid) return;
  let bg = '#c8102e';
  const chips = [...root.querySelectorAll('.bgs .bg')];
  for (const c of chips) {
    c.addEventListener('click', () => {
      bg = c.dataset.bg;
      chips.forEach((x) => {
        x.classList.toggle('on', x === c);
        x.setAttribute('aria-checked', String(x === c));
      });
      grid.classList.toggle('none', bg === 'none');
      if (bg !== 'none') grid.style.setProperty('--cut-bg', bg);
    });
  }
  const save = (href, name) => {
    const a = document.createElement('a');
    a.href = href;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  grid.addEventListener('click', async (e) => {
    const tile = e.target.closest('[data-cut]');
    if (!tile) return;
    const k = tile.dataset.cut;
    const src = `/pfp/cut/santa-${k}.png`;
    if (bg === 'none') {
      save(src, `santa-claude-${k}.png`);
    } else {
      const img = new Image();
      img.src = src;
      await img.decode();
      const n = img.naturalWidth;
      const cv = document.createElement('canvas');
      cv.width = cv.height = n;
      const g = cv.getContext('2d');
      g.fillStyle = bg;
      g.fillRect(0, 0, n, n);
      const glow = g.createRadialGradient(n / 2, n * 0.35, 0, n / 2, n * 0.35, n * 0.62);
      glow.addColorStop(0, 'rgba(255,255,255,0.28)');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = glow;
      g.fillRect(0, 0, n, n);
      g.drawImage(img, 0, 0, n, n);
      const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
      const url = URL.createObjectURL(blob);
      save(url, `santa-claude-${k}.png`);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
    tile.classList.add('saved');
  });
}

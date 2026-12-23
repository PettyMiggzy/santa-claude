// Plays an Elf Kit toy headlessly and saves screenshots: node scripts/test-toy.cjs server/seeds/x.html outdir [w h]
// Reports page errors. Taps and presses keys at random for a few seconds after pressing Play.
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [file, out = '.', w = 960, h = 540, secs = 6] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: +w, height: +h } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto('file://' + path.resolve(file));
  await p.waitForTimeout(700);
  const name = path.basename(file, '.html');
  await p.screenshot({ path: `${out}/${name}-title.png` });
  await p.click('.k-go', { force: true, timeout: 3000 }).catch(() => errs.push('no play button'));
  const t0 = Date.now();
  let i = 0;
  while (Date.now() - t0 < secs * 1000) {
    const x = Math.random() * +w, y = Math.random() * +h;
    await p.mouse.move(x, y);
    if (i % 3 === 0) { await p.mouse.down(); await p.waitForTimeout(60); await p.mouse.up(); }
    await p.keyboard.press(['ArrowLeft', 'ArrowRight', 'Space', 'ArrowUp'][i % 4]).catch(() => {});
    await p.waitForTimeout(140);
    if (i === 10) await p.screenshot({ path: `${out}/${name}-play.png` });
    i++;
  }
  await p.screenshot({ path: `${out}/${name}-end.png` });
  const st = await p.evaluate(() => ({ phase: window.K && K.phase, score: window.K && K.score }));
  console.log(name, JSON.stringify(st), errs.length ? 'ERRORS: ' + errs.join(' | ') : 'no errors');
  await b.close();
})();

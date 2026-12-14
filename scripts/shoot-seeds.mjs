// Takes a mid-play screenshot of every starter toy for its Workshop Wall tile: public/img/wall/<id>.webp (1200x675).
//   node scripts/shoot-seeds.mjs [id ...]
// Needs Playwright with Chromium, and Python 3 with Pillow for the WebP step.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SEEDS } from '../server/seeds.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const outDir = `${root}public/img/wall`;
mkdirSync(outDir, { recursive: true });
const only = process.argv.slice(2);
// seconds of play before the picture, where the default lands on a menu or an end screen
const HOLD = { 'present-stack.html': 0.9, 'snowman-choir.html': 4.5, 'snow-globe-card.html': 0.05, 'gift-pop-card.html': 1.1 };
const list = SEEDS.filter((s) => !only.length || only.includes(s.id) || only.includes(s.file));

const browser = await chromium.launch();
for (const s of list) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 675 }, deviceScaleFactor: 1 });
  await page.goto(`file://${root}server/seeds/${s.file}`);
  await page.waitForTimeout(600);
  const kit = await page.evaluate(() => !!window.K);
  if (kit) await page.click('.k-go', { force: true, timeout: 2000 }).catch(() => {});
  else await page.click('button', { force: true, timeout: 2000 }).catch(() => page.mouse.click(600, 400));
  // a little play: cards get taps, games get taps, drags and keys
  const card = /card/.test(s.file) || s.kind === 'card';
  const hold = HOLD[s.file] ?? (card ? 2.6 : 2.2);
  const t0 = Date.now();
  let i = 0;
  while (Date.now() - t0 < hold * 1000) {
    const x = 300 + ((i * 197) % 600), y = 200 + ((i * 131) % 300);
    await page.mouse.move(x, y);
    if (card ? i % 4 === 0 : i % 3 === 0) await page.mouse.click(x, y);
    if (!card) await page.keyboard.press(['ArrowLeft', 'ArrowRight', 'Space'][i % 3]).catch(() => {});
    await page.waitForTimeout(card ? 260 : 120);
    i++;
  }
  // hide the HUD/menus so the tile shows the scene
  await page.addStyleTag({ content: '#k-hud,#k-ui .k-banner{display:none!important}' }).catch(() => {});
  const png = `${outDir}/${s.id}.png`;
  await page.screenshot({ path: png });
  await page.close();
  execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2],"WEBP",quality=78,method=6)', png, `${outDir}/${s.id}.webp`]);
  rmSync(png);
  console.log('shot', s.id, s.file);
}
await browser.close();

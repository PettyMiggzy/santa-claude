// Turns the Elf Kit starter toys in server/seeds/src/*.js into self-contained pages in server/seeds/*.html.
//   node scripts/build-seeds.mjs
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { assemble } from '../server/kit/index.js';

const dir = new URL('../server/seeds/', import.meta.url);
const src = new URL('./src/', dir);
for (const f of (await readdir(src)).filter((f) => f.endsWith('.js'))) {
  const code = await readFile(new URL(f, src), 'utf8');
  const out = f.replace(/\.js$/, '.html');
  await writeFile(new URL(out, dir), assemble(code));
  console.log('built', out);
}

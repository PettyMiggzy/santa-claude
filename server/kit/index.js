// Elf Kit: the shared game engine a toy runs on, and the page shell around a toy's code.
import { readFileSync } from 'node:fs';

export const KIT_VERSION = 1;
let kitSrc;
export function kitSource() {
  if (!kitSrc) kitSrc = readFileSync(new URL('./elfkit.js', import.meta.url), 'utf8');
  return kitSrc;
}

const escHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// a script body can't hold "</script" or "<!--" (both would end or bend the element early)
const safeScript = (js) => String(js).replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');

// The toy's title, from its first line ("// TITLE: Mitten Flurry") or its K.game({ title }).
export function titleOfCode(code) {
  const m = String(code).match(/^\s*\/\/\s*TITLE:\s*(.{1,60})$/m) || String(code).match(/\btitle\s*:\s*(['"`])([^'"`\n]{1,60})\1/);
  return m ? (m[2] || m[1]).trim() : null;
}

// One complete, self-contained HTML page: the kit, then the toy.
export function assemble(code, title) {
  const t = escHtml(title || titleOfCode(code) || 'Santa Toy');
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">
<meta name="elf-kit" content="${KIT_VERSION}">
<title>${t}</title>
</head><body>
<script>${safeScript(kitSource())}</script>
<script>${safeScript(code)}</script>
</body></html>`;
}

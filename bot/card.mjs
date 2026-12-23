// Writes a live number on top of one of the animated cards (bot/media/<name>.mp4) with ffmpeg. Returns the finished
// clip, or null when ffmpeg isn't there or fails: the bot then sends the same card without the number.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
const MEDIA = path.join(import.meta.dirname, 'media');
const wide = (s) => [...s].reduce((n, c) => n + (/[.,:' 1I]/.test(c) ? 0.36 : /[MW%]/.test(c) ? 0.8 : 0.6), 0);
let queue = Promise.resolve();
const run = (args) => new Promise((ok, no) => execFile('ffmpeg', args, { timeout: 40000 }, (e, _o, err) => (e ? no(new Error(String(err || e.message).slice(-200))) : ok())));
export function numberCard(name, value, log = () => {}) {
  const text = String(value).toUpperCase().slice(0, 18), job = async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'santa-'));
    try {
      const txt = path.join(dir, 't.txt'), out = path.join(dir, 'o.mp4'); fs.writeFileSync(txt, text);   // from a file, so nothing in it is read as a command
      const size = Math.round(Math.max(40, Math.min(112, 560 / wide(text)))), q = (p) => p.replace(/[\\:']/g, '\\$&');
      await run(['-v', 'error', '-y', '-threads', '1', '-i', path.join(MEDIA, `${name}.mp4`), '-vf',
        `drawtext=fontfile='${q(path.join(MEDIA, 'LuckiestGuy.ttf'))}':textfile='${q(txt)}':expansion=none:fontsize=${size}:fontcolor=0xffdc50:borderw=9:bordercolor=0x180a3c:shadowx=0:shadowy=7:shadowcolor=0x0e0628aa:x=(w-text_w)/2:y=78-text_h/2+4*sin(t*3.1416)`,
        '-an', '-c:v', 'libx264', '-threads', '1', '-preset', 'veryfast', '-crf', '25', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
      return fs.readFileSync(out);
    } catch (e) { log('card:', e.message); return null; } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  };
  return (queue = queue.then(job, job));
}

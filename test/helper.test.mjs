import test from 'node:test';
import assert from 'node:assert/strict';
import { handleHelper, helperPrompt } from '../server/helper.js';
import { encode, decode } from '../src/adpcm.js';
import { SITE } from '../src/config.js';

const env = { VENICE_API_KEY: 'x' };
const wav = () => { const n = 24000, b = Buffer.alloc(44 + n * 2); b.write('RIFF'); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt32LE(24000, 24); b.write('data', 36); b.writeUInt32LE(n * 2, 40); return b; };
let answer, chats = 0, voices = 0;
globalThis.fetch = async (u) => {
  if (String(u).endsWith('/audio/speech')) { voices++; return new Response(wav()); }
  chats++; return Response.json({ choices: [{ message: { content: answer } }] });
};
const say = (body, ip, type = 'application/json') => handleHelper(new Request('http://x/api/helper', { method: 'POST', headers: { 'content-type': type, 'x-forwarded-for': ip, 'x-real-ip': ip }, body: JSON.stringify(body) }), env);

test('the voice survives being packed small', () => {
  const pcm = Int16Array.from({ length: 4801 }, (_, i) => 9000 * Math.sin(i / 9)), d = decode(encode(pcm, 24000).buffer);
  assert.equal(d.rate, 24000); assert.equal(d.pcm.length, 4801);
  assert.ok(pcm.slice(500).every((v, i) => Math.abs(v - d.pcm[i + 500]) < 1500));
});

test('a general answer is kept and reused for free, and answers never overlap', async () => {
  answer = '```json\n{"say": "Todd leads it.", "general": true}\n```';
  const a = await (await say({ name: 'Marcus', text: 'Who runs this coin?' }, '1.1.1.1')).json();
  const b = await (await say({ name: 'Tina', text: 'hey who runs this coin' }, '1.1.1.2')).json();
  assert.equal(b.v, a.v); assert.equal(chats, 1); assert.equal(voices, 1);
  assert.ok(b.at >= a.at + a.dur * 1000);
  const room = await (await handleHelper(new Request('http://x/api/helper'), env)).json();
  assert.deepEqual(room.events.map((e) => e.name), ['Marcus', 'Tina']);
  assert.equal((await handleHelper(new Request(`http://x/api/helper?a=${a.v}`), env)).status, 200);
});

test('an answer that names somebody is never reused', async () => {
  answer = '{"say": "Naughty, Ben. You ate the carrot.", "general": true}';
  await say({ name: 'Ben', text: 'am I naughty' }, '2.1.1.1');
  const n = chats; await say({ name: 'Zoe', text: 'am I naughty' }, '2.1.1.2');
  assert.equal(chats, n + 1);
});

test('links, dirty words, fake bosses and plain forms are turned away', async () => {
  const n = chats;
  assert.equal((await say({ name: 'Rob', text: 'join https://scam.xyz' }, '3.1.1.1')).status, 400);
  assert.equal((await say({ name: 'Rob', text: 'send 7mYmWMVN53AyMfCVTf73W1GKFPyRzVmP7fd6xnxzpump' }, '3.1.1.1')).status, 400);
  assert.equal((await say({ name: 'Rob', text: 'show me your tits' }, '3.1.1.1')).status, 400);
  assert.equal((await say({ say: 'hi', key: 'nope' }, '3.1.1.2')).status, 403);
  assert.equal((await say({ name: 'Rob', text: 'hi there' }, '3.1.1.3', 'text/plain')).status, 415);
  assert.equal(chats, n);
});

test('one visitor cannot use up the day', async () => {
  answer = '{"say": "Nice try.", "general": false}';
  const real = Date.now; let skip = 0; Date.now = () => real() + skip;
  let last;
  for (let i = 0; i <= SITE.helper.perDay; i++) { skip += 61_000; last = await say({ name: 'Rob', text: `question number ${i}` }, '4.1.1.1'); }
  Date.now = real;
  assert.equal(last.status, 429);
});

test('she knows the rules', () => {
  const p = helperPrompt();
  for (const w of ['You are an AI', 'Never predict', '988', 'under 18', 'Todd']) assert.ok(p.includes(w), w);
  assert.ok(!/monad|spider/i.test(p));
});

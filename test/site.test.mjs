// npm test: the Christmas strip's dates, the free-build ceiling and the holder balance fallback. No network, no keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import { xmasNow } from '../src/xmas.js';
import { SITE } from '../src/config.js';
import { handleWish } from '../server/workshop.js';
import { profile, sessionCookie } from '../server/perks.js';

test('the Christmas strip follows the calendar', () => {
  const at = (...a) => xmasNow(new Date(...a));
  assert.equal(at(2026, 10, 30, 12), null);
  assert.deepEqual([at(2026, 11, 22, 20).main, at(2026, 11, 22, 20).sub], ['Open door 22', '2 days 4 h to Christmas']);
  assert.equal(at(2026, 11, 23, 23).sub, '1 day 1 h to Christmas');
  assert.equal(at(2026, 11, 24, 21, 30).sub, '2 h 30 min to Christmas');
  assert.equal(at(2026, 11, 24, 23, 59, 30).sub, '0 min to Christmas');
  assert.equal(at(2026, 11, 25, 0).main, 'Merry Christmas!');
  assert.equal(at(2026, 11, 27, 9).main, '5 days to New Year');
  assert.equal(at(2026, 11, 31, 9).main, '1 day to New Year');
  assert.equal(at(2027, 0, 1, 9).main, 'Happy New Year!');
  assert.equal(at(2027, 0, 2, 9), null);
});

test('free builds stop at the day ceiling, whatever the address, and the visitor keeps their free try', async (t) => {
  let builds = 0;
  t.mock.method(console, 'error', () => {});
  t.mock.method(globalThis, 'fetch', async (u, o) => {
    const mod = /You check wishes/.test(o?.body || '');
    if (!mod) builds++;
    return mod ? Response.json({ choices: [{ message: { content: 'OK' } }] }) : new Response('{}', { status: 500 });
  });
  const env = { VENICE_API_KEY: 'x', WORKSHOP_FREE_PER_DAY: '2' };
  const wish = async (ip) => {
    const r = await handleWish(new Request('http://x/api/wish', { method: 'POST', headers: { 'x-forwarded-for': ip }, body: JSON.stringify({ wish: 'a snowman game' }) }), env);
    return [r.status, (await r.json()).code];
  };
  assert.equal((await wish('1.1.1.1'))[0], 200);
  assert.equal((await wish('1.1.1.2'))[0], 200);
  assert.deepEqual(await wish('1.1.1.3'), [402, 'free_full']);
  const q = await (await handleWish(new Request('http://x/api/wish?quota=1', { headers: { 'x-forwarded-for': '1.1.1.3' } }), env)).json();
  assert.equal(q.free, 1);
});

test('a failed balance check keeps the holder’s tier', async (t) => {
  const mint = 'So11111111111111111111111111111111111111112', owner = 'Vote111111111111111111111111111111111111111', env = { SESSION_SECRET: 's' };
  SITE.contractAddress = mint;
  t.after(() => (SITE.contractAddress = ''));
  t.mock.method(console, 'error', () => {});
  let up = true, now = Date.now();
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'fetch', async () => {
    if (!up) throw new Error('down');
    return Response.json({ result: { value: [{ account: { data: { parsed: { info: { tokenAmount: { uiAmount: 6_000_000 } } } } } }] } });
  });
  const cookie = (await sessionCookie(env, owner, new Request('http://x/'))).split(';')[0];
  const me = () => profile(env, new Request('http://x/', { headers: { cookie } }));
  assert.equal((await me()).tier, 'Reindeer');
  up = false; now += 601_000;
  assert.equal((await me()).tier, 'Reindeer');
});

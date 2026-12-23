import test from 'node:test';
import assert from 'node:assert/strict';
import { SITE } from '../src/config.js';
import { handleNice, cleanName, isClosed } from '../server/nice.js';
import { STOPS, HOURS, at } from '../src/flight.js';

const U = 'http://x/api/nice';
const post = (body, ip = '1.1.1.1', env = {}, type = 'application/json') => handleNice(new Request(U, { method: 'POST', headers: { 'content-type': type, 'x-forwarded-for': ip }, body: JSON.stringify(body) }), env);
const get = async (q = '', env = {}) => handleNice(new Request(U + q), env);

test('names: real ones pass, slurs, adverts and pretend staff do not', () => {
  for (const n of ['Mike', 'Zoë', '@sol_girl', "O'Brien", 'Jean-Luc', 'Cassie', 'Scunthorpe', 'Big Dave 99']) assert.equal(cleanName(n).name, n);
  for (const n of ['n1gger', 'f u c k', 'fag_got', 'Hitler', 'Official Santa', 'free airdrop', 'a', '12345', 'x'.repeat(19), '<b>hi</b>', 'pump.fun/x', 'Санта', '', null, {}]) assert.ok(cleanName(n).error, String(n));
});

test('joining: numbers go up by one, one house gets five, the list and the card follow', { skip: isClosed() }, async () => {
  const a = await (await post({ name: 'Mike' })).json(), b = await (await post({ name: 'Zoë' }, '2.2.2.2')).json();
  assert.equal(b.n, a.n + 1);
  const many = await Promise.all(Array.from({ length: 30 }, (_, i) => post({ name: `Elf ${i}` }, `3.3.3.${i}`).then((r) => r.json())));
  assert.equal(new Set(many.map((x) => x.n)).size, 30);
  for (let i = 0; i < SITE.nice.perPlace; i++) assert.equal((await post({ name: 'Elf' }, '4.4.4.4')).status, 200);
  assert.equal((await post({ name: 'Elf' }, '4.4.4.4')).status, 429);
  const l = await (await get()).json();
  assert.equal(l.count, a.n + 1 + 30 + SITE.nice.perPlace); assert.equal(l.names[0].n, l.count); assert.ok(!JSON.stringify(l).includes('4.4.4'));
  assert.equal((await (await get(`?after=${l.count - 2}`)).json()).names.length, 2);
  const page = await get(`?n=${b.n}`), html = await page.text();
  assert.match(html, /Zoë is No\. 2 on Santa/); assert.match(html, /summary_large_image/);
  const png = await get(`?n=${b.n}&og=1`);
  assert.equal(png.headers.get('content-type'), 'image/png'); assert.ok((await png.arrayBuffer()).byteLength > 50000);
});

test('it refuses forms from other sites, unknown numbers, and a live site without its database', async () => {
  assert.equal((await post({ name: 'Mike' }, '5.5.5.5', {}, 'text/plain')).status, 415);
  assert.equal((await get('?n=999999')).status, 302);
  if (!isClosed()) assert.equal((await post({ name: 'Mike' }, '6.6.6.6', { VERCEL_ENV: 'production' })).status, 503);
});

test('it closes for good', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse(SITE.nice.closesAt) });
  assert.equal((await post({ name: 'Too Late' }, '7.7.7.7')).status, 410);
  assert.equal((await (await get()).json()).closed, true);
});

test('the flight: 24 hours, in order, over New York when the list closes', () => {
  for (let i = 1; i < STOPS.length; i++) assert.ok(STOPS[i].h > STOPS[i - 1].h, STOPS[i].city);
  assert.equal(at(0).from.city, 'Kiritimati'); assert.equal(at(HOURS).from.city, 'Honolulu');
  assert.equal(at((Date.parse(SITE.nice.closesAt) - Date.parse(SITE.nice.takeoff)) / 3600e3).from.city, 'New York');
  for (let h = 0; h <= 24; h += 0.1) assert.ok(Math.abs(Math.hypot(...at(h).p) - 1) < 1e-6);
});

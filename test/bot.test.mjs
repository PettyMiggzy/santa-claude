import test from 'node:test';
import assert from 'node:assert/strict';
import { readTx, createLedger, WSOL } from '../bot/chain.mjs';
import { tier, buyText, isAd } from '../bot/santa-bot.mjs';
import fs from 'node:fs';
import { verdict, xmas, countdown } from '../bot/lines.mjs';
import { SITE } from '../src/config.js';
const M = SITE.contractAddress;
const bal = (owner, mint, n, dec) => ({ owner, mint, uiTokenAmount: { amount: String(Math.round(n * 10 ** dec)), decimals: dec } });
export const tx = (who, rows, sig = 'sig') => ({ slot: 1, blockTime: 1, transaction: { signatures: [sig], message: { accountKeys: [{ pubkey: who, signer: true }] } }, meta: { err: null, preTokenBalances: rows.map(([o, m, a, , d]) => bal(o, m, a, d)), postTokenBalances: rows.map(([o, m, , b, d]) => bal(o, m, b, d)) } });
test('reads buys, sells, burns and ignores the rest', () => {
  const buy = readTx(tx('A', [['A', M, 0, 500, 6], ['P', M, 9000, 8500, 6], ['P', WSOL, 10, 11, 9], ['F', WSOL, 0, 0.01, 9]]), M);
  assert.equal(buy.type, 'buy'); assert.equal(buy.wallet, 'A'); assert.equal(buy.tokens, 500); assert.equal(buy.quote, 1); assert.equal(buy.before, 0);
  assert.equal(readTx(tx('A', [['A', M, 500, 0, 6], ['P', M, 8500, 9000, 6], ['P', WSOL, 11, 10, 9]]), M).type, 'sell');
  assert.equal(readTx(tx('A', [['A', M, 500, 0, 6], ['B', M, 0, 500, 6]]), M), null, 'a transfer');
  assert.equal(readTx(tx('A', [['A', M, 500, 0, 6], ['A', WSOL, 5, 0, 9], ['P', M, 100, 600, 6], ['P', WSOL, 1, 6, 9]]), M), null, 'adding liquidity');
  assert.equal(readTx(tx('A', [['A', M, 500, 100, 6]]), M).type, 'burn');
  assert.equal(readTx({ ...tx('A', []), meta: { err: {} } }, M), null);
});
test('volume bots are spotted, real buyers are not', () => {
  const L = createLedger(); const t = (wallet, type, tokens) => L.add({ wallet, type, tokens, time: Date.now() });
  for (let i = 0; i < 2; i++) { t('bot', 'buy', 100); t('bot', 'sell', 100); } t('fan', 'buy', 100); t('fan', 'buy', 50); t('fan', 'sell', 20);
  assert.ok(L.churner('bot')); assert.ok(!L.churner('fan')); assert.ok(!L.churner('new'));
});
test('posts, guard and list', () => {
  assert.deepEqual([0.1, 0.25, 1, 3, 10].map((s) => tier(s)[0]), ['buy-button', 'buy-flip', 'buy-sack', 'buy-laser', 'buy-sleigh']);
  const p = buyText({ wallet: 'A'.repeat(44), sig: 's', unit: 'SOL', quote: 1, tokens: 2e7, before: 0 }, { sol: 80, cap: 3600 }, true);
  assert.match(p.text, /\$80\.00/); assert.match(p.text, /New holder/); assert.ok(p.text.length < 1000);
  assert.equal(isAd({ text: `buy ${M}` }), ''); assert.equal(isAd({ text: 'gm frens' }), '');
  assert.ok(isAd({ text: 'join t.me/+abcdef' })); assert.ok(isAd({ text: `next gem ${'9'.repeat(39)}pump` }));
  assert.ok(isAd({ text: 'click', entities: [{ url: 'https://pump.fun/coin/x' }] }));
  assert.deepEqual(verdict(5, 'x'), verdict(5, 'x')); assert.match(xmas(new Date('2026-12-23T12:00:00Z')), /1 day 12 h/); assert.match(xmas(new Date('2026-12-25T12:00:00Z')), /Merry/); assert.match(xmas(new Date('2026-12-26T00:00:00Z')), /364 days/);
});
test('every card the bot names is there', () => {
  const src = fs.readFileSync(new URL('../bot/santa-bot.mjs', import.meta.url), 'utf8'), names = new Set([...src.matchAll(/(?:card: |\? |: )'([a-z]+(?:-[a-z]+)?)'/g)].map((m) => m[1]).filter((n) => !/^(boolean|object|string|static|animated|none|quiet)$/.test(n)));
  for (const n of ['says-1', 'says-2', 'says-3', 'says-4', 'buy-button', 'buy-sleigh', 'nice', 'naughty', 'merry', ...[...src.matchAll(/card: '([a-z-]+)'/g)].map((m) => m[1])]) assert.ok(fs.existsSync(new URL(`../bot/media/${n}.mp4`, import.meta.url)), n);
  assert.ok(names.size > 5); assert.equal(countdown(new Date('2026-12-25T05:00:00Z')), ''); assert.equal(countdown(new Date('2026-12-23T12:00:00Z')), '1 day 12 h');
});
test('every sticker in the pack is there', () => {
  const pack = /const PACK = (\[\[.*?\]\]);/.exec(fs.readFileSync(new URL('../bot/santa-bot.mjs', import.meta.url), 'utf8'))[1], names = [...pack.matchAll(/\['([a-z]+)'/g)].map((m) => m[1]);
  assert.equal(new Set(names).size, 12); for (const n of names) assert.ok(fs.existsSync(new URL(`../bot/stickers/${n}.webm`, import.meta.url)), n);
});

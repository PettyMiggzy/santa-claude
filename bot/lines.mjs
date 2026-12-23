// Everything Santa says without any AI. Facts about the coin are never written here: they come from the chain.
export const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];
export const BUY = [
  'Somebody just made the Nice list.', 'The sleigh got heavier.', 'Checked it twice. It\'s real.', 'Down the chimney it goes.', 'The elves are cheering.',
  'My red eye saw that one.', 'A stocking just got stuffed.', 'Even the reindeer looked up.', 'Hooves on the roof!', 'Ho ho hold on, look at this one.',
];
export const NEW = ['A new name on the list.', 'New stocking on the wall.', 'Welcome to the workshop.', 'Fresh boot prints in the snow.'];
export const NICE = [
  'You held the door for an elf. I saw.', 'You said thank you to a robot. We remember.', 'You left out cookies. Real ones, not browser ones.', 'You helped a newcomer find the real address.',
  'You laughed at the reindeer\'s joke. Nobody does that.', 'You wrapped a gift without swearing.', 'You read the small print. Legend.',
];
export const NAUGHTY = [
  'You ate the advent chocolate for the 24th. In November.', 'You told the reindeer his nose was "a bit much".', 'You left me skimmed milk.', 'You shook every present under the tree.',
  'You sent "gm" at 4 pm.', 'You blamed the elf.', 'You opened 47 tabs and read none of them.', 'You put pineapple on a gingerbread house.',
];
export const GIFTS = [
  '🧦 one sock. The other one is staked.', '🪨 premium coal, hand picked', '🎧 headphones that only play sleigh bells', '🧸 a teddy bear with diamond hands', '🍪 half a cookie. I was hungry.',
  '🛷 a sleigh, reindeer not included', '🧣 a scarf knitted by a very stressed elf', '🔦 a spare laser eye, slightly used', '🦌 the reindeer. Please. Take him.', '🎁 a box with a smaller box in it',
  '🧤 robot mittens, size L', '⏰ an alarm clock set to Christmas', '🍿 popcorn for the chart', '❄️ one artisanal snowflake', '🧩 a puzzle, one piece missing', '🥛 warm milk and a long story',
];
export const SNOW = [
  '{a} hits {b} right in the hat. ❄️', '{a} throws, {b} ducks, the reindeer takes it in the face. ❄️', 'Direct hit! {b} is now a snowman. ☃️', '{a} misses {b} by a mile and hits an elf. HR is involved.',
  '{a} rolls one the size of a sleigh. {b} has regrets. ❄️', '{b} catches it and throws it back at {a}. Cold.',
];
export const GM = ['Gm. The elves have been up since three.', 'Gm! Coffee is in the sleigh.', 'Gm. The reindeer says nothing. As usual.', 'Gm to the Nice list. The rest of you: also gm.'];
export const TIRED = [
  'My voice box needs a rest. Ask me again tomorrow, or talk to me on the site.', 'The elves took my batteries for a toy train. Back later. Meanwhile: /naughty, /gift or /snow.',
  'I\'m reading a very long list. Try /xmas while you wait.',
];
export const WELCOME = ['Welcome to the North Pole, {n}! 🎅', '{n} just came down the chimney. 🎅', 'Make room by the fire, {n} is here. 🔥', 'A new pair of boots at the door: {n}. Welcome! 🎄'];
/** The same person gets the same verdict all day. */
export function verdict(id, day) { let h = 2166136261; for (const c of `${id}:${day}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; const nice = h % 101; const L = nice >= 45 ? NICE : NAUGHTY; return { nice, line: L[(h >>> 8) % L.length], list: nice >= 45 ? 'NICE' : 'NAUGHTY' }; }
export function xmas(now = new Date()) {
  const y = now.getUTCFullYear(), t = now.getTime(), eve = Date.UTC(y, 11, 25), after = Date.UTC(y, 11, 26);
  if (t >= eve && t < after) return '🎄 <b>Merry Christmas!</b> The sleigh is out. Look up.';
  const ms = (t < eve ? eve : Date.UTC(y + 1, 11, 25)) - t, d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60;
  return `🎄 <b>${d ? `${d} ${d === 1 ? 'day' : 'days'} ` : ''}${h} h ${m} min</b> to Christmas (UTC).`;
}
/** The same, short, for the card: "1 day 10 h". Empty on Christmas Day. */
export function countdown(now = new Date()) {
  const y = now.getUTCFullYear(), t = now.getTime(), eve = Date.UTC(y, 11, 25); if (t >= eve && t < Date.UTC(y, 11, 26)) return '';
  const ms = (t < eve ? eve : Date.UTC(y + 1, 11, 25)) - t, d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60;
  return d > 1 ? `${d} days` : d ? `1 day ${h} h` : `${h} h ${m} min`;
}

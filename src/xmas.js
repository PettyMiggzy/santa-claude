import { SITE } from './config.js';

// The Christmas strip under the hero title: today's Advent door and the time left, by the visitor's own clock.
// 1-24 December: a door a day. 25 and 26 December: Merry Christmas. Then New Year until 1 January. Otherwise hidden.
const ADVENT = '/w/um464nukur';

export function xmasNow(now = new Date()) {
  const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
  if (m === 11 && d <= 24) {
    const left = new Date(y, 11, 25) - now, h = Math.floor(left / 3600e3), min = Math.floor((left % 3600e3) / 60e3);
    const days = Math.floor(h / 24);
    const time = days ? `${days} day${days > 1 ? 's' : ''} ${h % 24} h` : h ? `${h} h ${min} min` : `${min} min`;
    return { icon: '🚪', main: `Open door ${d}`, sub: `${time} to Christmas`, href: ADVENT };
  }
  if (m === 11 && d <= 26) return { icon: '🎄', main: 'Merry Christmas!', sub: 'all 24 doors are open', href: ADVENT };
  if (m === 11) return { icon: '🎆', main: `${32 - d} day${d === 31 ? '' : 's'} to New Year`, sub: 'play Santa’s games', href: '#workshop' };
  if (m === 0 && d === 1) return { icon: '🎆', main: 'Happy New Year!', sub: 'play Santa’s games', href: '#workshop' };
  return null;
}

// The Nice List chip above it: joins left to do before Christmas Eve ends, then the live flight, then the names.
export function niceNow(now = Date.now()) {
  const L = SITE.nice, left = Date.parse(L.closesAt) - now, m = Math.floor(left / 60e3), h = Math.floor(m / 60);
  if (left > 0) return { main: 'Get on the Nice List', sub: `closes in ${h >= 10 ? `${h} h` : h ? `${h} h ${m % 60} min` : `${Math.max(1, m)} min`}` };
  if (now < Date.parse(L.landing)) return { main: 'Santa is flying', sub: 'watch him live' };
  if (now < Date.parse(L.landing) + 7 * 86400e3) return { main: 'The Nice List 2026', sub: 'see the names' };
  return null;
}

export function initNice(el) {
  if (!el) return;
  const draw = () => {
    const x = niceNow();
    el.hidden = !x;
    if (x) el.innerHTML = `<span aria-hidden="true">🎅</span> <b>${x.main}</b> <span class="xmas-sub">${x.sub}</span>`;
  };
  draw();
  setInterval(draw, 30_000);
}

export function initXmas(el) {
  if (!el) return;
  const draw = () => {
    const x = xmasNow();
    el.hidden = !x;
    if (!x) return;
    el.href = x.href;
    el.innerHTML = `<span aria-hidden="true">${x.icon}</span> <b>${x.main}</b> <span class="xmas-sub">${x.sub}</span>`;
  };
  draw();
  setInterval(draw, 30_000);
}

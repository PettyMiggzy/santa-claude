// Santa's Christmas Eve flight: he is over each city at its own midnight. Pure times and places, no drawing.
// [hours from UTC in December, city, latitude, longitude], in flying order.
export const STOPS = [
  [14, 'Kiritimati', 1.87, -157.4], [13, 'Apia', -13.83, -171.76], [13, 'Nukuʻalofa', -21.1, -175.2], [13, 'Auckland', -36.85, 174.76],
  [12, 'Suva', -18.1, 178.4], [12, 'Majuro', 7.1, 171.4], [11, 'Honiara', -9.4, 160], [11, 'Nouméa', -22.3, 166.5], [11, 'Sydney', -33.87, 151.2], [11, 'Melbourne', -37.8, 145],
  [10, 'Brisbane', -27.5, 153], [10, 'Port Moresby', -9.4, 147.2], [10, 'Guam', 13.4, 144.8], [9, 'Tokyo', 35.7, 139.7], [9, 'Osaka', 34.7, 135.5], [9, 'Seoul', 37.6, 127],
  [8, 'Shanghai', 31.2, 121.5], [8, 'Taipei', 25, 121.5], [8, 'Manila', 14.6, 121], [8, 'Hong Kong', 22.3, 114.2], [8, 'Singapore', 1.35, 103.8],
  [7, 'Jakarta', -6.2, 106.8], [7, 'Hanoi', 21, 105.85], [7, 'Bangkok', 13.75, 100.5], [6.5, 'Yangon', 16.8, 96.2], [6, 'Dhaka', 23.8, 90.4],
  [5.5, 'Kolkata', 22.57, 88.36], [5.5, 'Mumbai', 19.1, 72.9], [5.5, 'Delhi', 28.6, 77.2], [5, 'Lahore', 31.5, 74.3], [5, 'Tashkent', 41.3, 69.2], [5, 'Karachi', 24.9, 67],
  [4, 'Dubai', 25.2, 55.3], [4, 'Tbilisi', 41.7, 44.8], [3, 'Riyadh', 24.7, 46.7], [3, 'Nairobi', -1.3, 36.8], [3, 'Moscow', 55.75, 37.6], [3, 'Istanbul', 41, 29],
  [2, 'Kyiv', 50.45, 30.5], [2, 'Athens', 38, 23.7], [2, 'Cairo', 30, 31.2], [2, 'Cape Town', -33.9, 18.4],
  [1, 'Lagos', 6.5, 3.4], [1, 'Rome', 41.9, 12.5], [1, 'Warsaw', 52.2, 21], [1, 'Berlin', 52.5, 13.4], [1, 'Paris', 48.9, 2.35], [1, 'Madrid', 40.4, -3.7],
  [0, 'London', 51.5, -0.1], [0, 'Dublin', 53.3, -6.3], [0, 'Lisbon', 38.7, -9.1], [0, 'Dakar', 14.7, -17.4], [-1, 'Praia', 14.9, -23.5], [-2, 'Nuuk', 64.2, -51.7],
  [-3, 'São Paulo', -23.55, -46.6], [-3, 'Buenos Aires', -34.6, -58.4], [-3, 'Santiago', -33.45, -70.7], [-3.5, 'St. John’s', 47.6, -52.7],
  [-4, 'Halifax', 44.65, -63.6], [-4, 'San Juan', 18.5, -66.1], [-4, 'Caracas', 10.5, -66.9],
  [-5, 'New York', 40.7, -74], [-5, 'Toronto', 43.7, -79.4], [-5, 'Miami', 25.8, -80.2], [-5, 'Bogotá', 4.7, -74.1], [-5, 'Lima', -12, -77],
  [-6, 'Mexico City', 19.4, -99.1], [-6, 'Houston', 29.8, -95.4], [-6, 'Chicago', 41.9, -87.6], [-7, 'Denver', 39.7, -105], [-7, 'Phoenix', 33.4, -112.1],
  [-8, 'Los Angeles', 34.05, -118.2], [-8, 'San Francisco', 37.8, -122.4], [-8, 'Seattle', 47.6, -122.3], [-9, 'Anchorage', 61.2, -149.9], [-10, 'Honolulu', 21.3, -157.9],
].map(([off, city, lat, lon]) => ({ off, city, lat, lon }));

// when he is over each stop, in hours after takeoff: midnight there, shared out when several cities have it together
STOPS.forEach((s, i) => {
  const first = STOPS.findIndex((x) => x.off === s.off), same = STOPS.filter((x) => x.off === s.off).length;
  const next = STOPS[first + same];
  s.h = 14 - s.off + (next ? ((i - first) / same) * Math.min(1, s.off - next.off) : 0);
});
export const HOURS = 24;

const rad = Math.PI / 180;
export const vec = (lat, lon) => { const a = lat * rad, b = lon * rad; return [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]; };

// where he is after `h` hours: a point on the great circle between two stops
export function at(h) {
  const t = Math.min(HOURS, Math.max(0, h));
  let i = STOPS.findIndex((s) => s.h > t) - 1;
  if (i < 0) i = t <= 0 ? 0 : STOPS.length - 1;
  const A = STOPS[i], B = STOPS[i + 1] || A, k = B === A ? 0 : (t - A.h) / (B.h - A.h);
  const a = vec(A.lat, A.lon), b = vec(B.lat, B.lon), dot = Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]), w = Math.acos(dot);
  const p = w < 1e-6 ? a : a.map((x, j) => (Math.sin((1 - k) * w) * x + Math.sin(k * w) * b[j]) / Math.sin(w));
  return { p, i, from: A, to: B, k };
}

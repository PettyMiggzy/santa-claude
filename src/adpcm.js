// IMA ADPCM, 4 bits a sample: a quarter of the size, tiny code, runs on the server and in the browser.
// Layout: rate (u32), samples (u32), first sample (i16), first step index (u8), 0, then two samples a byte.
const ST = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
const IX = [-1, -1, -1, -1, 2, 4, 6, 8];
const step = (s, c) => {
  const d = ST[s.i];
  let v = d >> 3;
  if (c & 1) v += d >> 2;
  if (c & 2) v += d >> 1;
  if (c & 4) v += d;
  s.p = Math.max(-32768, Math.min(32767, c & 8 ? s.p - v : s.p + v));
  s.i = Math.max(0, Math.min(88, s.i + IX[c & 7]));
};

export function encode(pcm, rate) {
  const out = new Uint8Array(12 + ((pcm.length + 1) >> 1)), dv = new DataView(out.buffer), s = { p: pcm[0] || 0, i: 0 };
  dv.setUint32(0, rate, true); dv.setUint32(4, pcm.length, true); dv.setInt16(8, s.p, true);
  for (let n = 0; n < pcm.length; n++) {
    let d = pcm[n] - s.p, c = 0, q = ST[s.i];
    if (d < 0) { c = 8; d = -d; }
    if (d >= q) { c |= 4; d -= q; }
    q >>= 1; if (d >= q) { c |= 2; d -= q; }
    q >>= 1; if (d >= q) c |= 1;
    step(s, c);
    out[12 + (n >> 1)] |= n & 1 ? c << 4 : c;
  }
  return out;
}

export function decode(buf) {
  const dv = new DataView(buf), rate = dv.getUint32(0, true), n = Math.min(dv.getUint32(4, true), (buf.byteLength - 12) * 2);
  const s = { p: dv.getInt16(8, true), i: 0 }, pcm = new Int16Array(n);
  for (let k = 0; k < n; k++) { const b = dv.getUint8(12 + (k >> 1)); step(s, k & 1 ? b >> 4 : b & 15); pcm[k] = s.p; }
  return { pcm, rate };
}

/** A playable WAV file, for an ordinary <audio> (it also plays when an iPhone is on silent). */
export function wavBlob({ pcm, rate }) {
  const h = new DataView(new ArrayBuffer(44)), t = (o, s) => [...s].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0))), L = pcm.length * 2;
  t(0, 'RIFF'); h.setUint32(4, 36 + L, true); t(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true);
  h.setUint32(24, rate, true); h.setUint32(28, rate * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); t(36, 'data'); h.setUint32(40, L, true);
  return new Blob([h, pcm], { type: 'audio/wav' });
}

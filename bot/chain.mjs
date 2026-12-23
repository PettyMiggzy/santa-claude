// The coin's live trade feed. A free Solana WebSocket tells us at once that a transaction touched the mint, a free RPC
// gives its details, and a slow poll catches anything the socket missed. Several public endpoints are used in turn.
export const WSOL = 'So11111111111111111111111111111111111111112';
const USD = new Set(['EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB']);
const list = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
export const RPCS = ['https://api.mainnet-beta.solana.com', 'https://api.mainnet.solana.com', 'https://solana.leorpc.com/?api_key=FREE'];
export const SOCKETS = ['wss://api.mainnet-beta.solana.com', 'wss://api.mainnet.solana.com'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function createRpc({ urls = list(process.env.SOLANA_RPC), fetchFn = (...a) => fetch(...a) } = {}) {
  const eps = [...urls, ...RPCS].map((url) => ({ url, rest: 0, ok: 0, bad: 0 }));
  let id = 0;
  return {
    eps,
    /** Tries the endpoints in order of who is rested; a limited or failing one sits out for a while. */
    async call(method, params, tries = 8) {
      let last;
      for (let i = 0; i < tries; i++) {
        const now = Date.now(), ep = eps.find((e) => e.rest <= now) || eps.reduce((a, b) => (a.rest < b.rest ? a : b));
        if (ep.rest > now) await sleep(Math.min(ep.rest - now, 5000));
        try {
          const r = await fetchFn(ep.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }), signal: AbortSignal.timeout(9000) });
          const j = await r.json();
          if (j.error) throw new Error(`${j.error.code} ${j.error.message}`);
          if (j.result == null && method === 'getTransaction') throw new Error('not there yet');
          ep.ok++;
          return j.result;
        } catch (e) { ep.bad++; ep.rest = Date.now() + (/429|-32\d{3}|Too many/i.test(e.message) ? 2500 : 1200); last = e; }
      }
      throw new Error(`${method}: ${last?.message}`);
    },
  };
}

/** What a transaction did with the coin: { type: 'buy' | 'sell' | 'burn', wallet, tokens, quote, unit, before, after } or null. */
export function readTx(tx, mint) {
  if (!tx?.meta || tx.meta.err) return null;
  const signers = tx.transaction.message.accountKeys.filter((k) => k.signer).map((k) => k.pubkey);
  const own = new Map();
  const add = (rows, side) => { for (const b of rows || []) {
    const kind = b.mint === mint ? 'coin' : b.mint === WSOL ? 'sol' : USD.has(b.mint) ? 'usd' : null;
    if (!kind || !b.owner) continue;
    const o = own.get(b.owner) || own.set(b.owner, { coin: [0, 0], sol: [0, 0], usd: [0, 0] }).get(b.owner);
    o[kind][side] += Number(b.uiTokenAmount.amount) / 10 ** b.uiTokenAmount.decimals;
  } };
  add(tx.meta.preTokenBalances, 0); add(tx.meta.postTokenBalances, 1);
  const d = (o, k) => o[k][1] - o[k][0], EPS = 1e-6;
  let pool = { coin: 0, sol: 0, usd: 0 }, total = 0; const people = [];
  for (const [wallet, o] of own) {
    const c = d(o, 'coin'); total += c;
    const q = d(o, 'sol') || d(o, 'usd');
    if (!signers.includes(wallet) && Math.abs(c) > EPS && c * q < 0) { pool.coin += c; pool.sol += d(o, 'sol'); pool.usd += d(o, 'usd'); }
    else if (Math.abs(c) > EPS) people.push({ wallet, c, before: o.coin[0], after: o.coin[1], signer: signers.includes(wallet) });
  }
  const base = { sig: tx.transaction.signatures[0], time: tx.blockTime * 1000, slot: tx.slot };
  if (Math.abs(pool.coin) > EPS) {
    const type = pool.coin < 0 ? 'buy' : 'sell', dir = type === 'buy' ? 1 : -1;
    const who = people.filter((p) => p.c * dir > 0).sort((a, b) => b.signer - a.signer || Math.abs(b.c) - Math.abs(a.c))[0];
    if (!who) return null;                                     // in and out in one transaction: nobody ended up with more
    const unit = Math.abs(pool.sol) > EPS ? 'SOL' : 'USD';
    return { ...base, type, wallet: who.wallet, tokens: Math.abs(who.c), quote: Math.abs(unit === 'SOL' ? pool.sol : pool.usd), unit, before: who.before, after: who.after };
  }
  if (total < -1) { const who = people.filter((p) => p.c < 0).sort((a, b) => a.c - b.c)[0]; return { ...base, type: 'burn', wallet: who?.wallet || signers[0], tokens: -total }; }
  return null;
}

/** Volume bots buy and sell the same coins over and over. A wallet like that is never announced as a buyer. */
export function createLedger(saved = {}) {
  const w = saved, DAY = 86400e3;
  return {
    data: w,
    churner(wallet) { const x = w[wallet]; return !!x && x.sells >= 2 && x.out >= x.in * 0.7; },
    known: (wallet) => !!w[wallet],
    add(t) {
      if (t.type === 'burn') return;
      const x = (w[t.wallet] ||= { in: 0, out: 0, buys: 0, sells: 0, at: 0 });
      if (t.type === 'buy') { x.in += t.tokens; x.buys++; } else { x.out += t.tokens; x.sells++; }
      x.at = Math.max(x.at, t.time);
      const ids = Object.keys(w); if (ids.length > 3000) for (const k of ids) if (w[k].at < Date.now() - 7 * DAY) delete w[k];
    },
  };
}

/** Calls onTrade(trade, old) for every trade, oldest first. `old` marks the ones from before the bot started. */
export function createFeed({ mint, rpc, onTrade, log = () => {}, sockets = [...list(process.env.SOLANA_WSS), ...SOCKETS], last = null, pollMs = 45000, history = 60, WS = globalThis.WebSocket }) {
  const seen = new Set(), queue = []; let busy = false, stop = false, ws = null, n = 0, beat = 0;
  const s = { socket: '', live: false, trades: 0, last, lastEvent: 0 };
  const push = (sig, old) => { if (seen.has(sig)) return; seen.add(sig); if (seen.size > 4000) seen.delete(seen.values().next().value); queue.push({ sig, old, tries: 0 }); work(); };
  async function work() {
    if (busy) return; busy = true;
    while (queue.length && !stop) {
      const q = queue.shift();
      try {
        const tx = await rpc.call('getTransaction', [q.sig, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 1, commitment: 'confirmed' }]);
        const t = readTx(tx, mint);
        if (t) { s.trades++; await onTrade(t, q.old); }
      } catch (e) { if (++q.tries < 4) queue.push(q); else log('gave up on', q.sig.slice(0, 8), e.message); }
      await sleep(q.old ? 700 : 150);
    }
    busy = false;
  }
  async function poll(first) {
    try {
      const rows = await rpc.call('getSignaturesForAddress', [mint, { limit: first && !s.last ? history : 200, ...(s.last ? { until: s.last } : {}), commitment: 'confirmed' }]);
      const fresh = first && !s.last;                          // very first start: learn from the past, never post it
      for (const r of rows.slice().reverse()) if (!r.err) push(r.signature, fresh || r.blockTime * 1000 < Date.now() - 20 * 60e3);
      if (rows[0]) s.last = rows[0].signature;
    } catch (e) { log('poll:', e.message); }
  }
  function connect() {
    if (stop) return;
    const url = sockets[n++ % sockets.length]; let ok = false; s.socket = url.replace(/\?.*/, ''); beat = Date.now();
    ws = new WS(url);
    ws.onopen = () => ws.send(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'logsSubscribe', params: [{ mentions: [mint] }, { commitment: 'confirmed' }] }));
    ws.onmessage = (m) => {
      beat = Date.now(); let j; try { j = JSON.parse(m.data); } catch { return; }
      if (j.id === 1 && j.result != null) { ok = s.live = true; log('live on', s.socket); poll(false); }
      const v = j.params?.result?.value; if (v && !v.err) { s.lastEvent = Date.now(); push(v.signature, false); }
    };
    ws.onerror = () => {};
    ws.onclose = () => { s.live = false; if (!stop) setTimeout(connect, ok ? 1500 : 8000); };
  }
  return {
    s, push,
    async start() {
      await poll(true); connect();
      const a = setInterval(() => poll(false), pollMs);
      // free sockets drop quietly: ask for a sign of life, and start again after two silent minutes
      const b = setInterval(() => { if (ws?.readyState === 1) ws.send('{"jsonrpc":"2.0","id":9,"method":"getHealth"}'); if (Date.now() - beat > 120e3) { beat = Date.now(); try { ws.close(); } catch {} } }, 30000);
      this.stop = () => { stop = true; clearInterval(a); clearInterval(b); try { ws.close(); } catch {} };
    },
    stop() {},
  };
}

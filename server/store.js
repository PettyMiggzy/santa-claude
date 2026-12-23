// Tiny key-value store for quotas, cookies and clip jobs.
// Uses Upstash Redis over REST when configured (Vercel → Storage → Upstash Redis
// sets KV_REST_API_URL / KV_REST_API_TOKEN), otherwise an in-memory map
// (fine for local dev; on serverless it resets between instances).
const mem = new Map(); // key -> { v, exp }

function memGet(k) {
  const e = mem.get(k);
  if (!e) return null;
  if (e.exp && e.exp < Date.now()) {
    mem.delete(k);
    return null;
  }
  return e.v;
}

export function store(env = {}) {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;

  if (url && token) {
    const call = async (cmds) => {
      const r = await fetch(`${url.replace(/\/$/, '')}/pipeline`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(cmds),
      });
      if (!r.ok) throw new Error(`kv ${r.status}`);
      return (await r.json()).map((x) => x.result);
    };
    return {
      persistent: true,
      async get(k) {
        const [v] = await call([['GET', k]]);
        return v == null ? null : JSON.parse(v);
      },
      async mget(keys) {
        if (!keys.length) return [];
        const [v] = await call([['MGET', ...keys]]);
        return (v || []).map((x) => (x == null ? null : JSON.parse(x)));
      },
      async set(k, v, ttl) {
        await call([ttl ? ['SET', k, JSON.stringify(v), 'EX', ttl] : ['SET', k, JSON.stringify(v)]]);
      },
      async incr(k, by, ttl) {
        const [v] = await call(ttl ? [['INCRBY', k, by], ['EXPIRE', k, ttl]] : [['INCRBY', k, by]]);
        return Number(v);
      },
      // set only if missing (true when this call set it)
      async claim(k, v, ttl) {
        const [r] = await call([ttl ? ['SET', k, JSON.stringify(v), 'NX', 'EX', ttl] : ['SET', k, JSON.stringify(v), 'NX']]);
        return r === 'OK';
      },
      async push(k, v, max) {
        await call([['LPUSH', k, v], ['LTRIM', k, 0, max - 1]]);
      },
      async list(k, n) {
        const [v] = await call([['LRANGE', k, 0, n - 1]]);
        return v || [];
      },
      async zincr(k, by, member) {
        await call([['ZINCRBY', k, by, member]]);
      },
      async ztop(k, n) {
        const [v] = await call([['ZREVRANGE', k, 0, n - 1]]);
        return v || [];
      },
    };
  }

  return {
    persistent: false,
    async get(k) {
      return memGet(k);
    },
    async mget(keys) {
      return keys.map(memGet);
    },
    async set(k, v, ttl) {
      mem.set(k, { v, exp: ttl ? Date.now() + ttl * 1000 : 0 });
    },
    async incr(k, by, ttl) {
      const v = (Number(memGet(k)) || 0) + by;
      mem.set(k, { v, exp: ttl ? Date.now() + ttl * 1000 : 0 });
      return v;
    },
    async claim(k, v, ttl) {
      if (memGet(k) != null) return false;
      mem.set(k, { v, exp: ttl ? Date.now() + ttl * 1000 : 0 });
      return true;
    },
    async push(k, v, max) {
      const l = [v, ...(memGet(k) || [])].slice(0, max);
      mem.set(k, { v: l, exp: 0 });
    },
    async list(k, n) {
      return (memGet(k) || []).slice(0, n);
    },
    async zincr(k, by, member) {
      const z = memGet(k) || {};
      z[member] = (z[member] || 0) + by;
      mem.set(k, { v: z, exp: 0 });
    },
    async ztop(k, n) {
      return Object.entries(memGet(k) || {}).sort((a, b) => b[1] - a[1]).slice(0, n).map((e) => e[0]);
    },
  };
}

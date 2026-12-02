// Single-use signature nonces and a coarse publication rate limit.
// Serverless instances share nothing in memory, so production uses Upstash Redis (REST, no SDK).
// The in-memory store is only for local Vite dev and the Anvil test harness.

export interface NonceStore {
  /** Atomically records `key` for `ttlMs`. Returns false if it was already used. */
  claim(key: string, ttlMs: number): Promise<boolean>;
  /** Returns false when more than `limit` publications happened in the current window. */
  allow(limit: number, windowMs: number): Promise<boolean>;
}

export function memoryNonceStore(): NonceStore {
  const used = new Map<string, number>();
  const hits: number[] = [];
  return {
    async claim(key, ttlMs) {
      const now = Date.now();
      for (const [k, expiry] of used) if (expiry <= now) used.delete(k);
      if (used.has(key)) return false;
      used.set(key, now + ttlMs);
      return true;
    },
    async allow(limit, windowMs) {
      const now = Date.now();
      while (hits.length && hits[0] <= now - windowMs) hits.shift();
      if (hits.length >= limit) return false;
      hits.push(now);
      return true;
    },
  };
}

export function upstashNonceStore(url: string, token: string): NonceStore {
  const base = new URL(url);
  if (base.protocol !== 'https:') throw Error('La URL REST de Upstash debe usar HTTPS.');
  async function command(...args: (string | number)[]) {
    const response = await fetch(base.href, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args.map(String)), redirect: 'error', signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw Error(`Upstash HTTP ${response.status}`);
    const { result, error } = await response.json() as { result?: unknown; error?: string };
    if (error) throw Error(error);
    return result;
  }
  return {
    async claim(key, ttlMs) {
      return await command('SET', `dafc:nonce:${key}`, '1', 'NX', 'PX', Math.max(1, Math.ceil(ttlMs))) === 'OK';
    },
    async allow(limit, windowMs) {
      const bucket = `dafc:rate:${Math.floor(Date.now() / windowMs)}`;
      const count = Number(await command('INCR', bucket));
      if (count === 1) await command('PEXPIRE', bucket, windowMs * 2);
      return count <= limit;
    },
  };
}

type Env = Record<string, string | undefined>;
/** Upstash when configured (Vercel Marketplace sets either name pair). On Vercel it is mandatory. */
export function nonceStoreFromEnv(env: Env): NonceStore {
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
  if (url && token) return upstashNonceStore(url, token);
  if (env.VERCEL) throw Error('Configurá UPSTASH_REDIS_REST_URL y UPSTASH_REDIS_REST_TOKEN en Vercel.');
  return memoryNonceStore();
}

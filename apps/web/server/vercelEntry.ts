// Vercel Function entry (Build Output API, Node launcher). Bundled by scripts/vercel-output.mjs into
// .vercel/output/functions/api/**.func. Secrets come from server-only env vars (no VITE_ prefix).
import type { IncomingMessage, ServerResponse } from 'node:http';
import { allowedOriginsFromEnv, createPublisher } from './publish';
import { nonceStoreFromEnv } from './nonceStore';
import { send, sendJson, toRequest } from './node';
import { createGraphqlProxy } from './graphql';

let publisher: ReturnType<typeof createPublisher> | undefined;
function instance() {
  publisher ??= createPublisher({
    jwt: process.env.PINATA_JWT,
    gateway: process.env.PINATA_GATEWAY || undefined,
    store: nonceStoreFromEnv(process.env),
    allowedOrigins: allowedOriginsFromEnv(process.env),
  });
  return publisher;
}

const header = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.split(',')[0].trim();

let graphql: ReturnType<typeof createGraphqlProxy> | undefined;

export function handler(kind: 'consultation' | 'binding' | 'content' | 'graphql') {
  return async (req: IncomingMessage, res: ServerResponse) => {
    try {
      const proto = header(req.headers['x-forwarded-proto']) ?? 'https';
      const host = header(req.headers['x-forwarded-host']) ?? header(req.headers.host);
      if (!host) return sendJson(res, 400, { error: 'Host requerido.' });
      const request = toRequest(req, `${proto}://${host}`);
      if (kind === 'graphql') {
        graphql ??= createGraphqlProxy(process.env.SUBGRAPH_URL, process.env.GRAPH_API_KEY);
        return await send(res, await graphql(request));
      }
      if (kind !== 'content') return await send(res, await instance().publish(request, kind === 'binding'));
      const url = new URL(request.url);
      const digest = url.searchParams.get('digest') ?? url.pathname.split('/').pop() ?? '';
      return await send(res, await instance().content(request, digest));
    } catch (e) {
      return sendJson(res, 503, { error: (e as Error).message });
    }
  };
}

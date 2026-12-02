// GET /api/graphql?op=meta | op=logs&block=N&from=B&to=B&after=ID
// Allow-listed queries to the DAFC subgraph. The API key stays server-side, and GET responses are CDN-cacheable,
// so many visitors share one upstream query. Never forwards arbitrary GraphQL.
const ID = /^\d{12}-(\d{6})?$/;
const BLOCK = /^\d{1,12}$/;
export const PAGE = 1000;

const META = `{ _meta { block { number hash } hasIndexingErrors } }`;
const LOGS = `query ($block: Int!, $from: BigInt!, $to: BigInt!, $after: String!) {
  logs(first: ${PAGE}, orderBy: id, block: { number: $block },
    where: { id_gt: $after, blockNumber_gte: $from, blockNumber_lte: $to }) {
    id contract eventName args blockNumber blockHash timestamp transactionHash transactionIndex logIndex
  }
}`;

const json = (status: number, data: object, cache = 'no-store') => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': cache },
});

export function createGraphqlProxy(subgraphUrl?: string, apiKey?: string) {
  return async function handle(request: Request): Promise<Response> {
    if (request.method !== 'GET') return json(405, { error: 'Usá GET.' });
    if (!subgraphUrl) return json(503, { error: 'Indexador no configurado (SUBGRAPH_URL).' });
    const params = new URL(request.url).searchParams;
    let body: { query: string; variables?: Record<string, unknown> };
    let cache: string;
    if (params.get('op') === 'meta') {
      body = { query: META };
      cache = 'public, s-maxage=5, stale-while-revalidate=10';
    } else if (params.get('op') === 'logs') {
      const [block, from, to, after] = ['block', 'from', 'to', 'after'].map(k => params.get(k) ?? '');
      if (!BLOCK.test(block) || !BLOCK.test(from) || !BLOCK.test(to) || !ID.test(after)) return json(400, { error: 'Parámetros inválidos.' });
      body = { query: LOGS, variables: { block: Number(block), from, to, after } };
      // Pinned to a block, so the page does not change; keep the TTL modest in case of a deep reorg.
      cache = 'public, s-maxage=600, stale-while-revalidate=600';
    } else return json(400, { error: 'Operación desconocida.' });
    try {
      const upstream = await fetch(subgraphUrl, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
        headers: { 'Content-Type': 'application/json', ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) },
        body: JSON.stringify(body),
      });
      const result = await upstream.json() as { data?: unknown; errors?: unknown };
      if (!upstream.ok || result.errors || !result.data) return json(502, { error: 'El indexador no respondió correctamente.' });
      return json(200, { data: result.data }, cache);
    } catch {
      return json(502, { error: 'Indexador no disponible.' });
    }
  };
}

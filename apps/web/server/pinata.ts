import type { IncomingMessage, ServerResponse } from 'node:http';
import { recoverMessageAddress, type Hex } from 'viem';
import type { Plugin } from 'vite';
import { client, manifest, read, validateDeployment, votingAvailable } from '../src/lib/chain';
import { MAX_CONTENT_BYTES } from '../src/features/voting/proposal';
import { markdownSheet, publicationMessage, publicationWindow, pinataPath, validCid } from '../src/features/voting/markdown';

class RequestError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

async function readPublication(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 6 * MAX_CONTENT_BYTES + 1024) throw new RequestError(413, 'Solicitud demasiado grande.');
    chunks.push(chunk);
  }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new RequestError(400, 'Solicitud JSON inválida.'); }
  if (typeof body?.markdown !== 'string' || !Number.isSafeInteger(body.issuedAt)
    || typeof body.nonce !== 'string' || !/^[a-f0-9-]{36}$/.test(body.nonce) || typeof body.signature !== 'string' || !/^0x[0-9a-f]{130}$/i.test(body.signature)) {
    throw new RequestError(400, 'Solicitud de publicación inválida.');
  }
  return body as { markdown: string; issuedAt: number; nonce: string; signature: Hex };
}

export function pinataPublication(jwt: string | undefined): Plugin {
  const used = new Map<string, number>();
  let pending = false;
  function respond(res: ServerResponse, status: number, data: object) {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(data));
  }
  async function publish(req: IncomingMessage, res: ServerResponse, origin: string) {
    let locked = false;
    try {
      if (req.method !== 'POST') throw new RequestError(405, 'Usá POST.');
      if (req.headers.origin !== origin || req.headers.host !== new URL(origin).host) throw new RequestError(403, 'Origen no autorizado.');
      if (!req.headers['content-type']?.startsWith('application/json')) throw new RequestError(415, 'Se requiere JSON.');
      if (!jwt) throw new RequestError(503, 'Configurá PINATA_JWT en apps/web/.env.local y reiniciá Vite.');
      const { markdown, issuedAt, nonce, signature } = await readPublication(req);
      let sheet;
      try { sheet = markdownSheet(markdown); }
      catch (e) { throw new RequestError(400, (e as Error).message); }
      const now = Date.now();
      const expires = issuedAt + publicationWindow;
      if (issuedAt > now + 5000 || expires <= now) throw new RequestError(400, 'Firma vencida. Volvé a publicar.');
      const message = publicationMessage(origin, manifest.deploymentBlockHash, sheet.hash, issuedAt, nonce);
      let account;
      try { account = await recoverMessageAddress({ message, signature }); }
      catch { throw new RequestError(403, 'Firma inválida.'); }
      if (pending) throw new RequestError(429, 'Hay otra publicación en curso. Reintentá en unos segundos.');
      pending = locked = true;
      for (const [key, expiry] of used) if (expiry <= now) used.delete(key);
      const key = `${account}:${nonce}`;
      if (used.has(key)) throw new RequestError(409, 'Esta firma ya se usó. Volvé a publicar.');
      if (used.size >= 100) throw new RequestError(429, 'Límite temporal de publicaciones alcanzado.');
      const blockNumber = await client.getBlockNumber();
      await validateDeployment(blockNumber);
      const [council, current] = await Promise.all([
        read<boolean>('ClubGovernance', 'isCouncil', [account], blockNumber),
        read<boolean>('ClubRegistry', manifest.schemaVersion === 4 ? 'isCurrent' : 'isMember', [account], blockNumber),
      ]);
      if (!votingAvailable || !council || !current) throw new RequestError(403, 'Se requiere un consejero habilitado.');
      used.set(key, expires);
      const form = new FormData();
      form.append('file', new Blob([markdown], { type: 'text/markdown' }), 'consulta.md');
      form.append('network', 'public');
      let upload;
      try {
        upload = await fetch('https://uploads.pinata.cloud/v3/files', {
          method: 'POST', headers: { Authorization: `Bearer ${jwt}` }, body: form,
          redirect: 'error', signal: AbortSignal.timeout(15000),
        });
        if (!upload.ok) throw Error('HTTP');
        const { data } = await upload.json();
        if (!validCid(data?.cid)) throw Error('CID');
        respond(res, 201, { cid: data.cid });
      } catch {
        throw new RequestError(502, 'Pinata no confirmó la publicación. Revisá la configuración y reintentá.');
      }
    } catch (e) {
      if (e instanceof RequestError) respond(res, e.status, { error: e.message });
      else respond(res, 503, { error: 'No se pudo verificar el despliegue local para publicar.' });
    } finally { if (locked) pending = false; }
  }
  return {
    name: 'dafc-pinata-publication',
    configureServer(server) {
      const origin = `http://127.0.0.1:${server.config.server.port}`;
      server.middlewares.use((req, res, next) => {
        if (req.url !== pinataPath) return next();
        void publish(req, res, origin);
      });
    },
  };
}

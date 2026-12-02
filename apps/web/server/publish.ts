// Framework-agnostic IPFS publication handlers (Web Request → Response).
// Used by the Vercel Functions in apps/web/api and by the local Vite middleware in server/pinata.ts.
import { maxUint256, recoverMessageAddress, type Hex } from 'viem';
import { client, contracts, manifest, monthlyMembership, read, validateDeployment, votingAvailable } from '../src/lib/chain';
import { MAX_CONTENT_BYTES } from '../src/features/voting/proposal';
import { markdownSheet, publicationMessage, publicationWindow, validCid } from '../src/features/voting/markdown';
import { bindingMarkdown, bindingPublicationMessage } from '../src/features/binding/bindingContent';
import { bindingIpfs, pinataUploadUrl } from './bindingIpfs';
import type { NonceStore } from './nonceStore';

class RequestError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
const json = (status: number, data: object) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});
const MAX_BODY = 6 * MAX_CONTENT_BYTES + 1024;

async function readLimited(request: Request): Promise<Uint8Array> {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY) throw new RequestError(413, 'Solicitud demasiado grande.');
  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BODY) { await reader.cancel(); throw new RequestError(413, 'Solicitud demasiado grande.'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
}

async function readPublication(request: Request) {
  let body;
  try { body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await readLimited(request))); }
  catch (e) { if (e instanceof RequestError) throw e; throw new RequestError(400, 'Solicitud JSON inválida.'); }
  if (typeof body?.markdown !== 'string' || !Number.isSafeInteger(body.issuedAt)
    || typeof body.nonce !== 'string' || !/^[a-f0-9-]{36}$/.test(body.nonce) || typeof body.signature !== 'string' || !/^0x[0-9a-f]{130}$/i.test(body.signature)) {
    throw new RequestError(400, 'Solicitud de publicación inválida.');
  }
  return body as { markdown: string; issuedAt: number; nonce: string; signature: Hex; revision?: unknown };
}

export interface PublisherOptions {
  jwt?: string;
  gateway?: string;
  store: NonceStore;
  /** Optional allow-list (e.g. the production domain). The request's own origin must always match the signed one. */
  allowedOrigins?: string[];
}

export function createPublisher({ jwt, gateway, store, allowedOrigins = [] }: PublisherOptions) {
  const ipfs = bindingIpfs(jwt, gateway);

  // The origin is part of the signed message, so a signature for one deployment cannot be replayed on another.
  function originOf(request: Request) {
    const origin = new URL(request.url).origin;
    if (request.headers.get('origin') !== origin) throw new RequestError(403, 'Origen no autorizado.');
    if (allowedOrigins.length && !allowedOrigins.includes(origin)) throw new RequestError(403, 'Origen no autorizado.');
    return origin;
  }

  async function publish(request: Request, binding: boolean): Promise<Response> {
    try {
      if (request.method !== 'POST') throw new RequestError(405, 'Usá POST.');
      const origin = originOf(request);
      if (!request.headers.get('content-type')?.startsWith('application/json')) throw new RequestError(415, 'Se requiere JSON.');
      if (!jwt) throw new RequestError(503, 'Configurá PINATA_JWT (apps/web/.env.local o variables de Vercel).');
      const { markdown, issuedAt, nonce, signature, revision } = await readPublication(request);
      const module = contracts.ClubBindingProposals?.address;
      let content;
      let sheet;
      try {
        if (binding) content = await bindingMarkdown(markdown);
        else sheet = markdownSheet(markdown);
      } catch (e) { throw new RequestError(400, (e as Error).message); }
      if (binding && (typeof revision !== 'string' || !/^[1-9][0-9]{0,77}$/.test(revision)
        || BigInt(revision) > maxUint256)) throw new RequestError(400, 'Revisión inválida.');
      if (binding && ((manifest.schemaVersion !== 5 && manifest.schemaVersion !== 6) || !module)) throw new RequestError(409, 'Instancia sin propuestas vinculantes.');
      const now = Date.now();
      const expires = issuedAt + publicationWindow;
      if (issuedAt > now + 5000 || expires <= now) throw new RequestError(400, 'Firma vencida. Volvé a publicar.');
      const message = content
        ? bindingPublicationMessage(origin, manifest.deploymentBlockHash, module!, revision as string, content.digest, expires, nonce, manifest.chainId)
        : publicationMessage(origin, manifest.deploymentBlockHash, sheet!.hash, issuedAt, nonce, manifest.chainId);
      let account;
      try { account = await recoverMessageAddress({ message, signature }); }
      catch { throw new RequestError(403, 'Firma inválida.'); }
      if (!await store.allow(30, 60000)) throw new RequestError(429, 'Límite temporal de publicaciones alcanzado.');
      const blockNumber = await client.getBlockNumber();
      await validateDeployment(blockNumber);
      const [council, current] = await Promise.all([
        read<boolean>('ClubGovernance', 'isCouncil', [account], blockNumber),
        read<boolean>('ClubRegistry', monthlyMembership ? 'isCurrent' : 'isMember', [account], blockNumber),
      ]);
      if ((!binding && !votingAvailable) || !council || !current) throw new RequestError(403, 'Se requiere un consejero habilitado.');
      const key = `${account}:${nonce}`;
      if (content) {
        const [record, window, block] = await Promise.all([
          read<{ state: number; digest: Hex; councilClosesAt: bigint }>('ClubBindingProposals', 'getRevision', [BigInt(revision as string)], blockNumber),
          read<bigint>('ClubBindingProposals', 'WINDOW', [], blockNumber),
          client.getBlock({ blockNumber }),
        ]);
        if (record.state !== 2 || block.timestamp < record.councilClosesAt || block.timestamp >= record.councilClosesAt + window) {
          throw new RequestError(409, 'La revisión está fuera de la ventana de publicación.');
        }
        if (record.digest !== content.digest) throw new RequestError(409, 'El Markdown difiere del aprobado.');
        if (expires <= Date.now()) throw new RequestError(400, 'Firma vencida. Volvé a publicar.');
        if (!await store.claim(key, expires - Date.now())) throw new RequestError(409, 'Esta firma ya se usó. Volvé a publicar.');
        try { await ipfs.put(content); }
        catch { throw new RequestError(502, 'Pinata no confirmó el CID y los bytes aprobados. Firmá de nuevo para reintentar.'); }
        return json(201, { cid: content.cid, digest: content.digest, reference: content.reference });
      }
      if (!await store.claim(key, expires - Date.now())) throw new RequestError(409, 'Esta firma ya se usó. Volvé a publicar.');
      const form = new FormData();
      form.append('file', new Blob([markdown], { type: 'text/markdown' }), 'consulta.md');
      form.append('network', 'public');
      try {
        const upload = await fetch(pinataUploadUrl, {
          method: 'POST', headers: { Authorization: `Bearer ${jwt}` }, body: form,
          redirect: 'error', signal: AbortSignal.timeout(15000),
        });
        if (!upload.ok) throw Error('HTTP');
        const { data } = await upload.json();
        if (!validCid(data?.cid)) throw Error('CID');
        return json(201, { cid: data.cid });
      } catch {
        throw new RequestError(502, 'Pinata no confirmó la publicación. Revisá la configuración y reintentá.');
      }
    } catch (e) {
      if (e instanceof RequestError) return json(e.status, { error: e.message });
      return json(503, { error: `No se pudo verificar el despliegue de ${manifest.networkName} para publicar.` });
    }
  }

  async function content(request: Request, digest: string): Promise<Response> {
    if (request.method !== 'GET') return json(405, { error: 'Usá GET.' });
    const origin = new URL(request.url).origin;
    if (allowedOrigins.length && !allowedOrigins.includes(origin)) return json(403, { error: 'Origen no autorizado.' });
    if (!/^0x[0-9a-f]{64}$/.test(digest)) return json(400, { error: 'Digest inválido.' });
    try {
      const { bytes } = await ipfs.get(digest);
      // Content-addressed and verified against the digest: safe to cache at the edge.
      return new Response(bytes as BodyInit, { status: 200, headers: {
        'Content-Type': 'application/octet-stream', 'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=300, s-maxage=86400, immutable',
      } });
    } catch { return json(502, { error: 'Bloque IPFS indisponible o inválido.' }); }
  }

  return { publish, content };
}

type Env = Record<string, string | undefined>;
export const allowedOriginsFromEnv = (env: Env) =>
  (env.DAFC_ALLOWED_ORIGINS ?? '').split(',').map(o => o.trim()).filter(Boolean);

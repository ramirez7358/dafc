import { keccak256, type Hex } from 'viem';
import { MAX_CONTENT_BYTES, metadataUrl, strictJson, parseProposal, type Proposal } from './proposal';
import { markdownSheet } from './markdown';
export { MAX_CONTENT_BYTES, IPFS_GATEWAY, metadataUrl } from './proposal';
export type Metadata = { title: string; motivation: string; expectedResult: string; schemaVersion?: never } | Proposal | { title: string; markdown: string; schemaVersion?: never };
// Undefined title is reserved for editorial history copies with no consultation anchor.
export function validateMetadata(bytes: Uint8Array, title: string | undefined, hash: Hex): Metadata {
  if (bytes.byteLength > MAX_CONTENT_BYTES) throw Error('Contenido excede 16 KiB.');
  if (keccak256(bytes).toLowerCase() !== hash.toLowerCase()) throw Error('Integridad inválida: hash distinto de los bytes comprometidos.');
  const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  if (title !== undefined && decoded.startsWith('# ')) {
    if (markdownSheet(decoded).title !== title) throw Error('Título distinto del título on-chain.');
    return { title, markdown: decoded };
  }
  const value: unknown = strictJson(decoded);
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Esquema JSON inválido.');
  const record = value as Record<string, unknown>;
  if (Object.hasOwn(record, 'schemaVersion')) {
    const proposal = parseProposal(record);
    if (title !== undefined && proposal.title !== title) throw Error('Título distinto del título on-chain.');
    return proposal;
  }
  if (Object.keys(record).length !== 3 || !['title', 'motivation', 'expectedResult'].every(key => typeof record[key] === 'string' && (record[key] as string).trim().length > 0)) throw Error('Esquema JSON desconocido o campos ausentes: se requieren title, motivation y expectedResult.');
  if (title !== undefined && record.title !== title) throw Error('Título distinto del título on-chain.');
  return record as unknown as Metadata;
}
export async function downloadBytes(uri: string): Promise<Uint8Array> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  try {
    const response = await fetch(metadataUrl(uri), { signal: controller.signal, redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
    if (!response.ok || !response.body) throw Error(`Contenido no disponible (HTTP ${response.status}).`);
    if (Number(response.headers.get('content-length')) > MAX_CONTENT_BYTES) throw Error('Contenido excede 16 KiB.');
    reader = response.body.getReader();
    const chunks: Uint8Array[] = []; let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_CONTENT_BYTES) throw Error('Contenido excede 16 KiB.');
      chunks.push(value);
    }
    const bytes = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return bytes;
  } finally { controller.abort(); void reader?.cancel().catch(() => {}); clearTimeout(timeout); }
}
export function openingParameters(title: string, uri: string, hash: string, days: string) {
  const bytes = new TextEncoder().encode(title).length;
  if (!title.trim() || bytes > 120) throw Error('Título requerido, hasta 120 bytes UTF-8.');
  if (new TextEncoder().encode(uri).length > 256) throw Error('URI excede 256 bytes.');
  metadataUrl(uri);
  if (!/^0x[\da-fA-F]{64}$/.test(hash) || /^0x0{64}$/.test(hash)) throw Error('Hash keccak256 no nulo requerido (32 bytes).');
  if (!/^(?:[3-9]|1[0-4])$/.test(days)) throw Error('Duración entera de 3 a 14 días.');
  return [title, uri, hash as Hex, Number(days)] as const;
}

export async function downloadMetadata(uri: string, title: string, hash: Hex): Promise<Metadata> {
  return validateMetadata(await downloadBytes(uri), title, hash);
}

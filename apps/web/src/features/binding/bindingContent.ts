import { toHex, type Hex } from 'viem';
import { MAX_CONTENT_BYTES } from '../voting/proposal';

export const bindingPublishPath = '/api/binding/publish';
export const bindingContentPath = '/api/binding/content/';
const alphabet = 'abcdefghijklmnopqrstuvwxyz234567';

export function rawReference(digest: string): Hex {
  if (!/^0x[0-9a-f]{64}$/.test(digest)) throw Error('Digest SHA-256 inválido.');
  return `0x01551220${digest.slice(2)}`;
}

export function rawCid(digest: string) {
  const reference = rawReference(digest).slice(2);
  const bits = reference.match(/../g)!.map(byte => parseInt(byte, 16).toString(2).padStart(8, '0')).join('');
  return 'b' + bits.match(/.{1,5}/g)!.map(group => alphabet[parseInt(group.padEnd(5, '0'), 2)]).join('');
}

export async function bindingBytes(bytes: Uint8Array<ArrayBuffer>) {
  if (!bytes.length || bytes.length > MAX_CONTENT_BYTES) throw Error('El Markdown debe ocupar entre 1 byte y 16 KiB.');
  const markdown = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  const digest = toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
  return { bytes, markdown, digest, cid: rawCid(digest), reference: rawReference(digest) };
}

export async function bindingMarkdown(markdown: string) {
  const content = await bindingBytes(new TextEncoder().encode(markdown));
  if (content.markdown !== markdown) throw Error('Markdown UTF-8 inválido.');
  return content;
}

export async function verifyBindingBytes(bytes: Uint8Array<ArrayBuffer>, digest: string, cid: string) {
  if (cid !== rawCid(digest)) throw Error('CID raw no canónico.');
  const content = await bindingBytes(bytes);
  if (content.digest !== digest) throw Error('El SHA-256 del bloque no coincide.');
  return content;
}

export async function readBindingBytes(response: Response) {
  if (!response.ok || !response.body) throw Error('Bloque IPFS indisponible.');
  const reader = response.body.getReader();
  const bytes = new Uint8Array(MAX_CONTENT_BYTES);
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return bytes.slice(0, size);
      if (size + value.length > bytes.length) throw Error('El bloque excede 16 KiB.');
      bytes.set(value, size);
      size += value.length;
    }
  } finally {
    await reader.cancel();
  }
}

export async function fetchBindingContent(digest: string, cid: string) {
  if (cid !== rawCid(digest)) throw Error('CID raw no canónico.');
  const response = await fetch(bindingContentPath + digest, {
    redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  return verifyBindingBytes(await readBindingBytes(response), digest, cid);
}

export function bindingPublicationMessage(
  origin: string, chainId: number, deploymentHash: string, module: string, revision: string,
  digest: string, expiresAt: number, nonce: string,
) {
  return `DAFC · Publicar revisión vinculante en IPFS\nOrigen: ${origin}\nRed: ${chainId}\nDespliegue: ${deploymentHash}\nMódulo: ${module}\nRevisión: ${revision}\nSHA-256: ${digest}\nVence: ${expiresAt}\nNonce: ${nonce}`;
}

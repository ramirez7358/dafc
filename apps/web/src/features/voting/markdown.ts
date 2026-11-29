import { keccak256 } from 'viem';
import { MAX_CONTENT_BYTES } from './proposal';

export const markdownTemplate = `# Título de la consulta

## ¿Qué se propone?

## ¿Por qué?

## ¿Qué opciones se consideraron?

## ¿Implica algún gasto?
`;

export function markdownSheet(markdown: string) {
  const bytes = new TextEncoder().encode(markdown);
  if (bytes.length > MAX_CONTENT_BYTES) throw Error('Contenido excede 16 KiB.');
  const title = /^# ([^\r\n]+)/.exec(markdown)?.[1].trim();
  if (!title || title === 'Título de la consulta' || new TextEncoder().encode(title).length > 120) {
    throw Error('Completá el título en la primera línea (# Título), hasta 120 bytes UTF-8.');
  }
  return { title, bytes, hash: keccak256(bytes) };
}

export const pinataPath = '/api/consultations/publish';
export const publicationWindow = 120000;
export function validCid(cid: unknown): cid is string {
  return typeof cid === 'string' && /^(?:b[a-z2-7]{20,120}|Qm[1-9A-HJ-NP-Za-km-z]{44})$/.test(cid);
}

export function publicationMessage(origin: string, deploymentHash: string, hash: string, issuedAt: number, nonce: string, chainId: number) {
  return `DAFC · Publicar ficha en IPFS público\nOrigen: ${origin}\nRed: ${chainId}\nDespliegue: ${deploymentHash}\nFicha keccak256: ${hash}\nEmitida: ${issuedAt}\nNonce: ${nonce}`;
}

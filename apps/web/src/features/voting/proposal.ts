import type { Hex } from 'viem';

export interface ProposalContext {
  chainId: string; governance: string; voting: string; deploymentBlock: string; deploymentBlockHash: string;
}
export interface Proposal {
  schemaVersion: 1; proposalId: Hex; version: number;
  previous: null | { version: number; contentHash: Hex; uri: string };
  context: ProposalContext; title: string; motivation: string; objective: string;
  alternatives: { id: string; description: string }[]; risks: string[]; expectedResult: string;
  successCriteria: string[]; authorship: string;
  spending: null | { amount: string; token: string; decimals: number; category: Hex;
    budgetReference: { treasury: string; blockNumber: string; blockHash: Hex; remainingBudget: string } };
}
export const byteLength = (text: string) => new TextEncoder().encode(text).length;
export const MAX_CONTENT_BYTES = 16384;
export const IPFS_GATEWAY = 'https://chocolate-frightened-cheetah-718.mypinata.cloud/ipfs/';
export function metadataUrl(uri: string): string {
  if (!uri || byteLength(uri) > 256) throw Error('URI requerida, hasta 256 bytes.');
  const url = new URL(uri);
  if (url.username || url.password || uri.includes('#')) throw Error('Referencia pública inválida.');
  if (url.protocol === 'https:') return url.href;
  if (url.protocol === 'ipfs:' && /^ipfs:\/\/[a-zA-Z0-9]+(?:\/[^?#]*)?$/.test(uri)) return `${IPFS_GATEWAY}${uri.slice(7)}`;
  throw Error('Solo se admite HTTPS o IPFS mediante el gateway configurado.');
}

// Parse structurally before JSON.parse can discard duplicate (including escaped) keys.
// Depth is bounded independently of the byte limit. No prototype setters are invoked.
export function strictJson(text: string): unknown {
  let i = 0;
  const ws = () => { while (/[\x20\t\r\n]/.test(text[i] ?? '') && i < text.length) i++; };
  function string(): string {
    const start = i++;
    while (i < text.length) {
      if (text[i] === '\\') { i += 2; continue; }
      if (text[i++] === '"') return JSON.parse(text.slice(start, i)) as string;
    }
    throw Error('JSON inválido: texto sin cerrar.');
  }
  function value(depth: number): void {
    if (depth > 64) throw Error('JSON demasiado anidado.');
    ws();
    if (text[i] === '"') { string(); return; }
    if (text[i] === '{' || text[i] === '[') {
      const object = text[i++] === '{'; const end = object ? '}' : ']'; const keys = new Set<string>();
      ws(); if (text[i] === end) { i++; return; }
      while (true) {
        ws();
        if (object) {
          if (text[i] !== '"') throw Error('JSON inválido: clave requerida.');
          const key = string();
          if (keys.has(key)) throw Error(`Clave JSON duplicada: ${key}.`);
          keys.add(key); ws(); if (text[i++] !== ':') throw Error('JSON inválido.');
        }
        value(depth + 1); ws();
        const next = text[i++]; if (next === end) return;
        if (next !== ',') throw Error('JSON inválido.');
      }
    }
    const token = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(text.slice(i));
    if (!token) throw Error('JSON inválido.');
    i += token[0].length;
  }
  value(0); ws(); if (i !== text.length) throw Error('JSON inválido: contenido adicional.');
  return JSON.parse(text) as unknown;
}
function fail(field: string): never { throw Error(`Esquema de ficha inválido: ${field}.`); }
export function object(value: unknown, keys: string[], field: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fail(field);
  const record = value as Record<string, unknown>;
  if (Object.keys(record).length !== keys.length || !keys.every(k => Object.hasOwn(record, k))) return fail(`${field}: campos exactos requeridos`);
  return record;
}
export function text(value: unknown, max: number, field: string): asserts value is string {
  if (typeof value !== 'string' || !value.trim() || byteLength(value) > max) fail(`${field}: texto requerido, máximo ${max} bytes`);
}
export function hex(value: unknown, bytes: number, field: string) {
  if (typeof value !== 'string' || !new RegExp(`^0x[\\da-fA-F]{${bytes * 2}}$`).test(value) || /^0x0+$/.test(value)) fail(field);
}
export function uint(value: unknown, positive: boolean, field: string) {
  if (typeof value !== 'string' || !/^(0|[1-9]\d*)$/.test(value) || value.length > 78 || BigInt(value) >= 2n ** 256n || (positive && value === '0')) fail(`${field}: unidades enteras uint256`);
}
export function version(value: unknown, field: string) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 4294967295) fail(field);
}
export function list(value: unknown, min: number, max: number, field: string): unknown[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) return fail(field);
  return value;
}
export function parseProposal(value: unknown): Proposal {
  const p = object(value, ['schemaVersion', 'proposalId', 'version', 'previous', 'context', 'title', 'motivation', 'objective', 'alternatives', 'risks', 'expectedResult', 'successCriteria', 'authorship', 'spending'], 'ficha');
  if (p.schemaVersion !== 1) fail('schemaVersion desconocida');
  hex(p.proposalId, 32, 'proposalId'); version(p.version, 'version');
  if (p.version === 1) { if (p.previous !== null) fail('previous debe ser null para v1'); }
  else {
    const previous = object(p.previous, ['version', 'contentHash', 'uri'], 'previous');
    if (previous.version !== Number(p.version) - 1) fail('previous.version');
    hex(previous.contentHash, 32, 'previous.contentHash'); text(previous.uri, 256, 'previous.uri'); metadataUrl(previous.uri);
  }
  const c = object(p.context, ['chainId', 'governance', 'voting', 'deploymentBlock', 'deploymentBlockHash'], 'context');
  uint(c.chainId, true, 'chainId'); uint(c.deploymentBlock, false, 'deploymentBlock');
  hex(c.governance, 20, 'governance'); hex(c.voting, 20, 'voting'); hex(c.deploymentBlockHash, 32, 'deploymentBlockHash');
  text(p.title, 120, 'title'); text(p.authorship, 120, 'authorship');
  for (const key of ['motivation', 'objective', 'expectedResult']) text(p[key], 2048, key);
  const ids = new Set<string>();
  for (const item of list(p.alternatives, 2, 5, 'alternatives')) {
    const a = object(item, ['id', 'description'], 'alternativa');
    if (typeof a.id !== 'string' || !/^[a-z0-9-]{1,32}$/.test(a.id) || ids.has(a.id)) fail('alternativa id');
    ids.add(a.id); text(a.description, 1024, 'description');
  }
  if (!ids.has('status-quo')) fail('alternativa status-quo requerida');
  for (const key of ['risks', 'successCriteria']) for (const item of list(p[key], 1, 5, key)) text(item, 1024, key);
  if (p.spending !== null) {
    const s = object(p.spending, ['amount', 'token', 'decimals', 'category', 'budgetReference'], 'spending');
    uint(s.amount, true, 'amount'); hex(s.token, 20, 'token'); hex(s.category, 32, 'category');
    if (s.decimals !== 6) fail('decimals: se requieren 6 del mock');
    const b = object(s.budgetReference, ['treasury', 'blockNumber', 'blockHash', 'remainingBudget'], 'budgetReference');
    hex(b.treasury, 20, 'treasury'); uint(b.blockNumber, false, 'blockNumber'); hex(b.blockHash, 32, 'blockHash'); uint(b.remainingBudget, false, 'remainingBudget');
  }
  return p as unknown as Proposal;
}
export function assertContext(p: Proposal, instance: ProposalContext) {
  if (!Object.entries(instance).every(([key, value]) => String(p.context[key as keyof ProposalContext]).toLowerCase() === value.toLowerCase())) throw Error('Ficha de otra instancia: contexto de despliegue distinto.');
}
export interface ProposalEntry { proposal: Proposal; hash: Hex; consultationId?: string }
// Only explicitly verified copies are indexed. Unloaded versions remain unverified.
export function proposalHistory(current: ProposalEntry, entries: ProposalEntry[]) {
  const family = entries.filter(e => e.proposal.proposalId.toLowerCase() === current.proposal.proposalId.toLowerCase()
    && Object.entries(current.proposal.context).every(([k, v]) => String(e.proposal.context[k as keyof ProposalContext]).toLowerCase() === v.toLowerCase()));
  const collisions = family.filter(e => e.proposal.version === current.proposal.version && e.hash.toLowerCase() !== current.hash.toLowerCase());
  let cursor = current; const seen = new Set<string>();
  while (cursor.proposal.previous) {
    if (seen.has(cursor.hash)) return { family, collisions, complete: false };
    seen.add(cursor.hash);
    const prev = cursor.proposal.previous;
    const found = family.find(e => e.proposal.version === prev.version && e.hash.toLowerCase() === prev.contentHash.toLowerCase());
    if (!found) return { family, collisions, complete: false };
    cursor = found;
  }
  return { family, collisions, complete: true };
}

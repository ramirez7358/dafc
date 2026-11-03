import { keccak256, type Hex } from 'viem';
import type { Consultation } from '../../lib/chain';
import { MAX_CONTENT_BYTES, strictJson, object, text, uint, hex, version, type Proposal } from './proposal';
import { parseContext, parseReference, sameContext, type OperationReference } from './operationReferences';

export interface ResponseParameters {
  voting: string; consultationId: bigint; consultationContentHash: Hex; decision: number; uri: string; contentHash: Hex; reviewAt: bigint; previousResponseId: bigint;
}
export interface CouncilResponse { id: bigint; parameters: ResponseParameters; operationId: Hex; recordedAt: bigint; councilVersion: bigint }
export interface ResponseContent {
  schemaVersion: 1; consultation: { context: Proposal['context']; id: string; contentHash: Hex };
  proposal: { proposalId: Hex; version: number }; decision: 'accept' | 'reject' | 'defer'; rationale: string;
  orientation: 'favorable' | 'unfavorable' | 'no-quorum' | 'inconclusive'; position: 'accompanies' | 'departs' | 'no-conclusion';
  departureReason: string | null; conflicts: string; reviewAt: string; previousResponseId: string; operations: OperationReference[];
}
export const decisions = ['', 'accept', 'reject', 'defer'] as const;
export const decisionLabels = ['', 'Aceptada', 'Rechazada', 'Diferida'];
export const orientations = ['', 'no-quorum', 'favorable', 'unfavorable', 'inconclusive'] as const;
export function positionFor(orientation: string, decision: string) {
  if (orientation === 'no-quorum' || orientation === 'inconclusive') return 'no-conclusion';
  return orientation === 'favorable' && decision === 'accept' || orientation === 'unfavorable' && decision === 'reject' ? 'accompanies' : 'departs';
}
export function validateResponse(bytes: Uint8Array, hash: Hex): ResponseContent {
  if (bytes.length > MAX_CONTENT_BYTES) throw Error('Contenido excede 16 KiB.');
  if (keccak256(bytes).toLowerCase() !== hash.toLowerCase()) throw Error('Integridad inválida: hash de respuesta distinto.');
  const p = object(strictJson(new TextDecoder('utf-8', { fatal: true }).decode(bytes)), ['schemaVersion', 'consultation', 'proposal', 'decision', 'rationale', 'orientation', 'position', 'departureReason', 'conflicts', 'reviewAt', 'previousResponseId', 'operations'], 'respuesta');
  if (p.schemaVersion !== 1) throw Error('Esquema de respuesta desconocido.');
  const c = object(p.consultation, ['context', 'id', 'contentHash'], 'consulta');
  parseContext(c.context); uint(c.id, true, 'id'); hex(c.contentHash, 32, 'contentHash');
  const sheet = object(p.proposal, ['proposalId', 'version'], 'proposal'); hex(sheet.proposalId, 32, 'proposalId'); version(sheet.version, 'version');
  if (typeof p.decision !== 'string' || typeof p.orientation !== 'string' || !['accept', 'reject', 'defer'].includes(p.decision) || !['favorable', 'unfavorable', 'no-quorum', 'inconclusive'].includes(String(p.orientation))) throw Error('Decisión/orientación inválida.');
  text(p.rationale, 4096, 'rationale'); text(p.conflicts, 1024, 'conflicts');
  if (p.position !== positionFor(String(p.orientation), String(p.decision))) throw Error('Posición incoherente con orientación/decisión.');
  if (p.position === 'departs') text(p.departureReason, 2048, 'departureReason');
  else if (p.departureReason !== null) throw Error('departureReason debe ser null.');
  uint(p.reviewAt, p.decision === 'defer', 'reviewAt'); uint(p.previousResponseId, false, 'previousResponseId');
  if (p.decision !== 'defer' && p.reviewAt !== '0') throw Error('Aceptar/rechazar exige reviewAt=0.');
  if (!Array.isArray(p.operations) || p.operations.length > 8) throw Error('Máximo ocho operaciones.');
  const seen = new Set<string>();
  for (const item of p.operations) {
    const r = parseReference(item); const key = `${r.governance}:${r.operationId}`.toLowerCase();
    if (seen.has(key)) throw Error('Operación duplicada.'); seen.add(key);
  }
  return p as unknown as ResponseContent;
}
export function associateResponse(p: ResponseContent, anchor: ResponseParameters, c: Consultation, sheet: Pick<Proposal, 'proposalId' | 'version' | 'context'> | undefined, context: Proposal['context']) {
  if (!sameContext(p.consultation.context, context) || anchor.voting.toLowerCase() !== context.voting.toLowerCase()
    || p.consultation.id !== String(c.id) || anchor.consultationId !== c.id
    || p.consultation.contentHash.toLowerCase() !== c.contentHash.toLowerCase() || anchor.consultationContentHash.toLowerCase() !== c.contentHash.toLowerCase()
    || p.decision !== decisions[anchor.decision] || p.reviewAt !== String(anchor.reviewAt) || p.previousResponseId !== String(anchor.previousResponseId)
    || p.orientation !== orientations[c.result] || c.state !== 1) throw Error('Respuesta incoherente con ancla/consulta/resultado definitivo.');
  if (sheet && (p.proposal.proposalId.toLowerCase() !== sheet.proposalId.toLowerCase() || p.proposal.version !== sheet.version)) throw Error('Respuesta de otra ficha o versión.');
  if (sheet && !sameContext(sheet.context, context)) throw Error('Ficha de otra instancia.');
  return !!sheet;
}
export function responseTiming(c: Pick<Consultation, 'closesAt'>, responses: CouncilResponse[], timestamp: bigint) {
  const dueAt = c.closesAt + 604800n;
  const first = responses[0]; const last = responses.at(-1);
  const initial = first ? first.recordedAt > dueAt ? 'Respuesta inicial tardía' : 'Respuesta inicial en plazo'
    : timestamp < c.closesAt ? 'Consulta abierta; respuesta aún no habilitada' : timestamp > dueAt ? 'Respuesta vencida' : 'Respuesta pendiente en plazo';
  const review = last?.parameters.decision === 3 ? timestamp > last.parameters.reviewAt ? 'Revisión vencida' : 'Revisión pendiente' : '';
  return { dueAt, initial, review };
}

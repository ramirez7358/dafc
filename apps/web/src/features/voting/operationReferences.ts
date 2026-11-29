import { manifest, type Operation, type Snapshot } from '../../lib/chain';
import { object, uint, hex, type ProposalContext } from './proposal';

export interface OperationReference {
  context: ProposalContext; governance: string; operationId: string; action: number; parameters: Record<string, unknown>;
}
export const parameterFields = (action: number): Record<string, string> => {
  if (action <= 3) return { account: 'address', replacement: 'address', newThreshold: 'uint8', generation: 'uint256' };
  if (action <= 9) return { module: 'address', token: 'address', category: 'bytes32', destination: 'bytes32', amount: 'uint256' };
  if (action <= 12) return { spender: 'address', category: 'bytes32', limit: 'uint256', expiresAt: 'uint256', generation: 'uint256', epoch: 'uint256', revision: 'uint256', paused: 'bool' };
  if (action <= 15) return { module: 'address', token: 'address', beneficiary: 'address', goal: 'uint256', deadline: 'uint256', paused: 'bool' };
  return { module: 'address', title: 'string', uri: 'string', contentHash: 'bytes32', durationDays: 'uint8' };
};
export function parseContext(value: unknown): ProposalContext {
  const c = object(value, ['chainId', 'governance', 'voting', 'deploymentBlock', 'deploymentBlockHash'], 'context');
  uint(c.chainId, true, 'chainId'); uint(c.deploymentBlock, false, 'deploymentBlock');
  hex(c.governance, 20, 'governance'); hex(c.voting, 20, 'voting'); hex(c.deploymentBlockHash, 32, 'deploymentBlockHash');
  return c as unknown as ProposalContext;
}
export function sameContext(a: ProposalContext, b: ProposalContext) {
  return Object.entries(a).every(([key, value]) => value.toLowerCase() === b[key as keyof ProposalContext].toLowerCase());
}
export function parseReference(value: unknown): OperationReference {
  const r = object(value, ['context', 'governance', 'operationId', 'action', 'parameters'], 'operación');
  const c = parseContext(r.context);
  hex(r.governance, 20, 'governance'); hex(r.operationId, 32, 'operationId');
  if (String(r.governance).toLowerCase() !== c.governance.toLowerCase() || typeof r.action !== 'number' || !Number.isInteger(r.action) || r.action < 0 || r.action > 17) throw Error('Referencia: Governance/acción inválidos.');
  const fields = parameterFields(r.action);
  const p = object(r.parameters, Object.keys(fields), 'payload completo');
  for (const [key, type] of Object.entries(fields)) {
    const v = p[key];
    if (type.startsWith('uint')) {
      uint(v, false, key);
      if (type === 'uint8' && BigInt(String(v)) > 255n) throw Error('uint8 inválido.');
    } else if (type === 'address' || type === 'bytes32') {
      // Zero fields are part of the complete ABI payload, including link/default fields.
      if (typeof v !== 'string' || !new RegExp(`^0x[\\da-fA-F]{${type === 'address' ? 40 : 64}}$`).test(v)) throw Error(`Payload ${key} inválido.`);
    } else if (type === 'bool') { if (typeof v !== 'boolean') throw Error(`Payload ${key} inválido.`); }
    else {
      if (typeof v !== 'string' || new TextEncoder().encode(v).length > (key === 'title' ? 120 : 256)) throw Error(`Payload ${key} inválido.`);
    }
  }
  return r as unknown as OperationReference;
}
export function operationState(op: Operation, data: Pick<Snapshot, 'timestamp' | 'version' | 'threshold'>): string {
  if (op.executed) return 'Ejecutada';
  const expired = data.timestamp >= op.expiresAt;
  if (op.chainId !== BigInt(manifest.chainId) || op.version !== data.version) return `Invalidada${expired ? ' · también expirada' : ''}`;
  if (expired) return 'Expirada';
  if (op.effectiveApprovals !== undefined && op.approvals >= data.threshold && op.effectiveApprovals < data.threshold) return 'Pendiente de cuotas de consejeros';
  return op.approvals < data.threshold ? 'Pendiente de aprobaciones' : 'Lista para ejecutar (requiere simulación)';
}
export function inspectReference(r: OperationReference, context: ProposalContext, data: Snapshot) {
  if (!sameContext(r.context, context) || r.governance.toLowerCase() !== context.governance.toLowerCase()) return { integrity: 'Discrepancia: otra instancia', state: 'Sin estado certificado' };
  const op = data.operations.find(o => o.id.toLowerCase() === r.operationId.toLowerCase());
  if (!op || op.action !== r.action) return { integrity: 'Discrepancia: operación inexistente o acción distinta', state: 'Sin estado certificado' };
  const actual = op.action <= 3 ? { account: op.account, replacement: op.replacement, newThreshold: op.newThreshold, generation: op.generation } : op.parameters;
  if (!Object.keys(parameterFields(r.action)).every(key => {
    const a = (actual as Record<string, unknown>)[key]; const b = r.parameters[key];
    return typeof b === 'boolean' ? a === b : String(a).toLowerCase() === String(b).toLowerCase();
  })) return { integrity: 'Discrepancia: parámetros diferentes', state: 'Sin estado certificado' };
  return { integrity: 'Referencia verificada', state: operationState(op, data) };
}

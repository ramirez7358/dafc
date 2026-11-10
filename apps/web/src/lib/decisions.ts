import { approve, bindingVote, execute, operationStatus, vote, writing, type CapabilityContext } from './capabilities';
import type { Snapshot } from './chain';
import { operationEffect, operationTitle } from '../features/membership/Membership';
import { format } from './amounts';

export interface DecisionRecord {
  key: string; id: string; type: 'administrativa' | 'consulta' | 'vinculante'; title: string;
  description: string; status: string; active: boolean; action: string; needsAction: boolean;
  progress: string; numerator?: bigint; denominator?: bigint; deadline?: bigint; deadlineLabel: string; href: string;
}
export const decisionLabels = { administrativa: 'Decisión administrativa', consulta: 'Consulta a socios', vinculante: 'Propuesta vinculante de gasto' };
const bindingStates = ['Desconocida', 'Consejo', 'Publicación pendiente', 'Votación de socios', 'Rechazada', 'Cancelada', 'Sin quórum', 'Aprobada · pago pendiente', 'Ejecutada', 'Vencida'];
export function decisionRecords(data: Snapshot, context: CapabilityContext): DecisionRecord[] {
  const writable = writing(context).allowed;
  const operations: DecisionRecord[] = data.operations.map(op => {
    const status = operationStatus(data, op);
    const approval = approve(context, op).allowed;
    const execution = execute(context, op).allowed;
    return { key: `op:${op.id}`, id: op.id, type: 'administrativa', title: operationTitle(op),
      description: operationEffect(op, data.decimals), status, active: !['Ejecutada', 'Invalidada', 'Vencida'].includes(status),
      needsAction: approval || execution, action: execution ? 'Revisar ejecución' : approval ? 'Revisar y aprobar' : 'Ver detalle',
      progress: `Consejo: ${op.approvals}/${data.threshold} aprobaciones registradas${op.effectiveApprovals !== undefined && op.effectiveApprovals !== op.approvals ? ` · ${op.effectiveApprovals} con cuota vigente` : ''}`,
      numerator: BigInt(op.effectiveApprovals ?? op.approvals), denominator: BigInt(data.threshold), deadline: op.expiresAt, deadlineLabel: 'Vencimiento', href: `/consejo/operaciones/${op.id}` };
  });
  const consultations: DecisionRecord[] = data.consultations.map(c => ({
    key: `consulta:${c.id}`, id: `Consulta #${c.id}`, type: 'consulta', title: c.title,
    description: 'La opinión de los socios orienta al consejo. No autoriza gastos.',
    status: c.state === 0 ? 'Abierta a socios' : ['Cerrada', 'Cerrada · sin quórum', 'Orientación favorable', 'Orientación desfavorable', 'Cerrada · sin conclusión'][c.result] ?? 'Cerrada',
    active: c.state === 0 && data.timestamp < c.closesAt, needsAction: vote(context, c).allowed,
    action: vote(context, c).allowed ? 'Revisar y votar' : 'Ver consulta', progress: `Socios: ${c.yes + c.no + c.abstain}/${c.electorate} participaron · quórum ${(c.electorate + 1n) / 2n}`,
    numerator: c.yes + c.no + c.abstain, denominator: c.electorate, deadline: c.closesAt, deadlineLabel: 'Cierre', href: `/consultas/${c.id}`,
  }));
  const proposals: DecisionRecord[] = [...new Map(data.binding?.revisions.map(r => [r.proposalId, r]) ?? []).values()].map(r => {
    const councilOpen = r.state === 1 && data.timestamp < r.councilClosesAt;
    const memberOpen = r.state === 3 && data.timestamp < r.membersClosesAt;
    const pendingVote = bindingVote(context, r).allowed;
    const paymentDeadline = r.membersClosesAt + data.binding!.window;
    const publicationDeadline = r.councilClosesAt + data.binding!.window;
    const paymentReady = r.state === 7 && data.timestamp < paymentDeadline && !data.treasury.paused
      && data.treasury.budgets.some(b => b.id === r.payment.category && b.remaining >= r.payment.amount)
      && data.treasury.balance >= r.payment.amount && data.treasury.accounted >= r.payment.amount;
    return { key: `vinculante:${r.proposalId}`, id: `Propuesta #${r.proposalId} · revisión #${r.id}`, type: 'vinculante', title: `Propuesta de gasto #${r.proposalId}`,
      description: `${format(r.payment.amount, data.decimals)} ${data.tokenSymbol} · ${data.treasury.budgets.find(b => b.id === r.payment.category)?.name ?? 'Categoría del pago'} · pago único sujeto a autorización.`,
      status: r.state === 1 && !councilOpen ? 'Consejo · cierre pendiente' : r.state === 3 && !memberOpen ? 'Socios · cierre pendiente' : bindingStates[r.state] ?? 'Estado desconocido',
      active: [1, 2, 3, 7].includes(r.state), needsAction: writable && (pendingVote || paymentReady), action: writable && pendingVote ? 'Revisar y votar' : writable && paymentReady ? 'Revisar pago' : 'Ver etapas',
      progress: `Consejo: ${r.councilYes}/${r.councilThreshold} sí · ${r.councilNo} no${r.membersOpenedAt ? ` · Socios: ${r.yes + r.no + r.abstain}/${r.electorate} participaron · quórum ${r.quorum}` : ' · Socios: aún sin apertura'}`,
      deadline: r.state === 1 ? r.councilClosesAt : r.state === 2 ? publicationDeadline : r.state === 3 ? r.membersClosesAt : r.state === 7 ? paymentDeadline : undefined,
      deadlineLabel: r.state === 2 ? 'Publicar hasta' : r.state === 7 ? 'Ejecutar hasta' : 'Cierre de etapa', href: `/propuestas/${r.proposalId}` };
  });
  // Preserve each source's event order; prioritize actionable, then ongoing records.
  return [...proposals.reverse(), ...consultations.reverse(), ...operations.reverse()].sort((a, b) => Number(b.needsAction) - Number(a.needsAction) || Number(b.active) - Number(a.active));
}

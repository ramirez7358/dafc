import { categoryLabel, same, type ActivityEvent, type Snapshot } from '../../lib/chain';
import { format } from '../../lib/amounts';

const descriptions: Record<string, Record<string, string>> = {
  ClubMembership: { MembershipIssued: 'Carnet NFT emitido', MembershipValidityChanged: 'Validez institucional actualizada', Locked: 'Carnet no transferible', Transfer: 'Emisión de carnet NFT · sin movimiento financiero' },
  ClubRegistry: { AdmissionApproved: 'Ingreso autorizado por Secretaría', MemberAdded: 'Membresía incorporada', MemberRemoved: 'Membresía dada de baja', MembershipFeePaid: 'Membresía actualizada por cuota', MonthlyFeesEnabled: 'Cuotas mensuales activadas' },
  ClubTreasury: { Deposited: 'Depósito en tesorería', CategoryCreated: 'Categoría creada', BudgetAllocated: 'Presupuesto reservado', BudgetReleased: 'Presupuesto liberado', BudgetReallocated: 'Presupuesto reasignado', SurplusRecognized: 'Excedente reconocido', DelegateGranted: 'Permiso de gasto otorgado', DelegateRevoked: 'Permiso de gasto revocado', DelegationsInvalidated: 'Permisos anteriores invalidados', PaymentExecuted: 'Pago ejecutado', PauseChanged: 'Estado de pausa actualizado' },
  CommunityProjects: { ProjectCreated: 'Campaña creada', Contributed: 'Aporte a campaña', ProjectFunded: 'Campaña alcanzó su meta', RefundClaimed: 'Reembolso reclamado', ProjectDisbursed: 'Campaña desembolsada', PauseChanged: 'Estado de pausa actualizado' },
  ClubVoting: { ConsultationOpened: 'Consulta no vinculante abierta', VoteCast: 'Voto público registrado' },
  ClubGovernance: { OperationProposed: 'Operación propuesta · aún requiere aprobaciones', OperationApproved: 'Aprobación registrada', OperationExecuted: 'Operación ejecutada', CouncilReplaced: 'Consejero reemplazado', ThresholdChanged: 'Umbral actualizado', TreasuryLinked: 'Tesorería enlazada', ProjectsLinked: 'Campañas enlazadas', VotingLinked: 'Consultas enlazadas', TreasuryOperationProposed: 'Parámetros de tesorería propuestos', DelegationOperationProposed: 'Parámetros de permiso propuestos', ProjectOperationProposed: 'Parámetros de campaña propuestos', VotingOperationProposed: 'Parámetros de consulta propuestos', CouncilResponseOperationProposed: 'Respuesta institucional propuesta · sin registrar aún', CouncilResponseRecorded: 'Respuesta institucional registrada · sin autorizar fondos' },
  ClubBindingProposals: { RevisionOpened: 'Propuesta vinculante abierta al consejo', CouncilVote: 'Voto del consejo registrado', MembersOpened: 'Votación vinculante abierta a socios', MemberVote: 'Voto de socio registrado', StateChanged: 'Etapa de propuesta vinculante actualizada' },
  MockToken: { Transfer: 'Transferencia de tokens mock', Approval: 'Autorización ERC-20 · sin transferir tokens' },
};
const actionNames = ['Incorporar socio', 'Dar de baja socio', 'Reemplazar consejero', 'Cambiar umbral', 'Enlazar tesorería', 'Crear categoría', 'Asignar presupuesto', 'Liberar presupuesto', 'Reasignar presupuesto', 'Reconocer excedente', 'Otorgar delegación', 'Revocar delegación', 'Pausar/reanudar tesorería', 'Enlazar campañas', 'Crear campaña', 'Pausar/reanudar campañas', 'Enlazar consultas', 'Abrir consulta no vinculante', 'Registrar respuesta institucional', 'Activar cuotas mensuales'];
const actorLabels: Record<string, string> = { author: 'Autor de la propuesta', voter: 'Votante', contributor: 'Aportante', spender: 'Operador', recipient: 'Destinatario', beneficiary: 'Beneficiario', executor: 'Ejecutor', proposer: 'Proponente', approver: 'Consejero que aprueba', account: 'Cuenta', secretary: 'Secretaría', previous: 'Consejero saliente', replacement: 'Reemplazo', from: 'Origen', to: 'Destino', owner: 'Titular' };
export const exactJSON = (value: unknown) => JSON.stringify(value, (_, v) => typeof v === 'bigint' ? String(v) : v, 2);
export function describeEvent(event: ActivityEvent, data: Snapshot) {
  const { contract, eventName, args } = event;
  let title = descriptions[contract]?.[eventName];
  if (contract === 'ClubRegistry' && eventName === 'MemberAdded' && typeof args.generation === 'bigint' && args.generation > 1n) title = 'Reingreso de membresía · identidad conservada';
  if (contract === 'ClubTreasury' && eventName === 'Deposited' && data.events.some(e => e.eventName === 'MembershipFeePaid' && e.transactionHash === event.transactionHash)) title = 'Cuota ingresada a tesorería';
  // Interpret only known contract/event pairs. Never infer money from an arbitrary integer.
  if (!title) return { title: `Evento sin traducción: ${eventName}`, facts: ['Consultar parámetros exactos; sin interpretación disponible.'], actors: [], links: [] };
  const facts: string[] = [];
  const links: { href: string; label: string }[] = [];
  const opId = args.operationId ?? args.id;
  const operation = contract === 'ClubGovernance' && typeof opId === 'string' ? data.operations.find(op => same(op.id, opId)) : undefined;
  const action = operation?.action ?? (typeof args.action === 'number' ? args.action : undefined);
  if (contract === 'ClubGovernance' && action !== undefined && actionNames[action]) facts.push(`Acción: ${actionNames[action]}`);
  // Typed proposal payloads contain unused zero fields too. Interpret only the fields
  // that belong to the verified operation's action, never every integer in the tuple.
  const parameters = operation && eventName.endsWith('OperationProposed') && args.parameters && typeof args.parameters === 'object' && !Array.isArray(args.parameters) ? args.parameters as Record<string, unknown> : undefined;
  if (parameters && action !== undefined) {
    const key = [6, 7, 8, 9, 19].includes(action) ? 'amount' : action === 10 ? 'limit' : action === 14 ? 'goal' : undefined;
    if (key && typeof parameters[key] === 'bigint') facts.push(`${key === 'goal' ? 'Meta propuesta' : key === 'limit' ? 'Límite por pago propuesto' : 'Importe propuesto'}: ${format(parameters[key] as bigint, data.decimals)} mock`);
    if ([5, 6, 7, 8, 10, 11].includes(action) && typeof parameters.category === 'string') facts.push(`Categoría: ${categoryLabel(parameters.category)}`);
    if (action === 8 && typeof parameters.destination === 'string') facts.push(`Categoría destino: ${categoryLabel(parameters.destination)}`);
    if ([12, 15].includes(action)) facts.push(parameters.paused ? '⏸ Pausa propuesta' : '✓ Reanudación propuesta');
    if (action === 17) facts.push(`Título propuesto: ${String(parameters.title)}`, `Duración propuesta: ${String(parameters.durationDays)} días`);
  }
  const moneyKey = contract === 'MockToken' ? 'value' : ['Deposited', 'BudgetAllocated', 'BudgetReleased', 'BudgetReallocated', 'SurplusRecognized', 'PaymentExecuted', 'Contributed', 'RefundClaimed', 'ProjectDisbursed'].includes(eventName) ? 'amount' : eventName === 'ProjectCreated' ? 'goal' : eventName === 'DelegateGranted' ? 'limit' : undefined;
  if (moneyKey && typeof args[moneyKey] === 'bigint') facts.push(`${moneyKey === 'goal' ? 'Meta' : moneyKey === 'limit' ? 'Límite por pago' : 'Importe'}: ${format(args[moneyKey] as bigint, data.decimals)} mock`);
  for (const key of ['category', 'source', 'destination']) if (typeof args[key] === 'string') facts.push(`${key === 'source' ? 'Categoría origen' : key === 'destination' ? 'Categoría destino' : 'Categoría'}: ${categoryLabel(String(args[key]))}`);
  if (contract === 'ClubBindingProposals' && eventName === 'RevisionOpened' && typeof args.amount === 'bigint') facts.push(`Pago propuesto: ${format(args.amount, data.decimals)} mock · sin ejecutar`);
  if (eventName === 'AdmissionApproved') facts.push('La membresía se activa con el primer pago de la wallet aprobada.');
  if (eventName === 'MembershipFeePaid' && typeof args.period === 'bigint') facts.push(`Mes cubierto: ${args.period / 12n}-${String(args.period % 12n + 1n).padStart(2, '0')} UTC · el ingreso de fondos figura en tesorería en esta misma transacción.`);
  if (contract === 'ClubMembership') {
    if (args.memberId !== undefined) facts.push(`Identidad institucional #${String(args.memberId)}`);
    if (args.tokenId !== undefined) facts.push(`Token ID ${String(args.tokenId)} · no representa dinero`);
    if (eventName === 'MembershipValidityChanged') facts.push(args.valid ? 'Membresía institucional válida; consultar cuota para participar.' : 'Baja institucional; NFT e historial conservados.');
    links.push({ href: '/socios', label: 'Ver membresías' });
  }
  if (eventName === 'ThresholdChanged') facts.push(`Aprobaciones requeridas: ${String(args.threshold)} de 3`);
  if (eventName === 'PauseChanged') facts.push(args.paused ? '⏸ En pausa' : '✓ Operativo');
  if (eventName === 'VoteCast') facts.push(`Elección: ${({ 1: 'Sí', 2: 'No', 3: 'Abstención' } as Record<string, string>)[String(args.choice)] ?? String(args.choice)} · público e inmutable`);
  if (eventName === 'CouncilResponseRecorded') facts.push(`Decisión: ${({ 1: 'Aceptar', 2: 'Rechazar', 3: 'Diferir' } as Record<string, string>)[String(args.decision)] ?? String(args.decision)} · respuesta #${String(args.responseId)}`);
  const actorArgs = { ...args, ...parameters };
  const actors = Object.entries(actorLabels).flatMap(([key, label]) => {
    const address = actorArgs[key];
    if (typeof address !== 'string' || !/^0x[\da-f]{40}$/i.test(address) || contract === 'ClubGovernance' && /^0x0{40}$/i.test(address)) return [];
    return [{ label: key === 'spender' && contract === 'MockToken' ? 'Cuenta autorizada' : key === 'spender' && (eventName === 'DelegateGranted' || eventName === 'DelegateRevoked' || parameters) ? 'Cuenta delegada' : label, address }];
  });
  if (operation) links.push({ href: `/consejo/operaciones/${opId}`, label: 'Ver operación verificada' });
  if (contract === 'CommunityProjects' && data.projects.some(p => String(p.id) === String(args.id))) links.push({ href: `/campanas/${String(args.id)}`, label: `Ver campaña #${String(args.id)}` });
  if (contract === 'ClubBindingProposals') {
    const revision = data.binding?.revisions.find(r => String(r.id) === String(args.id));
    if (revision) links.push({ href: `/propuestas/${revision.proposalId}`, label: `Ver propuesta #${revision.proposalId}` });
    if (eventName === 'StateChanged') facts.push(`Estado: ${['Desconocido', 'Consejo', 'Publicación pendiente', 'Votación de socios', 'Rechazada', 'Cancelada', 'Sin quórum', 'Aprobada · pago pendiente', 'Ejecutada', 'Vencida'][Number(args.state)] ?? 'Consultar detalle'}`);
  }
  const consultationId = contract === 'ClubVoting' ? args.id : contract === 'ClubGovernance' && eventName === 'CouncilResponseRecorded' ? args.consultationId : parameters && action === 18 ? parameters.consultationId : undefined;
  if (consultationId !== undefined && data.consultations.some(c => String(c.id) === String(consultationId))) links.push({ href: `/consultas/${String(consultationId)}`, label: `Ver consulta #${String(consultationId)}` });
  return { title, facts, actors, links };
}

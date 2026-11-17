import { TaskPanel } from '../../components/forms/TaskPanel';
import { Link, useRouter } from '../../app/router';
import { ListControls, useList } from '../../components/lists/ListControls';
import { useApp } from '../../app/AppProvider';
import { approve, execute, propose, operationStatus, operationCauses } from '../../lib/capabilities';
import { loadResponseContent } from '../voting/Responses';
import type { ResponseParameters } from '../voting/response';
import { useState } from 'react';
import { categoryLabel, type Operation, type Snapshot } from '../../lib/chain';
import { date, format } from '../../lib/amounts';
import type { Actions } from '../../lib/ui';
import { CouncilProposalForm } from './CouncilProposalForm';
const names = ['Incorporar socio', 'Dar de baja socio', 'Reemplazar consejero', 'Cambiar umbral del consejo', 'Enlazar tesorería', 'Crear categoría', 'Asignar presupuesto', 'Liberar presupuesto', 'Reasignar presupuesto', 'Reconocer excedente', 'Otorgar delegación', 'Revocar delegación', 'Pausar/reanudar tesorería', 'Enlazar campañas', 'Crear campaña', 'Pausar/reanudar campañas', 'Enlazar consultas', 'Abrir consulta no vinculante', 'Registrar respuesta institucional', 'Activar cuotas mensuales'];
export function operationTitle(op: Operation) {
  return names[op.action] ?? 'Operación desconocida';
}
export function operationEffect(op: Operation, decimals: number) {
  const p = op.parameters;
  const money = (key: string) => `${format(BigInt(String(p[key] ?? 0)), decimals)} mock`;
  const cat = (key: string) => categoryLabel(String(p[key]));
  switch (op.action) {
    case 0: case 1: return `${names[op.action]}: ${op.account}`;
    case 2: return `Reemplazar ${op.account} por ${op.replacement}; invalida operaciones pendientes.`;
    case 3: return `Exigir ${op.newThreshold} de 3 aprobaciones; invalida operaciones pendientes.`;
    case 4: case 13: return `${names[op.action]}: ${p.module}; token ${p.token}`;
    case 5: return `Crear categoría ${cat('category')}, sin fondos asignados.`;
    case 6: return `Reservar ${money('amount')} del saldo libre para ${cat('category')}.`;
    case 7: return `Liberar ${money('amount')} del restante de ${cat('category')} al saldo libre.`;
    case 8: return `Mover ${money('amount')} de ${cat('category')} a ${cat('destination')}.`;
    case 9: return `Contabilizar ${money('amount')} de excedente externo como saldo libre.`;
    case 10: return `Permitir a ${p.spender} pagar en ${cat('category')} hasta ${money('limit')} por operación, hasta ${date(BigInt(String(p.expiresAt)))}.`;
    case 11: return `Revocar el permiso actual de ${p.spender} en ${cat('category')}.`;
    case 12: case 15: return `${p.paused ? 'Pausar' : 'Reanudar'} ${op.action === 12 ? 'tesorería' : 'campañas'}. ${op.action === 15 ? 'Los reembolsos fallidos siguen disponibles.' : ''}`;
    case 14: return `Crear campaña: meta ${money('goal')}, beneficiario fijo ${p.beneficiary}, vence ${date(BigInt(String(p.deadline)))}. No garantiza entrega de bienes.`;
    case 16: return `Enlazar consultas: ${p.module}.`;
    case 17: return `Abrir consulta no vinculante: ${p.title}; duración ${p.durationDays} días; URI ${p.uri}; hash ${p.contentHash}. No autoriza gastos ni modifica permisos.`;
    case 19: return `Activar membresía por cuota de ${money('amount')} por mes calendario UTC, con 10 días de gracia. Deshabilita altas manuales.`;
    case 18: return `Registrar respuesta ${p.decision} a consulta #${p.consultationId}; predecesor #${p.previousResponseId}; revisión ${p.reviewAt}; URI ${p.uri}; hash ${p.contentHash}. No autoriza gastos.`;
    default: return 'Acción desconocida: inspeccionar contrato antes de aprobar.';
  }
}
export function Membership({ data, send, enabled, busy, detailId }: Actions & { data: Snapshot; detailId?: string }) {
  const context = useApp();
  const proposalCapability = propose(context);
  const { url } = useRouter();
  const query = new URL(url, window.location.origin).searchParams;
  const [verifying, setVerifying] = useState(false);
  const [verificationError, setVerificationError] = useState('');
  const disabled = !enabled || busy || verifying;
  async function act(op: Operation, fn: 'approve' | 'execute') {
    setVerificationError(''); setVerifying(true);
    try {
      if (op.action === 18) {
        const p = op.parameters as unknown as ResponseParameters;
        const c = data.consultations.find(c => c.id === p.consultationId);
        if (!c) throw Error('Consulta no disponible.');
        const checked = await loadResponseContent(p, c);
        if (checked.associationError) throw Error(checked.associationError);
      }
      await send('ClubGovernance', fn, [op.id]);
    } catch (e) { setVerificationError(e instanceof Error ? e.message : String(e)); }
    finally { setVerifying(false); }
  }
  const active = (op: Operation) => ['Pendiente', 'Umbral alcanzado', 'Cuotas pendientes'].includes(operationStatus(data, op));
  const ordered = [...data.operations].reverse().sort((a, b) => Number(active(b)) - Number(active(a)) || Number(approve(context, b).allowed) - Number(approve(context, a).allowed) || Number(operationStatus(data, b) === 'Umbral alcanzado') - Number(operationStatus(data, a) === 'Umbral alcanzado'));
  const list = useList(ordered, (op, filter) => filter === 'historial' ? !active(op) : filter === 'aprobar' ? approve(context, op).allowed : filter === 'listas' ? operationStatus(data, op) === 'Umbral alcanzado' : filter === 'todos' ? true : active(op), 'vigentes');
  const proposals = detailId ? data.operations.filter(o => o.id.toLowerCase() === detailId.toLowerCase()) : list.items;
  if (detailId && proposals.length === 0) return <p role="status">Operación inexistente en la instancia validada.</p>;
  return <section id="consejo"><div className="section-head"><div><p className="eyebrow">Autoridad compartida</p><h2>Gobernanza del club</h2></div><span className="badge">Umbral {data.threshold} de 3 · versión {String(data.version)}</span></div>
    <p>Los cargos son etiquetas locales genéricas. La membresía y pertenencia al consejo se consultan en los contratos; no demuestran identidad única.</p>
    <>{!detailId && <div className="card"><h3>Acciones concretas del club</h3><p>{proposalCapability.reason}</p>
      <TaskPanel open={query.has('accion')} title="Preparar propuesta del consejo">
        <CouncilProposalForm data={data} send={send} disabled={disabled || !proposalCapability.allowed} />
      </TaskPanel>
    </div>}
    {verificationError && <p role="alert">Contenido no verificable: {verificationError}</p>}
    {!detailId && <><h3>Acciones propuestas e historial</h3><p>Primero acciones vigentes por aprobar y con umbral. El historial incluye ejecutadas, vencidas e invalidadas.</p><ListControls list={list} options={[["vigentes", "Vigentes"], ["todos", "Todas"], ["aprobar", "Por aprobar por mi cuenta"], ["listas", "Umbral alcanzado"], ["historial", "Historial"]]} /></>}{proposals.length === 0 && <p>No hay acciones pendientes.</p>}{proposals.map(op => {
      const approval = approve(context, op);
      const execution = execute(context, op);
      return <article className="operation card" key={op.id} data-testid="operation"><h3>{names[op.action]}</h3><p>{operationEffect(op, data.decimals)}</p><code title={op.id}>{op.id}</code><p>{op.approvals}/{data.threshold} aprobaciones{op.effectiveApprovals !== undefined && op.effectiveApprovals !== op.approvals ? ` · ${op.effectiveApprovals} con cuota vigente` : ''} · vence {date(op.expiresAt)} · {operationCauses(data, op)}</p><p>Tu aprobación: {enabled ? op.approved ? 'registrada' : 'sin registrar' : 'conectá una cuenta para consultarla'}.</p>
        {detailId ? <><p>Versión de operación {String(op.version)} · versión vigente {String(data.version)} · cadena {String(op.chainId)} · bloque {String(data.block)}</p><h4>Parámetros completos e inmutables</h4><pre>{JSON.stringify({ id: op.id, action: op.action, account: op.account, replacement: op.replacement, newThreshold: op.newThreshold, generation: op.generation, parameters: op.parameters }, (_, v) => typeof v === 'bigint' ? String(v) : v, 2)}</pre><h4>Aprobaciones registradas</h4><ul>{data.events.filter(e => e.eventName === 'OperationApproved' && String(e.args.id).toLowerCase() === op.id.toLowerCase()).map((e, i) => <li key={i}><code>{String(e.args.approver)}</code> · bloque {String(e.blockNumber)}</li>)}</ul></> : <Link href={`/consejo/operaciones/${op.id}${new URL(url, window.location.origin).search}`}>Ver detalle de operación</Link>}
        <p>{approval.reason}</p><p>{execution.reason}</p><button disabled={disabled || !approval.allowed} onClick={() => void act(op, 'approve')}>{op.approved ? 'Ya aprobaste' : 'Aprobar acción'}</button>{' '}
        <button disabled={disabled || !execution.allowed} onClick={() => void act(op, 'execute')}>Ejecutar acción aprobada</button>
      </article>;
    })}
    <p className="note">El umbral autoriza el efecto descrito; la ejecución revalida fondos, membresía y permisos. Puede revertir aunque ya reúna aprobaciones.</p></>
  </section>;
}

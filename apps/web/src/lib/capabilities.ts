import type { Address } from 'viem';
import { client, same, type BindingRevision, type Consultation, type Delegation, type Operation, type Project, type Snapshot } from './chain';

export interface Capability { allowed: boolean; reason: string }
export interface CapabilityContext { data?: Snapshot; account?: Address; network?: number; busy?: boolean; error?: string }
const allow = (reason: string): Capability => ({ allowed: true, reason });
const deny = (reason: string): Capability => ({ allowed: false, reason });
export function writing(c: CapabilityContext): Capability {
  if (!c.account) return deny('Conectá una wallet para operar; la lectura es pública.');
  if (c.network !== client.chain.id) return deny(`Red incorrecta: seleccioná ${client.chain.name} en la wallet.`);
  if (!c.data || c.error) return deny('Despliegue sin lectura validada. Actualizá el estado.');
  if (c.busy) return deny('Esperá a que termine la transacción en curso.');
  return allow('Cuenta y despliegue validados; cada escritura se simula antes de firmar.');
}
export function propose(c: CapabilityContext): Capability {
  const base = writing(c); if (!base.allowed) return base;
  if (!c.data!.council) return deny('Cuenta fuera del consejo vigente. Puede ejecutar operaciones ya autorizadas.');
  if (c.data!.monthly && c.data!.members.some(m => same(m.address, c.account) && m.status === 3)) return deny('Cuota en mora: pagá el mes actual para proponer y aprobar.');
  return allow('Podés proponer y aprobar; proponer no suma aprobación.');
}
export function operationStatus(data: Snapshot, op: Operation): string {
  if (op.executed) return 'Ejecutada';
  if (op.version !== data.version || op.chainId !== BigInt(client.chain.id)) return 'Invalidada';
  if (data.timestamp >= op.expiresAt) return 'Vencida';
  if (op.action <= 2) {
    const member = data.members.find(m => same(m.address, op.action === 2 ? op.replacement : op.account));
    if ((member?.generation ?? 0n) !== op.generation) return 'Invalidada';
  }
  if (op.approvals >= data.threshold && op.effectiveApprovals !== undefined && op.effectiveApprovals < data.threshold) return 'Cuotas pendientes';
  return op.approvals >= data.threshold ? 'Umbral alcanzado' : 'Pendiente';
}
export function operationCauses(data: Snapshot, op: Operation): string {
  if (op.executed) return 'Ejecutada · no admite nuevas acciones';
  const reasons: string[] = [];
  if (op.version !== data.version) reasons.push('Invalidada por versión del consejo');
  if (op.chainId !== BigInt(client.chain.id)) reasons.push('Invalidada por cadena');
  if (data.timestamp >= op.expiresAt) reasons.push('Vencida');
  if (op.action <= 2) {
    const member = data.members.find(m => same(m.address, op.action === 2 ? op.replacement : op.account));
    if ((member?.generation ?? 0n) !== op.generation) reasons.push('Invalidada por generación de membresía');
  }
  return reasons.length ? reasons.join(' · ') : operationStatus(data, op);
}
export function approve(c: CapabilityContext, op: Operation): Capability {
  const base = propose(c); if (!base.allowed) return base;
  const status = operationStatus(c.data!, op);
  if (['Ejecutada', 'Invalidada', 'Vencida'].includes(status)) return deny(`Operación ${status.toLowerCase()}.`);
  return op.approved ? deny('Esta cuenta ya aprobó; no puede sumar otra aprobación.') : allow('Aprobación disponible para esta cuenta.');
}
export function execute(c: CapabilityContext, op: Operation): Capability {
  const base = writing(c); if (!base.allowed) return base;
  const status = operationStatus(c.data!, op);
  return status === 'Umbral alcanzado' ? allow('Ejecución pública autorizada por umbral; la simulación revalida el efecto y puede fallar.') : deny(status === 'Pendiente' ? 'Todavía no reúne el umbral de aprobaciones.' : `Operación ${status.toLowerCase()}.`);
}
export function deposit(c: CapabilityContext): Capability {
  const base = writing(c); if (!base.allowed) return base;
  return c.data!.treasury.paused ? deny('Tesorería en pausa: depósitos y pagos bloqueados.') : allow('Podés depositar tokens mock sin membresía. Requiere autorización ERC-20.');
}
export function pay(c: CapabilityContext, delegation?: Delegation): Capability {
  const base = deposit(c); if (!base.allowed) return base;
  const d = c.data!;
  if (d.monthly && d.members.some(m => same(m.address, c.account) && m.status === 3)) return deny('Cuota en mora: regularizá para ejercer permisos de gasto.');
  if (d.council) return deny('Consejo y delegación operativa son incompatibles.');
  const own = delegation ? [delegation].filter(d => same(d.address, c.account)) : d.delegations.filter(d => same(d.address, c.account));
  if (!own.some(p => p.active && p.expiresAt > d.timestamp)) return deny(own.some(p => p.limit > 0n && p.expiresAt <= d.timestamp) ? 'Delegación vencida según el reloj del bloque.' : 'Cuenta sin permiso de gasto vigente; el cargo local no concede autoridad.');
  return allow('Permiso vigente: pago limitado por categoría, restante e importe por operación.');
}
export function vote(c: CapabilityContext, consultation: Consultation): Capability {
  const base = writing(c); if (!base.allowed) return base;
  if (consultation.state !== 0 || c.data!.timestamp >= consultation.closesAt) return deny('Consulta cerrada.');
  if (!consultation.eligible) return deny('Esta cuenta no integra el padrón histórico de la consulta.');
  // Historical eligibility must never be replaced by the current card/dues state.
  return consultation.vote !== 0 ? deny('Esta cuenta ya emitió su voto inmutable.') : allow('Voto pendiente: elegibilidad histórica, aunque la membresía actual esté inactiva.');
}
export function refund(c: CapabilityContext, project: Project): Capability {
  const base = writing(c); if (!base.allowed) return base;
  return project.state === 2 && project.contribution > 0n ? allow('Reembolso reclamable, sin membresía y también durante pausa.') : deny('Sin reembolso reclamable para esta cuenta en esta campaña.');
}
export function contribute(c: CapabilityContext, project?: Project): Capability {
  const base = writing(c); if (!base.allowed) return base;
  if (c.data!.campaigns.paused) return deny('Campañas en pausa: aportes y desembolsos bloqueados; los reembolsos siguen disponibles.');
  if (project && (project.state !== 0 || c.data!.timestamp >= project.deadline)) return deny('Esta campaña ya no admite aportes.');
  return allow('Podés aportar sin membresía; requiere autorización ERC-20 y no concede derechos de gobierno.');
}
export function disburse(c: CapabilityContext, project: Project): Capability {
  const base = writing(c); if (!base.allowed) return base;
  if (c.data!.campaigns.paused) return deny('Campañas en pausa: desembolso bloqueado.');
  return project.state === 1 ? allow('Cualquier cuenta puede desembolsar al beneficiario fijo; no puede cambiarlo.') : deny('La campaña no tiene un desembolso disponible.');
}

export function membershipFee(c: CapabilityContext): Capability {
  const base = writing(c); if (!base.allowed) return base;
  if (!c.data!.monthly) return deny('Cuotas mensuales no disponibles en esta instancia; requiere redespliegue local.');
  const member = c.data!.members.find(m => same(m.address, c.account));
  if (member?.active && member.paidUntil === c.data!.monthly.end) return deny('La cuota de este mes ya está cubierta.');
  if (c.data!.admission && !member?.active && !c.data!.admission.approved) {
    return deny('Secretaría debe aprobar tu solicitud antes del primer pago.');
  }
  return allow('Pagá la cuota del mes calendario UTC para activar o renovar tu membresía.');
}

export function bindingDraft(c: CapabilityContext): Capability {
  const base = propose(c); if (!base.allowed) return base;
  if (!c.data!.binding) return deny('Propuestas vinculantes no disponibles en esta instancia.');
  const current = c.data!.members.filter(m => m.council && (m.status === 1 || m.status === 2));
  if (!current.some(m => same(m.address, c.account))) return deny('El borrador requiere un consejero al día o en gracia.');
  return current.length >= 2
    ? allow('Podés preparar una revisión para el consejo.') : deny('Hacen falta dos consejeros al día o en gracia.');
}

export function bindingVote(c: CapabilityContext, r: BindingRevision): Capability {
  const base = writing(c); if (!base.allowed) return base;
  if (r.state === 1 && c.data!.timestamp < r.councilClosesAt) {
    return r.councilEligible && !r.councilVote ? allow('Voto del consejo pendiente sobre la revisión congelada.') : deny('Sin voto del consejo pendiente para esta cuenta.');
  }
  if (r.state === 3 && c.data!.timestamp < r.membersClosesAt) {
    return r.memberEligible && !r.memberVote ? allow('Voto de socios pendiente según el padrón histórico.') : deny('Sin voto de socios pendiente para esta cuenta.');
  }
  return deny('Esta etapa no admite votos.');
}

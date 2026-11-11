import type { Member, Snapshot } from '../../lib/chain';

export const feeDate = (timestamp: bigint) => `${new Date(Number(timestamp) * 1000).toLocaleString('es-AR', { timeZone: 'UTC', hourCycle: 'h23' })} UTC`;
export const shortDate = (timestamp: bigint) => new Date(Number(timestamp) * 1000).toLocaleDateString('es-AR', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
export const currentMember = (data: Snapshot, member: Member) => (member.card ? member.card.eligible : member.active && (!data.monthly || member.status === 1 || member.status === 2));
export function feeState(data: Snapshot, member?: Member) {
  if (!member?.active) return member && member.generation > 0n ? 'Dada de baja' : 'Sin membresía';
  if (!data.monthly) return 'Activa';
  return ['Sin membresía', 'Al día', 'En gracia', 'En mora'][member.status ?? 0] ?? 'Estado desconocido';
}
export const stateTone = (state: string) => state === 'En mora' || state === 'En gracia' ? 'warning' : state === 'Al día' || state === 'Activa' ? 'positive' : 'neutral';

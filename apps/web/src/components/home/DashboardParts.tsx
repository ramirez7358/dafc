import { ArrowRight, CalendarDays, ChevronRight, Coins, UserRound, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from '../../app/router';
import { useApp } from '../../app/AppProvider';
import { date, format } from '../../lib/amounts';
import { membershipFee } from '../../lib/capabilities';
import { same, soulboundMembership } from '../../lib/chain';
import { navigation } from '../../lib/navigation';
import { feeState, shortDate, stateTone } from '../../features/membership/presentation';

export function DashboardIcon({ icon: Icon, amber = false }: { icon: LucideIcon; amber?: boolean }) {
  return <span className={`home-icon${amber ? ' amber' : ''}`}><Icon size={24} strokeWidth={1.8} aria-hidden="true" /></span>;
}
export function DashboardHeading({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return <div className="home-card-heading"><Icon size={25} aria-hidden="true" /><div><h3>{title}</h3>{children}</div></div>;
}
export function DashboardRow({ icon, title, description, href, trailing }: { icon: LucideIcon; title: string; description: string; href: string; trailing?: ReactNode }) {
  return <li><Link className="home-row" href={href}><DashboardIcon icon={icon} /><span className="home-row-copy"><strong>{title}</strong><small>{description}</small></span>{trailing && <span className="home-row-trailing">{trailing}</span>}<ChevronRight size={18} aria-hidden="true" /></Link></li>;
}
export function DashboardDeadline({ at, now }: { at: bigint; now: bigint }) {
  const remaining = at > now ? at - now : 0n;
  const days = remaining / 86400n;
  const hours = remaining % 86400n / 3600n;
  const minutes = remaining % 3600n / 60n;
  const relative = days > 0n ? `${days} d ${hours} h` : hours > 0n ? `${hours} h ${minutes} min` : minutes > 0n ? `${minutes} min` : 'Menos de 1 min';
  return <><small>Vence en</small><time dateTime={new Date(Number(at) * 1000).toISOString()} title={date(at)} aria-label={`${relative} · vence ${date(at)}`}>{relative}</time></>;
}
export function HomeMembership() {
  const app = useApp();
  const { data, account } = app;
  if (!data) return null;
  const member = data.members.find(m => same(m.address, account));
  const nav = navigation(app);
  const state = feeState(data, member);
  const covered = !!member?.active && !!data.monthly && member.paidUntil === data.monthly.end;
  const fee = membershipFee(app);
  // paidUntil is the exclusive end of a calendar month. Derive its start only
  // for the period actually paid, including a previous month during grace/mora.
  const paidEnd = member?.active ? member.paidUntil : undefined;
  const paidStart = paidEnd ? (() => { const end = new Date(Number(paidEnd) * 1000); return BigInt(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 1, 1) / 1000); })() : undefined;
  return <article className={`home-card home-membership ${account ? stateTone(state) : ''}`} data-testid="home-membership">
    <DashboardHeading icon={UserRound} title="Tu membresía" />
    <div className="home-membership-body">
      <div className="home-member-identity"><h4>{!account ? 'Tu lugar en el club' : member?.council ? 'Consejero del club' : member?.active ? 'Socio del club' : 'Sumate a la comunidad'}</h4>
        <span className={`member-chip ${account ? stateTone(state) : 'neutral'}`}>{account ? state : 'Wallet desconectada'}</span>
        <p>{!account ? 'Conectá tu wallet para conocer tu membresía y participar.' : nav.arrears ? 'Regularizá el mes actual para recuperar tu participación y permisos.' : state === 'En gracia' ? 'Tu participación sigue vigente durante la gracia. Revisá la cuota del mes.' : member?.active ? 'Participá en las decisiones según el padrón y los permisos de tu cuenta.' : data.monthly ? 'Ingresá pagando la cuota del mes desde tu wallet.' : 'La incorporación requiere una decisión del consejo.'}</p>
      </div>
      <p>{!soulboundMembership ? 'Carnet NFT no disponible en esta instancia anterior.' : !account ? 'Conectá tu wallet para consultar tu carnet NFT.' : member?.card ? `Carnet NFT #${member.card.tokenId} · identidad #${member.card.memberId} · ${member.card.valid ? 'válido' : 'dado de baja'}` : 'Sin carnet NFT emitido para esta wallet.'}</p>
      <dl className="home-member-facts">
        {data.monthly ? <><div><dt><DashboardIcon icon={Coins} />Cuota mensual</dt><dd>{format(data.monthly.fee, data.decimals)} {data.tokenSymbol}<small>{covered ? 'Mes actual cubierto' : member?.active ? 'Mes actual sin cubrir' : 'Para incorporarte'}</small></dd></div>
          <div><dt><DashboardIcon icon={CalendarDays} />{paidStart !== undefined ? 'Período cubierto · UTC' : 'Período actual · UTC'}</dt><dd>{shortDate(paidStart ?? data.monthly.start)} – {shortDate((paidEnd ?? data.monthly.end) - 1n)}</dd></div>
          {paidEnd !== undefined && <div><dt><DashboardIcon icon={CalendarDays} />{covered ? 'Próximo vencimiento · UTC' : 'Cuota vencida desde · UTC'}</dt><dd>{shortDate(paidEnd)}</dd></div>}</> : <div><dt><DashboardIcon icon={CalendarDays} />Cuota mensual</dt><dd>Esta instancia no utiliza cuotas mensuales.</dd></div>}
      </dl>
      <div className="home-member-actions">{!account ? <button disabled={app.busy} onClick={app.connect}>Conectar mi wallet</button> : <>
        {fee.allowed && !covered && <Link className="member-link primary" href="/socios">{nav.arrears ? 'Regularizar cuota' : member?.active ? 'Revisar cuota del mes' : 'Asociarme'}<ArrowRight size={17} aria-hidden="true" /></Link>}
        <Link className="member-link" href="/socios">Ver mi membresía<ArrowRight size={17} aria-hidden="true" /></Link>
      </>}</div>
    </div>
  </article>;
}

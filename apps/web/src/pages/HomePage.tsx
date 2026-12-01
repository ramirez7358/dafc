import { ArrowRight, CheckCheck, Coins, Flag, Gavel, Grid2X2, History, Inbox, ShieldCheck, Users, Vote, Wallet, Zap } from 'lucide-react';
import { describeEvent } from '../features/activity/describeEvent';
import { currentMember } from '../features/membership/presentation';
import { secretaryInbox } from '../features/membership/admissionSession';
import { usePendingAdmissions } from '../features/membership/usePendingAdmissions';
import { useApp } from '../app/AppProvider';
import { Link } from '../app/router';
import { DashboardDeadline, DashboardHeading, DashboardIcon, DashboardRow, HomeMembership } from '../components/home/DashboardParts';
import { membershipFee, pay, refund, writing } from '../lib/capabilities';
import { format } from '../lib/amounts';
import { decisionRecords } from '../lib/decisions';
import { navigation } from '../lib/navigation';
import { label, same } from '../lib/chain';

export function HomeLoading() {
  const app = useApp();
  return <div className="home-summary home-loading"><h2>Inicio del club</h2>{app.error ? <div className="home-card" role="status"><h3>El estado del club no está disponible</h3><p>Volvé a consultar para ver fondos, membresías y decisiones verificados.</p><button disabled={app.refreshing} onClick={() => void app.refresh()}>Reintentar lectura</button></div> : <div role="status" aria-busy="true"><p>Cargando el resumen del club…</p><div className="home-metrics">{[1, 2, 3, 4].map(i => <div key={i} className="decision-skeleton" aria-hidden="true" />)}</div><div className="decision-skeleton" aria-hidden="true" /></div>}</div>;
}
export function HomePage() {
  const context = useApp();
  const { data, account, connect, error } = context;
  const admissions = usePendingAdmissions();
  if (!data) return <HomeLoading />;
  const nav = navigation(context);
  const decisions = decisionRecords(data, context);
  const member = data.members.find(m => same(m.address, account));
  const records = decisions.filter(d => d.needsAction).map(d => ({ key: d.key, href: d.href, priority: nav.council && d.type !== 'consulta' ? 0 : 1,
    icon: d.type === 'administrativa' ? ShieldCheck : d.type === 'vinculante' ? Gavel : Vote,
    title: d.type === 'administrativa' ? `${d.action === 'Revisar ejecución' ? 'Ejecutar operación autorizada' : 'Aprobar operación'} · ${d.title}` : d.type === 'consulta' ? `Votar en consulta ${d.id.replace('Consulta ', '')}` : `${d.action} · ${d.title}`,
    description: d.type === 'consulta' ? d.title : d.description, deadline: d.deadline }));
  const refunds = data.projects.filter(p => refund(context, p).allowed).map(p => ({ key: `refund:${p.id}`, priority: 2, href: `/campanas/${p.id}`, icon: Wallet,
    title: `Reclamar reembolso de campaña #${p.id} · ${format(p.contribution, data.decimals)} mock`, description: 'Tu aporte está disponible para devolución.', deadline: undefined }));
  const feePending = !!member?.active && membershipFee(context).allowed;
  const showAdmissions = admissions.isSecretary && admissions.count !== 0;
  const tasks = [...records, ...refunds, ...(feePending ? [{ key: 'fee', priority: 1, href: '/socios', icon: Wallet, title: nav.arrears ? 'Regularizar cuota mensual' : 'Revisar cuota mensual', description: nav.arrears ? 'Recuperá la participación y los permisos suspendidos.' : 'El mes actual todavía no está cubierto.', deadline: undefined }] : [])]
    .sort((a, b) => {
      if (nav.arrears && (a.key === 'fee' || b.key === 'fee')) return a.key === 'fee' ? -1 : 1;
      if (a.priority !== b.priority) return a.priority - b.priority;
      if (a.deadline === undefined) return b.deadline === undefined ? 0 : 1;
      if (b.deadline === undefined) return -1;
      return a.deadline < b.deadline ? -1 : a.deadline > b.deadline ? 1 : 0;
    });
  const taskCount = tasks.length + (admissions.count ?? 0);
  const t = data.treasury;
  const fmt = (amount: bigint) => `${format(amount, data.decimals)} ${data.tokenSymbol}`;
  const share = t.accounted > 0n ? Number(t.free * 10000n / t.accounted) / 100 : 0;
  const localLabel = account ? label(account) : undefined;
  const greeting = localLabel && localLabel !== 'Cuenta sin cargo local' ? `¡Hola, ${localLabel}!` : account ? '¡Hola! Qué bueno verte.' : 'Bienvenido a tu club';
  const eventIcon = (contract: string) => contract === 'ClubRegistry' ? Users : contract === 'CommunityProjects' ? Flag : contract === 'ClubTreasury' || contract === 'MockToken' ? Coins : Gavel;
  // Hide technical payload duplicates and token plumbing; retain real club events.
  const feeTransactions = new Set(data.events.filter(e => e.eventName === 'MembershipFeePaid').map(e => e.transactionHash));
  const events = data.events.filter(e => e.contract !== 'MockToken' && !(e.eventName !== 'OperationProposed' && e.eventName.endsWith('OperationProposed')) && !(e.contract === 'ClubTreasury' && e.eventName === 'Deposited' && feeTransactions.has(e.transactionHash))).slice(-4).reverse();
  const shortcuts = [
    { href: '/socios', icon: Users, title: 'Directorio de socios', description: 'Membresías y comunidad del club.' },
    { href: '/decisiones', icon: Gavel, title: 'Decisiones', description: nav.council ? 'Revisar decisiones del consejo y votaciones.' : 'Consultas, propuestas y resultados públicos.' },
    { href: '/campanas', icon: Flag, title: 'Campañas', description: 'Recaudaciones y objetivos del club.' },
    { href: '/tesoreria', icon: Wallet, title: nav.operator ? 'Pagos y presupuestos' : 'Transparencia', description: nav.operator ? 'Operá dentro de tus permisos vigentes.' : 'Fondos, presupuestos y registros públicos.' },
  ];
  return <div className="home-summary">
    <div className="home-welcome" data-testid="profile-home"><div><p className="eyebrow">Club comunitario · {nav.profile}</p><h2>{greeting}</h2><p>Resumen de la actividad del club y tus próximas acciones.</p></div>
      <svg className="home-pitch" viewBox="0 0 360 170" fill="none" aria-hidden="true"><rect width="360" height="170" rx="14" fill="#e2ecdc" /><g stroke="#7f9f7c" strokeWidth="1.5"><path d="M28 22h304v126H28zM180 22v126" /><circle cx="180" cy="85" r="28" /><path d="M28 53h47v64H28m304-64h-47v64h47M28 71h19v28H28m304-28h-19v28h19" /></g></svg>
    </div>
    {error && <p className="notice home-stale" role="status">Datos desactualizados · última captura del bloque {String(data.block)}. Las acciones se habilitarán al recuperar la lectura.</p>}
    <div className="home-metrics" aria-label="Indicadores del club">
      {[{ icon: Users, value: data.members.filter(m => currentMember(data, m)).length, title: 'Socios activos', href: '/socios', hint: data.monthly ? 'Al día o en gracia' : 'Membresías vigentes' },
        { icon: ShieldCheck, value: decisions.filter(d => d.active).length, title: 'Decisiones en curso', href: '/decisiones', hint: 'Consejo, consultas y propuestas' },
        { icon: Flag, value: data.projects.filter(p => p.state === 0 && data.timestamp < p.deadline).length, title: 'Campañas activas', href: '/campanas', hint: data.campaigns.paused ? 'Aportes en pausa' : 'Abiertas a aportes' },
        { icon: Coins, value: fmt(t.accounted), title: 'Fondos del club', href: '/tesoreria', hint: 'Total contabilizado' }].map(metric => <Link key={metric.title} className="home-metric" href={metric.href}><DashboardIcon icon={metric.icon} amber={metric.icon === Flag} /><span><strong>{metric.value}</strong><span>{metric.title}</span><small>{metric.hint}</small></span></Link>)}
    </div>
    <HomeMembership />
    <article className="home-card home-tasks" data-testid="personal-tasks"><DashboardHeading icon={Zap} title="Acciones pendientes"><p>Acciones que requieren tu atención {account && writing(context).allowed && (!showAdmissions || admissions.count !== undefined || taskCount > 0) && <span className="home-count">{taskCount}</span>}</p></DashboardHeading>
      {!account ? <div className="home-empty"><p>Lectura pública. Conectá tu wallet para ver tus pendientes reales.</p><button onClick={connect} disabled={context.busy}>Conectar para ver pendientes</button></div> : !writing(context).allowed ? <p className="notice" role="status">{writing(context).reason}</p> : tasks.length === 0 && !showAdmissions ? <p className="home-all-clear"><CheckCheck size={22} aria-hidden="true" />Estás al día. No tenés acciones pendientes.</p> : <>
        <ul className="home-rows">
          {showAdmissions && <DashboardRow icon={Inbox} href={secretaryInbox} title="Solicitudes de ingreso" description={admissions.description} />}
          {tasks.slice(0, showAdmissions ? 4 : 5).map(({ key, ...task }) => <DashboardRow key={key} {...task} trailing={task.deadline ? <DashboardDeadline at={task.deadline} now={data.timestamp} /> : undefined} />)}
        </ul>
        {tasks.length > (showAdmissions ? 4 : 5) && <div className="home-more"><Link href="/decisiones?estado=todos&pendientes=1">Ver todas las decisiones pendientes <ArrowRight size={16} aria-hidden="true" /></Link>{refunds.length > 0 && <Link href="/campanas">Ver reembolsos de campañas</Link>}{feePending && <Link href="/socios">Revisar cuota mensual</Link>}</div>}
        {tasks.length > 0 && <p className="home-footnote">Las transacciones se simulan antes de firmar.</p>}
      </>}
    </article>
    <article className="home-card home-funds"><DashboardHeading icon={Coins} title="Fondos del club" /><p className="home-funds-total"><strong data-testid="accounted">{fmt(t.accounted)}</strong> contabilizados</p>
      {t.accounted > 0n ? <div className="home-funds-bar" aria-hidden="true"><span style={{ width: `${share}%` }} /></div> : <p className="note">Todavía no hay fondos contabilizados.</p>}
      <dl className="home-funds-legend"><div><dt><span className="home-dot free" />Fondos libres</dt><dd><strong data-testid="free">{fmt(t.free)}</strong></dd></div><div><dt><span className="home-dot reserved" />Presupuesto reservado restante</dt><dd><strong data-testid="reserved">{fmt(t.reserved)}</strong></dd></div></dl>
      <Link className="home-footer-link" href="/tesoreria">Ver tesorería y presupuestos <ArrowRight size={17} aria-hidden="true" /></Link>
    </article>
    <article className="home-card home-activity"><div className="home-card-top"><DashboardHeading icon={History} title="Actividad reciente"><p>Últimos movimientos del club.</p></DashboardHeading><Link href="/actividad">Ver toda la actividad <ArrowRight size={16} aria-hidden="true" /></Link></div>
      {events.length === 0 ? <p className="home-empty">No hay actividad registrada todavía.</p> : <ol className="home-timeline">{events.map(e => { const description = describeEvent(e, data); const target = description.links[0]; return <li key={`${e.transactionHash}:${e.logIndex}`}><DashboardIcon icon={eventIcon(e.contract)} /><div>{target ? <Link href={target.href}>{description.title}</Link> : <strong>{description.title}</strong>}{description.facts[0] && <small>{description.facts[0]}</small>}</div><span className="home-event-block">Bloque {String(e.blockNumber)}</span></li>; })}</ol>}
    </article>
    <article className="home-card home-shortcuts" data-testid="profile-shortcuts"><DashboardHeading icon={Grid2X2} title="Accesos rápidos" /><ul className="home-rows">{shortcuts.map(link => <DashboardRow key={link.href} {...link} />)}</ul>
      {nav.operator && <p className="home-footnote" data-testid="capabilities">{pay(context).reason}</p>}
    </article>
  </div>;
}

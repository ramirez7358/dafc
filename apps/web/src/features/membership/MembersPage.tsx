import { BookOpen, CalendarDays, Coins, ShieldCheck, UserRound, Users } from 'lucide-react';
import { useEffect } from 'react';
import { useApp } from '../../app/AppProvider';
import { Link, useRouter } from '../../app/router';
import { TaskPanel } from '../../components/forms/TaskPanel';
import { TokenFlow } from '../../components/forms/TokenFlow';
import { format } from '../../lib/amounts';
import { membershipFee, pay, propose } from '../../lib/capabilities';
import { label, same, short, type Snapshot } from '../../lib/chain';
import { Admissions, AdmissionStatus } from './Admissions';
import { secretaryInboxId } from './admissionSession';
import { CopyAddress } from './CopyAddress';
import { MembershipCard } from './MembershipCard';
import { MemberDirectory } from './MemberDirectory';
import { currentMember, feeDate, feeState, shortDate, stateTone } from './presentation';

export function MembersLoading() {
  const { error, refreshing, refresh } = useApp();
  return <div className="members-page"><h2>Socios</h2>{error ? <div className="member-empty" role="status"><h3>No pudimos cargar las membresías</h3><p>Volvé a consultar el estado del club.</p><button disabled={refreshing} onClick={() => void refresh()}>Reintentar lectura</button></div> : <div aria-busy="true" role="status"><p>Cargando membresías verificadas…</p>{[1, 2, 3].map(i => <div className="decision-skeleton" key={i} aria-hidden="true" />)}</div>}</div>;
}

export function MembersPage({ data }: { data: Snapshot }) {
  const app = useApp();
  const { url } = useRouter();
  const member = data.members.find(m => same(m.address, app.account));
  const state = feeState(data, member);
  const fee = membershipFee(app);
  const canCreate = !data.monthly && propose(app).allowed;
  const joining = !!data.admission && !member?.active;
  const needsAdmission = joining && !data.admission?.approved;
  const isSecretary = same(data.admission?.secretary, app.account);
  useEffect(() => {
    if (!app.enabled || !isSecretary || !url.endsWith(`#${secretaryInboxId}`)) return;
    const frame = requestAnimationFrame(() => {
      const inbox = document.getElementById(secretaryInboxId);
      inbox?.focus({ preventScroll: true });
      inbox?.scrollIntoView({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [app.enabled, isSecretary, url]);
  const covered = member?.active && member.paidUntil === data.monthly?.end;
  const registered = data.members.filter(m => m.active || m.generation > 0n);
  const unitFee = data.monthly ? `${format(data.monthly.fee, data.decimals)} ${data.tokenSymbol}` : undefined;
  const dueSoon = !!(data.monthly && covered && data.monthly.end > data.timestamp && data.monthly.end - data.timestamp <= 3n * 86400n);
  return <div id="socios" className="members-page">
    <div className="section-head members-heading"><div><p className="eyebrow">Comunidad del club</p><h2>Socios</h2><p>Gestioná las membresías del club, su estado y participación.</p></div><div className="member-heading-actions"><a className="member-link secondary" href="#reglas-membresia" onClick={() => { const panel = document.querySelector<HTMLDetailsElement>('#reglas-membresia details'); if (panel) panel.open = true; }}><BookOpen size={17} aria-hidden="true" />Ver reglas de membresía</a>{canCreate && <Link className="member-link primary" href="/consejo?accion=proposeAddMember">+ Nueva membresía</Link>}</div></div>
    {app.error && <p className="notice" role="status">Datos desactualizados. Las acciones están bloqueadas hasta recuperar la lectura.</p>}
    {app.enabled && isSecretary && <Admissions key={`secretary-${app.identity}-${data.instance}`} review />}
    <div className="members-metrics" aria-label="Resumen de membresías">
      <div><Users aria-hidden="true" size={22} /><span><strong>{registered.filter(m => currentMember(data, m)).length}</strong><small>Socios activos{data.monthly ? ' · al día o en gracia' : ''}</small></span></div>
      <div><ShieldCheck aria-hidden="true" size={22} /><span><strong>{registered.filter(m => m.council && currentMember(data, m)).length}</strong><small>Consejeros vigentes{data.monthly ? ' · cuota vigente' : ''}</small></span></div>
      {data.monthly && <><div><CalendarDays aria-hidden="true" size={22} /><span><strong>{registered.filter(m => m.active && m.status === 3).length}</strong><small>Membresías en mora</small></span></div><div><Coins aria-hidden="true" size={22} /><span><strong>{unitFee}</strong><small>Cuota mensual vigente</small></span></div></>}
    </div>
    <article className={`personal-membership ${stateTone(state)}`} data-testid={data.monthly ? 'monthly-membership' : 'legacy-membership'}>
      <div className="personal-membership-top"><div className="member-card-title"><UserRound size={22} aria-hidden="true" /><h3>Mi membresía</h3></div><span className={`member-chip ${app.account ? stateTone(state) : 'neutral'}`}>{app.account ? state : 'Sin conexión'}</span></div>
      {!app.account ? <div className="member-empty personal-empty"><h3>Tu lugar en el club empieza acá</h3><p>Conectá tu wallet para consultar tu membresía{data.admission ? ' o solicitar el ingreso al club' : data.monthly ? ' o ingresar pagando la cuota del mes' : ''}.</p><button onClick={app.connect} disabled={app.busy || app.switchingNetwork}>Conectar mi wallet</button></div> : <>
        {app.enabled && needsAdmission && <Admissions key={`applicant-${app.identity}-${data.instance}`} />}
        {data.admission?.approved && <AdmissionStatus status="approved" />}
        <div className="personal-membership-body"><div className="personal-identity"><p className="eyebrow">{member?.council ? 'Consejero vigente' : member?.active ? 'Socio del club' : 'Membresía del club'}</p><h4>{label(app.account)}</h4><code title={app.account}>{short(app.account)}</code>{(!data.admission || member?.active || (member?.generation ?? 0n) > 0n) && <p>{!member?.active ? member && member.generation > 0n ? 'Tu membresía fue dada de baja. El historial se conserva.' : 'Todavía no tenés una membresía. Podés consultar el directorio del club.' : state === 'En mora' ? 'Regularizá el mes actual para volver a participar en nuevas decisiones y ejercer permisos de gasto.' : state === 'En gracia' ? 'Tu participación sigue habilitada durante la gracia. Pagá el mes actual para mantenerla.' : 'Tu membresía está vigente. Podés participar según el padrón de cada decisión.'}</p>}{dueSoon && <p className="member-reminder">Vence pronto: el próximo mes comienza el {shortDate(data.monthly!.end)} UTC.</p>}</div>
          {data.monthly && <dl className="personal-facts"><div><dt>{joining ? 'Primera cuota' : 'Cuota del mes'}</dt><dd>{unitFee} <small>· {joining ? needsAdmission ? 'Pago no habilitado' : 'Lista para pagar' : covered ? 'Cubierta' : 'Pendiente'}</small></dd></div><div><dt>Período actual · UTC</dt><dd>{shortDate(data.monthly.start)} – {shortDate(data.monthly.end - 1n)}</dd></div><div><dt>{member?.active && member.paidUntil ? 'Vencimiento de tu cuota · UTC' : 'Fin del período actual · UTC'}</dt><dd>{shortDate(member?.active && member.paidUntil ? member.paidUntil : data.monthly.end)}</dd></div><div><dt>Días de gracia</dt><dd>{data.monthly.graceDays} días después del vencimiento</dd></div></dl>}
        </div>
        <div className="personal-actions">{data.monthly && !needsAdmission && <div className={`membership-payment ${covered ? 'covered' : ''}`}><TaskPanel title={covered ? 'Ver cuota cubierta' : member?.active ? 'Pagar cuota' : data.admission?.approved ? 'Pagar primera cuota' : 'Registrar mi membresía'}><TokenFlow key={`${app.identity}-monthly`} monthly /></TaskPanel>{!covered && !fee.allowed && <p className="note">{fee.reason}</p>}</div>}<CopyAddress address={app.account} /></div>
        <MembershipCard member={member} data={data} pending={app.tx.status === 'pending' && same(app.tx.account, app.account) && app.tx.task?.startsWith('Pagar cuota mensual')} />
        <TaskPanel title="Ver detalle de mi membresía"><dl><dt>Dirección asociada</dt><dd><code>{app.account}</code></dd>{member?.active && member.paidUntil !== undefined && data.monthly && <><dt>Período pagado hasta</dt><dd>{feeDate(member.paidUntil)}</dd><dt>Mora desde</dt><dd>{feeDate(member.paidUntil + BigInt(data.monthly.graceDays) * 86400n)}</dd></>}<dt>Participación y permisos</dt><dd>{member?.council ? propose(app).reason : pay(app).reason}</dd><dt>Registro</dt><dd>Generación {String(member?.generation ?? 0n)} · bloque {String(data.block)}. Baja y reingreso no reactivan permisos anteriores.</dd></dl><Link href="/actividad">Consultar actividad y pagos</Link></TaskPanel>
      </>}
    </article>
    <MemberDirectory data={data} />
    <div id="reglas-membresia" className="membership-rules"><TaskPanel title="Cómo funcionan las membresías">{data.monthly ? <><p>{data.admission ? 'Enviá una solicitud a Secretaría. Cuando esté aprobada, pagá la primera cuota desde tu wallet para activar la membresía. Las renovaciones se pagan directamente.' : 'Ingresás pagando la cuota desde tu propia wallet, sin aprobación del consejo.'} Cada pago cubre el mes calendario UTC actual. No se acumula deuda de meses anteriores.</p><p>La gracia: {data.monthly.graceDays} días mantiene la participación. En mora se suspenden nuevas participaciones y permisos de gasto; se conservan historial, reembolsos y padrón de consultas ya abiertas.</p><p>Revisá la cuota, autorizá el importe exacto y confirmá el pago en una acción separada. Las donaciones no pagan la cuota.</p></> : <p>Esta instancia usa la membresía anterior, sin cuotas mensuales. Las altas y bajas requieren una decisión del consejo por umbral.</p>}<p>Los permisos de gasto se otorgan por separado. Una wallet identifica una membresía; las etiquetas locales no acreditan identidad única. El prototipo usa tokens de prueba.</p></TaskPanel></div>
    <p className="note">Fechas según el bloque {String(data.block)} · {feeDate(data.timestamp)}.</p>
  </div>;
}

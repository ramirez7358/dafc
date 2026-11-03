import { describeEvent } from '../features/activity/describeEvent';
import { useApp } from '../app/AppProvider';
import { Link } from '../app/router';
import { FundsSummary } from '../components/summary/FundsSummary';
import { approve, execute, operationStatus, pay, propose, refund, vote, writing } from '../lib/capabilities';
import { date, format } from '../lib/amounts';
import { short } from '../lib/chain';
export function HomePage() {
  const context = useApp();
  const { data, account, connect } = context;
  if (!data) return null;
  const pending = data.operations.filter(o => !['Ejecutada', 'Invalidada', 'Vencida'].includes(operationStatus(data, o)));
  const approvals = account ? pending.filter(o => approve(context, o).allowed) : [];
  const votes = account ? data.consultations.filter(c => vote(context, c).allowed) : [];
  const refunds = account ? data.projects.filter(p => refund(context, p).allowed) : [];
  const ready = account ? pending.filter(o => execute(context, o).allowed) : [];
  const open = data.consultations.filter(c => c.state === 0);
  const active = data.projects.filter(p => p.state === 0);
  const tasks = approvals.length + votes.length + refunds.length + ready.length;
  return <div className="home-summary">
    <p>Estado público al bloque {String(data.block)}. Consejo: umbral {data.threshold} de 3. Consultas y respuestas no autorizan gastos.</p>
    <div className="grid"><article className="card"><h2>Fondos del club</h2><FundsSummary data={data} /><Link href="/tesoreria">Ver tesorería y presupuestos</Link></article>
      <article className="card" data-testid="personal-tasks"><h2>{account ? 'Tus pendientes' : 'Lectura pública'}</h2>
        {!account ? <><p>Consultá fondos, decisiones y participación sin wallet. Conectá tu cuenta para conocer tus pendientes reales.</p><button onClick={connect}>Conectar para ver pendientes</button></> : <>
          <code>{account}</code><p>{writing(context).reason}</p>
          {writing(context).allowed && <>{tasks === 0 && <p>No tenés pendientes disponibles en este bloque.</p>}
          {approvals.map(o => <p key={o.id}><Link href={`/consejo/operaciones/${o.id}`}>Aprobar operación {short(o.id)}</Link></p>)}
          {ready.map(o => <p key={o.id}><Link href={`/consejo/operaciones/${o.id}`}>Ejecutar operación autorizada {short(o.id)}</Link></p>)}
          {votes.map(c => <p key={String(c.id)}><Link href={`/consultas/${c.id}`}>Votar en consulta #{String(c.id)} · {c.title}</Link></p>)}
          {refunds.map(p => <p key={String(p.id)}><Link href={`/campanas/${p.id}`}>Reclamar reembolso de campaña #{String(p.id)} · {format(p.contribution, data.decimals)} mock</Link></p>)}
          <p className="note">Los pendientes se calculan para esta wallet. Una ejecución lista aún requiere simulación; no garantiza éxito.</p></>}
        </>}
      </article></div>
    {account && <article className="card" data-testid="capabilities"><h2>Acciones de tu cuenta</h2><p>Consejo: {propose(context).reason}</p><p>Pagos: {pay(context).reason}</p><p>Voto y reembolso dependen de cada consulta o campaña; no del cargo local.</p><Link href="/tesoreria">Consultar permisos y operar</Link></article>}
    <div className="grid"><article className="card"><h2>Campañas activas · {active.length}</h2>{active.length === 0 && <p>No hay campañas activas.</p>}{active.slice(0, 3).map(p => <p key={String(p.id)}>Campaña #{String(p.id)} · {format(p.raised, data.decimals)} / {format(p.goal, data.decimals)} mock · vence {date(p.deadline)}</p>)}<Link href="/campanas">Ver todas las campañas</Link></article>
      <article className="card"><h2>Consultas abiertas · {open.length}</h2>{!data.votingAvailable ? <p>Módulo de consultas no disponible en esta instancia.</p> : open.length === 0 ? <p>No hay consultas abiertas.</p> : open.slice(0, 3).map(c => <p key={String(c.id)}>#{String(c.id)} · {c.title} · cierra {date(c.closesAt)}</p>)}<Link href="/consultas">Ver consultas y respuestas</Link></article>
      <article className="card"><h2>Operaciones pendientes · {pending.length}</h2>{pending.length === 0 ? <p>No hay operaciones vigentes pendientes.</p> : pending.slice(-3).reverse().map(o => <p key={o.id}>{short(o.id)} · {operationStatus(data, o)} · {o.approvals}/{data.threshold} aprobaciones</p>)}<Link href="/consejo">Ver operaciones del consejo</Link></article>
      <article className="card"><h2>Actividad reciente</h2>{data.events.length === 0 && <p>No hay eventos registrados.</p>}{data.events.slice(-3).reverse().map(e => <p key={`${e.transactionHash}-${e.logIndex}`}>{describeEvent(e, data).title} · bloque {String(e.blockNumber)}</p>)}<Link href="/actividad">Ver actividad y evidencia</Link></article></div>
  </div>;
}

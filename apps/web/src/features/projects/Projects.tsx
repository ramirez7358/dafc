import { Link, useRouter } from '../../app/router';
import { ListControls, useList } from '../../components/lists/ListControls';
import { TokenFlow } from '../../components/forms/TokenFlow';
import { useApp } from '../../app/AppProvider';
import { refund, contribute, disburse } from '../../lib/capabilities';
import { type Snapshot } from '../../lib/chain';
import { date, format } from '../../lib/amounts';
import { type Actions } from '../../lib/ui';
const states = ['Activa', 'Financiada', 'Fallida', 'Desembolsada'];
export function Projects({ data, send, enabled, busy, detailId }: Actions & { data: Snapshot; detailId?: string }) {
  const context = useApp();
  const fmt = (v: bigint) => format(v, data.decimals);
  const { url } = useRouter();
  const list = useList([...data.projects].reverse(), (p, filter) => filter === 'activas' ? p.state === 0 : filter === 'finalizadas' ? p.state !== 0 : true);
  const projects = detailId ? data.projects.filter(p => String(p.id) === detailId) : list.items;
  if (detailId && projects.length === 0) return <p role="status">Campaña inexistente en la instancia validada.</p>;
  const disabled = !enabled || busy;
  return <section id="campanas"><div className="section-head"><div><p className="eyebrow">Fondos restringidos</p><h2>Campañas comunitarias</h2></div><span className="badge">{data.campaigns.paused ? 'En pausa · reembolsos disponibles' : 'Operativas'}</span></div>
    <div className="metrics"><article><span>Custodia Projects</span><strong>{fmt(data.campaigns.balance)}</strong><small>Separada de tesorería</small></article><article><span>Obligaciones pendientes</span><strong data-testid="obligations">{fmt(data.campaigns.obligations)}</strong><small>Incluidas en custodia Projects</small></article><article><span>Excedente externo</span><strong>{fmt(data.campaigns.surplus)}</strong><small>No financia metas · sin rescate</small></article></div>
    <p>El éxito permite un desembolso único al beneficiario fijo; no garantiza la entrega real de bienes. Al vencer sin meta, cada aportante recupera su saldo, incluso en pausa.</p>
    {!detailId && <><Link href="/consejo?accion=proposeCreateProject">Proponer creación de campaña</Link><ListControls list={list} options={[["todos", "Todas"], ["activas", "Activas"], ["finalizadas", "Finalizadas"]]} /></>}
    <div className="grid">{projects.map(p => <article className="card" key={String(p.id)} data-testid={`project-${p.id}`}><h3>Campaña #{String(p.id)} · {states[p.state]}</h3>
      <p>Recaudación histórica: {fmt(p.raised)} / {fmt(p.goal)} mock</p><p>Custodia pendiente: {fmt(p.remaining)} mock · {p.state === 2 ? 'tu reembolso reclamable' : 'tu aporte registrado'}: {enabled ? fmt(p.contribution) + ' mock' : 'cuenta no conectada o red no válida'}</p>
      <p>Beneficiario fijo: <code title={p.beneficiary}>{p.beneficiary}</code></p><p>Vence: {date(p.deadline)}</p>
      <progress max="10000" value={Number(p.goal > 0n ? p.raised * 10000n / p.goal : 0n)} aria-label={`Progreso campaña ${p.id}`} />
      {!detailId ? <Link href={`/campanas/${p.id}${new URL(url, window.location.origin).search}`}>Ver detalle de campaña #{String(p.id)}</Link> : <><p>Lectura al bloque {String(data.block)}. Tu aporte {enabled ? fmt(p.contribution) + ' mock' : 'requiere conectar una cuenta'}; reembolsable: {enabled && p.state === 2 ? fmt(p.contribution) + ' mock' : 'sin saldo reclamable conocido'}.</p>
      {p.state !== 0 && <p>Esta campaña ya no admite aportes: {states[p.state]}. {p.state === 2 ? 'Si tenés saldo propio, reclamalo abajo.' : 'La meta alcanzada cierra los aportes.'}</p>}
      {(p.state === 0 || context.flows[`contribute-${p.id}`]?.done) && <><p>{contribute(context, p).reason}</p><details><summary>Preparar aporte a campaña #{String(p.id)}</summary><TokenFlow key={context.identity} projectId={p.id} /></details></>}
      {p.state === 1 && <><p>{disburse(context, p).reason}</p><button disabled={disabled || !disburse(context, p).allowed} onClick={() => void send('CommunityProjects', 'disburse', [p.id], `Campaña #${p.id} · desembolso al beneficiario fijo ${p.beneficiary}`)}>Desembolsar al beneficiario fijo</button></>}
      {p.state === 2 && <><p>{refund(context, p).reason}</p><button disabled={disabled || !refund(context, p).allowed} onClick={() => void send('CommunityProjects', 'claimRefund', [p.id], `Campaña #${p.id} · reembolso de ${fmt(p.contribution)} mock`)}>Reclamar mi reembolso</button></>}
      </>}
    </article>)}</div>
  </section>;
}

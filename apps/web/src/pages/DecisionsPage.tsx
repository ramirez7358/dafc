import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, CheckCheck, CircleCheck, Clock3, Coins, Gavel, Inbox, Layers, Plus, Search, Settings2, Users, X } from 'lucide-react';
import { useApp } from '../app/AppProvider';
import { Link, useRouter } from '../app/router';
import { useList } from '../components/lists/ListControls';
import { BindingWizard } from '../features/binding/BindingWizard';
import { AdministrativeProposal } from '../features/membership/CouncilProposalForm';
import { secretaryInbox } from '../features/membership/admissionSession';
import { usePendingAdmissions } from '../features/membership/usePendingAdmissions';
import { Voting } from '../features/voting/Voting';
import { bindingDraft, propose } from '../lib/capabilities';
import { date } from '../lib/amounts';
import type { Snapshot } from '../lib/chain';
import { decisionLabels, decisionRecords, type DecisionRecord } from '../lib/decisions';

const types = [
  { id: 'administrativa', Icon: Settings2, description: 'Para organizar presupuestos, permisos y recursos del club.' },
  { id: 'consulta', Icon: Users, description: 'Para conocer la opinión de los socios antes de tomar una decisión.' },
  { id: 'vinculante', Icon: Coins, description: 'Para solicitar autorización sobre un gasto concreto.' },
] as const;
const filters = [['vigentes', 'En curso', Gavel], ['historial', 'Finalizadas', CircleCheck], ['todos', 'Todas', Layers]] as const;

function CreateDecision({ data }: { data: Snapshot }) {
  const context = useApp();
  const { navigate } = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [selected, select] = useState('');
  const permission = propose(context);
  const reason = (id: string) => !permission.allowed ? permission.reason : id === 'consulta' && !data.votingAvailable ? 'Consultas no disponibles en esta instancia.' : id === 'vinculante' && !bindingDraft(context).allowed ? bindingDraft(context).reason : '';
  return <>
    <button className="decision-create" ref={trigger} aria-haspopup="dialog" onClick={() => { select(''); dialog.current?.showModal(); }}><Plus size={19} aria-hidden="true" />Nueva decisión</button>
    <dialog className="decision-dialog" ref={dialog} aria-labelledby="new-decision-title" aria-describedby="new-decision-description" onClose={() => trigger.current?.focus()}>
      <div className="decision-dialog-head"><div><h2 id="new-decision-title">Nueva decisión</h2><p id="new-decision-description">¿Qué necesitás resolver?</p></div><button className="secondary icon-button" aria-label="Cerrar nueva decisión" onClick={() => dialog.current?.close()}><X size={20} /></button></div>
      <fieldset className="decision-options"><legend className="route-title-hidden">Tipo de decisión</legend>{types.map(({ id, Icon, description }) => <label key={id} className={`decision-option ${selected === id && !reason(id) ? 'selected' : ''}`}>
        <Icon size={28} aria-hidden="true" /><strong>{decisionLabels[id]}</strong><span>{description}</span>
        <input type="radio" name="decision-type" value={id} checked={selected === id && !reason(id)} disabled={!!reason(id)} onChange={() => select(id)} />
        {reason(id) && <small>{reason(id)}</small>}
      </label>)}</fieldset>
      <div className="decision-dialog-actions"><button className="secondary" onClick={() => dialog.current?.close()}>Cancelar</button><button disabled={!selected || !!reason(selected)} onClick={() => {
        dialog.current?.close();
        navigate(`/decisiones/nueva/${selected}${selected === 'vinculante' ? '?tipo=gasto' : ''}`);
      }}>Continuar <ArrowRight size={17} aria-hidden="true" /></button></div>
    </dialog>
  </>;
}

function DecisionRow({ record, timestamp }: { record: DecisionRecord; timestamp: bigint }) {
  const Icon = types.find(t => t.id === record.type)!.Icon;
  const remaining = record.deadline ? record.deadline - timestamp : 0n;
  const time = remaining <= 0n ? 'Plazo terminado' : remaining >= 86400n ? `${remaining / 86400n} d ${(remaining % 86400n) / 3600n} h restantes` : remaining >= 3600n ? `${remaining / 3600n} h restantes` : 'Menos de 1 h';
  return <article className={`decision-row ${record.needsAction ? 'needs-action' : ''}`} data-testid="decision-row">
    <div className="decision-type-icon"><Icon size={24} aria-hidden="true" /></div>
    <div className="decision-copy"><h3><Link href={record.href}>{record.title}</Link></h3><p className="decision-description">{record.description}</p><div className="decision-meta"><span>{decisionLabels[record.type]}</span><span title={record.id}>{record.id.startsWith('0x') ? `${record.id.slice(0, 8)}…${record.id.slice(-6)}` : record.id}</span></div></div>
    <div className="decision-progress"><span className={`decision-status ${record.active ? 'open' : ''}`}>{record.status}</span>{record.needsAction && <span className="decision-attention">Requiere tu acción</span>}<p>{record.progress}</p>{record.denominator !== undefined && record.denominator > 0n && <progress aria-label={record.progress} max={100} value={Number((record.numerator! * 100n) / record.denominator)} />}</div>
    <div className="decision-next">{record.deadline && <div className="decision-deadline"><Clock3 size={16} aria-hidden="true" /><div><strong>{record.active ? time : 'Proceso finalizado'}</strong><small>{record.deadlineLabel}: {date(record.deadline)}</small></div></div>}<Link className="decision-row-action" href={record.href}>{record.action}<ArrowRight size={15} aria-hidden="true" /></Link></div>
  </article>;
}

export function DecisionsLoading() {
  const { error, refresh, refreshing } = useApp();
  return <div className="decisions-page"><h2>Decisiones</h2>{error ? <div className="decision-empty" role="status"><h3>No pudimos cargar las decisiones</h3><p>Actualizá el estado para volver a consultar esta instancia.</p><button disabled={refreshing} onClick={() => void refresh()}>Reintentar lectura</button></div> : <div aria-busy="true" role="status"><p>Cargando decisiones verificadas…</p>{[1, 2, 3].map(i => <div key={i} className="decision-skeleton" aria-hidden="true" />)}</div>}</div>;
}

export function DecisionsPage({ data, creationType }: { data: Snapshot; creationType?: string }) {
  const context = useApp();
  const { url, navigate } = useRouter();
  const parsed = new URL(url, window.location.origin);
  const query = parsed.searchParams;
  // Preserve earlier links to the dedicated module flows.
  const requested = creationType ?? query.get('tipo');
  const view = types.find(t => t.id === requested)?.id;
  const admissions = usePendingAdmissions();
  const records = decisionRecords(data, context);
  const search = query.get('buscar') ?? '';
  const type = query.get('clase') ?? 'todas';
  const pending = query.get('pendientes') === '1';
  const visible = records.filter(r => (type === 'todas' || r.type === type) && (!pending || r.needsAction) && `${r.title} ${r.id}`.toLocaleLowerCase('es').includes(search.toLocaleLowerCase('es').trim()));
  const list = useList(visible, (r, f) => f === 'historial' ? !r.active : f === 'todos' ? true : r.active, 'vigentes');
  const selectedFilter = ['vigentes', 'historial', 'todos'].includes(list.filter) ? list.filter : 'vigentes';
  const showAdmissions = admissions.isSecretary && admissions.count !== 0 && selectedFilter !== 'historial'
    && type === 'todas' && 'solicitudes de ingreso secretaría'.includes(search.toLocaleLowerCase('es').trim());
  function update(key: string, value: string) { parsed.searchParams.set(key, value); parsed.searchParams.set('pagina', '1'); navigate(parsed.pathname + parsed.search); }
  const counts = { active: records.filter(r => r.active).length, final: records.filter(r => !r.active).length, pending: records.filter(r => r.needsAction).length + (admissions.count ?? 0) };
  const actions = { data, send: context.send, enabled: context.enabled, busy: context.busy };
  if (view === 'administrativa') return <div className="decisions-page decision-creation administrative-creation">
    <Link className="proposal-back" href="/decisiones"><ArrowLeft size={17} aria-hidden="true" />Volver a decisiones</Link>
    <h2>Nueva decisión administrativa</h2>
    <p>Organizá presupuestos, permisos y recursos del club.</p>
    <AdministrativeProposal key={`${context.identity}:${query.get('accion') ?? ''}`} {...actions} />
  </div>;
  if (view === 'vinculante') return <BindingWizard data={data} preselected={query.get('tipo') === 'gasto'} />;
  if (view === 'consulta') return <div className="decisions-page decision-creation"><Link href="/decisiones">← Volver a decisiones</Link><h2>Nueva consulta</h2><p>{types[1].description}</p>{!propose(context).allowed && <p className="notice">{propose(context).reason}</p>}<Voting key={`${context.identity}:${view}`} {...actions} creationOnly /></div>;
  return <div className="decisions-page">
    <div className="section-head decision-heading"><div><p className="eyebrow">Gobierno y participación</p><h2>Decisiones</h2><p>Participá en las decisiones que construyen el futuro del club.</p></div><CreateDecision data={data} /></div>
    {context.error && <p className="notice">Última lectura disponible. Los datos están desactualizados y las acciones se habilitarán al recuperar la conexión.</p>}
    <div className="decision-metrics" aria-label="Resumen de decisiones">
      <button className={`decision-metric ${pending ? 'selected' : ''}`} aria-pressed={pending} onClick={() => { parsed.searchParams.set('estado', 'todos'); update('pendientes', pending ? '0' : '1'); }}><CheckCheck size={25} aria-hidden="true" /><span><strong>{counts.pending || (admissions.isSecretary && admissions.count === undefined ? '—' : 0)}</strong><span>Requieren mi acción</span></span></button>
      <div className="decision-metric"><Gavel size={25} aria-hidden="true" /><span><strong>{counts.active}</strong><span>En curso</span></span></div>
      <div className="decision-metric"><CircleCheck size={25} aria-hidden="true" /><span><strong>{counts.final}</strong><span>Finalizadas</span></span></div>
    </div>
    {!context.account && <p className="note">Conectá tu wallet para identificar las decisiones que requieren tu participación.</p>}
    <section className="decision-list-section" aria-label="Todas las decisiones">
      <div className="decision-toolbar"><div className="decision-tabs" role="group" aria-label="Estado de decisiones">{filters.map(([id, title, Icon]) => <button className={(selectedFilter === id) ? 'selected' : ''} key={id} aria-pressed={selectedFilter === id} onClick={() => list.update(id, 1)}><Icon size={17} aria-hidden="true" />{title} <span>({id === 'vigentes' ? counts.active : id === 'historial' ? counts.final : records.length})</span></button>)}</div>
        <label className="decision-search"><Search size={18} aria-hidden="true" /><span className="route-title-hidden">Buscar decisión</span><input type="search" placeholder="Buscar título o identificador…" value={search} onChange={e => update('buscar', e.target.value)} /></label>
        <label className="decision-type-filter"><span className="route-title-hidden">Tipo de decisión</span><select aria-label="Tipo de decisión" value={type} onChange={e => update('clase', e.target.value)}><option value="todas">Todos los tipos</option>{types.map(t => <option key={t.id} value={t.id}>{decisionLabels[t.id]}</option>)}</select></label>
      </div>
      {pending && <p className="decision-filter-note">Solo decisiones que requieren tu acción. <button className="secondary" onClick={() => update('pendientes', '0')}>Quitar filtro</button></p>}
      {showAdmissions && <section className="decision-help" aria-label="Solicitudes de ingreso">
        <Inbox size={23} aria-hidden="true" />
        <div>
          <h3>Solicitudes de ingreso</h3>
          <p>{admissions.description}</p>
        </div>
        <Link href={secretaryInbox}>Ir a la bandeja <ArrowRight size={16} aria-hidden="true" /></Link>
      </section>}
      <div className="decision-list">{list.items.map(record => <DecisionRow key={record.key} record={record} timestamp={data.timestamp} />)}</div>
      {!list.total && !showAdmissions && <div className="decision-empty"><Gavel size={30} aria-hidden="true" /><h3>{!records.length ? 'Todavía no hay decisiones' : search || pending || type !== 'todas' ? 'No hay decisiones que coincidan' : list.filter === 'historial' ? 'Todavía no hay decisiones finalizadas' : 'No hay decisiones en curso'}</h3><p>{!records.length ? 'Las decisiones del consejo, consultas y propuestas de gasto aparecerán acá.' : 'Podés consultar todas las decisiones o ajustar la búsqueda y los filtros.'}</p>{!!records.length && <button className="secondary" onClick={() => navigate('/decisiones?estado=todos')}>Ver todas las decisiones</button>}</div>}
      {(!showAdmissions || list.total > 0) && <div className="decision-pagination"><p role="status">{list.total} registros · página {list.page} de {list.pages}</p><div><button className="secondary" disabled={list.page <= 1} onClick={() => list.update(list.filter, list.page - 1)}>Página anterior</button><button className="secondary" disabled={list.page >= list.pages} onClick={() => list.update(list.filter, list.page + 1)}>Página siguiente</button></div></div>}
      <p className="note">Las etapas comienzan al autorizarse: esta instancia no tiene decisiones con inicio programado. Fechas según el bloque de la red · {date(data.timestamp)}.</p>
    </section>
    <div className="decision-help"><BookOpen size={23} aria-hidden="true" /><div><h3>Cada decisión tiene su recorrido</h3><p>Conocé quién aprueba y qué efecto tiene cada tipo.</p></div><Link href="/como-funciona#decisiones">Ver tipos de decisión <ArrowRight size={16} aria-hidden="true" /></Link><Link href="/tesoreria">Pagos delegados en Tesorería</Link></div>
    {(!data.votingAvailable || !data.binding) && <p className="note">{!data.votingAvailable && 'El módulo de consultas no está disponible. '}{!data.binding && 'Las propuestas vinculantes requieren un despliegue con manifiesto 5.'}</p>}
  </div>;
}

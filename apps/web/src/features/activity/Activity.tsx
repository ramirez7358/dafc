import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowLeftRight, CheckCircle2, FileText, Flag, Gavel, Layers, PauseCircle, Search, Settings2, ShieldCheck, Undo2, Users, X, type LucideIcon } from 'lucide-react';
import { useRouter } from '../../app/router';
import { type Snapshot } from '../../lib/chain';
import { describeEvent, exactJSON } from './describeEvent';
import { activityModules, blockDate, eventKey, eventModule, newestFirst, type ActivityModule } from './activityModel';
import { useActivityPeriod, useBlockDates } from './useActivityDates';
import { EventDetail } from './EventDetail';

const icons: Record<string, LucideIcon> = { OperationApproved: ShieldCheck, OperationExecuted: CheckCircle2, OperationProposed: FileText, RefundClaimed: Undo2, Transfer: ArrowLeftRight, Approval: ShieldCheck, PauseChanged: PauseCircle, ProjectCreated: Flag, ProjectOperationProposed: Flag, StateChanged: Settings2, CouncilResponseRecorded: Gavel };
const moduleIcons: Record<ActivityModule, LucideIcon> = { decisiones: Gavel, campanas: Flag, tesoreria: Layers, membresias: Users };
export function ActivityLoading({ error = false }: { error?: boolean }) {
  return <section className="activity-explorer" aria-busy={!error}><p className="eyebrow">Trazabilidad pública</p><h2>Actividad</h2><p role="status">{error ? 'Historial no disponible. Revisá el error de lectura y actualizá el estado.' : 'Cargando estado público verificado…'}</p>{!error && <>{[0, 1, 2, 3].map(i => <div key={i} className="decision-skeleton" aria-hidden="true" />)}</>}</section>;
}
export function Activity({ data }: { data: Snapshot }) {
  const { url, navigate } = useRouter();
  const query = new URL(url, window.location.origin);
  const requestedModule = query.searchParams.get('modulo') ?? 'todos';
  // Preserve existing deep links using contract names; new filters use public modules.
  const legacyContract = data.events.some(e => e.contract === requestedModule) ? requestedModule : undefined;
  const module = Object.hasOwn(activityModules, requestedModule) ? requestedModule as ActivityModule : legacyContract ?? 'todos';
  const types = [...new Set(data.events.filter(e => module === 'todos' || e.contract === module || eventModule(e) === module).map(e => e.eventName))].sort();
  const requestedType = query.searchParams.get('tipo') ?? 'todos';
  const type = types.includes(requestedType) ? requestedType : 'todos';
  const requestedPeriod = query.searchParams.get('periodo') ?? 'todo';
  const period = ['7', '30'].includes(requestedPeriod) ? requestedPeriod : 'todo';
  const search = query.searchParams.get('buscar') ?? '';
  const searchInput = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const range = useActivityPeriod(data, period, attempt);
  useEffect(() => { if (searchInput.current) searchInput.current.value = search; }, [search]);
  const catalog = useMemo(() => [...data.events].sort(newestFirst).map(event => ({ event, ...describeEvent(event, data), module: eventModule(event) })), [data]);
  const events = catalog.filter(item => (module === 'todos' || item.event.contract === module || item.module === module) && (type === 'todos' || item.event.eventName === type) && (range.from === undefined || item.event.blockNumber >= range.from) && `${item.title} ${item.facts.join(' ')} ${activityModules[item.module].label} ${exactJSON(item.event)}`.toLocaleLowerCase('es').includes(search.toLocaleLowerCase('es')));
  const pages = Math.max(1, Math.ceil(events.length / 10));
  const rawPage = query.searchParams.get('pagina') ?? '1';
  const page = /^[1-9]\d{0,5}$/.test(rawPage) ? Math.min(Number(rawPage), pages) : 1;
  const unavailable = range.pending || !!range.error;
  const visible = unavailable ? [] : events.slice((page - 1) * 10, page * 10);
  const selection = catalog.find(item => eventKey(item.event) === selected)?.event;
  const { dates, datesError } = useBlockDates(data, [...visible.map(i => i.event), ...(selection ? [selection] : [])], attempt);
  useEffect(() => { setSelected(undefined); }, [data.instance, data.lineage, url]);
  function update(values: Record<string, string>) {
    for (const [key, value] of Object.entries(values)) query.searchParams.set(key, value);
    navigate(query.pathname + query.search);
  }
  const active = module !== 'todos' || type !== 'todos' || !!search || period !== 'todo';
  const metrics = [
    { label: 'Eventos totales', value: catalog.length, icon: Layers, hint: 'Todos los logs desde el despliegue.' },
    { label: 'Decisiones', value: catalog.filter(e => e.module === 'decisiones').length, icon: Gavel, hint: 'Eventos de Governance, Voting y propuestas vinculantes.' },
    { label: 'Campañas', value: catalog.filter(e => e.module === 'campanas').length, icon: Flag, hint: 'Eventos emitidos por CommunityProjects.' },
    { label: 'Transferencias', value: catalog.filter(e => e.event.contract === 'MockToken' && e.event.eventName === 'Transfer').length, icon: ArrowLeftRight, hint: 'Solo logs Transfer del token mock; incluye emisión desde dirección cero.' },
  ];
  return <section id="historial" className="activity-explorer">
    <div className="activity-heading"><p className="eyebrow">Trazabilidad pública</p><h2>Actividad</h2><p>Historial de operaciones y eventos confirmados en la blockchain del club.</p></div>
    <div className="activity-metrics" aria-label="Indicadores del historial completo">{metrics.map(({ label, value, icon: Icon, hint }) => <div key={label} title={hint}><span className="activity-icon"><Icon size={26} aria-hidden="true" /></span><span><strong>{value}</strong><span>{label}</span></span></div>)}</div>
    <details className="activity-help"><summary>Cómo interpretar este historial</summary><p>Totales desde el despliegue hasta el bloque {String(data.block)}, sin aplicar filtros. Cada log conserva su identidad; una transacción puede emitir varios eventos. Las métricas cuentan eventos, no decisiones únicas ni importes. Los reverts no conservan logs; sus hashes y errores se muestran por separado en el estado de transacción. Una autorización o reserva no equivale a un pago. Los períodos se calculan respecto del reloj del bloque {String(data.block)}.</p><dl>{metrics.map(metric => <div key={metric.label}><dt>{metric.label}</dt><dd>{metric.hint}</dd></div>)}</dl><p>Las tarjetas describen conjuntos distintos; no se suman entre sí. Tesorería incluye transferencias y autorizaciones ERC-20, mientras que la tarjeta Transferencias cuenta solo Transfer.</p></details>
    <div className="activity-filters">
      <label>Período<select value={period} onChange={e => update({ periodo: e.target.value, pagina: '1' })}><option value="todo">Todo el historial</option><option value="7">Últimos 7 días</option><option value="30">Últimos 30 días</option></select></label>
      <label>Módulo<select aria-label="Filtrar historial" value={module} onChange={e => update({ modulo: e.target.value, tipo: 'todos', pagina: '1' })}><option value="todos">Todos los módulos</option>{Object.entries(activityModules).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}{legacyContract && <option value={legacyContract}>{legacyContract} · contrato</option>}</select></label>
      <label>Tipo de evento<select value={type} onChange={e => update({ tipo: e.target.value, pagina: '1' })}><option value="todos">Todos los tipos</option>{types.map(n => <option key={n} value={n}>{catalog.find(i => i.event.eventName === n)?.title} · {n}</option>)}</select></label>
      <form role="search" aria-label="Buscar actividad" onSubmit={e => { e.preventDefault(); update({ buscar: String(new FormData(e.currentTarget).get('buscar') ?? '').trim(), pagina: '1' }); }}><label>Buscar actividad<span className="activity-search"><Search size={18} aria-hidden="true" /><input ref={searchInput} name="buscar" defaultValue={search} type="search" placeholder="Descripción, wallet, hash o ID" /></span></label><button type="submit" className="secondary" aria-label="Buscar"><Search size={18} aria-hidden="true" /></button></form>
    </div>
    {active && <button className="secondary activity-clear" onClick={() => navigate(query.pathname)}><X size={14} aria-hidden="true" /> Limpiar filtros</button>}
    <div className="activity-results-heading"><p role="status">{range.pending ? 'Verificando período en la blockchain…' : range.error ? 'Período no disponible' : `${events.length} eventos · página ${page} de ${pages}`}</p><small>Hasta bloque {String(data.block)}</small></div>
    {(range.error || datesError) && <p className="error" role="alert">{range.error ?? datesError} <button className="secondary" onClick={() => setAttempt(n => n + 1)}>Reintentar fechas</button></p>}
    <div className="activity-results" aria-busy={range.pending}>
      {range.pending && [0, 1, 2].map(i => <div className="decision-skeleton" key={i} aria-hidden="true" />)}
      {!unavailable && events.length === 0 && <div className="activity-empty"><Layers size={30} aria-hidden="true" /><h3>{data.events.length ? 'Sin resultados' : 'Todavía no hay actividad'}</h3><p>{data.events.length ? 'No hay eventos que coincidan. Cambiá los filtros o limpiá la búsqueda.' : 'Los eventos confirmados de esta instancia aparecerán aquí.'}</p></div>}
      <ol className="activity-list" aria-label="Movimientos confirmados">{visible.map(item => {
        const e = item.event;
        const Icon = icons[e.eventName] ?? moduleIcons[item.module];
        const ModuleIcon = moduleIcons[item.module];
        const timestamp = dates.get(String(e.blockNumber));
        const summary = item.facts.slice(0, 2).join(' · ') || (item.actors[0] ? `${item.actors[0].label}: ${item.actors[0].address.slice(0, 8)}…${item.actors[0].address.slice(-4)}` : `Registro de ${e.contract}`);
        return <li key={eventKey(e)} className="activity-row" data-testid="activity-event"><span className={`activity-icon ${e.eventName === 'RefundClaimed' ? 'refund' : ''}`}><Icon size={24} aria-hidden="true" /></span><div className="activity-row-copy"><h3>{item.title.replace(' · aún requiere aprobaciones', '')}</h3><p title={summary}>{summary}</p></div><span className={`activity-module ${item.module}`}><ModuleIcon size={15} aria-hidden="true" />{activityModules[item.module].label}</span><div className="activity-row-chain"><span className="activity-confirmed"><CheckCircle2 size={15} aria-hidden="true" /> Confirmado</span><small>Bloque {String(e.blockNumber)} · log {e.logIndex}</small><small>{timestamp === undefined ? datesError ? 'Fecha no disponible' : 'Consultando fecha…' : blockDate(timestamp)}</small></div><button className="secondary activity-detail-trigger" aria-label={`Ver detalle: ${item.title} · log ${e.logIndex}`} aria-haspopup="dialog" onClick={() => setSelected(eventKey(e))}><ArrowRight size={18} aria-hidden="true" /></button></li>;
      })}</ol>
      {!unavailable && <div className="activity-pagination"><span>Mostrando {events.length ? (page - 1) * 10 + 1 : 0}–{Math.min(page * 10, events.length)} de {events.length} eventos</span><div><button className="secondary" aria-label="Página anterior" disabled={page <= 1} onClick={() => update({ pagina: String(page - 1) })}><ArrowLeft size={16} aria-hidden="true" /></button><span>Página <strong>{page}</strong> de {pages}</span><button className="secondary" aria-label="Página siguiente" disabled={page >= pages} onClick={() => update({ pagina: String(page + 1) })}><ArrowRight size={16} aria-hidden="true" /></button></div></div>}
    </div>
    {selection && <EventDetail event={selection} data={data} timestamp={dates.get(String(selection.blockNumber))} related={catalog.filter(i => i.event.transactionHash === selection.transactionHash).map(i => i.event)} onSelect={e => setSelected(eventKey(e))} onClose={() => setSelected(undefined)} />}
  </section>;
}

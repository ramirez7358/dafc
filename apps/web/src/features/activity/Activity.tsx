import { useEffect, useRef } from 'react';
import { Link, useRouter } from '../../app/router';
import { contracts, type Snapshot } from '../../lib/chain';
import { describeEvent, exactJSON } from './describeEvent';

export function Activity({ data }: { data: Snapshot }) {
  const { url, navigate } = useRouter();
  const query = new URL(url, window.location.origin);
  const modules = [...new Set(data.events.map(e => e.contract))].sort();
  const requestedModule = query.searchParams.get('modulo') ?? 'todos';
  const module = modules.includes(requestedModule as typeof modules[number]) ? requestedModule : 'todos';
  const types = [...new Set(data.events.filter(e => module === 'todos' || e.contract === module).map(e => e.eventName))].sort();
  const requestedType = query.searchParams.get('tipo') ?? 'todos';
  const type = types.includes(requestedType) ? requestedType : 'todos';
  const search = query.searchParams.get('buscar') ?? '';
  const searchInput = useRef<HTMLInputElement>(null);
  useEffect(() => { if (searchInput.current) searchInput.current.value = search; }, [search]);
  const events = [...data.events].reverse().map(event => ({ event, ...describeEvent(event, data) })).filter(item => (module === 'todos' || item.event.contract === module) && (type === 'todos' || item.event.eventName === type) && `${item.title} ${item.facts.join(' ')} ${exactJSON(item.event)}`.toLocaleLowerCase('es').includes(search.toLocaleLowerCase('es')));
  const pages = Math.max(1, Math.ceil(events.length / 10));
  const rawPage = query.searchParams.get('pagina') ?? '1';
  const page = /^[1-9]\d{0,5}$/.test(rawPage) ? Math.min(Number(rawPage), pages) : 1;
  function update(values: Record<string, string>) {
    for (const [key, value] of Object.entries(values)) query.searchParams.set(key, value);
    navigate(query.pathname + query.search);
  }
  return <section id="historial"><p className="eyebrow">Trazabilidad pública</p><h2>Historial on-chain</h2><p>Eventos confirmados desde el despliegue hasta el bloque {String(data.block)}. Los reverts no emiten eventos; sus hashes se muestran en el estado de transacción. Una autorización o reserva no equivale a un pago.</p>
    <div className="activity-controls"><label>Filtrar historial<select value={module} onChange={e => update({ modulo: e.target.value, tipo: 'todos', pagina: '1' })}><option value="todos">Todos los módulos</option>{modules.map(n => <option key={n}>{n}</option>)}</select></label>
      <label>Tipo de evento<select value={type} onChange={e => update({ tipo: e.target.value, pagina: '1' })}><option value="todos">Todos los tipos</option>{types.map(n => <option key={n}>{n}</option>)}</select></label>
      <form role="search" aria-label="Buscar actividad" onSubmit={e => { e.preventDefault(); update({ buscar: String(new FormData(e.currentTarget).get('buscar') ?? ''), pagina: '1' }); }}><label>Buscar actividad<input ref={searchInput} name="buscar" defaultValue={search} type="search" placeholder="Descripción, dirección, categoría o hash" /></label><button type="submit" className="secondary">Buscar</button></form></div>
    <p role="status">{events.length} eventos · página {page} de {pages}</p>
    {events.length === 0 && <p>No hay eventos que coincidan. Cambiá los filtros o borrá la búsqueda para recuperar el historial.</p>}
    <ol className="activity-list" aria-label="Movimientos confirmados">{events.slice((page - 1) * 10, page * 10).map(item => {
      const e = item.event;
      return <li key={`${e.transactionHash}-${e.logIndex}`} className="card" data-testid="activity-event"><h3>{item.title}</h3><p className="note">✓ Confirmado · {e.contract} · bloque {String(e.blockNumber)}</p>
        {item.facts.map(fact => <p className="event-fact" key={fact}>{fact}</p>)}
        {item.actors.length > 0 && <dl>{item.actors.map(actor => <div key={actor.label}><dt>{actor.label}</dt><dd><code>{actor.address}</code></dd></div>)}</dl>}
        {item.links.map(link => <p key={link.href}><Link href={link.href}>{link.label}</Link></p>)}
        <details><summary>Evidencia exacta · {e.eventName}</summary><dl><dt>Evento</dt><dd>{e.eventName}</dd><dt>Contrato</dt><dd>{e.contract} · <code>{contracts[e.contract].address}</code></dd><dt>Bloque / logIndex</dt><dd>{String(e.blockNumber)} / {e.logIndex}</dd><dt>Hash de transacción</dt><dd><code>{e.transactionHash}</code></dd></dl><h4>Parámetros exactos · enteros en unidades originales</h4><pre>{exactJSON(e.args)}</pre></details>
      </li>;
    })}</ol>
    <div className="pagination"><button className="secondary" disabled={page <= 1} onClick={() => update({ pagina: String(page - 1) })}>Página anterior</button><span>Página {page} de {pages}</span><button className="secondary" disabled={page >= pages} onClick={() => update({ pagina: String(page + 1) })}>Página siguiente</button></div>
  </section>;
}

import { useRouter } from '../../app/router';

// Local pagination over the validated common-block snapshot. No URL-selected RPC or contract.
export function useList<T>(items: T[], matches: (item: T, filter: string) => boolean, defaultFilter = 'todos') {
  const { url, navigate } = useRouter();
  const parsed = new URL(url, window.location.origin);
  const filter = parsed.searchParams.get('estado') ?? defaultFilter;
  const filtered = items.filter(item => matches(item, filter));
  const pages = Math.max(1, Math.ceil(filtered.length / 6));
  const raw = parsed.searchParams.get('pagina') ?? '1';
  const page = /^[1-9]\d{0,5}$/.test(raw) ? Math.min(Number(raw), pages) : 1;
  function update(filter: string, page: number) {
    parsed.searchParams.set('estado', filter); parsed.searchParams.set('pagina', String(page));
    navigate(parsed.pathname + parsed.search);
  }
  return { filter, page, pages, total: filtered.length, items: filtered.slice((page - 1) * 6, page * 6), update };
}
export function ListControls({ list, options }: { list: { filter: string; page: number; pages: number; total: number; update: (filter: string, page: number) => void }; options: [string, string][] }) {
  return <div className="list-controls"><label>Filtrar estado<select aria-label="Filtrar estado" value={list.filter} onChange={e => list.update(e.target.value, 1)}>{options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    <p role="status">{list.total} registros · página {list.page} de {list.pages}</p>
    <button className="secondary" disabled={list.page <= 1} onClick={() => list.update(list.filter, list.page - 1)}>Página anterior</button>{' '}
    <button className="secondary" disabled={list.page >= list.pages} onClick={() => list.update(list.filter, list.page + 1)}>Página siguiente</button>
    {list.total === 0 && <p>No hay registros para este filtro.</p>}
  </div>;
}

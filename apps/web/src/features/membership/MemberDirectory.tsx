import { useState } from 'react';
import { label, type Snapshot } from '../../lib/chain';
export function MemberDirectory({ data }: { data: Snapshot }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [feedback, setFeedback] = useState('');
  const members = data.members.filter(m => (m.active || m.generation > 0n)
    && `${label(m.address)} ${m.address}`.toLowerCase().includes(query.trim().toLowerCase())
    && (filter === 'all' || filter === 'active' && m.active || filter === 'inactive' && !m.active || filter === 'council' && m.council || filter === 'overdue' && m.status === 3 || filter === 'grace' && m.status === 2));
  async function copy(address: string) {
    try { await navigator.clipboard.writeText(address); setFeedback(`Dirección copiada: ${address}`); }
    catch { setFeedback('No se pudo copiar. Seleccioná la dirección completa y copiala manualmente.'); }
  }
  return <><div className="directory-controls"><label>Buscar etiqueta o dirección<input type="search" value={query} onChange={e => setQuery(e.target.value)} /></label><label>Filtrar membresías<select value={filter} onChange={e => setFilter(e.target.value)}><option value="all">Todas</option><option value="active">{data.monthly ? 'Registradas (sin baja)' : 'Activas'}</option><option value="inactive">{data.monthly ? 'Dadas de baja' : 'Inactivas'}</option><option value="council">Consejo vigente</option>{data.monthly && <><option value="overdue">En mora</option><option value="grace">En gracia</option></>}</select></label></div>
    <p role="status" className="directory-feedback">{feedback}</p><p>{members.length} membresías encontradas.</p>
    <div className="people directory">{members.length === 0 && <p>No hay membresías que coincidan con la búsqueda y el filtro.</p>}{members.map(m => <article className="card" key={m.address}><div><h3>{label(m.address)}</h3><code>{m.address}</code><p>{m.council ? 'Consejero vigente · una aprobación' : m.active ? data.monthly ? 'Socio registrado · sin autoridad implícita' : 'Socio activo · sin autoridad implícita' : 'Membresía inactiva'}</p>{data.monthly && <p>Cuota: {['Sin membresía', 'Al día', 'En gracia', 'En mora'][m.status ?? 0]}</p>}</div><button className="secondary" onClick={() => void copy(m.address)} aria-label={`Copiar dirección ${m.address}`}>Copiar dirección</button><details><summary>Detalle de membresía</summary><p>Generación {String(m.generation)} · bloque {String(data.block)}. Baja y reingreso no reactivan delegaciones previas. La etiqueta local no acredita identidad ni permiso de gasto.</p></details></article>)}</div></>;
}

import { MembershipCard } from './MembershipCard';
import { Search, ShieldCheck, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useRouter } from '../../app/router';
import { TaskPanel } from '../../components/forms/TaskPanel';
import { useList } from '../../components/lists/ListControls';
import { format } from '../../lib/amounts';
import { categoryLabel, label, same, short, type Member, type Snapshot } from '../../lib/chain';
import { CopyAddress } from './CopyAddress';
import { currentMember, feeDate, feeState, stateTone } from './presentation';

export function MemberDirectory({ data }: { data: Snapshot }) {
  const { url, navigate } = useRouter();
  const parsed = new URL(url, window.location.origin);
  const query = parsed.searchParams.get('buscar') ?? '';
  const all = data.members.filter(m => m.active || m.generation > 0n);
  const options = [['all', 'Todas'], ['council', 'Consejo'], ['members', 'Socios'], ['active', 'Activas'], ...(data.monthly ? [['overdue', 'En mora'], ['grace', 'En gracia']] : []), ['inactive', 'Dadas de baja']];
  const matches = (m: Member, filter: string) => filter === 'council' ? m.council : filter === 'members' ? m.active && !m.council : filter === 'active' ? currentMember(data, m) : filter === 'overdue' ? m.active && m.status === 3 : filter === 'grace' ? m.active && m.status === 2 : filter === 'inactive' ? !m.active : true;
  const searched = all.filter(m => `${label(m.address)} ${m.address}`.toLocaleLowerCase('es').includes(query.trim().toLocaleLowerCase('es')));
  const list = useList(searched, matches, 'all');
  const selected = options.some(([id]) => id === list.filter) ? list.filter : 'all';
  const [reset, setReset] = useState(0);
  function search(value: string) { parsed.searchParams.set('buscar', value); parsed.searchParams.set('pagina', '1'); navigate(parsed.pathname + parsed.search); setReset(n => n + 1); }
  return <section className="member-directory" aria-labelledby="directory-title">
    <div className="section-head"><div><p className="eyebrow">Nuestra comunidad</p><h3 id="directory-title">Directorio de socios</h3><p>Conocé a los miembros y su participación en el club.</p></div><label className="member-search"><Search size={18} aria-hidden="true" /><span className="route-title-hidden">Buscar etiqueta o dirección</span><input type="search" placeholder="Buscar etiqueta o dirección…" value={query} onChange={e => search(e.target.value)} /></label></div>
    <div className="member-filters" role="group" aria-label="Filtrar membresías">{options.map(([id, text]) => <button key={id} aria-pressed={selected === id} className={selected === id ? 'selected' : ''} onClick={() => { list.update(id, 1); setReset(n => n + 1); }}>{text} <span>({all.filter(m => matches(m, id)).length})</span></button>)}</div>
    <p className="note">{data.monthly ? 'Activas: al día o en gracia. La mora conserva el registro y restringe nuevas participaciones.' : 'Los cargos son etiquetas locales. Los permisos se consultan por separado.'}</p>
    <div className="directory-column-head" aria-hidden="true"><span>Socio</span><span>Rol</span><span>{data.monthly ? 'Cuota' : 'Membresía'}</span><span>Permisos de gasto</span><span>Detalle</span></div>
    <div className="people directory" key={`${selected}:${list.page}:${reset}`}>{list.items.map(m => {
      const state = feeState(data, m);
      const delegations = data.delegations.filter(d => same(d.address, m.address) && d.active && d.expiresAt > data.timestamp);
      const payments = data.events.filter(e => e.eventName === 'MembershipFeePaid' && same(String(e.args.account), m.address));
      return <article key={m.address} className="member-row" aria-label={`Membresía de ${label(m.address)}`}>
        <div className="member-row-main"><div className="member-person"><span className="member-avatar" aria-hidden="true">{label(m.address).slice(0, 2).toUpperCase()}</span><div><h4>{label(m.address)}</h4><code title={m.address}>{short(m.address)}</code>{!m.active && <small>Dada de baja</small>}{m.card && <small>Carnet NFT · socio #{String(m.card.memberId)} · token {String(m.card.tokenId)}</small>}</div></div><span className="member-role">{m.council ? <ShieldCheck size={15} aria-hidden="true" /> : <Users size={15} aria-hidden="true" />}{m.council ? 'Consejero vigente' : 'Socio registrado'}</span><span className={`member-chip ${stateTone(state)}`}>{state}</span><span className="member-permission">{delegations.length ? data.treasury.paused ? 'Gasto en pausa' : `${delegations.length} permiso${delegations.length > 1 ? 's' : ''} vigente${delegations.length > 1 ? 's' : ''}` : 'Sin autorización implícita'}</span></div>
        <TaskPanel title="Detalle de membresía"><MembershipCard member={m} data={data} /><dl><dt>Dirección completa</dt><dd><code>{m.address}</code></dd><dt>Estado del registro</dt><dd>{m.active ? 'Registrada (sin baja)' : 'Dada de baja'} · {state}</dd><dt>Participación</dt><dd>{currentMember(data, m) ? 'Habilitada para nuevas decisiones según el padrón de cada circuito.' : 'Sin participación nueva habilitada. Las consultas ya abiertas conservan su padrón histórico.'}{m.council && ' Una aprobación por consejero; las decisiones requieren el umbral del consejo.'}</dd></dl>
          {delegations.length > 0 && <><h4>Permisos de gasto</h4><ul>{delegations.map(d => <li key={d.category}>{categoryLabel(d.category)} · hasta {format(d.limit, data.decimals)} {data.tokenSymbol} por operación · vence {feeDate(d.expiresAt)}{data.treasury.paused ? ' · tesorería en pausa' : ''}</li>)}</ul></>}
          {data.monthly && <><h4>Historial de cuotas</h4>{payments.length ? <ul>{[...payments].reverse().map(e => <li key={`${e.transactionHash}:${e.logIndex}`}>{new Date(Number(BigInt(String(e.args.paidUntil)) - 1n) * 1000).toLocaleDateString('es-AR', { timeZone: 'UTC', month: 'long', year: 'numeric' })} · {format(BigInt(String(e.args.amount)), data.decimals)} {data.tokenSymbol} · pagado hasta {feeDate(BigInt(String(e.args.paidUntil)))}</li>)}</ul> : <p>No hay pagos de cuota registrados en esta instancia. Las membresías iniciales pueden tener cobertura de inicio.</p>}</>}
          <h4>Historial institucional</h4><ul>{data.events.filter(e => ['MemberAdded', 'MemberRemoved'].includes(e.eventName) && same(String(e.args.account), m.address)).map(e => <li key={`${e.transactionHash}:${e.logIndex}`}>{e.eventName === 'MemberRemoved' ? 'Baja institucional' : BigInt(String(e.args.generation)) > 1n ? 'Reingreso · mismo carnet e identidad' : 'Alta institucional'} · generación {String(e.args.generation)} · bloque {String(e.blockNumber)}</li>)}</ul>
          <p className="note">Generación {String(m.generation)} · bloque {String(data.block)}. Baja y reingreso no reactivan delegaciones previas. La etiqueta local no acredita identidad ni permiso de gasto.</p><Link href="/actividad">Consultar actividad del club</Link>
        </TaskPanel><CopyAddress address={m.address} />
      </article>;
    })}</div>
    {list.total === 0 && <div className="member-empty" role="status"><Users size={28} aria-hidden="true" /><h4>{all.length ? 'No encontramos membresías' : 'Todavía no hay socios registrados'}</h4><p>{all.length ? 'No hay membresías que coincidan con la búsqueda y el filtro.' : 'Las membresías aparecerán acá cuando se registren en el club.'}</p>{all.length > 0 && <button className="secondary" onClick={() => { parsed.searchParams.delete('buscar'); parsed.searchParams.delete('estado'); parsed.searchParams.delete('pagina'); navigate(parsed.pathname + parsed.search); }}>Limpiar búsqueda y filtros</button>}</div>}
    <div className="decision-pagination"><p role="status">{list.total} membresías encontradas · página {list.page} de {list.pages}</p><div><button className="secondary" disabled={list.page <= 1} onClick={() => list.update(selected, list.page - 1)}>Página anterior</button><button className="secondary" disabled={list.page >= list.pages} onClick={() => list.update(selected, list.page + 1)}>Página siguiente</button></div></div>
  </section>;
}

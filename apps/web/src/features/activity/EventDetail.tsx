import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Copy, X } from 'lucide-react';
import { Link } from '../../app/router';
import { contracts, manifest, type ActivityEvent, type Snapshot } from '../../lib/chain';
import { describeEvent, exactJSON } from './describeEvent';
import { activityModules, blockDate, eventKey, eventModule } from './activityModel';

function EvidenceValue({ label, value }: { label: string; value: string }) {
  const [feedback, setFeedback] = useState('');
  return <div className="activity-evidence-value"><dt>{label}</dt><dd><code>{value}</code><button type="button" className="secondary" aria-label={`Copiar ${label.toLowerCase()}`} onClick={async () => {
    try { await navigator.clipboard.writeText(value); setFeedback(`${label}: copiado`); }
    catch { setFeedback('No se pudo copiar. Seleccioná el valor completo.'); }
  }}><Copy size={14} aria-hidden="true" /> Copiar</button><span role="status">{feedback}</span></dd></div>;
}
export function EventDetail({ event, data, timestamp, related, onSelect, onClose }: { event: ActivityEvent; data: Snapshot; timestamp?: bigint; related: ActivityEvent[]; onSelect: (event: ActivityEvent) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const item = describeEvent(event, data);
  useEffect(() => {
    opener.current = document.activeElement as HTMLElement;
    dialog.current?.showModal();
    return () => { dialog.current?.close(); opener.current?.focus(); };
  }, []);
  return <dialog ref={dialog} className="activity-detail decision-dialog" aria-labelledby="activity-detail-title" onClose={onClose}>
    <div className="decision-dialog-head"><div><p className="eyebrow">Evidencia on-chain · {activityModules[eventModule(event)].label}</p><h2 id="activity-detail-title">{item.title}</h2></div><button autoFocus className="secondary icon-button" aria-label="Cerrar detalle" onClick={() => dialog.current?.close()}><X size={20} aria-hidden="true" /></button></div>
    <p className="activity-confirmed"><CheckCircle2 size={16} aria-hidden="true" /> Evento confirmado en el snapshot · bloque {String(event.blockNumber)}</p>
    <p className="note">{timestamp === undefined ? 'Fecha de bloque no disponible.' : blockDate(timestamp)}</p>
    <div className="activity-detail-facts">{item.facts.length ? item.facts.map(fact => <p key={fact}>{fact}</p>) : <p>Registro emitido por {event.contract}.</p>}</div>
    <p className="note">La confirmación acredita este registro. Proponer o aprobar una operación no implica ejecutarla ni realizar un pago.</p>
    <div className="activity-detail-links">{item.links.map(link => <Link key={link.href} href={link.href} onClick={onClose}>{link.label}</Link>)}{!item.links.length && <p className="note">Este evento no tiene un recurso relacionado accesible en la instancia.</p>}</div>
    <h3>Información blockchain</h3><dl className="activity-evidence">
      <div><dt>Nombre técnico del evento</dt><dd>{event.eventName}</dd></div>
      <div><dt>Bloque / logIndex</dt><dd>{String(event.blockNumber)} / {event.logIndex}</dd></div>
      {event.transactionIndex !== undefined && <div><dt>Índice de transacción</dt><dd>{event.transactionIndex}</dd></div>}
      <EvidenceValue label="Hash de transacción" value={event.transactionHash} />
      {event.blockHash && <EvidenceValue label="Hash de bloque" value={event.blockHash} />}
      <EvidenceValue label="Dirección del contrato" value={contracts[event.contract].address} />
      <div><dt>Contrato emisor</dt><dd>{event.contract}</dd></div>
      {item.actors.map(actor => <EvidenceValue key={actor.label} label={actor.label} value={actor.address} />)}
      {typeof (event.args.operationId ?? event.args.id) !== 'undefined' && <EvidenceValue label="Identificador del recurso" value={String(event.args.operationId ?? event.args.id)} />}
    </dl>
    <h3>Parámetros emitidos</h3><dl className="activity-parameters">{Object.entries(event.args).map(([key, value]) => <div key={key}><dt>{key}</dt><dd><pre>{typeof value === 'object' && value !== null ? exactJSON(value) : String(value)}</pre></dd></div>)}</dl>
    <details><summary>Parámetros exactos · enteros en unidades originales</summary><pre>{exactJSON(event.args)}</pre></details>
    <p className="note">{manifest.chainId === 11155111
      ? <a href={`https://sepolia.etherscan.io/tx/${event.transactionHash}`} target="_blank" rel="noreferrer">Ver transacción en Sepolia Etherscan</a>
      : 'Anvil local no tiene un explorador configurado.'} La evidencia completa está disponible aquí.</p>
    {related.length > 1 && <div className="activity-related"><h3>Eventos de la misma transacción · {related.length}</h3>{related.map(e => <button className="secondary" key={eventKey(e)} disabled={eventKey(e) === eventKey(event)} onClick={() => { onSelect(e); dialog.current?.scrollTo({ top: 0 }); }}>Log {e.logIndex} · {describeEvent(e, data).title}</button>)}</div>}
  </dialog>;
}

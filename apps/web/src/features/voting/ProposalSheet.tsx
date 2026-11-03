import { useEffect, useRef, useState } from 'react';
import { keccak256 } from 'viem';
import { inspectProposal, proposalContext, type BudgetCheck, type Consultation, type Snapshot } from '../../lib/chain';
import { format } from '../../lib/amounts';
import { downloadMetadata, validateMetadata, type Metadata } from './metadata';
import { assertContext, MAX_CONTENT_BYTES, metadataUrl, proposalHistory, type Proposal as ProposalData, type ProposalEntry } from './proposal';

export function Proposal({ proposal: p, check, entry, entries }: { proposal: ProposalData; check?: BudgetCheck; entry: ProposalEntry; entries: ProposalEntry[] }) {
  const history = proposalHistory(entry, entries);
  return <div data-testid="proposal-sheet">
    <h4>Ficha publicada · versión {p.version}</h4><p>ID editorial: <code>{p.proposalId}</code></p>
    <p>JSON válido · contenido comprometido por consulta #{entry.consultationId}. Autoría declarada: {p.authorship}; no autenticada.</p>
    <h4>Problema</h4><p className="metadata-text">{p.motivation}</p>
    <h4>Objetivo</h4><p className="metadata-text">{p.objective}</p>
    <h4>Alternativas</h4><ul>{p.alternatives.map(a => <li key={a.id}><strong>{a.id === 'status-quo' ? 'Mantener situación actual' : a.id}</strong>: {a.description}</li>)}</ul>
    <h4>Riesgos</h4><ul>{p.risks.map((risk, i) => <li key={i}>{risk}</li>)}</ul>
    <h4>Resultado esperado</h4><p className="metadata-text">{p.expectedResult}</p>
    <h4>Criterios de éxito declarados</h4><ul>{p.successCriteria.map((criterion, i) => <li key={i}>{criterion}</li>)}</ul>
    <h4>Solicitud económica</h4>{p.spending ? <><p>{format(BigInt(p.spending.amount), p.spending.decimals)} mock · {p.spending.amount} unidades mínimas · {p.spending.decimals} decimales.</p>
      <p>Token: <code>{p.spending.token}</code> · categoría: <code>{p.spending.category}</code></p>
      <p>Captura declarada: {p.spending.budgetReference.remainingBudget} unidades mínimas · bloque {p.spending.budgetReference.blockNumber} / <code>{p.spending.budgetReference.blockHash}</code></p>
      <p data-testid="proposal-budget">{check ? `${check.historical} ${check.current}` : 'Datos presupuestarios pendientes de contraste.'}</p></> : <p>Sin gasto solicitado (spending=null).</p>}
    <p className="notice">La ficha no asigna fondos, reserva presupuesto ni ejecuta operaciones. El contenido declarado no prueba entrega ni cumplimiento.</p>
    <h4>Historial editorial</h4>
    {p.previous && <p>Predecesora declarada v{p.previous.version} · <code>{p.previous.contentHash}</code> · <code>{p.previous.uri}</code>. No se descarga automáticamente; examinar su consulta o cargar su copia explícitamente.</p>}
    <p data-testid="proposal-history">{history.complete ? 'Cadena de versiones contrastada con las copias verificadas en esta sesión.' : 'Historial no verificado: falta una copia predecesora válida.'} No certifica unicidad global ni autoría.</p>
    {history.collisions.length > 0 && <p role="alert">Colisión editorial ID/versión: <code>{entry.hash}</code>{history.collisions.map(e => <code key={e.hash}>{e.hash}</code>)}. No se elige una versión canónica.</p>}
    <ul>{history.family.map((e, i) => <li key={`${e.hash}:${e.consultationId}:${i}`}>v{e.proposal.version} · <code>{e.hash}</code> · {e.consultationId ? `consulta #${e.consultationId}` : 'copia local sin asociación a consulta'}</li>)}</ul>
    <p>La ficha no acredita respuesta institucional, autorización ni ejecución. Consultar por separado el registro del consejo.</p>
  </div>;
}

export function MarkdownSheet({ text }: { text: string }) {
  const blocks = text.split(/\r?\n(?=#{1,2} )|(?:\r?\n){2,}/);
  return <div data-testid="markdown-sheet">{blocks.map((block, i) => {
    const [first, ...body] = block.split(/\r?\n/);
    if (first.startsWith('# ')) return <div key={i}><h4>{first.slice(2)}</h4>{body.length > 0 && <p className="metadata-text">{body.join('\n')}</p>}</div>;
    if (first.startsWith('## ')) return <div key={i}><h5>{first.slice(3)}</h5>{body.length > 0 && <p className="metadata-text">{body.join('\n')}</p>}</div>;
    return <p key={i} className="metadata-text">{block}</p>;
  })}</div>;
}

export function Content({ consultation: c, data, entries, remember }: { consultation: Consultation; data: Snapshot; entries: ProposalEntry[]; remember: (entry: ProposalEntry) => void }) {
  const [content, setContent] = useState<Metadata>();
  const [check, setCheck] = useState<BudgetCheck>();
  const [error, setError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [loading, setLoading] = useState(false);
  const request = useRef(0);
  useEffect(() => () => { ++request.current; }, []);
  // Current budget follows the same snapshot as the consultation, not the download time.
  useEffect(() => {
    let active = true;
    if (content?.schemaVersion === 1) {
      setCheck(undefined);
      void inspectProposal(content, data).then(result => { if (active) setCheck(result); }).catch(e => { if (active) setError(String(e)); });
    }
    return () => { active = false; };
  }, [content, data]);
  async function load(get: () => Promise<Metadata>) {
    const id = ++request.current; setLoading(true); setContent(undefined); setError(''); setCheck(undefined);
    try {
      metadataUrl(c.uri);
      const value = await get();
      if (value.schemaVersion === 1) assertContext(value, proposalContext());
      if (id !== request.current) return;
      setContent(value);
      if (value.schemaVersion === 1) remember({ proposal: value, hash: c.contentHash, consultationId: String(c.id) });
    } catch (e) { if (id === request.current) setError(e instanceof Error ? e.message : 'Contenido no disponible.'); }
    finally { if (id === request.current) setLoading(false); }
  }
  return <div className="consultation-content"><h4>Evidencia de contenido</h4><p>Elegí una copia Markdown o JSON UTF-8 de hasta 16 KiB. Se comprueban el hash y el título, y el contexto cuando la ficha lo incluye; no reserialices la copia publicada. La vista previa aparece solo tras validar. Un fallo no elimina el derecho contractual a votar.</p><p>Referencia pública (no confiable): <code>{c.uri}</code></p><p>keccak256: <code>{c.contentHash}</code></p>
    <button className="secondary" disabled={loading} onClick={() => void load(() => downloadMetadata(c.uri, c.title, c.contentHash))}>{loading ? 'Verificando contenido…' : 'Descargar y verificar contenido'}</button>
    <label>Verificar copia JSON local<input type="file" disabled={loading} accept="text/markdown,.md,application/json,.json" onChange={e => {
      const file = e.currentTarget.files?.[0]; if (!file) return;
      void load(async () => { if (file.size > MAX_CONTENT_BYTES) throw Error('Contenido excede 16 KiB.'); return validateMetadata(new Uint8Array(await file.arrayBuffer()), c.title, c.contentHash); });
    }} /></label>
    {error && <p role="alert" className="error">Metadatos no verificados: {error} Los datos on-chain siguen disponibles.</p>}
    {content ? <div data-testid="verified-content"><p className="note">Integridad verificada por bytes exactos; no acredita veracidad ni autoría institucional.</p>
      {content.schemaVersion === 1 ? <><Proposal proposal={content} check={check} entry={{ proposal: content, hash: c.contentHash, consultationId: String(c.id) }} entries={entries} />
        <label>Contrastar copia de versión anterior (sin descarga externa)<input type="file" accept="application/json,.json" onChange={async e => {
          const file = e.currentTarget.files?.[0]; if (!file) return; const id = request.current;
          setHistoryError('');
          try {
            if (file.size > MAX_CONTENT_BYTES) throw Error('Contenido excede 16 KiB.');
            const bytes = new Uint8Array(await file.arrayBuffer());
            // Hash computed locally only discovers a copy; the predecessor hash is checked by proposalHistory.
            const hash = keccak256(bytes);
            const value = validateMetadata(bytes, undefined, hash);
            if (value.schemaVersion !== 1) throw Error('Se requiere ficha v1.');
            assertContext(value, proposalContext());
            if (id === request.current) remember({ proposal: value, hash });
          } catch (e) { if (id === request.current) setHistoryError(e instanceof Error ? e.message : 'Copia inválida.'); }
        }} /></label>{historyError && <p role="alert">Historial no verificado: {historyError}</p>}</> : 'markdown' in content ? <MarkdownSheet text={content.markdown} /> : <><p>Metadatos históricos A–C; sin ficha versionada ni autoría certificada.</p><h4>Motivación</h4><p className="metadata-text">{content.motivation}</p><h4>Resultado esperado</h4><p className="metadata-text">{content.expectedResult}</p></>}
    </div> : <p className="note">Motivación y resultado esperado pendientes de verificación. No se descarga automáticamente contenido externo. Se puede votar directamente; el contrato no exige metadatos válidos.</p>}
  </div>;
}

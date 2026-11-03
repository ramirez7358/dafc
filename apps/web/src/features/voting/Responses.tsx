import { TaskPanel } from '../../components/forms/TaskPanel';
import { JsonCopyPreview } from '../../components/forms/JsonCopyPreview';
import { Link } from '../../app/router';
import { useState } from 'react';
import { keccak256, type Hex } from 'viem';
import { proposalContext, type Consultation, type Snapshot } from '../../lib/chain';
import { date } from '../../lib/amounts';
import { ActionForm, Field, value, type Actions } from '../../lib/ui';
import { downloadBytes, downloadMetadata } from './metadata';
import { MAX_CONTENT_BYTES, metadataUrl } from './proposal';
import { associateResponse, validateResponse, responseTiming, decisionLabels, decisions, type ResponseContent, type ResponseParameters, type CouncilResponse } from './response';
import { inspectReference } from './operationReferences';

export async function loadResponseContent(anchor: ResponseParameters, c: Consultation, context = proposalContext(), copy?: Uint8Array) {
  const content = validateResponse(copy ?? await downloadBytes(anchor.uri), anchor.contentHash);
  // This explicit action verifies the two anchors, never downloads history or operation links.
  associateResponse(content, anchor, c, undefined, context);
  try {
    const sheet = await downloadMetadata(c.uri, c.title, c.contentHash);
    const reference = 'markdown' in sheet
      ? { proposalId: c.contentHash, version: 1, context }
      : sheet.schemaVersion === 1 ? sheet : undefined;
    const associated = associateResponse(content, anchor, c, reference, context);
    return { content, associated, associationError: '' };
  } catch (e) {
    return { content, associated: false, associationError: e instanceof Error ? e.message : String(e) };
  }
}
function Body({ content, associated, associationError, data }: { content: ResponseContent; associated: boolean; associationError: string; data: Snapshot }) {
  return <div data-testid="response-content"><p><strong>Justificación verificada por bytes y ancla.</strong> {associated ? `Ficha/versión verificadas: ${content.proposal.proposalId} / v${content.proposal.version}.` : 'Ficha/versión editorial no verificable.'}</p>
    {associationError && <p role="alert">Ficha/versión no verificable: {associationError}. Las referencias conservan estado declarado.</p>}
    <p>Orientación consultiva: {{ favorable: 'Favorable', unfavorable: 'Desfavorable', 'no-quorum': 'Sin quórum', inconclusive: 'Sin conclusión' }[content.orientation]} · posición del consejo: {{ accompanies: 'Acompaña', departs: 'Se aparta', 'no-conclusion': 'Sin orientación concluyente' }[content.position]}</p>
    <h4>Motivo</h4><p>{content.rationale}</p>{content.departureReason && <><h4>Apartamiento justificado</h4><p>{content.departureReason}</p></>}
    <p>Conflictos declarados: {content.conflicts}. La declaración no certifica ausencia de conflictos.</p>
    <h4>Evidencia de operaciones independientes</h4>{content.operations.length === 0 && <p>Sin operaciones referenciadas. La respuesta no autoriza un pago.</p>}
    {content.operations.map(r => {
      const checked = associated ? inspectReference(r, proposalContext(), data) : { integrity: 'Declarada · asociación editorial no verificable', state: 'Sin estado certificado' };
      return <div className="card" data-testid="operation-reference" key={r.operationId}><code>{r.operationId}</code>{checked.integrity === 'Referencia verificada' && <Link href={`/consejo/operaciones/${r.operationId}`}>Ver operación en esta instancia</Link>}<p>{checked.integrity} · {checked.state}</p><details><summary>Payload declarado completo</summary><pre>{JSON.stringify(r, null, 2)}</pre></details></div>;
    })}
    <p className="note">Referencia y ejecución no prueban causalidad, pago delegado, entrega real ni cumplimiento del objetivo.</p>
  </div>;
}
function Record({ r, c, data }: { r: CouncilResponse; c: Consultation; data: Snapshot }) {
  const [checked, setChecked] = useState<Awaited<ReturnType<typeof loadResponseContent>>>();
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  async function verify(copy?: File) {
    setChecked(undefined); setError(''); setBusy(true);
    try {
      if (copy && copy.size > MAX_CONTENT_BYTES) throw Error('Contenido excede 16 KiB.');
      setChecked(await loadResponseContent(r.parameters, c, proposalContext(), copy ? new Uint8Array(await copy.arrayBuffer()) : undefined));
    } catch (e) { setError(`Justificación no verificable: ${e instanceof Error ? e.message : String(e)}`); }
    finally { setBusy(false); }
  }
  return <article className="card" data-testid="council-response"><h4>Respuesta institucional #{String(r.id)} · {decisionLabels[r.parameters.decision]}</h4>
    <p>Ancla institucional registrada por umbral · consejo versión {String(r.councilVersion)} · {date(r.recordedAt)}</p>
    <p>Predecesor #{String(r.parameters.previousResponseId)} · operación <code>{r.operationId}</code></p>
    <p>Hash de consulta <code>{r.parameters.consultationContentHash}</code></p>
    <p>URI declarada: <span className="content-uri">{r.parameters.uri}</span><br />Hash de justificación <code>{r.parameters.contentHash}</code></p>
    {r.parameters.decision === 3 && <p>Revisión comprometida: {date(r.parameters.reviewAt)}</p>}
    <button className="secondary" disabled={busy} onClick={() => void verify()}>Verificar respuesta y ficha</button>
    <label>Copia JSON de respuesta<input type="file" accept=".json,application/json" disabled={busy} onChange={e => { const file = e.currentTarget.files?.[0]; if (file) void verify(file); }} /></label>
    {!checked && !error && <p>Justificación aún no verificada. El ancla no prueba verdad ni disponibilidad.</p>}
    {busy && <p>Verificando contenido…</p>}{error && <p role="alert">{error}</p>}
    {checked && <Body {...checked} data={data} />}
  </article>;
}
export function Responses({ c, data, send, enabled, busy }: Actions & { c: Consultation; data: Snapshot }) {
  const [copy, setCopy] = useState<File>(); const [preparing, setPreparing] = useState(false);
  const records = data.responses.filter(r => r.parameters.consultationId === c.id);
  const last = records.at(-1); const timing = responseTiming(c, records, data.timestamp);
  return <div className="responses" data-testid="responses"><h3>Respuesta del consejo</h3>
    {!data.responsesAvailable ? <p data-testid="responses-unavailable">Registro institucional de respuestas no disponible en este despliegue.</p> : <>
      <p>Consulta: {c.state === 0 ? 'abierta' : 'cerrada'}. Respuesta: {last ? decisionLabels[last.parameters.decision] : 'ausente'}.</p>
      <p data-testid="response-timing">{timing.initial} · fecha inicial {date(timing.dueAt)}. {timing.review}</p>
      <p>Reloj de bloque {date(data.timestamp)} · zona {Intl.DateTimeFormat().resolvedOptions().timeZone}. Silencio o revisión vencida no crean aceptación, sanciones, permisos ni transferencias.</p>
      {records.map(r => <Record key={`${r.id}:${r.parameters.contentHash}`} r={r} c={c} data={data} />)}
      <TaskPanel title="Proponer respuesta institucional">
        <p>Preparar y publicar fuera de cadena un JSON de justificación v1. Una opinión individual o un archivo no es una respuesta institucional. Proponer no aprueba: el consejo usa el umbral y cualquier cuenta puede ejecutar. Se verifica la ficha pública al enviar. Para una ficha Markdown, usá el hash de la consulta como <code>proposal.proposalId</code> y <code>1</code> como <code>proposal.version</code>.</p>
        <ActionForm title="Respuesta institucional" submit="Proponer respuesta" disabled={!enabled || busy || preparing || !data.council || c.state !== 1} onSubmit={async f => {
          setPreparing(true);
          try {
            const uri = value(f, 'uri'); metadataUrl(uri);
            if (!copy || copy.size > MAX_CONTENT_BYTES) throw Error('Seleccioná una copia JSON de hasta 16 KiB.');
            const bytes = new Uint8Array(await copy.arrayBuffer()); const hash = keccak256(bytes);
            const content = validateResponse(bytes, hash);
            const anchor: ResponseParameters = { voting: proposalContext().voting, consultationId: c.id, consultationContentHash: c.contentHash,
              decision: decisions.indexOf(content.decision), uri, contentHash: hash, reviewAt: BigInt(content.reviewAt), previousResponseId: BigInt(content.previousResponseId) };
            if (anchor.previousResponseId !== (last?.id ?? 0n)) throw Error('Predecesor obsoleto: usar la última respuesta.');
            if (anchor.decision === 3 && (anchor.reviewAt <= data.timestamp || anchor.reviewAt > data.timestamp + 2592000n)) throw Error('Revisión futura de hasta treinta días requerida.');
            const checked = await loadResponseContent(anchor, c, proposalContext(), bytes);
            if (checked.associationError) throw Error(checked.associationError);
            await send('ClubGovernance', 'proposeCouncilResponse', [c.id, c.contentHash, anchor.decision, uri, hash as Hex, anchor.reviewAt, anchor.previousResponseId]);
          } finally { setPreparing(false); }
        }}>
          <Field name="uri" label="URI pública de justificación" />
          <label>JSON de justificación para proponer<input type="file" accept=".json,application/json" onChange={e => setCopy(e.currentTarget.files?.[0])} /></label>
          <JsonCopyPreview file={copy} response />
        </ActionForm>
      </TaskPanel>
    </>}
    <p className="note">Ficha, resultado consultivo, decisión institucional y autorización/ejecución económica son hechos independientes.</p>
  </div>;
}

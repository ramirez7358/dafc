import { TaskPanel } from '../../components/forms/TaskPanel';
import { JsonCopyPreview } from '../../components/forms/JsonCopyPreview';
import { Link, useRouter } from '../../app/router';
import { ListControls, useList } from '../../components/lists/ListControls';
import { decisionLabels } from './response';
import { useApp } from '../../app/AppProvider';
import { vote, propose } from '../../lib/capabilities';
import { useEffect, useRef, useState } from 'react';
import { inspectProposal, proposalContext, contracts, manifest, type Snapshot } from '../../lib/chain';
import { date } from '../../lib/amounts';
import { ActionForm, Field, value, type Actions } from '../../lib/ui';
import { downloadMetadata, openingParameters, validateMetadata, MAX_CONTENT_BYTES } from './metadata';
import { MarkdownOpening } from './MarkdownOpening';
import { Responses } from './Responses';
import { Content } from './ProposalSheet';
import { assertContext } from './proposal';
import template from '../../../../../deployments/content/proposals/template-v1.json' with { type: 'json' };
const choices = ['No emitido', 'Sí', 'No', 'Abstención'];
const results = ['Parcial · sin resultado definitivo', 'Sin quórum · sin conclusión', 'Orientación favorable', 'Orientación desfavorable', 'Sin conclusión · empate o solo abstenciones'];
export function Voting({ data, send, enabled, busy, detailId, creationOnly = false }: Actions & { data: Snapshot; detailId?: string; creationOnly?: boolean }) {
  const context = useApp();
  const voteTrigger = useRef<HTMLButtonElement>(null);
  const review = useRef<HTMLDivElement>(null);
  function cancelReview() { setChoice(undefined); voteTrigger.current?.focus(); }
  const { url, navigate } = useRouter();
  const [choice, setChoice] = useState<number>();
  const [reviewIdentity, setReviewIdentity] = useState<number>();
  useEffect(() => { if (choice) review.current?.focus(); }, [choice]);
  const entries = context.proposalEntries;
  const [openingCopy, setOpeningCopy] = useState<File>();
  const [verifying, setVerifying] = useState(false);
  const remember = context.rememberProposal;
  const c = data.consultations.find(c => String(c.id) === detailId);
  const list = useList([...data.consultations].reverse(), (c, filter) => filter === 'abiertas' ? c.state === 0 : filter === 'cerradas' ? c.state !== 0 : true);
  if (detailId && !c) return <p role="status">{data.votingAvailable ? 'Consulta inexistente en la instancia validada.' : 'Módulo de consultas no disponible en este despliegue.'}</p>;
  const disabled = !enabled || busy;
  const nextOpening = data.lastOpenedAt + 86400n;
  return <section id="consultas"><div className="section-head"><div><p className="eyebrow">Participación pública</p><h2>Consultas de socios</h2></div><span className="badge">Un voto por wallet elegible</span></div>
    <div className="notice">Consulta no vinculante: no autoriza gastos ni modifica permisos</div>
    <p>Votos y wallets públicos, sin voto secreto ni prueba de persona única. Aportes, tokens, cargos y delegaciones no agregan peso. El consejo debe justificar apartamientos: obligación organizativa sin sanción automática. El registro institucional, cuando está disponible, requiere umbral.</p>
    {!data.votingAvailable ? <p data-testid="voting-unavailable">Módulo de consultas no disponible en este despliegue. El MVP continúa disponible.</p> : <>
      {!data.responsesAvailable && <p>Registro institucional de respuestas no disponible en este despliegue.</p>}
      {!detailId && <><MarkdownOpening send={send} enabled={enabled} busy={busy} />      <p className="note">Apertura por umbral del consejo. Duración de 3–14 días; separación global mínima de 24 horas. {data.consultations.length > 0 && `Próxima apertura desde ${date(nextOpening)} (revalidada al ejecutar).`}</p>
      <TaskPanel title="Proponer apertura al consejo"><p>Flujo avanzado para fichas JSON.</p><button className="secondary" onClick={() => {
        const proposalId = `0x${Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('')}`;
        const draft = { ...template, proposalId, context: proposalContext() };
        const url = URL.createObjectURL(new Blob([`${JSON.stringify(draft, null, 2)}\n`], { type: 'application/json' }));
        const link = document.createElement('a'); link.href = url; link.download = 'ficha-borrador-v1.json'; link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }}>Descargar plantilla de ficha (borrador)</button>
      <p className="note">Borrador editable fuera de cadena. Descargar no publica ni abre una consulta; conservar cada versión publicada. La autoría del JSON es declarada.</p>
<p>{propose(context).reason}</p><ActionForm title="Abrir consulta no vinculante" submit="Proponer apertura" disabled={disabled || verifying || !propose(context).allowed} onSubmit={async f => {
        setVerifying(true);
        try {
          const args = openingParameters(value(f, 'title'), value(f, 'uri'), value(f, 'hash'), value(f, 'days'));
          let metadata;
          if (openingCopy) {
            if (openingCopy.size > MAX_CONTENT_BYTES) throw Error('Contenido excede 16 KiB.');
            metadata = validateMetadata(new Uint8Array(await openingCopy.arrayBuffer()), args[0], args[2]);
          } else metadata = await downloadMetadata(args[1], args[0], args[2]);
          if (metadata.schemaVersion === 1) {
            assertContext(metadata, proposalContext());
            const checked = await inspectProposal(metadata, data);
            if (!checked.identity) throw Error(checked.historical);
          }
          await send('ClubGovernance', 'proposeOpenConsultation', args);
        } finally { setVerifying(false); }
      }}>
        <label>Copia JSON para apertura (opcional)<input type="file" accept="application/json,.json" onChange={e => setOpeningCopy(e.currentTarget.files?.[0])} /></label>
        <JsonCopyPreview file={openingCopy} /><p>Preparar sugerencias fuera de cadena y publicar previamente una copia JSON versionada de la ficha (o metadatos históricos A–C). Esta pantalla verifica los bytes antes de proponer; no guarda ni publica archivos. Sin copia local, descarga explícitamente la URI al enviar. Capturas y diferencias presupuestarias no reservan fondos; contrastarlas en el detalle de la consulta. Sin información sensible. Proponer no aprueba ni abre: las aprobaciones y ejecución se realizan en Socios y consejo.</p>
        <Field name="title" label="Título de consulta" /><Field name="uri" label="URI pública HTTPS o IPFS" /><Field name="hash" label="Hash keccak256 del JSON" />
        <Field name="days" label="Duración en días enteros" defaultValue="7" />
      </ActionForm></TaskPanel>
      </>}
      {!creationOnly && <>{data.consultations.length === 0 ? <p>No hay consultas abiertas ni históricas.</p> : <>
        <label>Consulta a examinar<select value={detailId ?? ''} onChange={e => navigate(`/consultas/${e.target.value}${new URL(url, window.location.origin).search}`)}><option value="" disabled>Elegir consulta</option>{data.consultations.map(c => <option key={String(c.id)} value={String(c.id)}>#{String(c.id)} · {c.title} · {c.state === 0 ? 'Abierta' : 'Cerrada'}</option>)}</select></label>
        {!detailId && <><ListControls list={list} options={[["todos", "Todas"], ["abiertas", "Abiertas"], ["cerradas", "Cerradas"]]} /><div className="grid">{list.items.map(item => {
          const response = data.responses.filter(r => r.parameters.consultationId === item.id).at(-1);
          return <article className="card" key={String(item.id)} data-testid="consultation-summary"><h3>#{String(item.id)} · {item.title}</h3><p>{item.state === 0 ? 'Abierta' : 'Cerrada'} · cierre {date(item.closesAt)}</p><p>Participación: {String(item.yes + item.no + item.abstain)}/{String(item.electorate)} · tu voto: {enabled ? choices[item.vote] : 'cuenta no conectada'}</p><p>Respuesta institucional: {!data.responsesAvailable ? 'registro no disponible' : response ? decisionLabels[response.parameters.decision] : 'ausente'}. Justificación pendiente de verificación en detalle.</p><Link href={`/consultas/${item.id}${new URL(url, window.location.origin).search}`}>Ver detalle de consulta #{String(item.id)}</Link></article>;
        })}</div></>}
        {c && <article className="card consultation" data-testid="consultation"><h3>#{String(c.id)} · {c.title}</h3>
          <p className="note">Referencia: {manifest.chainId} / <code>{contracts.ClubVoting.address}</code> / {String(c.id)} · lectura al bloque {String(data.block)}</p>
          <p><strong>{c.state === 0 ? 'Abierta' : 'Cerrada'} · {results[c.result]}</strong></p>
          <p>Abrió {date(c.openedAt)} · cierre {date(c.closesAt)} · reloj del bloque {date(data.timestamp)}</p>
          <p>Padrón histórico: <strong>{String(c.electorate)}</strong> wallets · revisión {String(c.revision)}. Altas posteriores no participan; bajas posteriores conservan su voto único, incluso tras reingresar.</p>
          <div className="metrics"><article><span>Sí</span><strong data-testid="votes-yes">{String(c.yes)}</strong></article><article><span>No</span><strong>{String(c.no)}</strong></article><article><span>Abstención</span><strong>{String(c.abstain)}</strong></article><article><span>No emitidos</span><strong>{String(c.electorate - c.yes - c.no - c.abstain)}</strong></article></div>
          <p data-testid="participation">Participación: {String(c.yes + c.no + c.abstain)}/{String(c.electorate)} ({String((c.yes + c.no + c.abstain) * 10000n / c.electorate / 100n)} %) · quórum requerido: {String((c.electorate + 1n) / 2n)} · {c.yes + c.no + c.abstain >= (c.electorate + 1n) / 2n ? 'alcanzado' : 'no alcanzado'}. Las abstenciones cuentan para quórum; los conteos exactos determinan el resultado.</p>
          <h3>Resumen y ficha · contenido público</h3><Content key={`${c.id}:${c.contentHash}`} consultation={c} data={data} entries={entries} remember={remember} />
          <h3>Decisión institucional y evidencia</h3><Responses key={String(c.id)} c={c} data={data} send={send} enabled={enabled} busy={busy} />
          <p data-testid="voting-eligibility">{!enabled ? `Conectá una wallet en ${manifest.networkName} para consultar tu elegibilidad y votar.` : c.eligible ? 'Elegible según el padrón histórico.' : 'Cuenta inelegible en esta consulta: externa o alta posterior.'} {enabled && `Tu voto: ${choices[c.vote]}.`}</p>
          <p className="note">Voto público e inmutable. No puede cambiarse ni repetirse. Antes del cierre todos los conteos son parciales; no hay cierre anticipado.</p>
          <p>{vote(context, c).reason}</p><div className="vote-actions">{choices.slice(1).map((name, i) => <button key={name} disabled={disabled || !vote(context, c).allowed} onClick={e => { voteTrigger.current = e.currentTarget; setChoice(i + 1); setReviewIdentity(context.identity); }}>Votar {name}</button>)}</div>
          {choice && reviewIdentity === context.identity && <div ref={review} tabIndex={-1} className="flow-review" role="region" aria-label="Revisión de voto" onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); cancelReview(); } }}><h4>Revisar voto: {choices[choice]}</h4><p>Consulta #{String(c.id)} · {c.title} · cuenta <code>{context.account}</code></p><p>Tu voto será público e inmutable. No puede cambiarse ni repetirse. Los metadatos pueden estar ausentes o ser inválidos; podés continuar con los datos on-chain sin certificarlos.</p><button disabled={disabled || !vote(context, c).allowed} onClick={async () => { await send('ClubVoting', 'vote', [c.id, choice], `Consulta #${c.id} · voto ${choices[choice]} público e inmutable`); setChoice(undefined); }}>Confirmar voto {choices[choice]}</button><button className="secondary" onClick={cancelReview}>Cancelar revisión del voto</button></div>}
        </article>}
      </>}</>}
    </>}
  </section>;
}

import { useRef, useState } from 'react';
import { toHex } from 'viem';
import { bindingDraft, bindingVote } from '../../lib/capabilities';
import { useApp } from '../../app/AppProvider';
import { Link } from '../../app/router';
import { address, amount, date, format } from '../../lib/amounts';
import { contracts, manifest, same, validateDeployment, type BindingRevision, type Snapshot } from '../../lib/chain';
import { checkWallet } from '../../lib/transactions';
import { ActionForm, Field, value } from '../../lib/ui';
import { publicationWindow } from '../voting/markdown';
import { MarkdownSheet } from '../voting/ProposalSheet';
import { bindingBytes, bindingMarkdown, bindingPublicationMessage, bindingPublishPath, fetchBindingContent, rawCid, verifyBindingBytes } from './bindingContent';

const states = ['Desconocida', 'Consejo', 'Publicación', 'Votación de socios', 'Rechazada', 'Cancelada', 'Sin quórum', 'Aprobada', 'Ejecutada', 'Vencida'];
const template = '# Título\n\n## Motivación\n\n## Destino de los fondos\n\n## Resultado esperado\n';
type Content = Awaited<ReturnType<typeof bindingBytes>>;
type Payment = BindingRevision['payment'];

function PaymentSummary({ data, payment }: { data: Snapshot; payment: Payment }) {
  const budget = data.treasury.budgets.find(b => same(b.id, payment.category));
  return <>
    <p>Categoría {budget?.name} <code>{payment.category}</code></p>
    <p>Destinatario <code>{payment.recipient}</code></p>
    <p>Importe {format(payment.amount, data.decimals)} {data.tokenSymbol} ({String(payment.amount)} unidades mínimas)</p>
  </>;
}

function Draft({ data, proposalId = 0n }: { data: Snapshot; proposalId?: bigint }) {
  const app = useApp();
  const [review, setReview] = useState<{ content: Content; payment: Payment }>();
  const [finished, setFinished] = useState<Content>();
  const [working, setWorking] = useState(false);
  const preparing = useRef(false);
  const current = data.members.filter(m => m.council && (m.status === 1 || m.status === 2));
  const allowed = app.enabled && !working && bindingDraft(app).allowed;
  function download(content: Content) {
    const url = URL.createObjectURL(new Blob([content.bytes], { type: 'text/markdown' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `dafc-${content.digest.slice(2)}.md`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <div className="card">
    {finished && <p role="status">Revisión congelada. Conservá la copia exacta para compartirla y publicarla tras el consejo. <button type="button" onClick={() => download(finished)}>Descargar bytes congelados</button></p>}
    {!current.some(m => same(m.address, app.account)) ? <p>El borrador se prepara con una wallet de consejero al día o en gracia.</p> : <>
      {current.length < 2 && <p>Hacen falta dos consejeros habilitados para congelar una revisión.</p>}
      <div hidden={!!review}>
        <ActionForm title={proposalId ? 'Preparar nueva revisión' : 'Preparar propuesta vinculante'} submit="Revisar bytes y pago" disabled={!allowed}
          onSubmit={async form => {
            const markdown = value(form, 'markdown');
            if (!/^# \S/m.test(markdown)) throw Error('Incluí un título Markdown con #.');
            const recipient = address(value(form, 'recipient'));
            if (same(recipient, contracts.ClubTreasury.address)) throw Error('Elegí un destinatario distinto de Tesorería.');
            const category = data.treasury.budgets.find(b => b.id === value(form, 'category'));
            if (!category) throw Error('Elegí una categoría existente.');
            const payment = { category: category.id, recipient, amount: amount(value(form, 'amount'), data.decimals) };
            if (preparing.current) return;
            preparing.current = true;
            setWorking(true);
            try { setReview({ content: await bindingMarkdown(markdown), payment }); }
            finally { preparing.current = false; setWorking(false); }
          }}>
          <p>Usá contenido publicable, sin datos personales, sensibles ni de menores. El borrador dura mientras esta pantalla siga abierta.</p>
          <label>Markdown del borrador<textarea name="markdown" required rows={10} defaultValue={template} /></label>
          <label>Categoría del pago<select name="category" required>{data.treasury.budgets.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
          <Field name="recipient" label="Destinatario del pago" />
          <Field name="amount" label="Importe mock" />
        </ActionForm>
      </div>
      {review && <section aria-label="Revisión del borrador">
        <h3>Revisión del borrador</h3>
        <PaymentSummary data={data} payment={review.payment} />
        <p>{review.content.bytes.length} bytes UTF-8 · SHA-256 <code>{review.content.digest}</code></p>
        <MarkdownSheet text={review.content.markdown} />
        <details><summary>Ver Markdown exacto</summary><pre>{review.content.markdown}</pre></details>
        <button type="button" className="secondary" onClick={() => download(review.content)}>Descargar bytes revisados</button>
        <button type="button" className="secondary" disabled={working || app.busy} onClick={() => setReview(undefined)}>Volver a editar</button>
        <button type="button" disabled={!allowed} onClick={async () => {
          setWorking(true);
          try {
            if (await app.send('ClubBindingProposals', 'openCouncil', [proposalId, review.content.digest, review.payment], 'Congelar revisión')) {
              download(review.content);
              setFinished(review.content);
              setReview(undefined);
            }
          } finally { setWorking(false); }
        }}>Congelar y abrir consejo</button>
      </section>}
    </>}
  </div>;
}

function Revision({ r, data, windowSeconds }: { r: BindingRevision; data: Snapshot; windowSeconds: bigint }) {
  const app = useApp();
  const [copy, setCopy] = useState<Content>();
  const [published, setPublished] = useState<Content>();
  const [choice, setChoice] = useState<number>();
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const pending = useRef(false);
  const cid = rawCid(r.digest);
  const current = data.members.some(m => same(m.address, app.account) && m.council && (m.status === 1 || m.status === 2));
  const councilVoting = data.timestamp < r.councilClosesAt;
  const memberVoting = data.timestamp < r.membersClosesAt;
  const verified = r.membersOpenedAt ? published : published ?? copy;
  const publicationDeadline = r.councilClosesAt + windowSeconds;
  const paymentDeadline = r.membersClosesAt + windowSeconds;
  const participation = r.yes + r.no + r.abstain;
  const blocked = !app.enabled || app.busy || working;
  const budget = data.treasury.budgets.find(b => same(b.id, r.payment.category));
  const paymentProblem = data.treasury.paused ? 'Tesorería está en pausa.' :
    !budget || budget.remaining < r.payment.amount ? 'El presupuesto restante no alcanza.' :
    data.treasury.accounted < r.payment.amount || data.treasury.balance < r.payment.amount ? 'Los fondos de Tesorería no alcanzan.' : '';
  const write = (fn: string, args: unknown[], label: string) => app.send('ClubBindingProposals', fn, [r.id, ...args], label);
  const action = (fn: string, label: string, args: unknown[] = [], disabled = false) =>
    <button type="button" disabled={blocked || disabled} onClick={() => void write(fn, args, label)}>{label}</button>;
  async function run(job: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setWorking(true);
    setError('');
    try { await job(); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setWorking(false); pending.current = false; }
  }
  async function publish() {
    const wallet = window.ethereum;
    if (!copy || !wallet || !app.account || !current || blocked) return;
    setPublished(undefined);
    await validateDeployment();
    await checkWallet(wallet, app.account);
    if (!app.isCurrent(app.identity)) throw Error('La cuenta o red cambió.');
    const issuedAt = Date.now();
    const nonce = crypto.randomUUID();
    const revision = String(r.id);
    const message = bindingPublicationMessage(location.origin, manifest.deploymentBlockHash,
      contracts.ClubBindingProposals.address, revision, r.digest, issuedAt + publicationWindow, nonce);
    const signature = await wallet.request({ method: 'personal_sign', params: [toHex(message), app.account] });
    if (!app.isCurrent(app.identity)) throw Error('La cuenta o red cambió.');
    const response = await fetch(bindingPublishPath, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, redirect: 'error',
      body: JSON.stringify({ markdown: copy.markdown, revision, issuedAt, nonce, signature }), signal: AbortSignal.timeout(25000),
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error || 'Falló la publicación. Reintentá con los mismos bytes.');
    if (result.cid !== cid || result.digest !== r.digest || result.reference !== copy.reference) throw Error('La respuesta de publicación no coincide con el compromiso.');
    setPublished(await fetchBindingContent(r.digest, cid));
  }
  return <article className="card">
    <h3>Revisión #{String(r.id)}</h3>
    <p>Estado de la revisión <strong data-testid="binding-state">{states[r.state]}</strong></p>
    <p>Autor <code>{r.author}</code> · SHA-256 <code>{r.digest}</code></p>
    <PaymentSummary data={data} payment={r.payment} />
    <p>Consejo · {String(r.councilYes)} sí, {r.councilNo} no · requiere {String(r.councilThreshold)} sí · cierre {date(r.councilClosesAt)}</p>
    {r.councilVote > 0 && <p>Tu voto del consejo fue {r.councilVote === 1 ? 'sí' : 'no'}.</p>}
    {r.state === 2 && <p>Publicación hasta {date(publicationDeadline)}.</p>}
    {!!r.membersOpenedAt && <>
      <p>Padrón histórico #{String(r.membershipRevision)} · {String(r.electorate)} wallets · apertura {date(r.membersOpenedAt)} · cierre {date(r.membersClosesAt)}</p>
      <p>Participación {String(participation)} de {String(r.electorate)} · quórum {String(r.quorum)} · {String(r.yes)} sí, {String(r.no)} no, {String(r.abstain)} abstención</p>
      {app.account && <p>{r.memberEligible ? 'Tu wallet integra el padrón.' : 'Tu wallet está fuera del padrón.'}{r.memberVote > 0 && ` Tu voto fue ${['', 'sí', 'no', 'abstención'][r.memberVote]}.`}</p>}
      <p>Referencia <code>ipfs://{cid}</code></p>
    </>}
    <p>Pago <strong>{r.state === 8 ? 'Ejecutado' : r.state === 7 ? 'Aprobado, pendiente de ejecución' : 'Sin autorización de ejecución'}</strong>.
      {r.state === 7 && ` Ventana hasta ${date(paymentDeadline)}.`}</p>
    {(r.state === 1 || r.state === 2) && <label>Copia congelada del Markdown
      <input type="file" accept=".md,.markdown,text/markdown,text/plain" disabled={working} onChange={e => {
        const file = e.currentTarget.files?.[0];
        e.currentTarget.value = '';
        if (!file) return;
        setCopy(undefined);
        void run(async () => {
          if (file.size > 16384) throw Error('El archivo excede 16 KiB.');
          setCopy(await verifyBindingBytes(new Uint8Array(await file.arrayBuffer()), r.digest, cid));
        });
      }} />
    </label>}
    {!!r.membersOpenedAt && <button type="button" className="secondary" disabled={working} onClick={() => void run(async () => {
      setPublished(undefined);
      setChoice(undefined);
      setPublished(await fetchBindingContent(r.digest, cid));
    })}>{error ? 'Reintentar verificación IPFS' : 'Verificar documento IPFS'}</button>}
    {error && <p role="alert">Falló la verificación o publicación del contenido. {error}</p>}
    {verified && <div><p role="status">Markdown verificado · {verified.bytes.length} bytes</p><MarkdownSheet text={verified.markdown} /></div>}
    {r.state === 1 && (councilVoting ? <>
      <p>Cargá la copia exacta para revisar el documento antes de votar.</p>
      {action('voteCouncil', 'Consejo: votar sí', [true], !bindingVote(app, r).allowed || !copy)}
      {action('voteCouncil', 'Consejo: votar no', [false], !bindingVote(app, r).allowed || !copy)}
      {current && same(r.author, app.account) && action('cancel', 'Cancelar revisión')}
    </> : action('closeCouncil', 'Cerrar votación del consejo'))}
    {r.state === 2 && (data.timestamp < publicationDeadline ? <>
      <button type="button" disabled={blocked || !current || !copy} onClick={() => void run(publish)}>{error ? 'Reintentar publicación IPFS' : 'Publicar en IPFS'}</button>
      <button type="button" className="secondary" disabled={working} onClick={() => void run(async () => {
        setPublished(undefined);
        setPublished(await fetchBindingContent(r.digest, cid));
      })}>Verificar bloque publicado</button>
      {action('openMembers', 'Abrir votación de socios', [published?.reference], !current || !published)}
    </> : action('expire', 'Registrar vencimiento de publicación'))}
    {r.state === 3 && (memberVoting ? <>
      <p>Verificá el documento IPFS para habilitar la revisión del voto.</p>
      <label>Voto de socios<select disabled={blocked || !published || !bindingVote(app, r).allowed} value={choice ?? ''} onChange={e => setChoice(Number(e.currentTarget.value) || undefined)}>
        <option value="">Elegí tu voto</option><option value="1">Sí</option><option value="2">No</option><option value="3">Abstención</option>
      </select></label>
      {choice && <p>Voto público e inmutable para la revisión #{String(r.id)}: {['', 'sí', 'no', 'abstención'][choice]}.</p>}
      {action('voteMembers', 'Confirmar voto de socios', [choice], !choice || !published || !bindingVote(app, r).allowed)}
    </> : action('closeMembers', 'Cerrar votación de socios'))}
    {r.state === 7 && (data.timestamp < paymentDeadline ? <>
      {paymentProblem && <p role="alert">{paymentProblem} El pago sigue aprobado. Actualizá el estado y reintentá cuando se resuelva, dentro de la ventana.</p>}
      {action('execute', 'Ejecutar pago vinculante', [], !!paymentProblem)}
    </> : action('expire', 'Registrar vencimiento del pago'))}
  </article>;
}

export function Binding({ data, proposalId, creationOnly = false }: { data: Snapshot; proposalId?: bigint; creationOnly?: boolean }) {
  const binding = data.binding;
  if (!binding) return <p>Las propuestas vinculantes requieren un despliegue con manifiesto 5.</p>;
  if (creationOnly) return <div className="binding-proposals"><Draft data={data} /></div>;
  if (proposalId) {
    const revisions = binding.revisions.filter(r => r.proposalId === proposalId).reverse();
    if (!revisions.length) return <><Link href="/propuestas">Volver a propuestas</Link><p>Propuesta inexistente en esta instancia.</p></>;
    return <div className="binding-proposals">
      <Link href="/propuestas">Volver a propuestas</Link>
      <h2>Propuesta #{String(proposalId)}</h2>
      {revisions.map(r => <Revision key={String(r.id)} r={r} data={data} windowSeconds={binding.window} />)}
      {[4, 5, 6, 8, 9].includes(revisions[0].state) && <Draft data={data} proposalId={proposalId} />}
    </div>;
  }
  const proposals = [...new Map(binding.revisions.map(r => [r.proposalId, r])).values()].reverse();
  return <div className="binding-proposals">
    <h2>Propuestas vinculantes</h2>
    <p>El consejo revisa primero. Después, el padrón de socios vota con quórum. Una aprobación habilita un único pago mock explícito. Las consultas siguen siendo orientativas.</p>
    <Draft data={data} />
    <section className="card"><h2>Propuestas de esta instancia</h2>
      {proposals.length ? <ul>{proposals.map(r => <li key={String(r.proposalId)}>
        <Link href={`/propuestas/${r.proposalId}`}>Propuesta #{String(r.proposalId)}</Link> · revisión #{String(r.id)} · {states[r.state]}
      </li>)}</ul> : <p>Todavía no hay propuestas vinculantes.</p>}
    </section>
  </div>;
}

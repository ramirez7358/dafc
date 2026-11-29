import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, CircleCheck, CodeXml, Coins, Eye, FileCheck, LockKeyhole, Pencil, Plus, Send as SendIcon, Target, TrendingUp, MapPin } from 'lucide-react';
import { useApp } from '../../app/AppProvider';
import { Link } from '../../app/router';
import { bindingDraft } from '../../lib/capabilities';
import { client, manifest, same, validateDeployment, type Snapshot } from '../../lib/chain';
import type { TxState } from '../../lib/transactions';
import { CopyAddress } from '../membership/CopyAddress';
import { bindingMarkdown } from './bindingContent';
import { bindingOpenTask, bindingStates, canReviseBinding, displaySpend, downloadBinding, emptyBindingDraft, openedBinding, spendMarkdown, spendSections, validateSpend,
  type BindingDraft, type BindingReview, type SpendErrors, type SpendFields } from './bindingDraft';

const steps = ['Tipo de propuesta', 'Configuración', 'Revisión', 'Confirmación'];
const sectionIcons = [Target, MapPin, TrendingUp];
const decisions = '/decisiones';
const wizard = '/decisiones/nueva/vinculante';

function Progress({ step }: { step: number }) {
  return <ol className="binding-progress" aria-label="Progreso de la propuesta">
    {steps.map((label, i) => <li key={label} data-step={i < step ? 'complete' : i === step ? 'current' : 'next'} aria-current={i === step ? 'step' : undefined}>
      <span className="binding-progress-number" aria-hidden="true">{i < step ? <Check size={16} /> : i + 1}</span>
      <span>{label}{i < step && <span className="route-title-hidden"> (completado)</span>}</span>
    </li>)}
  </ol>;
}

function SpendForm({ data, fields, errors, prefix, change }: {
  data: Snapshot; fields: SpendFields; errors: SpendErrors; prefix: string; change: (field: keyof SpendFields, value: string) => void;
}) {
  const fieldProps = (field: keyof SpendFields) => ({
    id: `${prefix}-${field}`, required: true, value: fields[field], 'aria-invalid': !!errors[field],
    'aria-describedby': [errors[field] && `${prefix}-${field}-error`, field === 'amount' && `${prefix}-amount-hint`].filter(Boolean).join(' ') || undefined,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => change(field, event.currentTarget.value),
  });
  const errorText = (field: keyof SpendFields) => errors[field] && <span className="binding-field-error" id={`${prefix}-${field}-error`}>{errors[field]}</span>;
  const budget = data.treasury.budgets.find(item => item.id === fields.category);
  const payment = validateSpend(fields, data).payment;
  return <>
    <div className="binding-fields">
      <div><label>Título<input {...fieldProps('title')} autoComplete="off" /></label>{errorText('title')}</div>
      <div><label>Categoría presupuestaria<select {...fieldProps('category')}><option value="">Elegí una categoría</option>
        {data.treasury.budgets.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>{errorText('category')}</div>
      <div>
        <label>Destinatario del pago<input {...fieldProps('recipient')} placeholder="0x…" spellCheck={false} autoComplete="off" autoCapitalize="off" /></label>{errorText('recipient')}
        {fields.recipient && errors.recipient === undefined && /^0x[0-9a-fA-F]{40}$/.test(fields.recipient) && <CopyAddress address={fields.recipient} />}
      </div>
      <div><label>Importe ({data.tokenSymbol.toUpperCase()})<input {...fieldProps('amount')} inputMode="decimal" placeholder={data.decimals ? '0.00' : '0'} autoComplete="off" /></label>{errorText('amount')}
        <small id={`${prefix}-amount-hint`}>Hasta {data.decimals} decimales. Usá punto como separador.</small></div>
    </div>
    {budget && <p className="note">Presupuesto restante de {budget.name} al bloque {String(data.block)} · {displaySpend(budget.remaining, data)}.
      {payment && payment.amount > budget.remaining && ' El importe supera el restante actual. Tesorería comprueba el presupuesto al ejecutar el pago.'}</p>}
    {spendSections.map(([field, title]) => <div key={field} className="binding-editor">
      <label htmlFor={`${prefix}-${field}`}>{title}</label>
      <textarea {...fieldProps(field)} rows={3} />
      <div className="binding-field-meta">{errorText(field)}<small>{fields[field].length} caracteres</small></div>
    </div>)}
  </>;
}

function SpendSummary({ review, data, compact = false }: { review: BindingReview; data: Snapshot; compact?: boolean }) {
  const budget = data.treasury.budgets.find(item => item.id === review.payment.category);
  return <div className="binding-panel binding-summary">
    <h4><Coins size={18} aria-hidden="true" />Resumen de la propuesta</h4>
    <dl>
      <div><dt>Tipo</dt><dd><span className="binding-pill">Gasto</span></dd></div>
      <div><dt>Título</dt><dd className="metadata-text">{review.fields.title}</dd></div>
      <div><dt>Categoría</dt><dd>{budget?.name ?? <code>{review.payment.category}</code>}</dd></div>
      <div><dt>Destinatario</dt><dd><code>{review.fields.recipient}</code>{!compact && <CopyAddress address={review.fields.recipient} />}</dd></div>
      <div><dt>Importe</dt><dd><strong>{displaySpend(review.payment.amount, data)}</strong>{!compact && <small>{String(review.payment.amount)} unidades mínimas</small>}</dd></div>
    </dl>
  </div>;
}

function TechnicalReview({ review }: { review: BindingReview }) {
  return <details className="binding-panel binding-technical">
    <summary><CodeXml size={18} aria-hidden="true" />Detalle técnico (bytes y hash)</summary>
    <dl>
      <div><dt>Tamaño</dt><dd>{review.content.bytes.length} bytes UTF-8</dd></div>
      <div><dt>SHA-256</dt><dd><code>{review.content.digest}</code></dd></div>
      <div><dt>CID raw derivado</dt><dd><code>{review.content.cid}</code></dd></div>
      <div><dt>Categoría on-chain</dt><dd><code>{review.payment.category}</code></dd></div>
    </dl>
    <pre aria-label="Markdown exacto">{review.content.markdown}</pre>
  </details>;
}

function BindingResult({ result, data, review, revising, again }: {
  result: NonNullable<ReturnType<typeof openedBinding>>; data: Snapshot; review: BindingReview; revising: boolean; again: () => void;
}) {
  const { revision, hash } = result;
  return <div className="binding-surface binding-result">
    <div className="binding-success-icon" aria-hidden="true"><FileCheck size={64} /><CircleCheck size={30} /></div>
    <h2 tabIndex={-1} data-binding-heading>{revising ? '¡Revisión creada!' : '¡Propuesta creada!'}</h2>
    <p>{revision.state === 1 ? 'La revisión quedó registrada y el consejo puede votar sobre el contenido congelado.' : 'La revisión quedó registrada. Consultá el detalle para seguir su recorrido.'}</p>
    <dl className="binding-result-data">
      <div><dt>ID de propuesta</dt><dd>#{String(revision.proposalId)}</dd></div>
      <div><dt>Tipo</dt><dd>Gasto</dd></div>
      <div><dt>Importe</dt><dd>{displaySpend(revision.payment.amount, data)}</dd></div>
      <div><dt>Estado de la revisión</dt><dd><span className="binding-pill">{bindingStates[revision.state]}</span></dd></div>
    </dl>
    <p className="note">Conservá una copia de los bytes congelados para la revisión del consejo y la publicación posterior.</p>
    <div className="binding-result-tools">
      <button type="button" className="secondary" onClick={() => downloadBinding(review.content)}>Descargar bytes congelados</button>
      <Link href={`/actividad?buscar=${hash}`}>Ver registro de apertura</Link>
    </div>
    <div className="binding-actions">
      <Link className="binding-action primary" href={`/propuestas/${revision.proposalId}`}><Eye size={17} aria-hidden="true" />Ver propuesta</Link>
      <Link className="binding-action" href={wizard} onClick={event => {
        if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) again();
      }}><Plus size={17} aria-hidden="true" />Crear otra propuesta</Link>
      <Link className="binding-action" href={decisions}><ArrowLeft size={17} aria-hidden="true" />Volver a decisiones</Link>
    </div>
  </div>;
}

export function BindingWizard({ data, proposalId = 0n, previousRevision, preselected = false }: {
  data: Snapshot; proposalId?: bigint; previousRevision?: string; preselected?: boolean;
}) {
  const app = useApp();
  const scope = `${data.instance}:${data.lineage}:${app.network}:${app.account?.toLowerCase()}`;
  const key = `${scope}:${proposalId}:${previousRevision ?? ''}`;
  return <Wizard key={key} data={data} proposalId={proposalId} previousRevision={previousRevision} preselected={preselected} draftKey={key} />;
}

function Wizard({ data, proposalId, previousRevision, preselected, draftKey }: {
  data: Snapshot; proposalId: bigint; previousRevision?: string; preselected: boolean; draftKey: string;
}) {
  const app = useApp();
  const stored = app.bindingDrafts[draftKey] ?? emptyBindingDraft;
  const draft = (preselected || proposalId) && !stored.selected ? { ...stored, selected: true } : stored;
  const { step, fields, review, submission } = draft;
  const patch = (values: Partial<BindingDraft>) => app.setBindingDraft(draftKey, { ...draft, ...values });
  const [errors, setErrors] = useState<SpendErrors>({});
  const [accepted, setAccepted] = useState(false);
  const [working, setWorking] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const workingRef = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const prefix = useId();
  const tx = submission?.tx;
  const result = review && submission ? openedBinding(data, proposalId, review, submission) : undefined;
  const missingEvent = !!(tx?.status === 'confirmed' && tx.receiptBlock !== undefined && data.block >= tx.receiptBlock && !app.error && !result);
  const locked = !!tx && !missingEvent && (tx.status === 'confirmed' || tx.status === 'pending' || tx.status === 'signing' || tx.status === 'validating' || !!tx.uncertain);
  const capability = bindingDraft({ ...app, busy: false });
  const latest = data.binding?.revisions.filter(r => r.proposalId === proposalId).at(-1);
  const restriction = !capability.allowed ? capability.reason :
    proposalId && !canReviseBinding(latest) ? 'La propuesta debe existir y su última revisión debe haber terminado.' :
    previousRevision && previousRevision !== String(latest?.id) ? 'La revisión de referencia cambió. Volvé al detalle para preparar una nueva revisión.' :
    !data.treasury.budgets.length ? 'Hace falta una categoría presupuestaria para preparar el gasto.' : '';
  const dirty = !result && (Object.values(fields).some(Boolean) || locked);
  const focusStep = useRef(false);

  useEffect(() => {
    if (focusStep.current || result) {
      root.current?.querySelector<HTMLElement>('[data-binding-heading]')?.focus();
      focusStep.current = false;
    }
  }, [step, result?.revision.id]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => {
    if (!result || !submission?.tx.uncertain) return;
    const resolved: TxState = { ...submission.tx, status: 'confirmed', hash: result.hash, message: `Apertura verificada en ${manifest.networkName}.`, uncertain: false, detail: undefined };
    app.reconcileTx(submission.tx, resolved);
    app.setBindingDraft(draftKey, { ...draft, submission: { ...submission, tx: resolved } });
  }, [app.reconcileTx, app.setBindingDraft, draft, draftKey, result, submission]);

  function go(step: number, values: Partial<BindingDraft> = {}) {
    focusStep.current = true;
    setAccepted(false);
    patch({ ...values, step });
  }

  async function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (workingRef.current || restriction) return;
    const validation = validateSpend(fields, data);
    setErrors(validation.errors);
    if (!validation.payment) {
      requestAnimationFrame(() => root.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    workingRef.current = true;
    setWorking(true);
    try {
      const content = await bindingMarkdown(spendMarkdown(fields));
      if (app.isCurrent(app.identity)) go(2, { review: { content, payment: validation.payment, fields }, error: undefined });
    } catch (error) {
      patch({ error: (error as Error).message });
    } finally {
      workingRef.current = false;
      setWorking(false);
    }
  }

  async function open() {
    if (!accepted || !review || !app.account || restriction || locked || workingRef.current || app.busy || !app.enabled) return;
    workingRef.current = true;
    setAccepted(false);
    const attempt = { author: app.account, sinceBlock: data.block };
    let observed = false;
    patch({ submission: { ...attempt, tx: { status: 'validating', message: 'Validando la apertura…' } }, error: undefined });
    try {
      await app.send('ClubBindingProposals', 'openCouncil', [proposalId, review.content.digest, review.payment], bindingOpenTask, next => {
        observed = true;
        patch({ submission: { ...attempt, tx: next }, error: undefined });
      });
      if (!observed) patch({ submission: undefined, error: 'La solicitud quedó sin enviar. Revisá la conexión y volvé a confirmar.' });
    } finally {
      workingRef.current = false;
    }
  }

  async function recover() {
    if (!submission || rechecking) return;
    setRechecking(true);
    try {
      if (tx?.hash && tx.status !== 'confirmed') {
        await validateDeployment();
        const receipt = await client.getTransactionReceipt({ hash: tx.hash });
        const block = await client.getBlock({ blockNumber: receipt.blockNumber });
        if (same(block.hash, receipt.blockHash) && app.isCurrent(app.identity)) {
          const success = receipt.status === 'success';
          const resolved: TxState = { ...tx, status: success ? 'confirmed' : 'reverted', hash: receipt.transactionHash,
            receiptBlock: receipt.blockNumber, uncertain: false, detail: undefined,
            message: success ? 'Transacción confirmada.' : `Transacción revertida en ${manifest.networkName}.` };
          app.reconcileTx(tx, resolved);
          patch({ submission: { ...submission, tx: resolved } });
        }
      }
    } catch {
      // A missing receipt or failed read leaves the original request unresolved.
    } finally {
      await app.refresh(true);
      setRechecking(false);
    }
  }

  return <div className="binding-wizard" ref={root}>
    {!result && <Link className="proposal-back" href={proposalId ? `/propuestas/${proposalId}` : decisions}><ArrowLeft size={17} aria-hidden="true" />{proposalId ? 'Volver a la propuesta' : 'Volver a decisiones'}</Link>}
    {result && review ? <BindingResult result={result} data={data} review={review} revising={!!proposalId} again={() => {
      if (!proposalId) app.setBindingDraft(draftKey, emptyBindingDraft);
      focusStep.current = true;
    }} /> : <div className="binding-surface">
      <header className="binding-heading"><h2>{proposalId ? `Nueva revisión de la propuesta #${proposalId}` : 'Nueva propuesta vinculante'}</h2>
        <p>Prepará una solicitud de gasto para que el consejo la evalúe.</p></header>
      <Progress step={step} />
      {restriction && <p className="notice" role="status">{restriction}</p>}
      {step === 0 && <>
        <h3 tabIndex={-1} data-binding-heading>¿Qué tipo de propuesta querés crear?</h3>
        <fieldset className="binding-types" disabled={!!restriction}>
          <legend className="route-title-hidden">Tipo de propuesta</legend>
          {!restriction && <label className="binding-type">
            <span className="binding-type-icon"><Coins size={24} aria-hidden="true" /></span>
            <span><strong>Gasto</strong><small>Solicitá la aprobación de un pago concreto de Tesorería.</small></span>
            <input type="radio" name="tipo-vinculante" checked={draft.selected} onChange={() => patch({ selected: true })} />
          </label>}
        </fieldset>
        <div className="binding-actions"><button type="button" disabled={!draft.selected || !!restriction} onClick={() => go(1)}>Siguiente <ArrowRight size={17} aria-hidden="true" /></button></div>
      </>}
      {step === 1 && <form className="binding-form" aria-label="Configurar propuesta de gasto" noValidate onSubmit={prepare}>
        <h3 tabIndex={-1} data-binding-heading>Configurá la propuesta de gasto</h3>
        <p>Indicá el pago y explicá el motivo. Usá contenido publicable, sin datos personales, sensibles ni de menores.</p>
        <fieldset disabled={working}>
          <SpendForm data={data} fields={fields} errors={errors} prefix={prefix} change={(field, value) => {
            setErrors(existing => ({ ...existing, [field]: undefined }));
            patch({ fields: { ...fields, [field]: value }, review: undefined, submission: undefined, error: undefined });
          }} />
        </fieldset>
        {draft.error && <p className="error" role="alert">{draft.error}</p>}
        <div className="binding-actions">
          <button type="button" className="secondary" disabled={working} onClick={() => go(0)}><ArrowLeft size={17} aria-hidden="true" />Anterior</button>
          <button type="submit" disabled={working || !!restriction}>{working ? 'Preparando revisión…' : 'Siguiente'} <ArrowRight size={17} aria-hidden="true" /></button>
        </div>
      </form>}
      {step === 2 && review && <div role="region" aria-label="Revisión del borrador">
        <h3 tabIndex={-1} data-binding-heading>Revisión de la propuesta</h3>
        <p>Verificá el pago y el contenido que quedará congelado al abrir la revisión.</p>
        <div className="binding-review-grid">
          <div><SpendSummary data={data} review={review} /><TechnicalReview review={review} /></div>
          <div className="binding-content-cards">{spendSections.map(([field, title], index) => {
            const Icon = sectionIcons[index];
            return <div className="binding-panel" key={field}><h4><Icon size={18} aria-hidden="true" />{title}</h4><p className="metadata-text">{review.fields[field]}</p></div>;
          })}</div>
        </div>
        <div className="binding-actions">
          <button type="button" className="secondary" onClick={() => go(1)}><ArrowLeft size={17} aria-hidden="true" />Anterior</button>
          <button type="button" className="secondary" onClick={() => downloadBinding(review.content)}>Descargar bytes revisados</button>
          <button type="button" className="secondary" onClick={() => go(1)}><Pencil size={16} aria-hidden="true" />Editar</button>
          <button type="button" disabled={!!restriction} onClick={() => go(3)}>Siguiente <ArrowRight size={17} aria-hidden="true" /></button>
        </div>
      </div>}
      {step === 3 && review && <>
        <h3 tabIndex={-1} data-binding-heading>Confirmar y abrir propuesta</h3>
        <p>Revisá qué ocurre cuando la propuesta pasa al consejo.</p>
        <div className="binding-confirm-grid">
          <div className="binding-panel binding-consequences">
            <h4><LockKeyhole size={19} aria-hidden="true" />¿Qué va a pasar al confirmar?</h4>
            <ul>{[
              'El contenido quedará congelado. Cualquier cambio requerirá una nueva revisión.',
              `El hash y los datos del pago quedarán registrados en ${manifest.networkName}.`,
              'Se abrirá la votación del consejo. Si el consejo aprueba, podrá publicarse el documento y abrirse la votación de socios.',
              'El pago requerirá la aprobación de los socios y una ejecución posterior.',
            ].map(text => <li key={text}><Check size={17} aria-hidden="true" />{text}</li>)}</ul>
          </div>
          <SpendSummary data={data} review={review} compact />
        </div>
        <label className="binding-accept"><input type="checkbox" checked={accepted} disabled={locked} onChange={event => setAccepted(event.currentTarget.checked)} />
          Confirmo que revisé la información y quiero abrir esta propuesta.</label>
        {tx && !missingEvent && <div className={tx.uncertain || tx.status === 'rejected' || tx.status === 'reverted' || tx.status === 'error' ? 'error' : 'notice'}
          role={tx.uncertain || tx.status === 'rejected' || tx.status === 'reverted' || tx.status === 'error' ? 'alert' : 'status'}>
          {tx.status === 'confirmed' ? 'Transacción confirmada. Verificando la revisión registrada…' : tx.message}
          {tx.hash && <div>Hash <code>{tx.hash}</code></div>}
          {tx.uncertain && <div>El envío puede haberse registrado. La apertura queda bloqueada hasta verificar el resultado.</div>}
          {(tx.uncertain || tx.status === 'confirmed') && <button type="button" className="secondary" disabled={rechecking || app.busy} onClick={() => void recover()}>
            {rechecking ? 'Consultando…' : 'Verificar resultado'}
          </button>}
        </div>}
        {missingEvent && <p className="error" role="alert">La transacción confirmada no registró esta apertura. Revisá los datos antes de volver a intentarlo.</p>}
        {draft.error && <p className="error" role="alert">{draft.error}</p>}
        <div className="binding-actions">
          <button type="button" className="secondary" disabled={locked || app.busy} onClick={() => go(2)}><ArrowLeft size={17} aria-hidden="true" />Anterior</button>
          <button type="button" disabled={!accepted || !!restriction || locked || app.busy || rechecking || !app.enabled} onClick={() => void open()}>
            <SendIcon size={17} aria-hidden="true" />{bindingOpenTask}
          </button>
        </div>
      </>}
    </div>}
  </div>;
}

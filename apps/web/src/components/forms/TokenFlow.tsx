import { toast } from 'sonner';
import { useId, useState } from 'react';
import { useApp } from '../../app/AppProvider';
import { amount, format } from '../../lib/amounts';
import { contracts, loadSnapshot, read } from '../../lib/chain';
import { contribute, deposit, membershipFee } from '../../lib/capabilities';
import { PlatformInput } from './PlatformInput';

// The provider owns drafts so routing never restarts a task or a transaction.
export function TokenFlow({ projectId, monthly = false, depositDialog = false }: { projectId?: bigint; monthly?: boolean; depositDialog?: boolean }) {
  const app = useApp();
  const id = monthly ? 'membership-fee' : projectId === undefined ? 'deposit' : `contribute-${projectId}`;
  const draft = app.flows[id] ?? { amount: monthly && app.data?.monthly ? format(app.data.monthly.fee, app.data.decimals) : '' };
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const fieldId = useId();
  const checkToast = `deposit-check-${fieldId}`;
  const isDeposit = projectId === undefined;
  const unit = app.data!.tokenSymbol;
  const target = isDeposit ? 'ClubTreasury' : 'CommunityProjects';
  const title = monthly ? 'Pagar cuota mensual' : isDeposit ? 'Depositar tokens' : `Aportar a campaña ${projectId}`;
  const action = monthly ? 'Pagar cuota mensual' : isDeposit ? 'Depositar' : 'Aportar';
  const authorize = monthly ? 'Autorizar cuota' : isDeposit ? 'Autorizar depósito' : 'Autorizar aporte';
  const fieldLabel = monthly ? 'Importe de la cuota mensual' : isDeposit ? 'Importe del depósito' : `Importe para campaña ${projectId}`;
  const project = app.data?.projects.find(p => p.id === projectId);
  const capability = monthly ? membershipFee(app) : isDeposit ? deposit(app) : contribute(app, project);
  const disabled = !capability.allowed || working;
  const fmt = (v: bigint) => format(v, app.data!.decimals);
  async function inspect() {
    if (!app.account || !app.isCurrent(app.identity)) throw Error('La cuenta o red cambió. Revisá nuevamente.');
    const data = await loadSnapshot(app.account);
    const value = monthly ? data.monthly!.fee : amount(draft.amount, data.decimals);
    const current = { ...app, data, busy: false };
    const p = data.projects.find(p => p.id === projectId);
    const check = monthly ? membershipFee(current) : isDeposit ? deposit(current) : contribute(current, p);
    if (!check.allowed) throw Error(check.reason);
    if (!isDeposit && (!p || value > p.goal - p.raised)) throw Error('El aporte supera lo faltante para la meta exacta.');
    if (value > data.walletBalance) throw Error('Saldo insuficiente para este importe.');
    const allowance = await read<bigint>('MockToken', 'allowance', [app.account, contracts[target].address], data.block);
    if (!app.isCurrent(app.identity)) throw Error('La cuenta, red o instancia cambió. Revisá nuevamente.');
    return { data, value, allowance, review: { block: data.block, balance: data.walletBalance, remaining: p ? p.goal - p.raised : undefined, expiresAt: monthly ? data.monthly!.end : undefined } };
  }
  async function step(kind: 'review' | 'approve' | 'transfer') {
    if (disabled) return;
    setWorking(true); setError('');
    if (depositDialog) toast.loading('Verificando depósito…', { id: checkToast });
    try {
      const check = await inspect();
      if (depositDialog) toast.dismiss(checkToast);
      app.setFlow(id, { ...draft, reviewed: true, allowance: check.allowance, review: check.review, done: false });
      if (kind === 'review') return;
      if (!draft.reviewed && !depositDialog) throw Error('Revisá el importe antes de firmar.');
      if (monthly && draft.review?.expiresAt !== check.data.monthly!.end) throw Error('Cambió el mes: revisá nuevamente la cuota antes de firmar.');
      if (kind === 'approve') {
        if (check.allowance >= check.value) return;
        const success = await app.send('MockToken', 'approve', [contracts[target].address, check.value], `${title} · autorización exacta de ${fmt(check.value)} ${unit}`);
        if (!success) return;
        const next = await inspect();
        app.setFlow(id, { ...draft, reviewed: true, allowance: next.allowance, review: next.review });
      } else {
        if (check.allowance < check.value) throw Error('La autorización actual no alcanza. Autorizá el importe exacto y volvé a confirmar.');
        const success = await app.send(monthly ? 'ClubRegistry' : target, monthly ? 'payMonthlyFee' : isDeposit ? 'deposit' : 'contribute', monthly ? [] : isDeposit ? [check.value] : [projectId, check.value], `${title} · ${fmt(check.value)} ${unit}`);
        if (success) {
          // send refreshes the common snapshot after every receipt. Read allowance
          // again even on a completed contribution (which may now be funded).
          const allowance = await read<bigint>('MockToken', 'allowance', [app.account, contracts[target].address]);
          app.setFlow(id, { ...draft, reviewed: false, allowance, done: true });
        }
      }
    } catch (e) {
      if (app.isCurrent(app.identity)) {
        const message = e instanceof Error ? e.message : String(e);
        setError(message);
        if (depositDialog) toast.error(message, { id: checkToast });
      } else if (depositDialog) {
        toast.dismiss(checkToast);
      }
    } finally {
      setWorking(false);
    }
  }
  const balance = app.data?.walletBalance;
  function editAmount(value: string) {
    app.setFlow(id, { amount: value });
    setError('');
  }

  const sufficient = draft.reviewed && draft.allowance !== undefined && draft.allowance >= amount(draft.amount, app.data!.decimals);
  return <form aria-label={title} onSubmit={e => { e.preventDefault(); void step(depositDialog ? (sufficient ? 'transfer' : 'approve') : 'review'); }}>
    {!depositDialog && <><h3>{title}</h3><p>{capability.reason}</p></>}<fieldset disabled={disabled}>
      {depositDialog && <ol className="deposit-steps" aria-label="Pasos del depósito">
        <li aria-current={!sufficient ? 'step' : undefined}>
          <span aria-hidden="true">{sufficient ? '✓' : '1'}</span>
          {sufficient ? 'Autorizado' : 'Autorizar'}
        </li>
        <li aria-current={sufficient ? 'step' : undefined}><span aria-hidden="true">2</span> Depositar</li>
      </ol>}
      <label htmlFor={fieldId}>{fieldLabel}</label>
      {depositDialog && balance !== undefined && <p id={`${fieldId}-balance`} className="note deposit-balance">
        Saldo disponible: <strong>{fmt(balance)} {unit}</strong>
      </p>}
      <PlatformInput readOnly={monthly} id={fieldId} inputMode="decimal" autoComplete="off" value={draft.amount} aria-invalid={!!error}
        aria-describedby={depositDialog ? (balance !== undefined ? `${fieldId}-balance` : undefined) : `${fieldId}-error`}
        onChange={e => editAmount(e.target.value)}
        endAction={depositDialog && balance !== undefined && <button type="button" className="secondary" aria-label="MAX: usar saldo disponible" disabled={balance === 0n} onClick={() => editAmount(fmt(balance))}>MAX</button>} />
      {depositDialog ? <button type="submit" className="deposit-submit">{sufficient ? action : authorize}</button> : <>
        <p>{monthly ? `Importe fijo en ${unit} para el mes indicado.` : `Unidad: ${unit}. Usá punto decimal, sin separadores de miles.`}</p><button type="submit">Revisar {monthly ? 'cuota' : isDeposit ? 'depósito' : 'aporte'}</button>
        {working && <p role="status">Validando saldo, condiciones y autorización al mismo bloque…</p>}
        {draft.reviewed && <div className="flow-review" role="status">
          <p>Revisión al bloque {String(draft.review?.block)}. Las condiciones se vuelven a validar antes de cada firma.</p><h4>{sufficient ? 'Paso actual: confirmar transferencia' : 'Paso actual: autorizar tokens'}</h4>
          <p>Importe: {draft.amount} {unit} · saldo revisado: {fmt(draft.review?.balance ?? 0n)} {unit}.</p>
          <p>Autorización actual: {fmt(draft.allowance ?? 0n)} {unit}. Quedan {sufficient ? '1 confirmación' : '2 confirmaciones'} de wallet: {sufficient ? action.toLowerCase() : 'autorizar y luego confirmar la transferencia'}.</p>
          <p>Token: <code>{contracts.MockToken.address}</code></p><p>Cuenta: <code>{app.account}</code></p><p>Contrato autorizado: <code>{contracts[target].address}</code></p>
          <p>Autorizar permite recibir este importe exacto; no mueve fondos. Cada paso requiere tu acción explícita.</p>
          {project && <p>Faltante revisado: {fmt(draft.review?.remaining ?? 0n)} {unit}. Beneficiario fijo: <code>{project.beneficiary}</code></p>}
        </div>}
        {draft.reviewed && !sufficient && <button type="button" onClick={() => void step('approve')}>{authorize}</button>}
        <button type="button" disabled={!draft.reviewed || !sufficient || disabled} onClick={() => void step('transfer')}>{action}</button>
      </>}
    </fieldset>
    {!depositDialog && draft.done && <p role="status">{monthly ? 'Cuota confirmada' : isDeposit ? 'Depósito confirmado' : 'Aporte confirmado'}. {draft.amount} {unit}. No se enviará otra operación automáticamente.</p>}
    {!depositDialog && <p id={`${fieldId}-error`} role={error ? 'alert' : undefined}>{error}</p>}
  </form>;
}

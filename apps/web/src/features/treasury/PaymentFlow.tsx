import { useId, useState } from 'react';
import { useApp } from '../../app/AppProvider';
import { amount, address, date, format } from '../../lib/amounts';
import { categoryLabel, loadSnapshot, same, type Snapshot } from '../../lib/chain';
import { pay } from '../../lib/capabilities';

export function PaymentFlow() {
  const app = useApp();
  const draft = app.flows.payment ?? { amount: '', recipient: '', category: '' };
  const available = app.data!.delegations.filter(d => same(d.address, app.account) && d.active);
  const category = draft.category || available[0]?.category || '';
  const delegation = available.find(d => d.category === category);
  const budget = app.data!.treasury.budgets.find(b => b.id === category);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [working, setWorking] = useState(false);
  const id = useId();
  const disabled = !delegation || !pay(app, delegation).allowed || working;
  const { tokenSymbol } = app.data!;
  const fmt = (v: bigint) => format(v, app.data!.decimals);
  const edit = (key: string, value: string) => { app.setFlow('payment', { ...draft, category, [key]: value, reviewed: false, done: false }); setErrors({}); };
  function validate(data: Snapshot) {
    const issues: Record<string, string> = {};
    let recipient; let value;
    try { recipient = address(draft.recipient ?? ''); } catch { issues.recipient = 'Ingresá una dirección completa válida y distinta de cero.'; }
    try { value = amount(draft.amount, data.decimals); } catch (e) { issues.amount = (e as Error).message; }
    const d = data.delegations.find(d => same(d.address, app.account) && d.category === category);
    const b = data.treasury.budgets.find(b => b.id === category);
    const capability = pay({ ...app, data, busy: false }, d);
    if (!d || !capability.allowed) issues.category = capability.allowed ? 'Categoría sin permiso vigente.' : capability.reason;
    if (value && d && value > d.limit) issues.amount = 'Límite por pago insuficiente (LimitExceeded).';
    if (value && (!b || value > b.remaining)) issues.amount = 'Presupuesto restante insuficiente.';
    setErrors(issues);
    if (Object.keys(issues).length || !recipient || !value) return;
    return { recipient, value, review: { block: data.block, remaining: b!.remaining, limit: d!.limit, expiresAt: d!.expiresAt } };
  }
  async function step(execute: boolean) {
    if (disabled) return;
    if (!validate(app.data!)) return;
    setWorking(true);
    try {
      const data = await loadSnapshot(app.account);
      if (!app.isCurrent(app.identity)) return;
      const checked = validate(data);
      if (!checked) { app.setFlow('payment', { ...draft, reviewed: false }); return; }
      if (!execute) { app.setFlow('payment', { ...draft, category, reviewed: true, review: checked.review }); return; }
      if (!draft.reviewed) return;
      const success = await app.send('ClubTreasury', 'pay', [category, checked.recipient, checked.value], `Pago · ${categoryLabel(category)} · ${fmt(checked.value)} ${tokenSymbol} a ${checked.recipient}`);
      if (success) app.setFlow('payment', { ...draft, category, reviewed: false, done: true });
    } catch (e) { if (app.isCurrent(app.identity)) setErrors({ general: String(e) }); }
    finally { setWorking(false); }
  }
  return <form aria-label="Pagar desde presupuesto" onSubmit={e => { e.preventDefault(); void step(false); }}><h3>Pagar desde presupuesto</h3>
    <fieldset disabled={!pay(app).allowed || working}>
      <label>Categoría del pago<select aria-invalid={!!errors.category} aria-describedby={`${id}-category`} value={category} onChange={e => edit('category', e.target.value)}>{!delegation && <option value={category}>Categoría sin permiso vigente</option>}{available.map(d => <option key={d.category} value={d.category}>{categoryLabel(d.category)}</option>)}</select></label>
      <p id={`${id}-category`} role={errors.category ? 'alert' : undefined}>{errors.category}</p>
      {delegation && <><dl className="treasury-breakdown payment-breakdown">
        <div><dt>Presupuesto restante</dt><dd>{fmt(budget?.remaining ?? 0n)} {tokenSymbol}</dd></div>
        <div><dt>Límite por pago</dt><dd>{fmt(delegation.limit)} {tokenSymbol}</dd></div>
      </dl><p>Permiso vigente hasta {date(delegation.expiresAt)}.</p></>}
      <label>Destinatario del pago<input autoComplete="off" value={draft.recipient ?? ''} aria-invalid={!!errors.recipient} aria-describedby={`${id}-recipient`} onChange={e => edit('recipient', e.target.value)} /></label>
      <p id={`${id}-recipient`} role={errors.recipient ? 'alert' : undefined}>{errors.recipient}</p>
      <label>Importe del pago<input inputMode="decimal" autoComplete="off" value={draft.amount} aria-invalid={!!errors.amount} aria-describedby={`${id}-amount`} onChange={e => edit('amount', e.target.value)} /></label>
      <p id={`${id}-amount`} role={errors.amount ? 'alert' : undefined}>{errors.amount}</p><p>Unidad: {tokenSymbol}.</p>
      <button type="submit" disabled={disabled}>Revisar pago</button>
      {working && <p role="status">Validando permiso y presupuesto…</p>}
      {draft.reviewed && <div className="flow-review" role="status"><p>Revisión al bloque {String(draft.review?.block)}: restante {fmt(draft.review?.remaining ?? 0n)} {tokenSymbol}, límite {fmt(draft.review?.limit ?? 0n)} {tokenSymbol}, vence {date(draft.review?.expiresAt ?? 0n)}.</p><h4>Revisión del pago · 1 confirmación de wallet</h4><p>{categoryLabel(category)} · {draft.amount} {tokenSymbol} a <code>{draft.recipient}</code></p><p>El pago reduce el presupuesto de esta categoría y los fondos contabilizados del club. La simulación y el contrato revalidan saldo, permiso y vencimiento antes de ejecutarlo.</p></div>}
      <button type="button" disabled={disabled || !draft.reviewed} onClick={() => void step(true)}>Ejecutar pago</button>
    </fieldset>{errors.general && <p role="alert">{errors.general}</p>}{draft.done && <p role="status">Pago confirmado · {draft.amount} {tokenSymbol} a <code>{draft.recipient}</code>.</p>}
  </form>;
}

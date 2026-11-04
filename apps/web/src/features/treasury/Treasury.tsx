import { useCallback, useId, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, Plus, Wallet } from 'lucide-react';
import { Link } from '../../app/router';
import { TokenFlow } from '../../components/forms/TokenFlow';
import { PaymentFlow } from './PaymentFlow';
import { useApp } from '../../app/AppProvider';
import { deposit, pay, propose } from '../../lib/capabilities';
import { FundsSummary } from '../../components/summary/FundsSummary';
import type { Address } from 'viem';
import { same, categoryLabel, label, type Snapshot } from '../../lib/chain';
import { date, format } from '../../lib/amounts';
import { type Actions } from '../../lib/ui';

export function Treasury({ data, account, setDepositStatusTarget }: Actions & { data: Snapshot; account?: Address; setDepositStatusTarget: (target: HTMLDivElement | null) => void }) {
  const context = useApp();
  const [payment, setPayment] = useState<{ category?: string }>();
  const depositDialog = useRef<HTMLDialogElement>(null);
  const statusSlot = useRef<HTMLDivElement | null>(null);
  const attachStatusSlot = useCallback((node: HTMLDivElement | null) => {
    statusSlot.current = node;
    if (!node) setDepositStatusTarget(null);
  }, [setDepositStatusTarget]);
  const depositTrigger = useRef<HTMLButtonElement>(null);
  const depositDialogId = useId();
  const depositTitleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const depositCapability = deposit(context);
  const payCapability = pay(context);
  const proposalCapability = propose(context);
  const t = data.treasury;
  const fmt = (v: bigint) => format(v, data.decimals);
  const available = data.delegations.filter(d => same(d.address, account) && d.active && d.expiresAt > data.timestamp);
  const recordedCategories = new Set(data.events
    .filter(e => e.eventName === 'DelegateGranted' && same(e.args.spender as Address, account))
    .map(e => e.args.category));
  const permissions = data.delegations.filter(d => d.limit > 0n || !same(d.address, account) || recordedCategories.has(d.category));

  function openDeposit() {
    const dialog = depositDialog.current;
    if (!dialog) return;
    dialog.showModal();
    setDepositStatusTarget(statusSlot.current);
    dialog.querySelector('input')?.focus();
  }

  function closeTask() {
    setPayment(undefined);
    trigger.current?.focus();
  }

  function openPayment(button: HTMLButtonElement, category?: string) {
    if (payment && trigger.current === button) {
      closeTask();
      return;
    }
    if (category && category !== context.flows.payment?.category) {
      context.setFlow('payment', {
        ...context.flows.payment,
        amount: context.flows.payment?.amount ?? '',
        category,
        reviewed: false,
        done: false,
      });
    }
    trigger.current = button;
    setPayment({ category });
    requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>(':scope > div:not([hidden]) :is(select, input):not(:disabled)')?.focus());
  }

  return <section id="tesoreria" className="treasury">
    <div className="section-head">
      <div><p className="eyebrow">Fondos del club</p><h2>Tesorería</h2></div>
      <div className="treasury-badges"><span className="badge">Entorno de prueba</span><span className={t.paused ? 'badge treasury-paused' : 'badge treasury-ready'}>{t.paused ? 'En pausa' : 'Operativa'}</span></div>
    </div>
    <div className="treasury-actions" aria-label="Acciones de Tesorería" role="group">
      {!account && <button type="button" onClick={context.connect} disabled={context.busy}><Wallet size={17} aria-hidden="true" /> Conectar cuenta</button>}
      {proposalCapability.allowed && <>
        <Link className="treasury-link" href="/consejo?accion=proposeAllocateBudget"><Plus size={17} aria-hidden="true" /> Proponer presupuesto</Link>
        <Link className="treasury-link secondary" href="/consejo?accion=proposeGrantDelegate">Proponer permiso de gasto <ArrowRight size={16} aria-hidden="true" /></Link>
      </>}
      {(payCapability.allowed || payment) && <button type="button" aria-expanded={!!payment && !payment.category} aria-controls={panelId} onClick={e => openPayment(e.currentTarget)}>Preparar pago</button>}
      {account && <button type="button" className={proposalCapability.allowed || payCapability.allowed ? 'secondary' : undefined} ref={depositTrigger} disabled={!depositCapability.allowed} aria-haspopup="dialog" aria-controls={depositDialogId} onClick={openDeposit}><Plus size={17} aria-hidden="true" /> Depositar tokens</button>}
    </div>
    {account && !depositCapability.allowed && <p className="notice">{depositCapability.reason}</p>}
    <dialog ref={depositDialog} id={depositDialogId} className="deposit-dialog" aria-labelledby={depositTitleId} onClose={() => { setDepositStatusTarget(null); depositTrigger.current?.focus(); }}>
      <div className="information-heading">
        <h3 id={depositTitleId}>Depositar tokens</h3>
        <button type="button" className="secondary" onClick={() => depositDialog.current?.close()}>Cerrar</button>
      </div>
      <TokenFlow key={context.identity} depositDialog />
      <div ref={attachStatusSlot} />
    </dialog>
    <div ref={panel} id={panelId} hidden={!payment} className="treasury-task" onKeyDown={e => {
      if (e.key === 'Escape') { e.stopPropagation(); closeTask(); }
    }}>
      {payment && <button type="button" className="secondary treasury-close" onClick={closeTask}>Cerrar formulario</button>}
      <div>
        {payment && !payCapability.allowed && <p className="notice" role="status">{payCapability.reason}</p>}
        <PaymentFlow key={context.identity} />
      </div>
    </div>
    <div className="card treasury-funds"><FundsSummary data={data} treasury /></div>
    <div className="treasury-grid">
      <article className="card treasury-permissions">
        <h3>Tu permiso de gasto</h3>
        {!account ? <p>Conectá tu cuenta para consultar tus permisos.</p> : !payCapability.allowed ? <p>{payCapability.reason}</p> : <p><span className="badge treasury-ready">Vigente</span></p>}
        {available.map(d => <div className="budget" key={d.category}><span>{categoryLabel(d.category)}<small>Vence {date(d.expiresAt)}</small></span><strong>{fmt(d.limit)} {data.tokenSymbol}<small>Límite por pago</small></strong></div>)}
      </article>
      <article className="card treasury-budgets">
        <h3>Presupuestos compartidos</h3>
        {t.budgets.length === 0 && <p>No hay presupuestos registrados.</p>}
        {t.budgets.map(c => {
          const canPay = payCapability.allowed && c.remaining > 0n && available.some(d => d.category === c.id);
          return <div className="budget" key={c.id}>
            <span>{c.name}</span>
            <div><strong data-testid={`budget-${c.name}`}>{fmt(c.remaining)} {data.tokenSymbol}</strong><small>Restantes</small></div>
            {canPay && <button type="button" className="secondary" aria-label={`Preparar pago para ${c.name}`} aria-expanded={payment?.category === c.id} aria-controls={panelId} onClick={e => openPayment(e.currentTarget, c.id)}>Preparar pago</button>}
          </div>;
        })}
      </article>
    </div>
    <details className="treasury-disclosure">
      <summary>Ver historial de permisos <ChevronDown size={18} aria-hidden="true" /></summary>
      {permissions.length === 0 ? <p>No hay delegaciones registradas.</p> : <div className="table-wrap">
        <table>
          <caption>Estado actual de permisos registrados</caption>
          <thead><tr><th>Cuenta</th><th>Categoría</th><th>Límite por pago</th><th>Vence</th><th>Vigencia on-chain</th></tr></thead>
          <tbody>{permissions.map(d => <tr key={`${d.address}:${d.category}`}>
            <td data-label="Cuenta">{label(d.address)}<br /><code>{d.address}</code></td>
            <td data-label="Categoría">{categoryLabel(d.category)}</td>
            <td data-label="Límite por pago">{d.limit > 0n ? `${fmt(d.limit)} ${data.tokenSymbol}` : '—'}</td>
            <td data-label="Vence">{d.expiresAt > 0n ? date(d.expiresAt) : '—'}</td>
            <td data-label="Vigencia on-chain">{d.active ? 'Vigente' : 'Sin permiso vigente'}</td>
          </tr>)}</tbody>
        </table>
      </div>}
      <p><Link href="/actividad?modulo=ClubTreasury">Consultar eventos de Tesorería en Actividad</Link></p>
    </details>
  </section>;
}

import { TaskPanel } from '../../components/forms/TaskPanel';
import { Link } from '../../app/router';
import { TokenFlow } from '../../components/forms/TokenFlow';
import { PaymentFlow } from './PaymentFlow';
import { useApp } from '../../app/AppProvider';
import { deposit, pay } from '../../lib/capabilities';
import { FundsSummary } from '../../components/summary/FundsSummary';
import type { Address } from 'viem';
import { same, categoryLabel, label, type Snapshot } from '../../lib/chain';
import { date, format } from '../../lib/amounts';
import { type Actions } from '../../lib/ui';
export function Treasury({ data, account }: Actions & { data: Snapshot; account?: Address }) {
  const context = useApp();
  const depositCapability = deposit(context);
  const payCapability = pay(context);
  const t = data.treasury;
  const fmt = (v: bigint) => format(v, data.decimals);
  const available = data.delegations.filter(d => same(d.address, account) && d.active);
  
  return <section id="tesoreria"><p><Link href="/consejo?accion=proposeAllocateBudget">Proponer presupuesto</Link>{' · '}<Link href="/consejo?accion=proposeGrantDelegate">Proponer permiso</Link></p><div className="section-head"><div><p className="eyebrow">Fondos del club</p><h2>Tesorería</h2></div><span className="badge">{t.paused ? 'En pausa' : 'Operativa'}</span></div>
    <FundsSummary data={data} />
    <div className="metrics">
      <article><span>Saldo libre · F = A − R</span><strong data-testid="free">{fmt(t.free)}</strong><small>Disponible para asignar por consejo</small></article>
      <article><span>Presupuesto restante · R</span><strong data-testid="reserved">{fmt(t.reserved)}</strong><small>Ya incluido en fondos contabilizados</small></article>
    </div>
    <p className="note">Todos los importes son tokens mock. Los fondos de campañas tienen custodia separada y se muestran en su panel.</p>
    <div className="grid"><article className="card"><h3>Presupuestos compartidos</h3>{t.budgets.map(c => <div className="budget" key={c.id}><span>{c.name}</span><strong data-testid={`budget-${c.name}`}>{fmt(c.remaining)} mock</strong></div>)}<p>El límite por pago no es un cupo mensual ni un presupuesto individual.</p></article>
      <article className="card"><h3>Tu autoridad disponible</h3><p>{!account ? 'Lectura pública. Conectá una wallet para operar.' : available.length ? 'Delegaciones vigentes consultadas on-chain:' : 'Cuenta sin permiso de gasto vigente.'}</p>
        {available.map(d => <p key={d.category}>{categoryLabel(d.category)} · hasta {fmt(d.limit)} mock por pago · vence {date(d.expiresAt)}</p>)}
        <p>Ser socio, tesorero o consejero no concede permiso de gasto. El contrato autoriza cada operación.</p>
      </article></div>
    <p>{depositCapability.reason}</p><TaskPanel title="Depositar o autorizar tokens mock"><TokenFlow key={context.identity} /></TaskPanel>
    <p>{payCapability.reason}</p><TaskPanel title="Preparar pago desde presupuesto"><PaymentFlow key={context.identity} /></TaskPanel>
    <details><summary>Delegaciones e historial de permisos</summary><div className="table-wrap"><table><caption>Permisos por cuenta y categoría</caption><thead><tr><th>Cuenta</th><th>Categoría</th><th>Límite por pago</th><th>Vence</th><th>Vigencia on-chain</th></tr></thead><tbody>{data.delegations.filter(d => d.limit > 0n || !same(d.address, account)).map(d => <tr key={`${d.address}${d.category}`}><td data-label="Cuenta">{label(d.address)}<br /><code>{d.address}</code></td><td data-label="Categoría">{categoryLabel(d.category)}</td><td data-label="Límite por pago">{fmt(d.limit)}</td><td data-label="Vence">{date(d.expiresAt)}</td><td data-label="Vigencia on-chain">{d.active ? 'Vigente' : 'Sin permiso vigente'}</td></tr>)}</tbody></table>{data.delegations.length === 0 && <p>No hay delegaciones registradas.</p>}</div></details>
  </section>;
}

import { ChevronDown } from 'lucide-react';
import { Link } from '../../app/router';
import type { Snapshot } from '../../lib/chain';
import { format } from '../../lib/amounts';
export function FundsSummary({ data, treasury = false }: { data: Snapshot; treasury?: boolean }) {
  const t = data.treasury;
  const fmt = (v: bigint) => format(v, data.decimals);
  // Integer arithmetic keeps tiny/large token amounts exact; percentage is only visual.
  const share = t.accounted > 0n ? Number(t.free * 10000n / t.accounted) / 100 : 0;
  return <div className="funds-summary">
    <p className="funds-total">Fondos contabilizados <strong data-testid="accounted">{fmt(t.accounted)} {data.tokenSymbol}</strong></p>
    {t.accounted > 0n && <div className="funds-bar" aria-hidden="true"><span style={{ width: `${share}%` }} /></div>}
    {treasury ? <dl className="treasury-breakdown">
      <div><dt>Sin asignar</dt><dd><span data-testid="free">{fmt(t.free)}</span> mock</dd><dd className="note">Disponible para asignación por el Consejo</dd></div>
      <div><dt>Restante en presupuestos</dt><dd><span data-testid="reserved">{fmt(t.reserved)}</span> mock</dd></div>
    </dl> : <p data-testid="funds-equation">{fmt(t.accounted)} contabilizados = {fmt(t.free)} libres + {fmt(t.reserved)} de presupuesto restante ({data.tokenSymbol}).</p>}
    {t.accounted === 0n && <p>Sin fondos contabilizados; no hay base para calcular porcentajes.</p>}
    {treasury && <p className="note">Los fondos de <Link href="/campanas">Campañas</Link> tienen custodia separada.</p>}
    {treasury && t.surplus > 0n && <p className="notice">Excedente en custodia pendiente de reconocimiento: {fmt(t.surplus)} {data.tokenSymbol}.</p>}
    <details className={treasury ? 'treasury-disclosure' : undefined}><summary>{treasury ? <>Ver conciliación <ChevronDown size={18} aria-hidden="true" /></> : 'Conciliación de custodia y fórmulas'}</summary><p>Custodia Treasury: {fmt(t.balance)} {data.tokenSymbol} = {fmt(t.accounted)} contabilizados + {fmt(t.surplus)} de excedente externo.</p><p>A = F + R · B = A + E. El presupuesto restante ya está incluido en A. El excedente requiere reconocimiento del consejo para ser asignable.</p><p>Custodia separada de campañas: {fmt(data.campaigns.balance)} {data.tokenSymbol}; obligaciones {fmt(data.campaigns.obligations)} y excedente {fmt(data.campaigns.surplus)}. No se suma a la tesorería.</p></details>
  </div>;
}

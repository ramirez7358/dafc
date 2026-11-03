import type { Snapshot } from '../../lib/chain';
import { format } from '../../lib/amounts';
export function FundsSummary({ data }: { data: Snapshot }) {
  const t = data.treasury;
  const fmt = (v: bigint) => format(v, data.decimals);
  // Integer arithmetic keeps tiny/large token amounts exact; percentage is only visual.
  const share = t.accounted > 0n ? Number(t.free * 10000n / t.accounted) / 100 : 0;
  return <div className="funds-summary">
    <p>Fondos contabilizados <strong data-testid="accounted">{fmt(t.accounted)} mock</strong></p>
    <div className="funds-bar" aria-hidden="true"><span style={{ width: `${share}%` }} /></div>
    <p data-testid="funds-equation">{fmt(t.accounted)} contabilizados = {fmt(t.free)} libres + {fmt(t.reserved)} de presupuesto restante (mock).</p>
    {t.accounted === 0n && <p>Sin fondos contabilizados; no hay base para calcular porcentajes.</p>}
    <details><summary>Conciliación de custodia y fórmulas</summary><p>Custodia Treasury: {fmt(t.balance)} mock = {fmt(t.accounted)} contabilizados + {fmt(t.surplus)} de excedente externo.</p><p>A = F + R · B = A + E. El presupuesto restante ya está incluido en A. El excedente requiere reconocimiento del consejo para ser asignable.</p><p>Custodia separada de campañas: {fmt(data.campaigns.balance)} mock; obligaciones {fmt(data.campaigns.obligations)} y excedente {fmt(data.campaigns.surplus)}. No se suma a la tesorería.</p></details>
  </div>;
}

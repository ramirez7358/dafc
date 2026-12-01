import { ShieldCheck } from 'lucide-react';
import { soulboundMembership, type Member, type Snapshot } from '../../lib/chain';
import { feeState } from './presentation';

export function MembershipCard({ member, data, pending = false }: { member?: Member; data: Snapshot; pending?: boolean }) {
  if (!soulboundMembership) return <p className="note">Carnet NFT no disponible en esta instancia anterior.</p>;
  const card = member?.card;
  if (!card) return <p className="note" role="status">{pending ? 'Emisión pendiente de confirmación con el pago de la cuota.' : 'Carnet NFT todavía no emitido. Se emite automáticamente al ingresar pagando la cuota.'}</p>;
  return <div className="membership-nft" data-testid="membership-card" aria-label="Carnet institucional DAFC">
    <div className="membership-nft-heading"><span>DAFC <small>Club comunitario</small></span><ShieldCheck aria-hidden="true" size={30} /></div>
    <p className="eyebrow">Carnet NFT emitido · no transferible</p>
    <dl>
      <div><dt>Identificador institucional</dt><dd>#{String(card.memberId)}</dd></div>
      <div><dt>Token ID</dt><dd>{String(card.tokenId)}</dd></div>
      <div className="membership-nft-wallet"><dt>Wallet titular</dt><dd><code>{card.owner}</code></dd></div>
      <div><dt>Estado institucional</dt><dd>{card.valid ? 'Válido' : 'Dado de baja · carnet conservado'}</dd></div>
      <div><dt>Estado de cuota</dt><dd>{member?.active ? feeState(data, member) : data.admission ? 'Sin membresía vigente · requiere nueva aprobación y pago' : 'Sin membresía vigente · requiere pago para reingresar'}</dd></div>
      <div className="membership-nft-wallet"><dt>Nuevas decisiones</dt><dd>{card.eligible ? 'Habilitado para integrar nuevos padrones' : 'Sin elegibilidad actual'}</dd></div>
    </dl>
    <p>Los padrones ya abiertos conservan sus derechos históricos. El NFT no demuestra unicidad de personas físicas.</p>
  </div>;
}

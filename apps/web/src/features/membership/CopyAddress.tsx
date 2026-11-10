import { Copy } from 'lucide-react';
import { useState } from 'react';

export function CopyAddress({ address }: { address: string }) {
  const [feedback, setFeedback] = useState('');
  return <div className="member-copy"><button type="button" className="secondary" aria-label={`Copiar dirección ${address}`} onClick={async () => {
    try { await navigator.clipboard.writeText(address); setFeedback(`Dirección copiada: ${address}`); }
    catch { setFeedback('No se pudo copiar. Abrí el detalle y seleccioná la dirección completa.'); }
  }}><Copy size={15} aria-hidden="true" /><span>Copiar dirección</span></button><span role="status" className="note">{feedback}</span></div>;
}


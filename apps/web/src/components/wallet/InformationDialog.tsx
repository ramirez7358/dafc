import { client } from '../../lib/chain';
import { useRef } from 'react';
import { useApp } from '../../app/AppProvider';
import { format } from '../../lib/amounts';
import { ConnectionStatus } from './ConnectionStatus';

export function InformationDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const { data, account, network } = useApp();

  return <>
    <button ref={trigger} className="secondary information-button" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}><span aria-hidden="true">ⓘ</span> Información</button>
    <dialog ref={dialog} className="information-dialog" aria-labelledby="information-title" onClose={() => trigger.current?.focus()}>
      <div className="information-heading">
        <h2 id="information-title">Información del prototipo</h2>
        <button className="secondary" autoFocus onClick={() => dialog.current?.close()}>Cerrar</button>
      </div>
      <section aria-labelledby="connection-title">
        <h3 id="connection-title">Red y wallet</h3>
        <p>Red: {client.chain.name} · ID {client.chain.id} · mock</p>
        <ConnectionStatus />
        {data && <p>Consejo: umbral {data.threshold} de 3.</p>}
        {data && <p className="account-state" data-account={account ?? 'public'}>{account ? `Wallet: ${format(data.walletBalance, data.decimals)} mock · ${data.council ? 'Consejero' : data.member ? 'Socio' : 'Cuenta externa'} · ${network === client.chain.id ? client.chain.name : 'red incorrecta'}` : 'Modo auditor público · no requiere wallet ni membresía'}</p>}
      </section>
      <section aria-labelledby="scope-title">
        <h3 id="scope-title">Alcance y límites del prototipo</h3>
        <div className="notice">Prototipo local · tokens mock sin valor monetario. No ingresar datos personales.</div>
        <p>La demo usa tokens de prueba. Las wallets y los votos son públicos.</p>
        <p>Los hashes acreditan integridad de bytes, sin probar veracidad, identidad única ni entrega de bienes. Las consultas y respuestas no autorizan gastos.</p>
        <p className="note">DAFC · Investigación académica · Los contratos verifican cada operación. Sin garantías de identidad única ni entrega de bienes.</p>
      </section>
    </dialog>
  </>;
}

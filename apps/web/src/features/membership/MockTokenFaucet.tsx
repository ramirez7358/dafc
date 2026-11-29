import { useId, useState } from 'react';
import { useApp } from '../../app/AppProvider';
import { amount, format } from '../../lib/amounts';
import { contracts, manifest, type Snapshot } from '../../lib/chain';

export function MockTokenFaucet({ data }: { data: Snapshot }) {
  const app = useApp();
  const amountId = useId();
  const [value, setValue] = useState(() => format(data.monthly?.fee ?? 10_000_000n, data.decimals));
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const supportedNetwork = manifest.chainId === 31337 || manifest.chainId === 11155111;
  const enabled = !!app.account && app.enabled && !app.busy && !working && supportedNetwork;
  const actionLabel = value.trim()
    ? `Obtener ${value.trim()} ${data.tokenSymbol}`
    : `Obtener ${data.tokenSymbol}`;

  if (data.tokenSymbol !== 'MOCK' || data.decimals !== 6) return null;

  async function mint() {
    setError('');
    if (!app.account || !app.enabled) {
      setError(`Conectá la wallet a ${manifest.networkName} y esperá una lectura verificada.`);
      return;
    }
    if (!enabled) {
      setError('Esperá a que termine la operación en curso y volvé a intentar.');
      return;
    }
    let tokenAmount: bigint;
    try {
      tokenAmount = amount(value, data.decimals);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      return;
    }
    setWorking(true);
    try {
      await app.send('MockToken', 'mint', [app.account, tokenAmount],
        `Obtener ${format(tokenAmount, data.decimals)} ${data.tokenSymbol} para mi wallet`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setWorking(false);
    }
  }

  return <details className="mock-token-disclosure mock-token-faucet" data-testid="mock-token-faucet">
    <summary>¿No tenés suficientes MOCK? <strong>Obtener más</strong></summary>
    <div className="mock-token-disclosure-content">
      <p className="eyebrow">Token de prueba</p>
      <h3>Obtener {data.tokenSymbol}</h3>
      <p>Obtené tokens de prueba directamente en la wallet conectada. Obtener MOCK no te convierte en socio ni te da votos o permisos; la membresía y la gobernanza se manejan por separado.</p>
      {app.account ? <>
        <p>Destino: <code>{app.account}</code><br />Saldo actual: <strong>{format(data.walletBalance, data.decimals)} {data.tokenSymbol}</strong></p>
        <form aria-label="Obtener MOCK" onSubmit={event => { event.preventDefault(); void mint(); }}>
          <fieldset disabled={!enabled}>
            <label htmlFor={amountId}>Cantidad de {data.tokenSymbol}
              <input id={amountId} inputMode="decimal" autoComplete="off" value={value}
                onChange={event => { setValue(event.target.value); setError(''); }}
                aria-describedby={`${amountId}-help ${amountId}-error`} aria-invalid={!!error} />
            </label>
            <p id={`${amountId}-help`} className="note">Usá punto decimal; hasta {data.decimals} decimales. Requiere ETH de {manifest.networkName} para el gas.</p>
            <button type="submit">{working ? 'Esperando confirmación…' : actionLabel}</button>
          </fieldset>
        </form>
        {error && <p id={`${amountId}-error`} className="error" role="alert">{error}</p>}
      </> : <>
        <p>Conectá tu wallet para consultar el saldo y obtener MOCK para esa misma cuenta.</p>
        <button type="button" onClick={app.connect} disabled={app.busy}>Conectar wallet</button>
      </>}
      <p className="note">Solo para pruebas en {manifest.networkName}. MOCK no es un activo real.</p>
    </div>
  </details>;
}

export function MockTokenDisplay({ data }: { data: Snapshot }) {
  const app = useApp();
  const [walletMessage, setWalletMessage] = useState('');
  const enabled = !!app.account && app.enabled && !app.busy;

  if (data.tokenSymbol !== 'MOCK' || data.decimals !== 6) return null;

  async function addToWallet() {
    if (!app.enabled || app.busy || !window.ethereum) {
      setWalletMessage(`Conectá una wallet en ${manifest.networkName} para agregar el token.`);
      return;
    }
    setWalletMessage('');
    try {
      const added = await window.ethereum.request({
        method: 'wallet_watchAsset',
        params: {
          type: 'ERC20',
          options: { address: contracts.MockToken.address, symbol: data.tokenSymbol, decimals: data.decimals },
        },
      });
      setWalletMessage(added
        ? `${data.tokenSymbol} agregado a la wallet.`
        : 'La wallet no confirmó que se agregara el token. Podés usar las instrucciones manuales.');
    } catch (cause) {
      const code = typeof cause === 'object' && cause !== null && 'code' in cause ? cause.code : undefined;
      setWalletMessage(code === 4001
        ? 'Cancelaste la solicitud. Podés volver a intentarlo o usar las instrucciones manuales.'
        : 'La wallet no admite esta solicitud o no pudo agregar el token. Usá las instrucciones manuales.');
    }
  }

  return <details className="mock-token-disclosure mock-token-display" data-testid="mock-token-display">
    <summary>Mostrar MOCK en MetaMask</summary>
    <div className="mock-token-disclosure-content">
      <p>Agregá MOCK a la lista de tokens de MetaMask para consultar el saldo. Esto no obtiene ni transfiere tokens.</p>
      <button type="button" className="secondary" disabled={!enabled} onClick={() => void addToWallet()}>Agregar MOCK a MetaMask</button>
      {walletMessage && <p role="status">{walletMessage}</p>}
      {!app.account && <p className="note">Conectá la wallet para agregarlo automáticamente. También podés importarlo manualmente.</p>}
      <details className="mock-token-manual">
        <summary>Importar token manualmente</summary>
        <ol>
          <li>En MetaMask, seleccioná {manifest.networkName} y abrí la lista de tokens.</li>
          <li>Elegí importar/agregar token y pegá esta dirección del contrato:</li>
        </ol>
        <p><code>{contracts.MockToken.address}</code></p>
        <p>Símbolo: <strong>{data.tokenSymbol}</strong> · decimales: <strong>{data.decimals}</strong>. Confirmá la importación.</p>
      </details>
    </div>
  </details>;
}

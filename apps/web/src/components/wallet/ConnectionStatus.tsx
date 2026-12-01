import { useApp } from '../../app/AppProvider';
import { client } from '../../lib/chain';
import { date } from '../../lib/amounts';
export function ConnectionStatus() {
  const { data, account, network, error, lastRead } = useApp();
  const status = error ? 'error' : data ? 'ready' : 'loading';
  return <div className={`reading-state connection-${status}`} data-testid="connection-status">
    <p role="status"><span className="connection-dot" aria-hidden="true" />Lectura RPC: {error ? data ? 'desactualizada · escrituras bloqueadas' : 'fallida · sin estado actual validado' : data ? 'verificada' : 'validando despliegue…'}</p>
    <p>Wallet: {account ? 'conectada' : 'sin cuenta conectada'} · Red wallet: {network === undefined ? 'no informada' : network === client.chain.id ? `${client.chain.name} · ${client.chain.id}` : `incorrecta (${network})`}</p>
    {account && <details><summary>Dirección completa de la wallet</summary><code>{account}</code></details>}
    {data && error && <p role="status">Última lectura conservada para consulta. Datos desactualizados; actualizá el estado antes de operar.</p>}
    {data && <p>Bloque {String(data.block)} · Reloj del bloque: {date(data.timestamp)}. Es la fecha registrada por la red.</p>}
    {lastRead && <p>Última lectura exitosa (hora del dispositivo): {new Date(lastRead).toLocaleString('es-AR')}{!data && ' · referencia anterior, sin datos actuales'}</p>}
    <small>Lectura pública sin wallet · RPC {client.chain.rpcUrls.default.http[0]}</small>
  </div>;
}

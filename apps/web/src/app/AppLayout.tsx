import { ConnectionStatus } from '../components/wallet/ConnectionStatus';
import { useEffect, useRef, useState } from 'react';
import { label, manifest, short } from '../lib/chain';
import { format } from '../lib/amounts';
import { useApp } from './AppProvider';
import { Link, resolveRoute, screens, useRouter } from './router';
import { RoutePage } from '../pages/RoutePage';

export function AppLayout() {
  const { url } = useRouter();
  const route = resolveRoute(url);
  const { data, account, network, error, walletError, tx, refreshing, busy, refresh, connect } = useApp();
  const [menu, setMenu] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { document.title = `${route.title} · DAFC`; setMenu(false); title.current?.focus(); window.scrollTo(0, 0); }, [route.path, route.title]);
  return <div className="app-shell">
    <a className="skip-link" href="#contenido">Ir al contenido</a>
    <header className="app-header"><Link className="wordmark" href="/">DAFC<span>Club comunitario</span></Link>
      <div className="wallet"><span className="badge">Entorno: Anvil 31337 · mock</span><button onClick={connect} disabled={busy}>{account ? `${label(account)} · ${short(account)}` : 'Conectar wallet'}</button></div>
      <button className="menu-toggle" ref={menuButton} aria-expanded={menu} aria-controls="navigation" onClick={() => setMenu(!menu)}>Menú de navegación</button>
    </header>
    <div className="app-body"><nav id="navigation" className={`sidebar ${menu ? 'is-open' : ''}`} aria-label="Pantallas" onKeyDown={event => { if (event.key === 'Escape') { setMenu(false); menuButton.current?.focus(); } }}>
      {screens.map(([href, text]) => <Link key={href} href={href} aria-current={route.kind !== 'missing' && route.parent === href ? 'page' : undefined} onClick={event => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; setMenu(false); if (route.path === href) title.current?.focus(); }}>{text}</Link>)}
    </nav><main id="contenido" className="route-main" tabIndex={-1}>
      <div className="page-heading"><h1 ref={title} tabIndex={-1}>{route.title}</h1><button className="secondary" disabled={refreshing || busy} onClick={() => void refresh()}>{refreshing ? 'Actualizando…' : 'Actualizar estado'}</button></div>
      <ConnectionStatus />
      <div className="notice">Prototipo local · tokens mock sin valor monetario. No ingresar datos personales.<details><summary>Alcance y límites del prototipo</summary><p>Solo Anvil 31337. No automatiza pagos bancarios ni cumplimiento legal. Las wallets y los votos son públicos. Los hashes acreditan integridad de bytes, sin probar veracidad, identidad única ni entrega de bienes. Las consultas y respuestas no autorizan gastos.</p></details></div>
      {walletError && <p role="alert" className="error">{walletError}</p>}
      {account && network !== 31337 && <p role="alert" className="error">Red incorrecta: {network ?? 'desconocida'}. Configurá Anvil, chainId 31337, RPC {manifest.rpcUrl}. La lectura pública continúa; operaciones deshabilitadas.</p>}
      {error && <div role="alert" className="error"><p>No se pudo validar o leer el despliegue. Verificá Anvil y volvé a intentar con Actualizar estado.</p><details><summary>Detalle de lectura y recuperación</summary><pre>{error}</pre><p>Si el despliegue cambió, ejecutá npm run demo:export. Tras regenerar artefactos, reiniciá Vite y recargá esta página.</p></details></div>}
      {tx.status !== 'idle' && <div role="status" className={`transaction ${tx.status}`} data-testid="transaction"><strong><span aria-hidden="true">{tx.status === 'confirmed' ? '✓ ' : tx.status === 'pending' ? '◷ ' : 'ⓘ '}</span>{tx.task}</strong><p>{tx.message}</p>{tx.account && <p>Cuenta de esta transacción: <code>{tx.account}</code></p>}{tx.hash && <code>{tx.hash}</code>}{tx.detail && <details><summary>Detalle técnico</summary><pre>{tx.detail}</pre></details>}</div>}
      {data && <p className="account-state" data-account={account ?? 'public'}>{account ? `Wallet: ${format(data.walletBalance, data.decimals)} mock · ${data.council ? 'Consejero' : data.member ? 'Socio' : 'Cuenta externa'} · ${network === 31337 ? 'Anvil' : 'red incorrecta'}` : 'Modo auditor público · no requiere wallet ni membresía'}</p>}
      <RoutePage route={route} />
      <footer>DAFC · Investigación académica · Los contratos verifican cada operación. Sin garantías de identidad única ni entrega de bienes. No automatiza pagos bancarios ni cumplimiento legal.</footer>
    </main></div>
  </div>;
}

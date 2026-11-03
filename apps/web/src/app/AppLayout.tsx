import { CircleAlert, CircleCheck, Clock, Flag, History, House, Info, Landmark, Network, Users, Vote, Wallet } from 'lucide-react';
import { InformationDialog } from '../components/wallet/InformationDialog';
import { useEffect, useRef, useState } from 'react';
import { label, manifest, short } from '../lib/chain';
import { useApp } from './AppProvider';
import { Link, resolveRoute, screens, useRouter } from './router';
import { RoutePage } from '../pages/RoutePage';

const screenIcons = {
  '/': House,
  '/tesoreria': Wallet,
  '/consejo': Landmark,
  '/socios': Users,
  '/campanas': Flag,
  '/consultas': Vote,
  '/actividad': History,
  '/como-funciona': Network,
} satisfies Record<(typeof screens)[number][0], typeof House>;

const transactionIcons = {
  idle: Info, validating: Info, signing: Info, pending: Clock,
  confirmed: CircleCheck, rejected: CircleAlert, reverted: CircleAlert, error: CircleAlert,
};

export function AppLayout() {
  const { url } = useRouter();
  const route = resolveRoute(url);
  const isGuide = route.path === '/como-funciona';
  const { account, network, error, walletError, tx, refreshing, busy, refresh, connect } = useApp();
  const TransactionIcon = transactionIcons[tx.status];
  const [menu, setMenu] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { document.title = `${route.title} · DAFC`; setMenu(false); title.current?.focus(); window.scrollTo(0, 0); }, [route.path, route.title]);
  return <div className="app-shell">
    <a className="skip-link" href="#contenido">Ir al contenido</a>
    <header className="app-header"><Link className="wordmark" href="/">DAFC<span>Club comunitario</span></Link>
      <div className="header-actions">{!isGuide && <button className="secondary" disabled={refreshing || busy} onClick={() => void refresh()}>{refreshing ? 'Actualizando…' : 'Actualizar estado'}</button>}<InformationDialog /><div className="wallet"><button onClick={connect} disabled={busy}>{account ? `${label(account)} · ${short(account)}` : 'Conectar wallet'}</button></div></div>
      <button className="menu-toggle" ref={menuButton} aria-expanded={menu} aria-controls="navigation" onClick={() => setMenu(!menu)}>Menú de navegación</button>
    </header>
    <div className="app-body"><nav id="navigation" className={`sidebar ${menu ? 'is-open' : ''}`} aria-label="Pantallas" onKeyDown={event => { if (event.key === 'Escape') { setMenu(false); menuButton.current?.focus(); } }}>
      {screens.map(([href, text]) => {
        const Icon = screenIcons[href];
        return <Link className="nav-link" key={href} href={href} aria-current={route.kind !== 'missing' && route.parent === href ? 'page' : undefined} onClick={event => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; setMenu(false); if (route.path === href) title.current?.focus(); }}><Icon size={18} aria-hidden="true" />{text}</Link>;
      })}
    </nav><main id="contenido" className="route-main" tabIndex={-1}>
      <h1 ref={title} tabIndex={-1} className={route.kind === 'screen' ? 'route-title-hidden' : 'route-title'}>{route.title}</h1>
      {walletError && <p role="alert" className="error">{walletError}</p>}
      {!isGuide && account && network !== 31337 && <p role="alert" className="error">Red incorrecta: {network ?? 'desconocida'}. Configurá Anvil, chainId 31337, RPC {manifest.rpcUrl}. La lectura pública continúa; operaciones deshabilitadas.</p>}
      {!isGuide && error && <div role="alert" className="error"><p>No se pudo validar o leer el despliegue. Verificá Anvil y volvé a intentar con Actualizar estado.</p><details><summary>Detalle de lectura y recuperación</summary><pre>{error}</pre><p>Si el despliegue cambió, ejecutá npm run demo:export. Tras regenerar artefactos, reiniciá Vite y recargá esta página.</p></details></div>}
      {tx.status !== 'idle' && <div role="status" className={`transaction ${tx.status}`} data-testid="transaction"><strong className="transaction-title"><TransactionIcon size={18} aria-hidden="true" />{tx.task}</strong><p>{tx.message}</p>{tx.account && <p>Cuenta de esta transacción: <code>{tx.account}</code></p>}{tx.hash && <code>{tx.hash}</code>}{tx.detail && <details><summary>Detalle técnico</summary><pre>{tx.detail}</pre></details>}</div>}
      <RoutePage route={route} />
    </main></div>
  </div>;
}

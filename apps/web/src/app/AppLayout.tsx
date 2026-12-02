import { Toaster, toast } from 'sonner';
import { createPortal } from 'react-dom';
import { FileCheck, Flag, History, House, Landmark, Network, Users, Vote, Wallet } from 'lucide-react';
import { InformationDialog } from '../components/wallet/InformationDialog';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { client, label, manifest, short } from '../lib/chain';
import { useApp } from './AppProvider';
import { Link, resolveRoute, screens, useRouter } from './router';
import { navigation } from '../lib/navigation';
import { RoutePage } from '../pages/RoutePage';
import { bindingOpenTask } from '../features/binding/bindingDraft';

const screenIcons = {
  '/': House,
  '/tesoreria': Wallet,
  '/decisiones': Vote,
  '/consejo': Landmark,
  '/socios': Users,
  '/campanas': Flag,
  '/consultas': Vote,
  '/propuestas': FileCheck,
  '/actividad': History,
  '/como-funciona': Network,
} satisfies Record<(typeof screens)[number][0], typeof House>;

export function AppLayout() {
  const { url } = useRouter();
  const route = resolveRoute(url);
  const isGuide = route.path === '/como-funciona';
  const context = useApp();
  const { account, network, error, walletError, tx, refreshing, busy, refresh, connect, switchNetwork, switchingNetwork, data } = context;
  const nav = navigation(context);
  const [depositStatusTarget, setDepositStatusTarget] = useState<HTMLDivElement | null>(null);
  const detailDialog = useRef<HTMLDialogElement>(null);
  const [detail, setDetail] = useState<typeof tx>();
  const [dismissed, setDismissed] = useState<typeof tx>();
  const statusTarget = route.path === '/tesoreria' ? depositStatusTarget : null;
  const bindingCreation = route.kind === 'bindingRevision'
    || (route.kind === 'creation' && route.creationType === 'vinculante')
    || (route.path === '/decisiones' && new URL(url, window.location.origin).searchParams.get('tipo') === 'vinculante');
  useEffect(() => {
    const id = 'transaction';
    if (tx.status === 'idle' || dismissed === tx || (bindingCreation && tx.task === bindingOpenTask)) {
      toast.dismiss(id);
      return;
    }
    const show = tx.status === 'confirmed' ? toast.success
      : tx.status === 'error' || tx.status === 'reverted' ? toast.error
      : tx.status === 'rejected' ? toast.warning : toast.loading;
    show(<span data-testid="transaction" data-hash={tx.hash}>
      <span>{tx.task}</span>
      <span className="transaction-toast-message">{tx.message}</span>
    </span>, {
      id,
      duration: Infinity,
      dismissible: !busy,
      closeButton: !busy,
      onDismiss: () => setDismissed(tx),
      action: tx.hash || tx.detail ? {
        label: 'Ver detalle',
        onClick: event => {
          event.preventDefault();
          setDetail(tx);
          detailDialog.current?.showModal();
        },
      } : undefined,
    });
  }, [tx, busy, dismissed, statusTarget, bindingCreation]);
  const transactionStatus = <Toaster className="transaction-toast" position="bottom-right" richColors visibleToasts={1}
    style={{ '--width': '400px' } as CSSProperties}
    containerAriaLabel="Avisos de transacciones" toastOptions={{ closeButtonAriaLabel: 'Cerrar aviso' }} />;
  const [menu, setMenu] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { document.title = `${route.title} · DAFC`; setMenu(false); title.current?.focus(); window.scrollTo(0, 0); }, [route.path, route.title]);
  const navigationLink = ([href, text]: readonly [(typeof screens)[number][0], string]) => {
    const Icon = screenIcons[href];
    return <Link className="nav-link" key={href} href={href} aria-current={route.kind !== 'missing' && route.parent === href ? 'page' : undefined} onClick={event => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; setMenu(false); if (route.path === href) title.current?.focus(); }}><Icon size={18} aria-hidden="true" />{text}</Link>;
  };
  return <div className="app-shell">
    <dialog ref={detailDialog} className="information-dialog transaction-detail" aria-label="Detalle de la transacción">
      <div className="information-heading">
        <h3>Detalle de la transacción</h3>
        <button type="button" className="secondary" onClick={() => detailDialog.current?.close()}>Cerrar</button>
      </div>
      {detail && <>
        <p><strong>{detail.task}</strong></p>
        <p>{detail.message}</p>
        {detail.account && <p>Cuenta de la transacción <code>{detail.account}</code></p>}
        {detail.hash && <p>Hash <code data-testid="transaction-hash">{detail.hash}</code></p>}
        {detail.detail && <pre>{detail.detail}</pre>}
      </>}
    </dialog>
    <a className="skip-link" href="#contenido">Ir al contenido</a>
    <header className="app-header"><Link className="wordmark" href="/">DAFC<span>Club comunitario</span></Link>
      <div className="header-actions">{!isGuide && data && <span className="history-source" title="Origen del historial de eventos. Saldos, estados y permisos siempre se leen de la RPC.">Historial: {data.source === 'indexer' ? 'indexador' : data.source === 'cache' ? 'caché local' : 'RPC'}</span>}{!isGuide && <button className="secondary" disabled={refreshing || busy} onClick={() => void refresh()}>{refreshing ? 'Actualizando…' : 'Actualizar estado'}</button>}<InformationDialog /><div className="wallet"><button onClick={connect} disabled={busy}>{account ? `${label(account)} · ${short(account)}` : 'Conectar wallet'}</button></div></div>
      <button className="menu-toggle" ref={menuButton} aria-expanded={menu} aria-controls="navigation" onClick={() => setMenu(!menu)}>Menú de navegación</button>
    </header>
    <div className="app-body"><nav id="navigation" className={`sidebar ${menu ? 'is-open' : ''}`} aria-label="Pantallas" onKeyDown={event => { if (event.key === 'Escape') { setMenu(false); menuButton.current?.focus(); } }}>
      <p className="navigation-profile" data-testid="navigation-profile">{nav.profile}</p>
      <div className="navigation-primary" data-testid="navigation-primary">{nav.primary.map(navigationLink)}</div>
      {nav.transparency.length > 0 && <details className="navigation-transparency" key={`${account ?? 'public'}:${nav.profile}:${route.parent}`} open={nav.transparency.some(([path]) => path === route.parent) || undefined}>
        <summary>Transparencia</summary>
        <div className="navigation-links">{nav.transparency.map(navigationLink)}</div>
      </details>}
    </nav><main id="contenido" className="route-main" tabIndex={-1}>
      <h1 ref={title} tabIndex={-1} className={route.kind === 'screen' || route.kind === 'creation' || route.kind === 'bindingRevision' ? 'route-title-hidden' : 'route-title'}>{route.title}</h1>
      {walletError && <p role="alert" className="error">{walletError}</p>}
      {!isGuide && account && network !== client.chain.id && <div className="error">
        <p role="alert">Red incorrecta: {network ?? 'desconocida'}. La plataforma usa {client.chain.name} (chainId {client.chain.id}, RPC {manifest.rpcUrl}). La lectura pública continúa; operaciones deshabilitadas.</p>
        <button type="button" disabled={busy || switchingNetwork} onClick={() => void switchNetwork()}>
          {switchingNetwork ? 'Esperando confirmación en la wallet…' : 'Cambiar a la red de la plataforma'}
        </button>
      </div>}
      {!isGuide && error && <div role="alert" className="error"><p>No se pudo validar o leer el despliegue. Verificá la conexión a {manifest.networkName} y volvé a intentar con Actualizar estado.</p><details><summary>Detalle de lectura y recuperación</summary><pre>{error}</pre><p>Si cambió la instancia, verificá el archivo de entorno de Vite, reiniciá el servidor y recargá esta página.</p></details></div>}
      {statusTarget ? createPortal(transactionStatus, statusTarget) : transactionStatus}
      <RoutePage route={route} setDepositStatusTarget={setDepositStatusTarget} />
    </main></div>
  </div>;
}

import { createContext, useContext, useEffect, useState, type AnchorHTMLAttributes, type ReactNode } from 'react';

export const screens = [
  ['/', 'Inicio'], ['/tesoreria', 'Tesorería'], ['/decisiones', 'Decisiones'], ['/consejo', 'Consejo'], ['/socios', 'Socios'],
  ['/campanas', 'Campañas'], ['/consultas', 'Consultas'], ['/propuestas', 'Propuestas vinculantes'], ['/actividad', 'Actividad'], ['/como-funciona', 'Cómo funciona'],
] as const;
const legacy: Record<string, string> = { '#tesoreria': '/tesoreria', '#consejo': '/consejo', '#socios': '/socios', '#campanas': '/campanas', '#consultas': '/consultas', '#historial': '/actividad' };
function location() {
  const target = window.location.pathname === '/' && legacy[window.location.hash];
  if (target) window.history.replaceState(null, '', target + window.location.search);
  return window.location.pathname + window.location.search + window.location.hash;
}
interface RouteState { url: string; navigate: (url: string) => void }
const Context = createContext<RouteState | undefined>(undefined);
export function Router({ children }: { children: ReactNode }) {
  const [url, setUrl] = useState(location);
  useEffect(() => {
    const sync = () => setUrl(location());
    window.addEventListener('popstate', sync); window.addEventListener('hashchange', sync);
    return () => { window.removeEventListener('popstate', sync); window.removeEventListener('hashchange', sync); };
  }, []);
  const navigate = (next: string) => {
    const target = new URL(next, window.location.href);
    if (target.href === window.location.href) return;
    window.history.pushState(null, '', target); setUrl(location());
  };
  return <Context value={{ url, navigate }}>{children}</Context>;
}
export function useRouter() {
  const value = useContext(Context);
  if (!value) throw Error('Router requerido');
  return value;
}
export function Link({ href = '/', onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  const { navigate } = useRouter();
  return <a {...props} href={href} onClick={event => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || props.download !== undefined || (props.target && props.target !== '_self')) return;
    if (new URL(href, window.location.href).origin !== window.location.origin) return;
    event.preventDefault(); navigate(href);
  }} />;
}
export function resolveRoute(url: string) {
  const path = new URL(url, window.location.origin).pathname.replace(/\/$/, '') || '/';
  const screen = screens.find(([href]) => href === path);
  if (screen) return { path, title: screen[1], parent: path, kind: 'screen' as const };
  const creation = path.match(/^\/decisiones\/nueva\/(administrativa|consulta|vinculante)$/);
  if (creation) return { path, title: creation[1] === 'vinculante' ? 'Nueva propuesta vinculante' : 'Nueva decisión', parent: '/decisiones', kind: 'creation' as const, creationType: creation[1] };
  const bindingRevision = path.match(/^\/propuestas\/([^/]+)\/nueva-revision$/);
  if (bindingRevision) {
    const [, id] = bindingRevision;
    const valid = /^[1-9]\d{0,77}$/.test(id) && BigInt(id) < 2n ** 256n;
    return { path, title: valid ? 'Nueva revisión vinculante' : 'Identificador inválido', parent: '/propuestas', kind: valid ? 'bindingRevision' as const : 'invalid' as const, id };
  }
  const detail = path.match(/^\/(campanas|consultas|propuestas)\/([^/]+)$/) ?? path.match(/^\/(consejo)\/operaciones\/([^/]+)$/);
  if (detail) {
    const [, family, id] = detail;
    // IDs are never converted through floating point or resolved to another record.
    const valid = family === 'consejo' ? /^0x[\da-fA-F]{64}$/.test(id) && !/^0x0{64}$/.test(id) : /^[1-9]\d{0,77}$/.test(id) && BigInt(id) < 2n ** 256n;
    return { path, title: valid ? (family === 'consejo' ? 'Detalle de operación' : family === 'campanas' ? 'Detalle de campaña' : family === 'propuestas' ? 'Detalle de propuesta vinculante' : 'Detalle de consulta') : 'Identificador inválido', parent: '/' + family, kind: valid ? 'detail' as const : 'invalid' as const, id };
  }
  return { path, title: 'Página no encontrada', parent: '/', kind: 'missing' as const };
}

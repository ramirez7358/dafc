import { useApp } from '../app/AppProvider';
import { Link, resolveRoute } from '../app/router';
import { Treasury } from '../features/treasury/Treasury';
import { MembersLoading, MembersPage } from '../features/membership/MembersPage';
import { Membership } from '../features/membership/Membership';
import { Projects } from '../features/projects/Projects';
import { Binding } from '../features/binding/Binding';
import { BindingWizard } from '../features/binding/BindingWizard';
import { Voting } from '../features/voting/Voting';
import { Activity, ActivityLoading } from '../features/activity/Activity';
import { HomePage, HomeLoading } from './HomePage';
import { HowItWorksPage } from './HowItWorksPage';
import { DecisionsPage, DecisionsLoading } from './DecisionsPage';

export function RoutePage({ route, setDepositStatusTarget }: { route: ReturnType<typeof resolveRoute>; setDepositStatusTarget: (target: HTMLDivElement | null) => void }) {
  const { data, account, send, enabled, busy, error, identity } = useApp();
  if (route.kind === 'invalid' || route.kind === 'missing') return <div className="card">
    <p>{route.kind === 'invalid' ? 'El identificador de esta dirección no es válido.' : 'La dirección solicitada no corresponde a una pantalla de DAFC.'}</p>
    <Link href={route.parent}>{route.parent === '/' ? 'Volver al inicio' : 'Volver a la lista'}</Link>
  </div>;
  if (route.path === '/como-funciona') return <HowItWorksPage />;
  if (route.parent === '/decisiones') return data ? <DecisionsPage data={data} creationType={route.kind === 'creation' ? route.creationType : undefined} /> : <DecisionsLoading />;
  if (!data && route.path === '/') return <HomeLoading />;
  if (!data && route.path === '/socios') return <MembersLoading />;
  if (!data && route.path === '/actividad') return <ActivityLoading error={!!error} />;
  if (!data) return <p role="status">{error ? 'Estado no disponible. Revisá el error de lectura y actualizá el estado.' : 'Cargando estado público verificado…'}</p>;
  if (route.kind === 'bindingRevision') return <BindingWizard data={data} proposalId={BigInt(route.id)} previousRevision={new URL(window.location.href).searchParams.get('desde') ?? undefined} />;
  if (route.parent === '/propuestas') return <Binding key={`${identity}:${route.path}`} data={data} proposalId={route.kind === 'detail' ? BigInt(route.id) : undefined} />;
  const actions = { data, send, enabled, busy };
  if (route.kind === 'detail') return <><Link href={route.parent + new URL(window.location.href).search}>Volver a la lista</Link>
    {route.parent === '/consejo' ? <Membership key={route.id} {...actions} detailId={route.id} /> : route.parent === '/campanas' ? <Projects key={route.id} {...actions} detailId={route.id} /> : <Voting key={`${account ?? 'public'}:${route.id}`} {...actions} detailId={route.id} />}</>;
  switch (route.path) {
    case '/tesoreria': return <Treasury {...actions} account={account} setDepositStatusTarget={setDepositStatusTarget} />;
    case '/consejo': return <Membership key={`council:${new URL(window.location.href).searchParams.get('accion') ?? ''}`} {...actions} />;
    case '/socios': return <MembersPage data={data} />;
    case '/campanas': return <Projects {...actions} />;
    case '/consultas': return <Voting key={`list:${account ?? 'public'}`} {...actions} />;
    case '/actividad': return <Activity data={data} />;
    default: return <HomePage />;
  }
}

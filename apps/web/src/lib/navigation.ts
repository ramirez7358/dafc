import { screens } from '../app/router';
import { same } from './chain';
import { pay, type CapabilityContext } from './capabilities';

type Path = (typeof screens)[number][0];
export function navigation(context: CapabilityContext) {
  const { data, account } = context;
  const member = account ? data?.members.find(m => same(m.address, account)) : undefined;
  const council = !!member?.council;
  // Temporary transaction state must not rearrange the navigation.
  const operator = pay({ ...context, busy: false }).allowed;
  const arrears = !!data?.monthly && member?.status === 3;
  const participating = !!member?.active || arrears;
  const historicalVote = !!account && !!data?.consultations.some(c => c.eligible);
  const bindingVote = !!account && !!data?.binding?.revisions.some(r => r.memberEligible || r.councilEligible);
  const primary = new Set<Path>(['/', '/socios', '/campanas', '/actividad', '/como-funciona']);
  if (participating || council || historicalVote || bindingVote) primary.add('/decisiones');
  if (operator) primary.add('/tesoreria');
  const profile = !account ? 'Visitante' : !data ? 'Verificando cuenta' : council ? 'Consejo' : operator ? 'Operador delegado' : participating ? 'Socio' : 'Visitante / donante';
  const membershipLabel = arrears ? 'Regularizar cuota' : participating || council ? 'Mi membresía' : 'Asociarme';
  const label = (path: Path, title: string) => path === '/socios' ? membershipLabel : path === '/tesoreria' && operator ? 'Pagos y presupuestos' : title;
  return {
    profile, arrears, council, operator,
    primary: screens.filter(([path]) => primary.has(path)).map(([path, title]) => [path, label(path, title)] as const),
    transparency: screens.filter(([path]) => !primary.has(path)),
    membershipLabel,
  };
}

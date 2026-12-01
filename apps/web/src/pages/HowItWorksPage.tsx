import { ArrowDown, ClipboardList, Landmark, Users, Wallet } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useRouter } from '../app/router';
import { DecisionTypes } from '../components/DecisionTypes';
import { secretaryAdmission } from '../lib/chain';

const roles = [
  ['Presidente', 'Coordina el consejo e impulsa proyectos y presupuestos.', 'Puede proponer y aprobar decisiones. Su aprobación vale igual que la de los otros dos consejeros, sin veto ni desempate.'],
  ['Secretario', 'Organiza las decisiones y les da seguimiento.', secretaryAdmission ? 'Revisa solicitudes de ingreso y decide si aprobarlas. En las decisiones del consejo, su aprobación tiene el mismo peso que la de los demás consejeros.' : 'Puede proponer y aprobar las mismas decisiones que el presidente.'],
  ['Vocal', 'Participa en las decisiones y supervisa la gestión.', 'Puede proponer y aprobar con el mismo peso que el presidente y el secretario.'],
  ['Tesorero', 'Gestiona los pagos autorizados del club.', 'Puede pagar solo en las categorías autorizadas, con fondos disponibles y mientras el permiso esté vigente. No puede ampliar el presupuesto ni renovar su propio permiso.'],
  ['Responsable deportivo o de proyecto', 'Gestiona los gastos de una actividad, como la compra de equipamiento.', 'Usa el mismo tipo de permiso que el tesorero. Solo puede gastar en lo que se le autorizó y su cargo no le da acceso a los fondos de una campaña.'],
  ['Socio', 'Forma parte del club y puede votar en consultas y propuestas vinculantes.', 'Puede aportar y sugerir temas fuera de la app. Si integra el padrón fijado al abrir la votación, tiene un voto. Ser socio no le permite gastar ni abrir una consulta o propuesta vinculante por su cuenta.'],
  ['Donante externo', 'Ayuda a financiar una campaña.', 'Puede aportar y pedir un reembolso si la campaña falla, según sus reglas. Donar no da membresía, voto ni control sobre el dinero.'],
  ['Visitante o auditor', 'Revisa cómo se toman las decisiones y cómo se usan los fondos.', 'Puede ver los movimientos públicos y enviar la transacción que ejecuta una decisión ya aprobada y vigente. No puede aprobarla ni cambiar sus condiciones.'],
] as const;

export function HowItWorksPage() {
  const { url } = useRouter();
  useEffect(() => {
    if (new URL(url, window.location.origin).hash !== '#decisiones') return;
    const frame = requestAnimationFrame(() => document.getElementById('decisiones')?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, [url]);
  return <div className="club-guide">
    <section className="card">
      <h2>Quién decide y quién puede pagar</h2>
      <p>El consejo organiza presupuestos y permisos. Los responsables ejecutan gastos delegados; los socios expresan su opinión en consultas y también aprueban pagos concretos mediante propuestas vinculantes.</p>
      <p>Esta es una demo del club. Los ejemplos usan tokens de prueba.</p>
    </section>

    <section id="decisiones" className="decision-guide">
      <h2>Los cuatro circuitos de decisión</h2>
      <p>Elegí según lo que querés resolver. Las decisiones administrativas, las consultas y las propuestas vinculantes se reúnen en <Link href="/decisiones">Decisiones</Link>. El pago delegado es una ejecución operativa desde Tesorería.</p>
      <DecisionTypes detailed />
      <p className="notice">El gasto delegado y las propuestas vinculantes conviven: actualmente no hay un importe ni una categoría que obligue a consultar a los socios. Una consulta favorable no obliga a pagar y una respuesta de aceptación del consejo tampoco autoriza una transferencia.</p>
      <p>En consultas y propuestas vinculantes, el padrón se fija al abrir la votación de socios. Altas posteriores no se incorporan; cambios posteriores de membresía conservan los derechos de ese padrón. Cada wallet elegible tiene un voto público e inmutable. Tener un cargo o aportar más tokens no agrega votos.</p>
      <p><strong>Aprobar y ejecutar son pasos distintos.</strong> Una operación del consejo necesita una transacción de ejecución después de alcanzar el umbral. Un pago vinculante requiere otra transacción después de aprobarse y antes de su vencimiento. Cualquier wallet puede enviar esas ejecuciones, pero el contrato vuelve a verificar las condiciones.</p>
      <p><strong>Ejemplo de quórum.</strong> Con seis wallets en el padrón hacen falta tres participantes. En una propuesta vinculante, dos sí y una abstención aprueban; dos sí solos dejan la propuesta sin quórum. Un sí, un no y una abstención alcanzan quórum, pero la propuesta se rechaza por empate. En una consulta, ese empate queda inconcluso.</p>
    </section>

    <figure className="card guide-chart">
      <figcaption><h2>La vía del gasto delegado</h2></figcaption>
      <div className="guide-node guide-members">
        <strong><Users size={22} aria-hidden="true" />Socios</strong>
        <span>Un voto por socio habilitado en cada consulta</span>
      </div>
      <p className="guide-connector"><ArrowDown size={18} aria-hidden="true" />El resultado de la consulta orienta al consejo</p>
      <div className="guide-node guide-council">
        <strong><Landmark size={22} aria-hidden="true" />Consejo</strong>
        <div className="guide-council-seats"><span>Presidente</span><span>Secretario</span><span>Vocal</span></div>
        <span>Al inicio, 2 de 3 aprueban las operaciones administrativas</span>
      </div>
      <p className="guide-connector"><ArrowDown size={18} aria-hidden="true" />El consejo fija presupuestos y autoriza quién puede pagar</p>
      <div className="guide-payers">
        <div className="guide-node"><strong><Wallet size={22} aria-hidden="true" />Tesorero</strong><span>Paga gastos autorizados del club</span></div>
        <div className="guide-node"><strong><ClipboardList size={22} aria-hidden="true" />Responsable de actividad</strong><span>Paga gastos autorizados de su actividad</span></div>
      </div>
    </figure>

    <section className="card">
      <h2>De la decisión al pago</h2>
      <ol className="guide-flow">
        <li><strong>El consejo autoriza</strong><p>El presidente, el secretario y el vocal forman el consejo. Al inicio hacen falta dos aprobaciones distintas de las tres posibles para cada operación administrativa. El consejo puede elevar ese requisito a tres.</p></li>
        <li><strong>Un responsable hace el pago</strong><p>El consejo fija el presupuesto y da un permiso que indica quién puede pagar, para qué categoría, hasta cuánto por pago y hasta cuándo.</p></li>
        <li><strong>El sistema comprueba y registra</strong><p>Si el permiso está vigente y hay presupuesto y saldo suficientes, el sistema registra el pago. Si alguna condición falla, lo rechaza.</p></li>
      </ol>
      <p><strong>Ejemplo.</strong> El consejo reserva 1.000 tokens para Cancha y autoriza al tesorero a pagar hasta 200 por operación durante 30 días. Un alquiler de 150 deja 850 en el presupuesto. Un pago único de 250 supera el límite y se rechaza.</p>
    </section>

    <section>
      <h2>Qué puede hacer cada persona</h2>
      <p>El consejo, en conjunto, puede asignar presupuestos, dar y quitar permisos de gasto, dar de baja socios, cambiar su composición y abrir consultas. Ningún consejero puede hacer esos cambios por su cuenta ni tener un permiso para gastar. Quien instaló el sistema tampoco tiene acceso especial para saltarse las aprobaciones.</p>
      <div className="guide-roles">
        {roles.map(([role, purpose, permissions]) => <article className="card" key={role}>
          <h3>{role}</h3>
          <p><strong>{purpose}</strong></p>
          <p>{permissions}</p>
        </article>)}
      </div>
    </section>

    <section className="card">
      <h2>Cómo participar como socio</h2>
      <p>En <Link href="/socios">Socios</Link> {secretaryAdmission ? 'podés solicitar el ingreso al club. Una vez que Secretaría aprueba tu wallet, pagá la primera cuota desde esa wallet para activar la membresía.' : 'se paga la cuota mensual con la billetera digital. El pago habilita la membresía.'}</p>
      <p>En <Link href="/decisiones">Decisiones</Link> podés consultar las votaciones. Cada socio incluido en el padrón tiene un voto, incluso si luego pierde la membresía. Las consultas orientan al consejo; las propuestas vinculantes aprobadas autorizan el pago específico. Los cargos y los aportes no suman votos.</p>
    </section>
  </div>;
}

import { ArrowDown, ClipboardList, Landmark, Users, Wallet } from 'lucide-react';
import { Link } from '../app/router';

const roles = [
  ['Presidente', 'Coordina el consejo e impulsa proyectos y presupuestos.', 'Puede proponer y aprobar decisiones. Su aprobación vale igual que la de los otros dos consejeros, sin veto ni desempate.'],
  ['Secretario', 'Organiza las decisiones y les da seguimiento.', 'Puede proponer y aprobar las mismas decisiones que el presidente.'],
  ['Vocal', 'Participa en las decisiones y supervisa la gestión.', 'Puede proponer y aprobar con el mismo peso que el presidente y el secretario.'],
  ['Tesorero', 'Gestiona los pagos autorizados del club.', 'Puede pagar solo en las categorías autorizadas, con fondos disponibles y mientras el permiso esté vigente. No puede ampliar el presupuesto ni renovar su propio permiso.'],
  ['Responsable deportivo o de proyecto', 'Gestiona los gastos de una actividad, como la compra de equipamiento.', 'Usa el mismo tipo de permiso que el tesorero. Solo puede gastar en lo que se le autorizó y su cargo no le da acceso a los fondos de una campaña.'],
  ['Socio', 'Forma parte del club y puede participar en consultas.', 'Puede aportar y sugerir temas fuera de la app. Si estaba habilitado al abrirse una consulta, tiene un voto. Ser socio no le permite gastar ni abrir una consulta por su cuenta.'],
  ['Donante externo', 'Ayuda a financiar una campaña.', 'Puede aportar y pedir un reembolso si la campaña falla, según sus reglas. Donar no da membresía, voto ni control sobre el dinero.'],
  ['Visitante o auditor', 'Revisa cómo se toman las decisiones y cómo se usan los fondos.', 'Puede ver los movimientos públicos y enviar la transacción que ejecuta una decisión ya aprobada y vigente. No puede aprobarla ni cambiar sus condiciones.'],
] as const;

export function HowItWorksPage() {
  return <div className="club-guide">
    <section className="card">
      <h2>Quién decide y quién puede pagar</h2>
      <p>El consejo autoriza qué se puede gastar. El tesorero y otros responsables hacen los pagos que se les permiten. Los socios pueden expresar su opinión en las consultas.</p>
      <p>Esta es una demo del club. Los ejemplos usan tokens de prueba.</p>
    </section>

    <figure className="card guide-chart">
      <figcaption><h2>El club de un vistazo</h2></figcaption>
      <div className="guide-node guide-members">
        <strong><Users size={22} aria-hidden="true" />Socios</strong>
        <span>Un voto por socio habilitado en cada consulta</span>
      </div>
      <p className="guide-connector"><ArrowDown size={18} aria-hidden="true" />El resultado de la consulta orienta al consejo</p>
      <div className="guide-node guide-council">
        <strong><Landmark size={22} aria-hidden="true" />Consejo</strong>
        <div className="guide-council-seats"><span>Presidente</span><span>Secretario</span><span>Vocal</span></div>
        <span>Al inicio, 2 de 3 deben aprobar cada decisión</span>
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
        <li><strong>El consejo autoriza</strong><p>El presidente, el secretario y el vocal forman el consejo. Al inicio hacen falta dos aprobaciones distintas de las tres posibles para cada decisión. El consejo puede elevar ese requisito a tres.</p></li>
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
      <p>En <Link href="/socios">Socios</Link> se paga la cuota mensual con la billetera digital. El pago habilita la membresía sin una aprobación individual del consejo.</p>
      <p>En <Link href="/consultas">Consultas</Link>, cada socio que estaba habilitado cuando se abrió la consulta tiene un voto, incluso si luego pierde la membresía. Los cargos y los aportes no suman votos. El resultado orienta al consejo y cualquier cambio de presupuesto sigue requiriendo sus aprobaciones.</p>
    </section>
  </div>;
}

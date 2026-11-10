import { Link } from '../app/router';

export const decisionTypes = [
  {
    id: 'administrativa', title: 'Decisión administrativa',
    purpose: 'Organizar los presupuestos, permisos y recursos del club.',
    approval: 'Aprueba el consejo con el umbral vigente: inicialmente 2 de 3. No requiere voto de socios.',
    effect: 'Cambia la configuración o las autorizaciones. Asignar presupuesto no paga a un destinatario.',
    flow: ['Un consejero propone', 'El consejo aprueba por umbral', 'Una wallet ejecuta el cambio'],
    example: 'Asignar 1.000 MOCK a Equipamiento y autorizar al tesorero hasta 200 MOCK por pago.',
    timing: 'La operación vence a los 7 días. Proponer no suma una aprobación; alcanzar el umbral no ejecuta el cambio.',
  },
  {
    id: 'consulta', title: 'Consulta a socios',
    purpose: 'Conocer la opinión de los socios antes de decidir qué hacer.',
    approval: 'El consejo aprueba la apertura por umbral y los socios del padrón votan sí, no o abstención.',
    effect: 'El resultado es orientativo. No autoriza pagos, asigna presupuesto ni cambia permisos.',
    flow: ['El consejo abre la consulta', 'Los socios votan', 'El consejo puede registrar una respuesta justificada'],
    example: 'Consultar si el club debería priorizar la reparación de los vestuarios.',
    timing: 'Dura entre 3 y 14 días. Quórum: 50 % del padrón, redondeado hacia arriba. La abstención cuenta para quórum; el empate queda inconcluso. Aceptar, rechazar o diferir la consulta requiere umbral del consejo y no ejecuta un gasto.',
  },
  {
    id: 'vinculante', title: 'Propuesta vinculante de gasto',
    purpose: 'Someter un pago concreto a la aprobación del consejo y de los socios.',
    approval: 'Aprueba primero la mayoría absoluta del consejo habilitado al abrir y después el padrón de socios.',
    effect: 'Autoriza un único pago con categoría, destinatario e importe congelados. La ejecución es una transacción posterior.',
    flow: ['El consejo vota la revisión congelada', 'Se publica en IPFS y se abre a socios', 'Los socios aprueban y una wallet ejecuta el pago'],
    example: 'Pagar 500 MOCK al destinatario definido desde Infraestructura para reparar vestuarios.',
    timing: '7 días para votar en consejo, 7 para publicar desde su cierre programado, 7 para votar como socios y 7 para ejecutar desde ese cierre. Quórum: 50 % del padrón redondeado hacia arriba; se aprueba con más sí que no. La abstención cuenta para quórum. No reserva fondos ni aumenta el presupuesto.',
  },
  {
    id: 'delegado', title: 'Pago delegado',
    purpose: 'Pagar un gasto operativo dentro de un permiso ya concedido.',
    approval: 'El consejo autoriza previamente la delegación. El responsable decide cada pago dentro de esos límites.',
    effect: 'Transfiere MOCK y consume presupuesto. No abre una votación nueva por cada pago.',
    flow: ['El consejo asigna presupuesto y permiso', 'El responsable revisa el pago', 'El contrato comprueba los límites y transfiere'],
    example: 'El tesorero compra pelotas por 150 MOCK usando Equipamiento y un permiso de hasta 200 por pago.',
    timing: 'Se comprueban categoría, membresía, vencimiento, límite por operación, presupuesto, saldo y pausa. No existe un cupo mensual acumulado por responsable.',
  },
] as const;

export function DecisionTypes({ detailed = false, council = false }: { detailed?: boolean; council?: boolean }) {
  return <div className="decision-types" data-testid="decision-types">
    {decisionTypes.map(type => <article className="card" key={type.id}>
      <h3>{type.title}</h3>
      <p>{type.purpose}</p>
      <p><strong>Quién autoriza.</strong> {type.approval}</p>
      <p><strong>Efecto.</strong> {type.effect}</p>
      {detailed && <>
        <ol>{type.flow.map(step => <li key={step}>{step}</li>)}</ol>
        <p><strong>Ejemplo.</strong> {type.example}</p>
        <p>{type.timing}</p>
      </>}
      <Link href={type.id === 'delegado' ? '/tesoreria' : `/decisiones/nueva/${type.id}`}>
        {type.id === 'delegado' ? 'Ver pagos y permisos en Tesorería' : `${council ? 'Preparar' : 'Ver'} ${type.title.toLocaleLowerCase('es-AR')}`}
      </Link>
    </article>)}
  </div>;
}

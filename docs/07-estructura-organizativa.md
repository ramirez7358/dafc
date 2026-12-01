# Estructura organizativa del club

Estado: acordado para el MVP académico. Fecha: 2026-10-27.

## Propósito

DAFC conserva cargos reconocibles de un club comunitario y distribuye la autoridad sobre fondos y reglas. El consejo aprueba presupuestos y permisos; los responsables operativos ejecutan gastos dentro de esa autoridad delegada. El núcleo del prototipo es la tesorería programable, no un sistema general de votación.

Esta estructura describe el prototipo y no sustituye un estatuto legal ni automatiza representación jurídica, pagos bancarios o cumplimiento normativo. Todos los fondos de la demo son tokens mock en Anvil.

## Cargos y participantes

| Cargo o participante | Función organizativa | Facultades en el prototipo |
| --- | --- | --- |
| Socio | Integrar la comunidad del club. | Aportar fondos y consultar movimientos; puede ser designado consejero o recibir una delegación. La membresía por sí sola no permite gastar ni modificar reglas. |
| Presidente | Representar al club y coordinar el consejo; impulsar presupuestos y proyectos. | Integra el consejo y tiene una aprobación, con el mismo peso que los demás consejeros. Sin voto de desempate, veto ni autorización unilateral. |
| Secretario | Organizar y dar seguimiento a las decisiones. | Integra el consejo y aprueba acciones estructurales bajo el umbral. Revisa las solicitudes de ingreso y las aprueba o rechaza individualmente. El cargo no otorga facultad de gasto. |
| Vocal | Participar en las decisiones y la supervisión comunitaria. | Integra el consejo; propone y aprueba acciones estructurales. El cargo no otorga facultad de gasto. |
| Tesorero | Administrar operativamente los fondos autorizados. | Ejecuta pagos en las categorías delegadas, respetando presupuesto restante, límite por operación y vigencia. |
| Responsable deportivo o de proyecto | Gestionar gastos de una actividad concreta. | Opera con una delegación acotada, por ejemplo para Equipamiento. No decide tácticas deportivas on-chain ni obtiene acceso automático a fondos de campañas. |
| Donante o aportante externo | Financiar una campaña comunitaria. | Aporta y reclama reembolso si la campaña falla, según sus reglas. No adquiere membresía ni autoridad por aportar. |
| Auditor público | Examinar movimientos y reglas públicas. | Consulta estado y eventos sin requerir membresía ni un permiso especial. |

Las funciones de representación y organización se realizan fuera de cadena. No se registran datos personales, actas sensibles ni datos de menores on-chain.

## Consejo fundador y separación de funciones

- Tres socios distintos ocupan los cargos de presidente, secretario y vocal.
- El umbral inicial es de dos aprobaciones de consejeros distintos sobre la misma operación.
- El tesorero es un cuarto socio, distinto de los tres consejeros, en la configuración inicial del MVP.
- Una aprobación repetida de la misma cuenta no suma autoridad.
- Ningún consejero, incluido el presidente, puede modificar reglas o disponer de fondos por su cuenta.
- No existe un superadministrador ni un privilegio permanente del desplegador que permita eludir al consejo.

Desde el esquema 7, quien ocupa el asiento de Secretaría decide las solicitudes de ingreso. La aprobación habilita a la wallet a activar su membresía con el primer pago. El consejo autoriza bajas, asignación de presupuestos, otorgamiento y revocación de delegaciones y cambios en su composición. Los cambios del consejo deben respetar el umbral vigente y las restricciones que impidan dejarlo inoperable.

La membresía no confiere una votación general de todos los socios en el MVP. Los procesos electorales, mandatos y representación formal quedan fuera de la implementación inicial.

## Cargos y permisos técnicos

Los cargos describen responsabilidades organizativas; los contratos verifican membresía, pertenencia al consejo y delegaciones explícitas. El título de presidente o tesorero no es una autorización implícita para transferir tokens.

Tesorero y responsable deportivo utilizan el mismo mecanismo técnico de delegación, definido por cuenta autorizada, categoría, límite por transacción y vencimiento. El presupuesto restante de la categoría limita el gasto acumulado. No se supone un cupo mensual ni un presupuesto individual adicional.

Durante todo el MVP, ningún consejero puede recibir una delegación operativa (ADR-008, aprobado el 2026-10-30). Para asumir como consejero, un delegado debe tener sus permisos anteriores invalidados permanentemente. Ampliar una categoría compartida beneficia a todos sus delegados, sin presupuestos individuales; quienes aprueban no son sus ejecutores.

La revocación o expiración impide nuevos pagos. La baja de un socio impide nuevas acciones autorizadas como miembro, sin borrar el historial. El reingreso inicia una nueva generación y no reactiva permisos antiguos; tampoco se pierden derechos a reembolso. Ningún delegado puede aumentar su presupuesto, renovar su permiso ni ampliar las categorías autorizadas por sí mismo.

## Ejemplo de operación

1. Dos de los tres consejeros aprueban reservar 1.000 tokens mock para Cancha.
2. El consejo autoriza al tesorero a pagar hasta 200 tokens mock por operación durante 30 días.
3. El tesorero paga 150 tokens mock por alquiler: el presupuesto restante baja a 850.
4. Un pago de 250 tokens mock falla por superar el límite por operación.
5. Un pago por una categoría no delegada, con presupuesto insuficiente o permiso vencido también falla.
6. El consejo revoca la delegación; el tesorero ya no puede ejecutar nuevos pagos con ella.

Varios pagos válidos pueden consumir el presupuesto completo: el límite por operación no impide fraccionar gastos. Los eventos permiten auditar las operaciones, pero no demuestran la entrega real de un bien o servicio.

## Políticas complementarias aprobadas el 2026-10-30

- Consejo de tres, umbral 2 o 3; reemplazo atómico por socio activo, distinto y elegible. Reemplazar al consejero antes de su baja; cambios de consejo/umbral invalidan operaciones pendientes.
- Incompatibilidad consejo/delegaciones durante el MVP. La alternativa de abstención de consejeros beneficiados no fue adoptada.
- Admisión de identidades fuera de cadena por la organización, alta de wallet por gobernanza; no se demuestra unicidad de personas mediante contratos.
- Cargos mediante etiquetas genéricas y direcciones en configuración local; permisos efectivos consultados on-chain, sin nombres personales ni documentos o sus hashes on-chain.
- Compatibilidad futura de cargos, procedimientos electorales, mandatos y recuperación de claves quedan fuera del MVP. Umbral 3 puede bloquearse si se pierde una clave.

Una mayoría del consejo puede coludirse. El umbral reduce la autoridad individual; no garantiza prevención absoluta de fraude.

## Referencias

- [Producto](01-producto.md)
- [Arquitectura](02-arquitectura.md)
- [Contratos](03-contratos.md)
- [Criterios de aceptación](05-criterios-aceptacion.md)
- [Decisiones: ADR-005](06-decisiones.md#adr-005--estructura-organizativa-y-separación-de-autoridad)

## Extensión A — Matriz propuesta de participación

Prompt 11, 2026-11-01. V1–V8 aprobadas explícitamente por el usuario; no cambia todavía
las facultades implementadas. La frase anterior sobre falta de votación general
describe el MVP original. Una consulta no reemplaza aprobaciones del consejo.

| Actor | Sugerir tema | Abrir on-chain | Votar | Leer | Autorizar/ejecutar fondos |
| --- | --- | --- | --- | --- | --- |
| Socio común | Fuera de cadena | No directamente | Uno si estaba en padrón | Público | Membresía no concede permiso |
| Presidente/secretario/vocal | Fuera de cadena y propuesta tipada | Solo mediante Governance con umbral vigente, sin privilegio individual | Uno si elegible; sin desempate ni peso adicional | Público | Aprueban acciones tipadas; no reciben delegación operativa |
| Tesorero/delegado | Fuera de cadena como socio | No | Uno si elegible, aun si su delegación expiró | Público | Solo permiso operativo vigente; resultado consultivo no lo amplía |
| Cuenta dada de baja después de apertura | Sin derecho actual como socio | No | Conserva voto histórico único | Público | Baja invalida permisos operativos según reglas anteriores |
| Alta posterior / externo / donante sin membresía | Sin derecho de iniciativa como socio en esta propuesta | No | No en esa consulta | Público | Aportar no concede autoridad; reembolsos siguen sus reglas |
| Desplegador / ejecutor externo | No por ese rol | Puede ejecutar operación ya aprobada, sin alterar contenido/padrón | Solo si además era socio elegible | Público | Sin privilegio residual |

El consejo conserva autoridad de agenda, admisión y decisiones estructurales,
con riesgos de censura, colusión y exclusión previa al snapshot. Una baja durante
consulta conserva el derecho histórico consultivo, excepción acotada a esa
consulta: no restaura membresía ni facultades de gasto. Sin delegación política.

Si se aparta de una orientación, se propone exigir una justificación pública
organizativa, sin plazo o sanción contractual en esta versión. No se presenta
una publicación individual como respuesta institucional autenticada. Su canal,
umbral, plazo, revisiones y vínculo a operaciones se resuelven en el prompt 14;
no son prerrequisitos simulados ni garantías de los prompts 12/13.

## Actualización B/12 — 2026-11-01

La especificación A/11 anterior conserva su fecha y estado histórico al redactarse.
El prompt 12 implementó contratos, snapshots y exportación conforme a V1–V8;
[API efectiva](03-contratos.md#implementación-b12--consultas-no-vinculantes) y
[verificación B/12](10-desarrollo-local.md#cierre-b12--contrato-de-consultas).
Se verificaron los aspectos contractuales de VOT-01–11; los de interfaz,
descarga de metadatos y VOT-12 siguen pendientes del prompt 13. No se declara
completa la aceptación integral de la extensión ni se modifica la evaluación
histórica del MVP. Sin nuevas reglas de producto/autoridad/custodia ni ejecución
automática de prompts 13–16.

## Actualización C/13 — interfaz de consultas

El prompt 13 implementa lista/detalle, apertura tipada mediante consejo, votos
públicos únicos y resultados consultivos sobre B/12. Validación de contenido
por bytes exactos/JSON y controles de cuenta/red/instancia, sin nuevas
autoridades ni cambios de contrato. Las secciones A/B anteriores conservan
su estado histórico. [Demo y verificación C/13](10-desarrollo-local.md#cierre-c13--dashboard-de-consultas);
[matriz de evaluación](09-evaluacion.md#evaluación-c13--interfaz-consultiva).
Los prompts 14–16 y las fichas/respuestas P1–P7 no se implementan en C/13.

## Permisos D/14

Diseño documental de P1–P7 aprobadas, 2026-11-01; pendiente de E/15 y F/16.
No altera incompatibilidades, composición de tres, umbral 2 o 3 ni permisos
de gasto. Apertura V2 y elegibilidad V4 siguen vigentes.

| Actor | Preparar/publicar copia editorial | Abrir consulta | Responder institucionalmente / sustituir | Leer / operaciones |
| --- | --- | --- | --- | --- |
| Socio | Sugerir ficha off-chain y conservar borradores/copias; sin registro de autor autenticado | No directamente | Puede opinar off-chain; no registrar decisión del consejo | Lectura pública, voto si elegible; sin gasto implícito |
| Consejero individual, cualquier cargo | Preparar/validar bytes públicos; autoría sigue declarada | Propone acción tipada, no aprueba implícitamente | Después del cierre propone/aprueba explícitamente acción tipada; solo una aprobación | No puede ejecutar sin umbral ni recibir delegación |
| Consejo por umbral vigente | Selecciona ficha exacta y sus correcciones | Autoriza apertura con URI/hash/título inmutables | Autoriza aceptar/rechazar/diferir, contenido, revisión y predecesor; sin poder de editar historia | Cada gasto conserva autorización y operador separados |
| Secretario / presidente | Coordinar copias, plazos y explicaciones fuera de cadena | Mismo peso que vocal | No publica decisión unilateral; una opinión propia no es respuesta institucional | Cargo sin autoridad adicional |
| Tesorero / delegado | Sugiere como socio, declara conflictos de forma genérica | No | Sin autoridad de respuesta; aceptar su sugerencia no amplía permiso | Solo pagos ya delegados dentro de límites |
| Externo / desplegador | Puede alojar copias, sin atribuir iniciativa de socio o autenticación por hacerlo | Ejecuta operación previamente autorizada | Puede ejecutar respuesta ya autorizada sin cambiar payload | Lee sin wallet; aportes/reembolsos conservados |
| Consejo entrante | Conserva copias y versiones anteriores | Mismas reglas | Hereda dueAt/reviewAt; nueva operación si la anterior quedó invalidada por versión | Respuestas ejecutadas anteriores permanecen históricamente institucionales |

Publicar una copia JSON es una acción fuera de cadena sin ACL del protocolo;
la iniciativa organizativa se reconoce a socios, pero cualquiera puede copiar
bytes. Abrir mediante umbral autentica el compromiso del consejo, sin probar
quién redactó la ficha. El secretario puede coordinar publicación, nunca
reemplazar con una marca editable la aprobación institucional.

Deberes organizativos: responder en siete días desde cierre, justificar toda
decisión y apartamiento, declarar conflictos relevantes de forma genérica,
revisar diferimientos y mantener copias accesibles. El contrato solo impone
umbral, cierre, integridad referenciada, ventana de revisión e historial; no
obliga a responder ni prueba sinceridad del motivo o conflictos. No publicar
datos personales, sensibles, de menores o hashes de sus documentos.

No hay recusación automática ni cambio de quién aprueba por declarar conflicto.
Una política que altere quórum/composición requerirá decisión de alcance nueva.
Se mantiene incompatibilidad consejo/delegación; colusión y beneficiarios
indirectos no se detectan. Detalle de plazos, correcciones y referencias en
[contratos](03-contratos.md#especificación-d14).

## Permisos implementados F/16

La matriz D/14 ahora tiene registro institucional por acción 18. Consejero
propone sin aprobación implícita; umbral explícito vigente autoriza; cualquier
wallet ejecuta sin cambiar payload. Socio, tesorero y desplegador no publican
unilateralmente. Reemplazos de consejo/umbral invalidan respuestas pendientes,
conservando respuestas ejecutadas y fechas heredadas. El registro no añade
recusaciones, permisos operativos, sanciones por silencio o autoridad económica.

## Cuotas mensuales — diseño histórico del 2026-11-03

La membresía nueva se obtiene pagando la cuota del mes calendario UTC desde
la propia wallet, sin admisión por consejo. Gracia de 10 días; mora restringe
participación nueva y permisos operativos, conservando historia y voto ya
incluido en un padrón. La wallet es la única identificación del prototipo.
Las reglas originales y excepciones de bootstrap están en
[decisiones](06-decisiones.md#membresía-mensual-por-wallet--2026-11-03);
las secciones anteriores conservan el comportamiento histórico.

# Producto y visión

## Problema
Los clubes comunitarios requieren recaudar cuotas, financiar actividades y delegar gastos. Los socios suelen depender de administradores para conocer el destino de fondos y hacer cumplir presupuestos. DAFC explora un modelo de custodia digital compartida y autorización programable; no presupone que blockchain solucione la contabilidad fuera de cadena.

## Usuarios y roles
- Socio: solicita el ingreso con nombre, apellido, fecha de nacimiento y email. Si Secretaría aprueba la wallet, la primera cuota activa la membresía. Puede participar al día o en gracia y conserva el historial durante la mora.
- Consejo de gobernanza: presidente, secretario y vocal como tres socios distintos; las decisiones iniciales requieren dos de tres aprobaciones. Secretaría decide individualmente las solicitudes de ingreso. Las decisiones estructurales y los presupuestos siguen el umbral del consejo.
- Tesorero: socio distinto de los consejeros durante todo el MVP; propone o ejecuta pagos dentro de categorías y límites aprobados, sin poder ampliarlos por sí mismo.
- Responsable deportivo: opera dentro de presupuesto delegado, sin modificar sus límites.
- Donante/patrocinador: aporta a un proyecto, sin adquirir automáticamente derechos de gobierno.
- Auditor público: consulta movimientos on-chain, sin acceso a información privada.

Las funciones organizativas y los permisos técnicos se detallan en [Estructura organizativa](07-estructura-organizativa.md). Los cargos no conceden permisos de gasto automáticamente.

## Seis pilares
1. **Socios digitales**: membresía por cuota mensual no transferible, gracia de diez días, mora, roles y derechos de consulta. La baja impide nuevas acciones, sin borrar el historial.
2. **Tesorería autónoma**: cuotas y aportes en ERC-20 mock; categorías presupuestarias; límites de gasto; ejecución verificable.
3. **Financiamiento deportivo**: proyectos específicos (equipamiento, inferiores, infraestructura) con fondos asignados y condiciones de retiro.
4. **Gestión deportiva delegada**: permisos acotados por rol, categoría, importe y vigencia. Decisiones tácticas y deportivas quedan fuera de cadena.
5. **Proyectos comunitarios**: campañas abiertas a aportantes externos, con objetivo y vencimiento; devolución cuando no se alcanza el objetivo, en el prototipo.
6. **Administración auditable**: eventos y vistas de aportes, aprobaciones, asignaciones y pagos, con trazabilidad de actores.

## MVP
Crear club, alta/baja de socios, aportes mock, presupuestos por categoría, delegaciones temporales, ejecución de pagos autorizados, una campaña comunitaria con éxito/reembolso y dashboard de movimientos.

## Fuera de alcance
Club profesional real, jugadores como activos, derechos federativos, propiedad económica de futbolistas, votación deportiva, integración bancaria, KYC, impuestos, contratación laboral, pagos fiat, seguridad de producción y tokenización especulativa.

## Hipótesis de investigación
Una tesorería programable con roles delegados reduce la capacidad de un administrador de ejecutar gastos fuera de presupuesto y permite auditar operaciones on-chain, a cambio de costos y complejidad adicionales.

## Riesgos
Adopción y usabilidad de wallets; custodia de claves; pagos fuera de cadena; privacidad; identidad duplicada; colusión del consejo; oráculos sobre cumplimiento de hitos; fallos de contratos; limitaciones legales argentinas. No afirmar prevención absoluta de fraude.

## Precisiones aprobadas el 2026-10-30
La admisión de identidades se realiza fuera de cadena; el contrato no prueba unicidad de personas. El reingreso no reactiva permisos antiguos. Consejo y delegaciones operativas son incompatibles durante el MVP. Las campañas tienen beneficiario fijo, éxito al alcanzar exactamente la meta antes del vencimiento y reembolso individual si fracasan; la pausa no bloquea esos reembolsos. No se incluyen firmas off-chain, cupos periódicos, elecciones, mandatos, recuperación de claves ni verificación por hitos/oráculos. Véanse ADR-006–ADR-013.

## Extensión A — Consultas de socios (propuesta del prompt 11)

Fecha: 2026-11-01. Especificación V1–V8 **aprobada explícitamente por el usuario**;
no implementada. El MVP y su evaluación histórica conservan su alcance.
Las decisiones V1–V8 se reúnen en [decisiones](06-decisiones.md#especificación-del-prompt-11--aprobada).

Se propone consultar a todas las wallets admitidas al abrir cada consulta:
un voto sí/no/abstención, público e inmutable, con igual peso para socio,
consejero y tesorero. Ni aportes ni tokens dan derechos adicionales. El
resultado orienta al consejo; no autoriza gastos, presupuestos, permisos,
altas/bajas ni cambios de consejo. No constituye una elección.

Cualquier socio puede sugerir un tema fuera de cadena. La apertura on-chain
requiere una operación tipada del consejo con su umbral vigente. Esta primera
versión prioriza control de spam y simplicidad; acepta que el consejo filtre
la agenda. No incluye recepción on-chain de iniciativas de todos los socios.
Se propone una separación mínima global de 24 horas entre aperturas exitosas,
sin tasas, depósitos ni compra de derechos. El consejo fija una duración de
3 a 14 días enteros, recomendada de 7 días, comprometida en la operación.

El padrón es histórico: una baja posterior no elimina el derecho a votar en
esa consulta ni borra votos; un reingreso no concede otro voto. Las altas
posteriores esperan una nueva consulta. Esto limita la exclusión durante la
consulta pero mantiene el riesgo de admisiones/bajas estratégicas antes de
abrirla. Se elige conservar ese derecho aunque contradiga la regla general
de bajas del MVP para acciones futuras: la excepción solo aplica a consultas
ya abiertas, nunca a permisos operativos ni a consultas posteriores.

Quórum propuesto: al menos el 50 % del padrón redondeado hacia arriba,
contando abstenciones. Sí > no orienta favorablemente; no > sí, desfavorablemente.
Sin quórum, empate o solo abstenciones: sin conclusión. Fórmulas y ejemplos
en [contratos](03-contratos.md#extensión-a--especificación-propuesta-de-clubvoting).
No hay cancelación, edición, cambio de voto, pausa ni cierre anticipado.

Título y referencia a motivación/resultado esperado son públicos y quedan
congelados al abrir. No incluir datos personales, documentos sensibles,
datos de menores ni hashes de esos documentos. Votos y wallets son visibles;
no hay voto secreto, resistencia a coerción ni prueba de persona única.
Delegación política, elecciones, recuperación de claves e hitos quedan fuera.

El consejo debería justificar públicamente apartarse de la orientación.
En esta extensión es una obligación organizativa sin sanción ni garantía
contractual; no existe aún canal institucional autenticado en la aplicación.
Los prompts 14–16 definen fichas y respuesta institucional por separado; no se
implementan ni aprueban por ejecutar el 11. Si se aprueba el 14 antes del 12,
coordinar metadatos e identificadores antes de congelar su ABI.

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

## Extensión D/14 — Fichas y respuesta institucional

Especificación desarrollada el 2026-11-01 dentro de P1–P7 ya aprobadas.
Esta entrega es documental; E/15 y F/16 siguen sin implementar. Las secciones
anteriores conservan su estado histórico. No quedan decisiones P1–P7 pendientes.

Una ficha pública describe problema, objetivo, alternativas (incluida mantener
la situación actual), riesgos, resultado esperado y criterios de éxito. Puede
solicitar un gasto mock o no tener gasto. Cualquier socio prepara sugerencias
fuera de cadena; el consejo selecciona los bytes y abre por umbral conforme a
V2. La autoría declarada no es identidad autenticada ni aprobación institucional.
Un borrador se edita; cada versión publicada se conserva. La consulta compromete
sus bytes exactos: corregir contenido publicado crea otra versión y cambiar lo
sometido a voto exige otra consulta, con los plazos y cooldown de Voting.

Tras el cierre el consejo debe responder en siete días corridos contados desde
`closesAt`: aceptar, rechazar o diferir, siempre con motivo, posición respecto
de la orientación y declaración genérica de conflictos. Diferir fija revisión
futura dentro de treinta días desde la respuesta efectiva. El consejo entrante
hereda los pendientes y fechas. El silencio se señala como respuesta vencida;
no causa aceptación, sanción ni gasto automático. Aceptación organizativa,
resultado consultivo y operaciones autorizadas/ejecutadas son hechos separados.

El registro mínimo por umbral acredita la decisión y el compromiso de contenido;
la explicación vive en JSON público. Su hash no acredita verdad, disponibilidad,
entrega de bienes, identidad única ni cumplimiento legal. Una opinión individual
o un commit no son respuesta institucional. Las sustituciones conservan la
respuesta anterior y requieren nueva aprobación. Las referencias opcionales a
operaciones se contrastan con la instancia real; el vínculo no prueba causalidad.

Esquemas y ejemplos normativos en [contratos](03-contratos.md#especificación-d14),
permisos en [organización](07-estructura-organizativa.md#permisos-d14),
criterios futuros en [aceptación](05-criterios-aceptacion.md#aceptación-d14)
y fases separadas en [roadmap](04-roadmap.md#plan-d14).
Sin seguimiento de entrega, hitos, elecciones, representantes, nuevas cámaras
ni votación vinculante. Solo Anvil y ERC-20 mock; ninguna transferencia nace
de una ficha, consulta, respuesta o vencimiento organizativo.

## Actualización F/16 — respuesta y trazabilidad

F/16 implementa respuesta institucional aceptar/rechazar/diferir por umbral,
justificación pública verificable e historial sin edición. Conserva plazos
organizativos de D/14 y referencias verificadas a operaciones independientes.
Aceptar no asigna ni transfiere fondos. Silencio y revisión vencida son señales
sin sanción automática. El consejo puede censurar, demorar o justificar de forma
engañosa; el registro acredita autoridad y compromiso de bytes, no verdad.
[Demo/evaluación](10-desarrollo-local.md#cierre-f16--respuesta-y-trazabilidad).

## Cuotas mensuales — diseño histórico del 2026-11-03

La membresía nueva se obtiene pagando la cuota del mes calendario UTC desde
la propia wallet, sin admisión por consejo. Gracia de 10 días; mora restringe
participación nueva y permisos operativos, conservando historia y voto ya
incluido en un padrón. La wallet es la única identificación del prototipo.
Las reglas originales y excepciones de bootstrap están en
[decisiones](06-decisiones.md#membresía-mensual-por-wallet--2026-11-03);
las secciones anteriores conservan el comportamiento histórico.

## Carnets institucionales — 2026-11-10

El primer pago de una wallet autorizada entrega un carnet NFT no transferible. Renovar cuota
no emite otro; estar en mora conserva el carnet. La baja institucional invalida
su vigencia sin destruirlo. La nueva aprobación y el pago de reingreso revalidan el mismo carnet e
identidad. El identificador no contiene datos personales ni acredita unicidad
de personas físicas. No hay recuperación de wallets en esta etapa.
La elegibilidad actual depende de registro y cuota; los padrones ya abiertos
conservan derechos históricos incluso después de mora o baja. Tener NFT no
concede cargos, permisos de gasto ni voto fuera de esos padrones.

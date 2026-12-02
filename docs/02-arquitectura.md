# Arquitectura técnica

## Stack
- Contratos: Solidity ^0.8.24, OpenZeppelin, Foundry.
- Red de ejecución: Sepolia (`deployments/sepolia.json`); Anvil solo como fixture de pruebas e2e. ERC-20 mock con 6 decimales.
- Frontend: React + TypeScript + Vite + viem; monorepo con npm workspaces.
- Backend: funciones serverless en Vercel (publicación IPFS y proxy GraphQL). Indexador: subgraph de The Graph, caché no autoritativa (ver «Lecturas, indexador y despliegue»).

## Módulos
- `ClubRegistry`: registro por wallet, cuota mensual, gracia/mora y padrón histórico; bajas por gobernanza.
- `ClubTreasury`: custodia ERC-20, categorías y ejecución de pagos.
- `ClubGovernance`: cambios estructurales aprobados mediante umbral simple de consejo; no sistema general de propuestas/votaciones.
- `CommunityProjects`: campañas y reembolsos con custodia separada de Treasury y saldos segregados por campaña.
- `MockToken`: token de prueba.

## Flujos
1. Socios ingresan pagando la cuota; el consejo configura presupuestos.
2. Socios aportan tokens a tesorería.
3. Consejo asigna presupuesto a categorías; responsable recibe permiso limitado.
4. Responsable solicita pago; contrato verifica rol, vigencia, saldo disponible y límites; registra evento.
5. Donante aporta a campaña; si alcanza meta antes del vencimiento, cualquier cuenta puede disparar el desembolso único al beneficiario fijo; si falla, donante reclama devolución.
6. Frontend lee estado y eventos on-chain.

## Principios
- Contratos son fuente de verdad para fondos digitales.
- Separar saldo libre, presupuesto asignado y fondos comprometidos a campañas; impedir doble contabilización.
- Evitar loops no acotados sobre socios o donantes en transacciones críticas.
- Chequeos-effects-interactions, ReentrancyGuard cuando aplique, SafeERC20 y controles de acceso.
- No utilizar timestamps como reloj exacto; solo para vencimientos aproximados.
- Pausa y reanudación por umbral, separadas por módulo; reembolsos de campañas fallidas disponibles incluso en pausa, sin retiro de emergencia (ADR-012).

## Decisiones técnicas aprobadas el 2026-10-30
- Operaciones tipadas con aprobaciones on-chain, vencimiento de siete días, ejecución única y versión del consejo; no executor arbitrario (ADR-006).
- Bootstrap atómico de Governance/Registry, consejo de tres, umbral 2 o 3 y enlace único de módulos posteriores (ADR-007).
- Incompatibilidad entre consejo y delegaciones durante todo el MVP; baja/reingreso sin reactivar permisos (ADR-008/009).
- Contabilidad: 0 ≤ R ≤ A ≤ B; libre F = A − R y excedente E = B − A. Transferencias directas requieren reconocimiento por gobernanza para volverse asignables en Treasury (ADR-010).
- Presupuesto acumulativo y límite por operación, sin cupos periódicos. La mención anterior de límites por período queda resuelta: son backlog.
- Campañas con meta exacta, éxito temprano, beneficiario fijo y rechazo de sobreaportes; excedentes directos separados sin rescate (ADR-011).
- Identidad autorizada fuera de cadena y cargos como etiquetas locales sin datos personales ni privilegios (ADR-013).

Véase el detalle normativo en [decisiones](06-decisiones.md). Firmas, compatibilidad futura de cargos, identidad verificable y recuperación quedan fuera del MVP.

## Estructura organizativa acordada
El consejo fundador está integrado por presidente, secretario y vocal, con umbral de dos de tres aprobaciones. El tesorero inicial es un socio distinto. Los contratos distinguen membresía, pertenencia al consejo y delegaciones operativas; el título del cargo no habilita pagos ni privilegios administrativos. No habrá un superadministrador ni autoridad residual del desplegador para eludir el umbral. Véanse [estructura organizativa](07-estructura-organizativa.md) y ADR-005.

## Frontend implementado — fase 4B

`apps/web/src/lib/chain.ts` importa el artefacto público local y valida Anvil,
chainId 31337, bloque/hash de despliegue y código de los cinco contratos. Lee
una captura coherente de estado al mismo número de bloque. Descubre socios,
categorías, propuestas y campañas mediante eventos desde el despliegue, con
consultas de hasta 2.000 bloques; consulta permisos y estados efectivos en
contratos. El historial se pagina localmente. No hay backend ni indexador.

Wallet EIP-1193 inyectada, con comprobación adicional de instancia antes de
firmar. Los cambios de cuenta/red invalidan lecturas anteriores. Se refresca
cada diez segundos, manualmente y tras transacciones; los contratos siguen
siendo la autoridad. Importes BigInt con parseo estricto y decimales on-chain;
cargos genéricos únicamente desde configuración local. Los módulos React
`features/{membership,treasury,projects,activity}` separan sus vistas.

## Extensión A — Arquitectura propuesta, no implementada

Prompt 11, 2026-11-01; V7 aprobada explícitamente por el usuario en
[decisiones](06-decisiones.md#especificación-del-prompt-11--aprobada).
Inspección real: Registry tiene `isMember`, `membershipGeneration` y eventos;
no tiene snapshots, contador histórico ni API para demostrar membresía pasada.
No existe `ClubVoting` en el código actual. La evidencia de fase 5 no evalúa
esta extensión.

Alternativas: reconstrucción de eventos en frontend no es autoridad verificable
por contrato; raíz Merkle elegida por el consejo añade confianza en el padrón
y disponibilidad de pruebas; checkpoints por bloque anterior excluyen cambios
anteriores a la apertura dentro del mismo bloque. Se recomienda un contador
monótono de **revisión por mutación de membresía**, con checkpoints on-chain
por wallet y del total de activos. Es la opción propuesta sin lista ni pruebas
externas y sin recorrer socios en transacciones.

Cada alta/baja exitosa incrementa la revisión global una vez y registra estado
activo de esa cuenta y total activo; una operación revertida no deja revisión.
Los tres fundadores se registran mediante el mismo camino, con revisiones
sucesivas. Antes del primer checkpoint una cuenta no era socia. Se conservan
`isMember` y generación y su semántica; no se usan generaciones como una
nueva identidad electoral. Consultar la última entrada cuya revisión sea ≤ r
mediante búsqueda binaria cuesta O(log h), siendo h el historial correspondiente;
escribir cada mutación cuesta O(1). El almacenamiento crece con las mutaciones,
no se promete costo de lectura constante ni historial de tamaño fijo.

Voting captura `membershipRevision()` y `memberCountAt(r)` al ejecutar la
apertura. No se toma el padrón al proponer o aprobar la operación. Estado de
membresía modificado antes de abrir entra en el snapshot; cambios posteriores
no lo modifican, incluso en el mismo bloque o timestamp. No se admite un r
aportado por el cliente. Las lecturas históricas rechazan revisiones futuras.

`ClubVoting` recibe Governance inmutable y deriva de ella Registry inmutable.
Governance agrega enlace único tipado comprobando código y ambas referencias,
y apertura tipada con aprobación/nonce/versión/vencimiento existentes. Solo el
módulo enlazado se abre desde Governance; sin inicializador público, owner,
actualización, sustitución ni privilegio residual del desplegador. Verificar
referencias no certifica código arbitrario: desplegar el código del repositorio.
Voting solo lee Registry; no llama Treasury, Projects ni `execute` de Governance,
no recibe facultades de gobernanza y no tiene executor, token, allowance,
retiros ni pagos. Las entradas públicas no son payable. ETH forzado o tokens
enviados directamente no conceden derechos ni tienen rescate en Voting.

Como Registry/Governance no son actualizables, el prompt 12 requerirá un
redespliegue local completo en Anvil propio nuevo. No se puede añadir historia
verificable retroactivamente al Registry desplegado. Se conservarán evidencia
y JSON históricos; los nuevos artefactos tendrán esquema versionado con Voting,
ABI, bloque/hash y hashes de código/build. La web deberá reconocer explícitamente
la presencia o ausencia del módulo; nunca inferirlo por direcciones de otra
instancia. Plan por fases en [roadmap](04-roadmap.md#extensión-a--plan-propuesto-para-prompts-1113).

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

## Integración C/13 — dashboard consultivo

Voting se descubre por manifiesto esquema 2 y eventos acotados, con lecturas
de consulta/resultado/elegibilidad/voto al bloque del snapshot general.
Esquema 1 mantiene el MVP y muestra ausencia del módulo. Se comprueban código,
instancia y referencias inmutables. Operaciones 16/17 se describen con su
payload tipado en Socios y consejo; proponer apertura requiere consejo vigente.

`features/voting/{Voting.tsx,metadata.ts}` separa interacción de validación de
contenido. El servidor estático de demo no es autoridad ni backend de estado.
No cambia custodias/contratos. [Decisiones técnicas](06-decisiones.md#ejecución-del-prompt-13--c13),
[verificación](10-desarrollo-local.md#cierre-c13--dashboard-de-consultas).

## Arquitectura D/14 — Diseño para E/15 y F/16

Estado: especificación documental conforme a P1–P7 aprobadas, sin código nuevo.
Se inspeccionaron `ClubGovernance.sol`, `ClubVoting.sol`, `IClubVoting.sol`,
`features/voting/metadata.ts` y los scripts existentes. Voting ya congela título,
URI y hash; sus IDs son enteros locales desde 1. C/13 acepta exactamente tres
textos. No existen fichas versionadas ni registro de respuestas en ese código.

| Alternativa de persistencia | Integridad y disponibilidad | Autoría/autoridad | Complejidad y decisión |
| --- | --- | --- | --- |
| Solo Markdown/JSON y commits | Versiones copiables; pueden desaparecer o cambiar en el servidor | Commit/JSON no prueban aprobación del consejo | Suficiente para borradores, insuficiente para P2 |
| JSON público con hash/URI en Voting | Bytes verificables; disponibilidad externa y copia pública local | Apertura por umbral compromete contenido, sin probar al autor declarado | Elegida para fichas P1/P3; sin nuevo contrato en 15 |
| JSON de respuesta y registro mínimo en Governance | Historial contractual inmutable y compromiso de bytes; explicación depende de copias | Acción tipada por umbral autentica decisión institucional | Elegida para P1/P2 en 16, reutilizando dominio/versionado existentes |
| Textos completos on-chain / módulo adicional / firmas externas | Mayor almacenamiento o nuevas fronteras de confianza; tampoco prueba verdad | Exige más API/enlaces o verificación de firmas | No elegida: no añadir backend, IPFS obligatorio ni firmas off-chain |

El registro se agrega **dentro de Governance**, con una acción cerrada
`RecordCouncilResponse=18`, mapping de respuestas y último ID por consulta.
No necesita owner, módulo enlazable adicional ni autoridad sobre custodias.
Voting conserva su ABI y comportamiento. La respuesta lee consulta/cierre/hash
del Voting enlazado. La justificación y hasta ocho referencias viven en el JSON,
no en arrays de operaciones recorridos por la transacción. Acceso directo al
predecesor evita recorrer historial al escribir. Historial/eventos crecen; UI
lee por rangos de 2.000 bloques y pagina localmente, sin prometer escala.

E/15 adapta el validador para discriminar metadatos históricos A–C y esquema de
ficha v1; conserva el transporte endurecido de C/13 y los bytes originales.
La asociación verificable nace de `(instancia Voting, consultationId, contentHash)`;
el JSON no contiene el ID de la consulta que aún no existe. Evita un hash circular.
ID estable y versión de ficha son identificadores editoriales comprometidos por
ese hash, sin un registro global de autoría o unicidad de IDs.

F/16 requiere un **redespliegue local completo**: Governance no es actualizable.
No se añade el registro al contrato B/12 vivo, ni se migra historia o fondos.
E/15 puede usar B/12 sin redesplegar. F/16 crea manifiesto esquema 3 con capacidad
de respuestas, ABI/build/código, bloque/hash y referencias verificadas. No se
deduce capacidad solo por chainId o direcciones. Esquemas 1/2 mantienen sus
recorridos; sin capacidad de respuesta muestran «registro no disponible».
ABI 3 nunca se aplica a una instancia 1/2. Las acciones 0–17 no se renumeran.
Medir runtime de Governance contra 24.576 bytes al implementar; si excede,
detener la integración y proponer revisión antes de dividir módulos o usar otro
modelo. No presumir tamaño ni build ya verificados.

Una respuesta tiene dos evidencias separadas: ancla institucional on-chain y
contenido verificado. Si falla descarga/esquema/hash, se conserva visible la
decisión registrada, pero se marca «justificación no verificable»; no se inventa
la explicación ni se promueve una referencia externa a verificada. Estado de
operaciones y plazos se lee al mismo bloque del snapshot general, con sus guardas
de wallet/red/instancia y simulación. Reutilizar `lib/transactions.ts`.

Detalles normativos en [contratos](03-contratos.md#especificación-d14),
archivos y verificaciones por fase en [roadmap](04-roadmap.md#plan-d14).

## Integración E/15 — fichas

Se implementa la parte E del diseño D/14: validador discriminado A–C/v1, lector
`ProposalSheet.tsx`, asociación por consulta/instancia/hash e historia de copias
verificadas explícitamente. Snapshot y presupuestos actuales comparten bloque;
captura histórica se consulta aparte con hash completo y degradación explícita.
No se usan direcciones de JSON como destinos RPC. El servidor sirve una lista
permitida de copias inmutables; generador editorial sin transacciones ni backend.
Sin cambios de contratos/manifiestos. Registro/respuestas F/16 siguen pendientes.
[Decisión técnica](06-decisiones.md#ejecución-del-prompt-15--e15).

## Integración F/16 — registro institucional

El diseño D/14 de respuestas se concreta en `ClubGovernance`, acción 18 y
registros inmutables con predecesor por consulta. `IResponseVoting` es una
proyección de lectura de Voting existente: conserva lógica y ABI de Voting; cambia el metadato del build por la interfaz compartida.
Escrituras O(1) respecto del historial; URI acotada, sin recorrer referencias.
Respuestas no llaman Treasury/Projects ni cambian facultades de gasto.

`response.ts` valida justificación/asociación/plazos; `Responses.tsx` presenta
ancla y contenido, historial y propuesta; `operationReferences.ts` contrasta
payload tipado completo y estados de operaciones. Lecturas al bloque común,
guardas/simulación de transacciones existentes y descargas explícitas acotadas.
Governance expone parámetros de respuesta en evento y getter, igual que las
operaciones previas. Eventos se descubren en rangos de 2.000 bloques.

Esquema de despliegue 3 requiere capacidad explícita/ABI/build/código/bloque/hash
y referencias. 1/2 mantienen sus ABI y muestran ausencia del registro. Requiere
Anvil nuevo/redespliegue completo; no actualiza instancias anteriores.
[Decisiones](06-decisiones.md#ejecución-del-prompt-16--f16) y
[reproducción](10-desarrollo-local.md#cierre-f16--respuesta-y-trazabilidad).

## Integración UI-A/17 — navegación por tareas

`App` monta un `AppProvider` único encima de `Router` y `AppLayout`. El proveedor
conserva la lógica previa de lectura por bloque común, refresco, listeners de
wallet, invalidación de cuenta/red y exclusión de escrituras concurrentes.
La navegación usa History API sin añadir dependencias. Layout contiene el
encabezado, menú, lectura, avisos y estado transaccional persistente.
`pages/RoutePage.tsx` monta una sola vista; Membership separa directorio y consejo
por prop de presentación, conservando acciones y validadores existentes.
No se modifica `lib/chain.ts` ni la estrategia de lectura en esta fase.

[Mapa real de rutas y fallback](10-desarrollo-local.md#cierre-ui-a17--rutas-y-navegación).
Los detalles por ID son destinos explícitamente pendientes de UI-D/20; no
seleccionan el primer registro como sustituto. Los formularios locales se
reinician al desmontarse; el proveedor y una transacción pendiente sobreviven.

## Integración UI-B/18 — capacidades y tablero

Inicio compone el snapshot compartido sin lecturas adicionales ni otra fuente
de estado. `lib/capabilities.ts` deriva permisos y bloqueos; los módulos de
Tesorería, Consejo, Consultas y reembolso reutilizan estas precondiciones.
El contrato/simulación revalida cada escritura. `FundsSummary` conserva una
sola base contable A=F+R y conciliación aparte. El directorio busca localmente
el historial ya descubierto. Conexión refleja lectura RPC, cuenta y red,
con timestamp de bloque separado de la hora local de lectura exitosa.
No se implementa caché incremental ni se conserva un snapshot como actual
tras fallar su validación. [Decisiones](06-decisiones.md#ejecución-ui-b18--inicio-y-capacidades).

## Integración UI-C/19 — tareas operativas

`components/forms/TokenFlow.tsx` comparte depósito/aporte; `PaymentFlow.tsx`
separa preparación, revisión y pago. Reutilizan parsers BigInt, capacidades,
`loadSnapshot`, `read` y `Send`; no hay transporte ni firma alternativos.
La inspección toma allowance al mismo bloque del snapshot y conserva los datos
económicos de revisión junto con ese bloque. Cada acción relee condiciones;
la transferencia sigue necesitando firma explícita y simulación.

`AppProvider` mantiene borradores en memoria y una generación para invalidar
revisiones/respuestas async de otra cuenta/red o tras fallo de validación.
El fallo de lectura conserva campos sin dar por vigente su revisión. La
transacción global mantiene tarea/cuenta original/hash al navegar. No hay
persistencia tras recarga, caché incremental ni cambios contractuales.
[Decisiones](06-decisiones.md#ejecución-ui-c19--flujos-operativos),
[verificación](10-desarrollo-local.md#cierre-ui-c19--flujos-operativos).

## Integración UI-D/20 — entidades enlazables

El router resuelve detalles por ID exclusivamente desde el snapshot validado;
no sigue contratos/redes indicados por parámetros de URL. `ListControls` pagina
localmente seis registros y guarda filtros/página en la URL. Consejo comparte
formularios agrupados y capacidades; detalles completan parámetros/aprobadores.
Campañas reutilizan el flujo de aporte de 19 en su detalle. Consultas conservan
validadores/transporte, separan contenido, orientación y respuesta, y requieren
revisión explícita del voto. Los componentes visibles se reinician por consulta
y cuenta; solo las copias editoriales verificadas persisten en memoria de la
sesión para contrastar predecesoras/colisiones, sin certificar historia global.
[Decisiones](06-decisiones.md#ejecución-ui-d20--listas-y-detalles).

## Integración UI-E/21 — presentación y accesibilidad

Actividad traduce eventos del snapshot común mediante `describeEvent.ts`, con
lista adaptable, filtros/búsqueda/paginación en URL y evidencia exacta desplegable.
Enlaces resuelven entidades presentes en la instancia; respuestas pertenecen a
Governance. No hay transporte o lectura alternativa ni interpretación monetaria
de enteros arbitrarios. Inicio reutiliza las descripciones para actividad reciente.
`TaskPanel` encapsula disclosures operativos no modales con foco/Escape/retorno.
Layout conserva foco al filtrar y reduce anuncios periódicos de conexión.
Los estilos adaptan permisos y evidencia a pantallas angostas sin tabla mínima.
[Decisiones y límites](06-decisiones.md#ejecución-ui-e21--actividad-y-accesibilidad).
La lectura completa y paginación local se conservan; optimización sigue en 22.

## Lecturas UI-F/22

`lib/snapshotStore.ts` conserva eventos derivados en memoria de la sesión. La
clave incluye RPC local, esquema, génesis, bloque/hash del despliegue y
direcciones/hashes de código comprobados. Cada refresco elige un bloque objetivo,
valida código y referencias a ese bloque y consulta todas las vistas de estado
con su número explícito. Las capturas presupuestarias históricas siguen aparte.

La caché comprueba el hash de su último bloque antes de ampliar el historial en
rangos de hasta 2.000 bloques. Deduplica por bloque/transacción/logIndex; solo
confirma el rango después de completar todas las vistas y volver a comprobar
el hash objetivo y el origen. Un fallo parcial no avanza el cursor. Retroceso,
hash de checkpoint distinto o clave distinta descartan la historia y fuerzan
reconstrucción desde el origen validado. Una generación de historia invalida
revisiones de formularios y copias editoriales al reconstruir una rama.

`AppProvider` mantiene un intervalo compartido de diez segundos en Anvil y una
cola que agrupa solicitudes: una activa y como máximo un seguimiento para la
identidad más reciente o una transacción terminada. En Sepolia no hay refresco
periódico: la lectura inicial, el botón manual y las lecturas posteriores a
transacciones o cambios de cuenta/red siguen disponibles para limitar
solicitudes al RPC público.
Generaciones descartan respuestas tardías; la cuenta/red asociada al snapshot
se comprueba también al renderizar. Cambiar cuenta/red retira datos personales
anteriores. Una falla transitoria retiene la última captura de esa identidad
con aviso, bloque y fecha, y bloquea escrituras/revisiones. Error de
instancia/código/historia conocida invalida la captura en vez de usarla como
fallback. Los refrescos disponibles pasan por la misma cola; la validación y
simulación de firma siguen vigentes. Si un refresco comienza durante el preflight
explícito de un formulario, Send espera su resultado y comprueba de nuevo
identidad, red y vigencia antes de continuar; no pierde la acción por ese cruce.
Una lectura normal no deshabilita brevemente los fieldsets: la firma espera el
refresco vigente. No hay reintentos internos ilimitados ni polling por ruta.

La caché no persiste tras recarga, no almacena estado contractual como autoridad
y no añade backend. Las vistas de todas las entidades y la paginación local
siguen creciendo con el historial; no se promete escala ilimitada. Resultado y
medición reproducible en [cierre UI-F](10-desarrollo-local.md#cierre-ui-f22--lecturas-y-verificación).

## Actualización: cuotas mensuales — 2026-11-03

La membresía nueva se obtiene pagando la cuota del mes calendario UTC desde
la propia wallet, sin admisión por consejo. Gracia de 10 días; mora restringe
participación nueva y permisos operativos, conservando historia y voto ya
incluido en un padrón. La wallet es la única identificación del prototipo.
Las reglas vigentes y excepciones de bootstrap están en
[decisiones](06-decisiones.md#membresía-mensual-por-wallet--2026-11-03);
las secciones anteriores conservan el comportamiento histórico.

La contabilidad de cuotas vive en Registry, con custodia exclusiva en Treasury.
CalendarMonth convierte segundos de bloque a mes gregoriano UTC en tiempo
constante. El manifiesto 4 exige capacidad explícita, ABI/builds fijados de
Registry/Treasury/Voting, tarifa, gracia y referencias verificadas al bloque
común. El frontend no deduce mora con el reloj del navegador.

La lectura de instancias esquema 3 conserva las huellas canónicas de esa
versión en legacyResponseBuild.ts; las huellas nuevas solo validan esquema 4.
Así la interfaz existente sigue usable mientras se prepara un nuevo despliegue.
No se deduce soporte de cuotas a partir de la ABI de un esquema anterior.

## Carnet institucional — esquema 6

Registry construye ClubMembership y ClubEligibility como referencias inmutables.
Governance conserva su enum y autoridad; no recibe lógica NFT. Treasury mantiene
custodia mock y Binding; ambos circuitos electorales consultan Eligibility para
padrón histórico/contador y guardan el voto de socios por memberId.

Membership separa identidad, controlador, token y validez. No tiene facultades
financieras, cargos, cambios de wallet ni desbloqueo. Registry sigue siendo la
fuente de cuotas, generaciones, checkpoints y períodos. Eligibility no almacena
una segunda contabilidad, caducidad o suspensión. La baja conserva NFT/historia;
la mora solo afecta derechos actuales calculados por Registry.

El frontend lee todos los datos al bloque común con la cola de AppProvider y
EventStore existentes. Su clave ya incluye esquema, direcciones y code hashes:
los módulos nuevos participan sin un segundo caché ni backend. La transacción
existente de cuota emite el carnet; no existe una segunda firma para mintearlo.
Los builds históricos 4/5 quedan fijados en legacyMembershipBuild.ts, y esquema
6 valida además Membership/Eligibility y sus enlaces. No hay migración de votos.

### Faucet de MOCK en la interfaz — 2026-11-29

En las instancias de prueba Anvil/Sepolia, Socios puede llamar `MockToken.mint`
para la cuenta conectada, ingresando la cantidad en el formulario. La operación
usa el flujo transaccional común, validación de instancia, simulación y firma en
la wallet; no crea membresía, voto, rol ni permiso. La pantalla prioriza el
carnet vigente; debajo presenta la obtención de MOCK y su visualización en
MetaMask como opciones plegables separadas. `wallet_watchAsset` solicita que
MetaMask muestre el ERC-20 y se ofrecen instrucciones manuales si no está
disponible. No se modifica el contrato: su `mint` sigue siendo público e
ilimitado, por lo que la UI no es una barrera de seguridad ni es apto para
activos reales. No habilitar en mainnet.

## Lecturas, indexador y despliegue — 2026-12-01

```
Navegador (SPA en la CDN de Vercel)
 ├─ /api/graphql  → función → subgraph The Graph (Sepolia)   [consultas fijas, caché CDN, clave oculta]
 ├─ /api/*/publish → función → Pinata (+ nonces en Upstash)   [PINATA_JWT oculto]
 ├─ RPC Sepolia (VITE_DAFC_RPC_URLS, fallback) + Multicall3   → estado vivo y verificación previa a firmar
 └─ Wallet EIP-1193 → firma y envía
```

- `lib/chain.ts` carga `deployments/sepolia.json`. El cliente viem agrupa
  lecturas del mismo bloque con Multicall3; `validateDeployment` completo una
  vez por sesión y luego solo el hash del bloque de despliegue.
- Historial: `historyThrough` siembra rangos grandes desde el indexador
  (`lib/indexer.ts`) tras comprobar su bloque cabeza contra la RPC, completa la
  cola con `getLogs` y vuelve a RPC ante cualquier problema. `EventStore` se
  persiste en IndexedDB (`lib/persist.ts`) y se revalida por hash al cargar.
- `indexer/`: `npm run indexer:build` genera ABI, `subgraph.yaml` y mapeos
  desde el manifiesto; entidad única `Log` con argumentos ABI-codificados.
- `apps/web/scripts/vercel-output.mjs` produce `.vercel/output`: estáticos,
  rutas (cabeceras de seguridad, assets inmutables, fallback SPA) y funciones
  empaquetadas desde `server/vercelEntry.ts`.
- Medición contra Sepolia vía RPC gratuita (página de inicio): antes 195
  solicitudes y ~34 s; ahora carga en frío 62 sin indexador o 37 + 2 al
  indexador, y refresco en sesión 20 solicitudes, todas las lecturas en lotes
  Multicall3.

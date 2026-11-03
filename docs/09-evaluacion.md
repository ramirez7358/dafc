# Evaluación académica y cierre — fase 5

Fecha: 2026-10-31. Evaluación interna del MVP local, conforme al prompt 10 y
ADR-006–014. Solo mock ERC-20 y Anvil; sin despliegues públicos, cambios de
custodia o autoridad, commits ni PRs remotos. Las pruebas nuevas documentan
límites ya aceptados; no se modificaron contratos ni frontend.

## Método y reproducción

Se inspeccionaron los cinco contratos, los handlers y pruebas de Foundry,
los scripts de despliegue/demo y el recorrido de navegador. La base previa pasó
`npm run check` con 62 tests. Se agregaron dos tests de brechas de evidencia:
pérdida de clave con umbrales 2/3 y colusión de mayoría con delegado. Los tests
de fraccionamiento, reentrancia, expiración y aislamiento ya existían.

Versiones observadas: Node 24.19.0, npm 11.17.0, Forge/Cast/Anvil 1.8.5
(`51a52c59cffd940f76eddd0b4bb1791aa4b5ac7f`), solc 0.8.24, EVM cancun,
optimizador habilitado con 200 runs, sin via-IR para build/gas. OpenZeppelin
5.0.2 (`dbb6104ce834628e473d2173bbc9d47f81a9eec3`) y forge-std 1.9.7
(`77041d2ce690e692d6e03cc812b57d1ddaa4d505`), submódulos coincidentes.
Dependencias web fijadas en lockfile; [inventario](evidencia/fase-5/dependencias.json),
[configuración base efectiva](evidencia/fase-5/configuracion.json) y
[guía de entorno](10-desarrollo-local.md#versiones-fijadas).

Desde la raíz, restaurar primero con `nvm use`,
`git submodule update --init --recursive` y `npm ci`, como indica la guía.
Comandos de evaluación (los JSON existentes de despliegue se conservan):

```sh
FOUNDRY_FUZZ_SEED=0xdafc10 npm run check
forge test --root contracts --match-test 'test(LostKey|Colluding)'
forge test --root contracts --gas-report --no-match-path 'test/*.invariant.t.sol' --fuzz-seed 0xdafc10
FOUNDRY_INVARIANT_RUNS=256 FOUNDRY_INVARIANT_DEPTH=128 forge test --root contracts --match-path 'test/*.invariant.t.sol' --fuzz-seed 0xdafc10
forge coverage --root contracts --exclude-tests --report summary --report lcov --fuzz-seed 0xdafc10
npm run web:test
npm run demo:test-guards
```

La semilla explícita es `0xdafc10`; fuzz ordinario: 256 casos por función.
Invariantes base: 128 secuencias × profundidad 64; ampliadas: 256 × 128,
`fail_on_revert=true`. Foundry agrupa las dos propiedades de Governance en
una campaña. Los tres handlers ampliados ejecutan 32.768 llamadas cada uno
(98.304 en conjunto), con chequeos tras pasos y modelos de historial propios.
Los rechazos esperados se capturan dentro de los handlers; cero reverts del
handler no significa que no se hayan probado acciones rechazadas.

La semilla permite repetir entradas con las mismas versiones y configuración;
no se promete identidad de tiempos de ejecución, timestamps, hashes de la
demo ni resultados de gas entre instancias con calldata diferente. Las
pruebas aleatorias exploran un espacio acotado: Governance usa ocho cuentas,
Treasury tres categorías y Projects tres campañas/tres aportantes. Treasury
combina contabilidad, delegación y pagos; cambios de tiempo, consejo,
membresía y pausa de Treasury tienen pruebas deterministas separadas.

## Resultados ejecutados

Todos los comandos de cierre terminaron con salida 0:

| Verificación | Resultado real | Evidencia |
| --- | --- | --- |
| `FOUNDRY_FUZZ_SEED=0xdafc10 npm run check` | Formato/build Solidity, 64 tests Foundry en ocho suites, 0 fallos/omitidos; typecheck y build web correctos. Cinco funciones fuzz × 256 casos. Invariantes base: 8.192 llamadas por handler. | [check.txt](evidencia/fase-5/check.txt) |
| Tests de brechas | Dos tests correctos: clave perdida y colusión; sin modificar reglas de contratos | [brechas.txt](evidencia/fase-5/brechas.txt) |
| Gas report | 60 tests funcionales correctos, cinco suites; sin handlers | [gas.txt](evidencia/fase-5/gas.txt) |
| Invariantes ampliadas | 256 secuencias × 128 pasos por cada uno de tres handlers; 98.304 llamadas totales, 0 reverts no capturados. Foundry contabiliza cuatro tests, incluidas las propiedades agrupadas de Governance y el recorrido determinista de Projects; 0 fallos/omitidos. | [invariantes.txt](evidencia/fase-5/invariantes.txt) |
| Cobertura | 64 tests correctos; 99,30 % líneas, 98,50 % sentencias, 93,70 % ramas, 100 % funciones del alcance Solidity informado | [cobertura.txt](evidencia/fase-5/cobertura.txt) |
| `npm run web:test` | Cuatro tests de Chromium correctos; demo 4A regenerada/verificada en Anvil aislado, restauración de artefactos al salir | [dashboard.txt](evidencia/fase-5/dashboard.txt) |
| `npm run demo:test-guards` | Rechaza RPC externo/path/HTTPS, cadena incorrecta y artefactos de instancia reiniciada | [guardas.txt](evidencia/fase-5/guardas.txt) |
| `node scripts/local/evaluate-receipts.mjs` con RPC aislado | 99 recibos verificados; lectura sin transacciones | [recibos.txt](evidencia/fase-5/recibos.txt) |
| `forge build --root contracts --sizes` | Governance 15.262 B, Registry 1.002 B, Treasury 7.783 B, Projects 4.971 B, MockToken 1.883 B de runtime; todos bajo 24.576 B | [tamanos.txt](evidencia/fase-5/tamanos.txt) |

La demo contiene **17 intentos negativos minados**, con diez errores custom
distintos comprobados también en simulación. Ese es un conteo del escenario
reproducible, no un total inventado de todas las aserciones negativas de los
tests. Las cinco suites funcionales contienen además rechazos de acceso,
temporales, contables y de tokens adversariales.

Persisten avisos de análisis estático revisados: timestamps para vencimientos,
igualdad deliberada de balances exactos, comprobación de referencias por
`code.length`, guard después de `onlyGovernance` sin llamadas externas, lectura
temporal en pruebas con `vm.warp` y fuente de solo imports sin AST. El build
web avisa por un bundle de 592,41 kB y externalización de `node:worker_threads`
en una dependencia. No impidieron build ni recorridos de navegador; no se
declara optimización ni aptitud de producción.

El recorrido de navegador inicia sus propios Anvil/Vite (18545/15173), genera
la demo de diez pasos y restaura los dos artefactos de `deployments/` al salir.
El escenario automatizado incluye 99 transacciones, 17 reverts esperados con
errores exactos y 119 eventos. Evidencia conservada de esta ejecución:
[demo](evidencia/fase-5/demo-report.json),
[navegador](evidencia/fase-5/dashboard.txt). Sus hashes identifican una cadena
histórica de pruebas; no se presupone que siga viva.

## Matriz del escenario principal

Las filas A01–A10 corresponden literalmente a los pasos de
[criterios de aceptación](05-criterios-aceptacion.md). `seed.mjs` verifica por
RPC estado y recibos; `export.mjs` decodifica los eventos. Todos los pasos
figuran `passed` en el informe conservado.

| ID | Criterio | Evidencia reproducible | Estado |
| --- | --- | --- | --- |
| A01 | Despliegue, tres fundadores y umbral 2 | `ClubGovernanceTest.testBootstrapAtomicAndNoDeployerPrivileges`; `scripts/local/deploy.mjs`; demo paso 1 | Cumple |
| A02 | Tres socios adicionales; tesorero separado con delegación | `ClubPaymentsTest.testNoSelfExpansionAndThresholdForGrantsAndPause`; seed pasos 2/4 y evento `DelegateGranted` | Cumple; delegación posterior a crear categorías |
| A03 | Dos depósitos y dashboard | Demo paso 3, `Deposited` ×2; Playwright «Lectura pública…» y «Recorrido multicuenta…» | Cumple |
| A04 | Cancha y Equipamiento asignadas por consejo | `ClubTreasuryTest.testDepositsAndReservationEvents`; demo paso 4, 300/200 mock | Cumple |
| A05 | Alquiler válido del tesorero | `ClubPaymentsTest.testDemoCanchaEquipamientoMultiplePaymentsAndExhaustion`; demo paso 5, pago 200; recorrido UI paga 10 adicionales | Cumple |
| A06 | Exceso de presupuesto/categoría rechazada | Test anterior y `testInvalidPaymentsAndNoImplicitAuthority`; demo paso 6, `LimitExceeded`, `InsufficientBudget`, `UnauthorizedPayment`; UI rechaza 26 con límite 25 | Cumple |
| A07 | Revocar impide nuevo pago | `ClubPaymentsTest.testExpiryExactReplacementAndRevocationEvents`; demo paso 7 y recorrido UI | Cumple |
| A08 | Campaña exitosa y desembolso fijo | `CommunityProjectsTest.testSuccessEarlyExactGoalEventsAndPublicFixedDisbursement`; demo paso 8, 40+60=100 | Cumple |
| A09 | Campaña fallida y reembolsos individuales | `CommunityProjectsTest.testExactDeadlineFailureMultipleContributionsAndFormerMemberRefund`; demo paso 9, 20+30 reembolsados en pausa | Cumple |
| A10 | Trazabilidad pública de movimientos | Export paso 10: 119 eventos; UI comprueba `PaymentExecuted` en historial; snapshot on-chain sin wallet | Cumple |

## Matriz de tests mínimos

Los nombres siguientes pertenecen a los archivos de
[`contracts/test/`](../contracts/test/). «Cumple» se refiere a la regla probada,
con los límites del modelo de amenazas.

| ID | Requisito mínimo | Tests exactos / evidencia | Estado |
| --- | --- | --- | --- |
| M01 | Acceso por roles y umbral | Governance `testUnauthorizedActionsAndUnknownOperations`; Treasury `testNoImplicitAuthorityForAnyTreasuryMutation` | Cumple |
| M02 | Uno de cualquier cargo no basta; dos distintos sí | Governance `testAllCouncilRolesHaveSameWeight`, `testTwoExplicitApprovalsAndPermissionlessExecution` | Cumple |
| M03 | No sumar aprobación duplicada ni privilegio del deployer | Los tests anteriores y `testBootstrapAtomicAndNoDeployerPrivileges`; demo negativos de acceso | Cumple |
| M04 | Cargo/socio no paga sin delegación; tesorero no se amplía | Payments `testInvalidPaymentsAndNoImplicitAuthority`, `testNoSelfExpansionAndThresholdForGrantsAndPause` | Cumple |
| M05 | No sobregiro | Treasury `testInvalidCategoriesAmountsAndOverReservation`; Payments `testDemoCanchaEquipamientoMultiplePaymentsAndExhaustion` | Cumple |
| M06 | Campañas fuera de fondos gastables Treasury | Projects `testTwoCampaignsAndTreasuryIsolationBothDirections` y handler independiente | Cumple |
| M07 | Cobro único por saldo elegible | Projects `testSuccessEarlyExactGoalEventsAndPublicFixedDisbursement`, `testExactDeadlineFailureMultipleContributionsAndFormerMemberRefund` | Cumple |
| M08 | Revocación y expiración efectivas | Payments `testExpiryExactReplacementAndRevocationEvents`, `testPendingGrantCannotUndoRevocationOrReplacement` | Cumple |
| M09 | Conservación y ausencia de transferencias no autorizadas | Invariantes de Treasury/Projects; Treasury `testFuzzConservation`; Payments `testFuzzPaymentsConserveFunds`; Projects `testFuzzExactGoalAndRefundConservation` | Cumple en modelos probados |

## Matriz de decisiones adicionales

| ID | Requisito aprobado | Tests exactos / evidencia | Estado |
| --- | --- | --- | --- |
| D01 | Parámetros fijos, siete días, ejecución única, tercero y cambio de versión | Governance `testOperationDomainNonceAndImmutableParameters`, `testExpiryAtExactBoundaryAndApproval`, `testTwoExplicitApprovalsAndPermissionlessExecution`, `testReplacementThenRemovalAndVersionInvalidation`; Treasury `testTreasuryPayloadHashAndRevalidation`; Payments `testDelegationPayloadHashAndThreeApprovalResume`; Projects `testGovernancePayloadThresholdReplayExpiryAndVersion` | Cumple |
| D02 | Consejo tres, umbral 2/3, reemplazo antes de baja y enlace único | Governance `testInvalidMembershipAndCouncilRemoval`, `testThresholdThreeRequiresAllAndInvalidatesPending`; Treasury `testLinkValidationAndSingleUseAtExecution`; Projects `testLinkValidationCompetingLinksAndMissingModule`; invariante Governance | Cumple |
| D03 | Incompatibilidad y permisos/propuestas no reviven | Payments `testCouncilAdmissionInvalidatesEveryCategoryPermanently`, `testExitReentryInvalidatesGrantAndPendingProposal`, `testPendingGrantCannotUndoRevocationOrReplacement` | Cumple |
| D04 | Seis decimales, ecuaciones, excedentes, liberación/reasignación y fallos de token | Treasury `testDepositsAndReservationEvents` comprueba seis decimales; `testDirectTransferRequiresThresholdRecognition`, `testTokenFailuresAndInexactTransfersRollbackBalancesAllowanceAndAccounting`, `testFuzzConservation`; invariante `invariantConservationAndNoDoubleReservation` | Cumple |
| D05 | Sin cupos periódicos; consumir restante con varios pagos | Payments `testDemoCanchaEquipamientoMultiplePaymentsAndExhaustion` | Cumple; fraccionamiento aceptado |
| D06 | Creación por consejo, parámetros válidos, sobreaporte/deadline y éxito fijo | Projects `testValidationAndUnauthorizedCalls`, `testSuccessEarlyExactGoalEventsAndPublicFixedDisbursement`, `testLastSecondSuccessSurvivesDeadline`, `testExactDeadlineFailureMultipleContributionsAndFormerMemberRefund` | Cumple |
| D07 | Reembolso acumulado tras baja, dos campañas, aislamiento bilateral y excedentes | Projects `testExactDeadlineFailureMultipleContributionsAndFormerMemberRefund`, `testTwoCampaignsAndTreasuryIsolationBothDirections`; `ProjectsHandler.assertModel` | Cumple |
| D08 | Pausa por umbral, reducciones/revocación/reembolsos y fechas continuas, sin retiro extraordinario | Payments `testPauseBlocksExpansionAllowsReductionsAndTimeKeepsRunning`, `testDelegationPayloadHashAndThreeApprovalResume`; Projects `testPauseKeepsRefundsAndTimeRunningAndIsIndependent`; catálogo Solidity sin función de retiro de emergencia | Cumple |
| D09 | Cargos genéricos, permisos efectivos, saldos separados y límites explicados | `App.tsx`, `Membership.tsx`, `Treasury.tsx`, `Projects.tsx`; cuatro tests en `apps/web/tests/dashboard.spec.ts`; captura y estados de lectura pública | Cumple |

## Cobertura y brechas restantes de evidencia

Fuente: [salida completa](evidencia/fase-5/cobertura.txt) y
[LCOV](evidencia/fase-5/lcov.info). Foundry desactiva optimizador y via-IR para
instrumentar cobertura: estos números no describen gas del build optimizado.
Se excluyen tests y dependencias, incluido OpenZeppelin; no se midió cobertura
de líneas TypeScript. `Dependencies.sol` solo importa librerías y no aporta
elementos ejecutables al denominador.

| Fuente | Líneas | Sentencias | Ramas | Funciones |
| --- | ---: | ---: | ---: | ---: |
| Governance | 218/220 (99,09 %) | 272/276 (98,55 %) | 74/78 (94,87 %) | 33/33 |
| Registry | 18/18 (100 %) | 19/19 (100 %) | 5/5 (100 %) | 5/5 |
| Treasury | 107/108 (99,07 %) | 135/139 (97,12 %) | 20/24 (83,33 %) | 19/19 |
| Projects | 76/76 (100 %) | 98/98 (100 %) | 20/20 (100 %) | 13/13 |
| MockToken | 5/5 (100 %) | 2/2 (100 %) | 0/0 (no aplica) | 3/3 |
| Total | **424/427 (99,30 %)** | **526/534 (98,50 %)** | **119/127 (93,70 %)** | **73/73 (100 %)** |

Las tres líneas no recorridas son los rechazos por módulo distinto/no enlazado
al ejecutar (Governance 172/474), y delegado inválido en el módulo Treasury
(111). Con propuestas internas inmutables y enlace único, los dos primeros
son defensas que no se alcanzaron mediante las APIs normales; el tercero
también está protegido por validación/versionado/generaciones previos de
Governance. Esto no justifica eliminar esos controles.

Las ocho ramas no recorridas corresponden a Governance 171/332/348/473 y
Treasury 96/110/129/163 (rutas de módulo inválido, revocación cero, módulo sin
enlace, pausa sin cambio, delegado inválido y balance insuficiente redundante
con el modelo exacto). Se registran como brechas de cobertura; no se inyectó
storage corrupto para simularlas ni se considera probado todo comportamiento
de esas ramas. No se identificó un criterio funcional incumplido por ellas.
Cobertura alta no equivale a seguridad ni valida los supuestos externos.

## Gas: transacciones mock observadas

Fuente: [`gas-recibos.json`](evidencia/fase-5/gas-recibos.json), solo recibos
exitosos de la demo original (antes de las operaciones adicionales de UI).
`gasUsed` incluye costo intrínseco de la transacción y efectos/refunds de esa
ejecución. No incluye una valorización monetaria ni es una cota máxima.

| Operación | Gas observado | Contexto / bloques de demo |
| --- | ---: | --- |
| Depósito | 86.467 / 52.267 | 500 mock por socio, bloques 35/37; allowance aparte |
| Asignación Cancha | 489.030 total | Propuesta 230.947 + aprobación 79.489 + aprobación 62.389 + ejecución 116.205; bloques 46–49 |
| Asignación Equipamiento | 471.966 total | Propuesta 230.947 + 79.501 + 62.401 + ejecución 99.117; bloques 50–53 |
| Delegación | 650.328 total | Propuesta 321.932 + 79.501 + 62.401 + ejecución 186.494; bloques 56–59 |
| Pago | 110.991 | Alquiler de 200 mock, bloque 60 |
| Contribución | 99.670–168.058 | Cuatro aportes, bloques 80/81/82/84; allowance aparte |
| Desembolso | 85.410 | Meta exitosa de 100 mock, bloque 85 |
| Reembolso | 68.038 / 60.511 | Aportantes reclaman 20/30, bloques 93/95 |
| Allowance ERC-20 | 46.331 | Cada `approve` exitoso de esta demo |

El [gas report de Foundry](evidencia/fase-5/gas.txt) conserva min/media/mediana/
max/llamadas por función de las cinco suites funcionales (incluye fuzz y
rechazos; excluye handlers de invariantes para no sesgar con sus secuencias).
No se usa su media como costo de una transacción exitosa ni se confunde el
gas de un test completo con el de un pago. Las acciones estructurales requieren
cuatro transacciones con umbral 2; `execute` incluye la llamada al módulo.

Para volver a medir, en una instancia nueva y propia de Anvil seguir la guía
de demo y ejecutar, antes de detenerla:

```sh
npm run demo:local
node scripts/local/evaluate-receipts.mjs
```

El script solo lee y valida red, despliegue y recibos mediante `common.mjs`;
no envía transacciones. Para un puerto local alternativo usar la misma variable
`DAFC_RPC_URL` en ambos comandos. En esta evaluación se midió el Anvil aislado
18545 del runner durante su recorrido, y se guardó su informe antes del reset
final deliberado. El runner restaura los artefactos públicos anteriores.

## Comparación cualitativa

| Aspecto | Administrador centralizado simple | DAFC delegada |
| --- | --- | --- |
| Autoridad | Una cuenta puede decidir y ejecutar si el sistema lo permite | Dos consejeros autorizan; delegado separado ejecuta con categoría, límite, vigencia y restante |
| Custodia y aislamiento | Dependen de permisos de aplicación y conciliación | Contratos verifican reservas/obligaciones mock y revierten sobrepasos |
| Auditoría | Historial depende de servicio, permisos y copias | Estado y eventos públicos verificables por RPC; no prueban legitimidad ni bienes |
| Costo de operar | Sin gas EVM si usa base de datos; tiene infraestructura y administración | Allowance, propuestas, aprobaciones y ejecución; gas y varias firmas por decisión |
| Recuperación | Soporte puede restablecer credenciales según política | Sin bypass del umbral; claves perdidas pueden bloquear gobernanza |
| Complejidad | Menos wallets/transacciones; concentra confianza | Contratos, wallets, despliegue, artefactos, RPC, estados pendientes y pruebas adversariales |
| Abuso y privacidad | Administrador puede abusar; datos pueden mantenerse privados | Reduce autoridad individual; mayoría/delegado pueden coludirse; historial público vinculable |
| Relación con mundo real | Requiere verificación y procesos externos | También requiere identidad, entrega, contabilidad y legalidad fuera de cadena |

La hipótesis queda respaldada en el alcance ensayado: el delegado no puede
ampliar su autoridad ni exceder presupuesto/categoría/vigencia, y el auditor
puede reconstruir movimientos mock. No se midió reducción de fraude real,
usabilidad con participantes, rendimiento a escala ni costos bancarios; la
comparación es conceptual, sin implementar un sistema centralizado de control.

## Estado final y límites

**MVP académico local completo respecto de los criterios aprobados.** Fases
0–5 verificadas; no se identificaron defectos pendientes que incumplan la
matriz. No hubo cambios de arquitectura ni ampliación de alcance. La revisión
no demuestra ausencia universal de vulnerabilidades.

La demo 4A comprobó Treasury B=A=800, R=300, F=500, E=0, Cancha=100 y
Equipamiento=200 mock; Projects sin obligaciones tras desembolso/reembolsos.
El recorrido UI agregó un depósito de 12,345678 y un pago de 10: terminó con
F=512,345678, R=290, Cancha=90 y Equipamiento=200, con obligaciones de
campañas=0. Son dos momentos distintos del recorrido y no deben mezclarse.
El último test reinició deliberadamente su Anvil para probar artefactos
obsoletos y el runner lo detuvo; regenerar demo para presentar.

Archivos nuevos: este informe, `docs/08-modelo-amenazas.md`, el directorio
`docs/evidencia/fase-5/` y `scripts/local/evaluate-receipts.mjs`. Modificados:
los tests `ClubGovernance.t.sol`/`ClubPayments.t.sol`, README, criterios,
roadmap, decisiones, guía local y `prompts/README.md`. No se alteraron el
índice Git preexistente, contratos ni configuración de autoridad. Las huellas
de las fuentes evaluadas y evidencias se conservan en
[SHA256SUMS](evidencia/fase-5/SHA256SUMS).

Pérdida de claves, colusión y fraccionamiento permanecen como límites
aceptados y reproducidos; ver [modelo de amenazas](08-modelo-amenazas.md).
No hay garantías sobre identidad única, entrega real de bienes, fondos fiat,
pagos bancarios ni cumplimiento legal. Las dependencias y controles locales no
constituyen auditoría externa. No se ensayaron redes públicas ni dinero real.

No quedan decisiones de producto necesarias para esta fase. El prompt 10 es
el último de la secuencia aprobada; no hay siguiente prompt de implementación.
Siguiente actividad recomendada: presentar el MVP con el
[guion reproducible](10-desarrollo-local.md#guion-de-presentación--fase-5).
Cualquier backlog requiere alcance y autorización nuevos.

## Evaluación C/13 — interfaz consultiva

Fecha de sesión: 2026-11-01. Se evalúa la extensión de V1–V8, separada del
MVP histórico de fase 5 y del contrato B/12. Código de contratos sin cambios.
[Reproducción](10-desarrollo-local.md#cierre-c13--dashboard-de-consultas),
[evidencia C/13](evidencia/votacion/dashboard/README.md).

La interfaz consulta el estado real de B/12; no simula resultados para suplir
contratos. Fuente de resultado, elegibilidad y voto: vistas contractuales al
bloque del snapshot. Logs en rangos de 2.000; número de socios actuales nunca
se usa como padrón. Apertura mediante la operación tipada ya existente y
aprobaciones explícitas del consejo. Lectura pública sin wallet.

| Criterio | Evidencia de la extensión | Estado de aceptación |
| --- | --- | --- |
| VOT-01 | B/12 acceso/peso; UI sí/no/abstención desde consejero, tesorero y socio, no emitido distinto; repetición deshabilitada | Cubierto en los escenarios ensayados |
| VOT-02 | UI apertura sin aprobación implícita, 1/2 no ejecuta, segundo consejero aprueba, ejecutor externo abre; tesorero no propone | Cubierto; contrato conserva 2/3 y 3/3 de B/12 |
| VOT-03 | B/12 límites/cooldown exactos; formulario exige días enteros 3–14 y muestra intervalo de 24 horas | Cubierto; no se acortaron constantes para demo |
| VOT-04–05 | UI N=6 por revisión, alta posterior excluida, baja conserva elegibilidad y voto abstención, reingreso sin doble voto; B/12 mismo bloque | Cubierto en contrato y UI |
| VOT-06 | Abierta siempre parcial; cierre exacto por vista, botones cerrados deshabilitados; operación pendiente expirada; B/12 voto tardío revierte | Cubierto |
| VOT-07 | UI 4/6 con Q=3 favorable; sin quórum aun con sí>no, empate y solo abstenciones sin conclusión; B/12 siete filas numéricas | Cubierto; porcentajes solo presentacionales |
| VOT-08 | HTTPS local real y copia JSON local; tests de stream/tamaño, UTF-8, esquema, hash exacto/título, protocolos, indisponibilidad, HTML inerte | Cubierto para esquema A–C; no acredita verdad/hosting persistente |
| VOT-09 | Captura on-chain de balances, reservas, obligaciones, delegación, versión y umbral antes/después; pago sigue deshabilitado tras resultado favorable | Cubierto; sin cambios de custodia/autoridad |
| VOT-10 | Código, bloque/hash y tres referencias Voting validadas; manifiesto esquema 1 sin Voting mantiene MVP; B/12 enlace/despliegue | Cubierto; prueba de formato antiguo sobre módulos locales, sin migración |
| VOT-11 | Invariantes de contrato B/12 regresadas en check; UI consume esos conteos/snapshots | Cubierto dentro de los modelos acotados, sin prueba de escala |
| VOT-12 | Navegador real público/multicuenta, cuenta/red, firma rechazada, pendiente, revert minado, inelegibilidad, aviso no vinculante y conservación de recorridos base | Cubierto en proveedor EIP-1193 de pruebas |

Los controles se ensayan bajo los supuestos del [modelo de amenazas](08-modelo-amenazas.md#evaluación-c13--riesgos-de-la-interfaz-consultiva).
Persisten votos públicos vinculables, identidad fuera de cadena, admisiones
previas estratégicas, agenda y colusión del consejo, baja participación y
falta de respuesta institucional exigible. No se midió usabilidad con socios,
wallet comercial, infraestructura externa, disponibilidad duradera ni escala.
La cobertura Solidity histórica no se atribuye al frontend ni a Voting nuevo.

### Resultados de C/13

| Comando/verificación | Resultado real |
| --- | --- |
| `FOUNDRY_FUZZ_SEED=0xdafc13 npm run check` | Salida 0: formato/build, 76 tests Foundry en diez suites, 0 fallos/omitidos, typecheck/build web; cuatro handlers de 128 × 64, 32.768 llamadas en conjunto |
| `npm run web:test` | Salida 0: seis tests Voting, uno de esquema antiguo y cuatro de regresión del dashboard; 11 tests correctos. Demo base: diez pasos, 104 recibos, 125 eventos |
| `npm run demo:test-guards` | Salida 0: RPC externo/path/HTTPS, cadena incorrecta y despliegue obsoleto rechazados |
| Build con artefactos originales restaurados | `npm run build`, incluye typecheck de fuentes/tests; resultado en `build.txt` |
| Conservación | 47 archivos históricos/contratos cotejados con hashes previos; runner restaura ambos JSON de raíz byte por byte y detiene sus procesos |
| Inspección visual | Capturas reales de consulta abierta/cerrada y móvil 390 px; conteos/estados legibles y sin desbordamiento horizontal de página |

El informe UI conserva la consulta N=6, revisión 6, S=2/C=1/A=1, resultado 2
(Favorable), cinco logs y sus cinco recibos exitosos reales (apertura + votos),
bloque/hash y dos capturas idénticas de custodias/permisos. Los reverts no emiten
logs y no se agregan a esa lista como si hubieran producido votos. Los archivos
identifican una cadena efímera, no se deben importar como configuración viva.

La suite final corrigió los fallos intermedios registrados en el índice de
evidencia. No se identifican incumplimientos pendientes de VOT-01–12 en el
alcance ensayado. No se ejecutó cobertura nueva, benchmark ni auditoría externa.
Los avisos ya existentes de lint Solidity, externalización de `node:worker_threads`
y tamaño del bundle Vite no impidieron verificaciones. Concluye C/13; siguiente
recomendado: especificación integral del prompt 14 con P1–P7 ya aprobadas,
únicamente con nueva invocación. No se ejecutaron los prompts 14–16.

## Evaluación E/15 — fichas estructuradas

Fecha de sesión: 2026-11-01. Fichas sobre contratos B/12 sin cambios Solidity,
con evidencia separada en [fichas](evidencia/propuestas/fichas/README.md).
La evaluación histórica y sus hashes se conservan. Alcance: PR-01–06 y partes
de PR-14/15 de fichas/compatibilidad; respuestas institucionales F/16 pendientes.

`proposals.spec.ts` cubre esquema, límites, adversariales, instancia y captura,
recorrido real multicuenta con dos versiones de equipamiento y calendario sin
gasto, lectura pública, historia incompleta/colisión/sustitución, HTML como
texto y verificación antes de firma. Reutiliza snapshot/guardas de producción
para lecturas de instancia/categoría/hash/restante. Llamadas directas crean
consultas inválidas para comprobar la degradación del cliente, sin atribuir
validación de JSON al contrato. Timeout/RPC sin archivo se inyectan únicamente
para reproducir indisponibilidad; no se presentan como operaciones on-chain.

La demo verifica custodias idénticas tras apertura/voto y, separadamente, una
liberación de 100 mock por la operación habitual del consejo. La captura de
Equipamiento sigue contrastada a 200 mock, el restante actual pasa a 100 y la
solicitud de 120/150 aparece insuficiente. Ninguna ficha genera esa liberación.
La nueva versión no altera la consulta ni la copia de v1; nuevas consultas
respetan la separación mínima real de 86.400 s en Anvil propio.

No se mide cobertura TypeScript ni nueva cobertura/gas Solidity. El lector
solo conoce copias verificadas explícitamente en la sesión; la autoría es una
declaración y el hash no garantiza verdad ni disponibilidad. Conserva riesgos
de infraestructura/RPC, colusión y votos públicos. Los resultados completos y
comandos se registran en el [cierre E/15](10-desarrollo-local.md#cierre-e15--fichas-estructuradas).

Resultado de cierre E/15: `npm run web:test` pasó 16 tests (5+6+1+4);
reverificación de fichas pasó los cinco casos. `npm run check` con semilla
0xdafc15 pasó 76 tests Foundry, typecheck/build; guardas correctas. Contraste
SHA-256 de 65 archivos protegidos: ninguna diferencia. Inspección visual de
escritorio/móvil y 184 enlaces locales correctos. No hay decisiones necesarias
pendientes para E; F/16 no se ejecutó. Mantiene avisos Vite por chunk >500 kB
y externalización de `node:worker_threads`, sin impedir build ni navegación.

## Evaluación F/16 — respuesta y trazabilidad

Fecha de sesión: 2026-11-01. Evalúa la implementación de respuestas D/14/P1–P7
sin reemplazar el cierre histórico del MVP ni de Voting/fichas. Evidencia
[separada F](evidencia/propuestas/respuestas/README.md).

Método: unitarios negativos y eventos, handler con modelo independiente,
recibos reales de Anvil, validadores adversariales y navegador multicuenta.
Runtime de Governance medido bajo el límite; Voting/Registry/Treasury/Projects
conservan fuentes y reglas. La cobertura histórica no se atribuye a F/16.

La demo genera tres consultas reales: equipamiento favorable, calendario
desfavorable y equipamiento v2 sin quórum. Registra aceptación sin operación,
sustitución de esa aceptación con referencia a AllocateBudget de 120 mock ya
ejecutada por vía habitual, aceptación del calendario con apartamiento público
y diferimiento por falta de quórum. Cada respuesta conserva custodia, reservas,
permisos, consejo y votos; la asignación presupuestaria es una acción separada.
Navegador agrega un rechazo real por umbral y mantiene historia, sin ejecutar
pagos. Campos de operaciones se contrastan al bloque de snapshot: familias
0–3/4–9/10–12/13–15/16–17, sin RPC a destinos elegidos por el JSON.

El handler mantiene su propio contador/latest por dos consultas, predecesores,
parámetros y digest esperado de cada registro, timestamp/versión y umbral
requerido. Combina respuestas suficientes/insuficientes, expiración, tiempo y
cambio de umbral. Compara almacenamiento de delegación, balances, reservas,
obligaciones, votos, membresía y pausas contra un escenario independiente.
El recorrido determinista exige registros y fallos reales y reclama el reembolso
con Projects pausado. No es una prueba exhaustiva del espacio de estados.

PR-07–16 se trazan en la [matriz F](05-criterios-aceptacion.md#aceptación-f16--respuestas).
Las referencias probadas usan operaciones reales de cada familia; no se afirma
haber demostrado éxito económico de las dieciocho acciones como referencias.
La falta de RPC/instancia válida bloquea snapshot/escrituras; no se inventan
estados económicos. Justificación y ficha se verifican por separado: si falla la
ficha, la ancla y el contenido válido siguen visibles, con asociaciones/referencias
declaradas. No se confunde aceptación con autorización, ejecución o entrega.

Riesgos aceptados: colusión, captura de agenda, censura/demora, diferimientos
sucesivos, pérdida de claves, identidad off-chain y votos públicos. Hash/JSON no
prueban veracidad, ausencia de conflictos ni disponibilidad permanente. No se
midió nueva cobertura ni escala; no es auditoría ni habilitación de producción.
[Modelo de amenazas F](08-modelo-amenazas.md#evaluación-f16--respuesta-institucional).

Resultados finales, todos con salida 0:

| Verificación | Resultado | Evidencia |
| --- | --- | --- |
| Check semilla 0xdafc16 | 88 Foundry, doce suites, cinco handlers con 40.960 llamadas; typecheck/build correctos | [check](evidencia/propuestas/respuestas/check.txt) |
| Navegador completo | 22 tests; público/multicuenta, fichas/votos/custodias, compatibilidad 1/2 y reinicio obsoleto | [dashboard](evidencia/propuestas/respuestas/dashboard.txt) |
| Demo/guardas F | Tres consultas, cuatro respuestas, 48 recibos adicionales (diez reverts esperados), nueve artefactos alterados rechazados | [demo](evidencia/propuestas/respuestas/demo.txt), [recibos](evidencia/propuestas/respuestas/contrato/responses-report.json) |
| Guardas de red | RPC externo, path/HTTPS, chainId e instancia reiniciada rechazados | [guardas](evidencia/propuestas/respuestas/guardas.txt) |
| Tamaños/gas | Governance 22.914 B; registro real 490.991–511.006 gas en cuatro contextos, sin valorar dinero ni afirmar máximo | [tamaños](evidencia/propuestas/respuestas/tamanos.txt), [gas real](evidencia/propuestas/respuestas/gas-recibos.json), [reporte funcional](evidencia/propuestas/respuestas/gas.txt) |

Capturas desktop/móvil/diferimiento inspeccionadas; sin scroll horizontal.
Setenta archivos protegidos y ABI Voting conservados. Sin cambios de custodia,
producción, commits, PRs o decisiones necesarias pendientes. La serie termina
en 16; no hay siguiente prompt aprobado. Detalle de reproducción e intentos
intermedios corregidos en la [guía F](10-desarrollo-local.md#resultados-ejecutados-f16).

## Evaluación UI-F/22 — cierre de UI-01–17

Fecha: 2026-11-02. Evaluación separada del MVP/fases históricas, conforme a
ADR-015. «Logrado» se refiere al alcance del prototipo académico local, no a
certificación de producción. La matriz combina regresión integral de esta
fase y evidencia histórica identificada; no atribuye nueva cobertura Solidity.

| ID | Estado | Comportamiento/evidencia | Limitaciones |
| --- | --- | --- | --- |
| UI-01 | Logrado | `navigation.spec.ts`, `details.spec.ts`, `activity.spec.ts`: siete rutas, IDs, filtros/recarga/atrás | Hosting requiere fallback SPA; no se publica |
| UI-02 | Logrado | Layout compartido, menú móvil, paneles por tarea; navegación/actividad | Disclosures no modales; no encierran foco |
| UI-03 | Logrado | `home.spec.ts`: resumen público y pendientes reales por wallet | Pendientes derivados al último bloque leído |
| UI-04 | Logrado | Capacidades efectivas, ejecución externa y reembolso durante pausa; home/dashboard/flows | UI no reemplaza simulación ni contrato |
| UI-05 | Logrado | Fondos A=F+R, B=A+E y campañas separadas; home/dashboard | No representa contabilidad fiat |
| UI-06 | Logrado | `flows.spec.ts`: allowance real, importe exacto y dos firmas explícitas cuando corresponde | Sin fusión ni firma automática |
| UI-07 | Logrado | Revisión de pago, categoría/restante/límite/vigencia/destinatario; flows | Revisión no reserva fondos |
| UI-08 | Logrado | `details.spec.ts`: pendientes, aprobación personal, estados simultáneos y parámetros | Umbral no garantiza éxito del efecto |
| UI-09 | Logrado | Directorio/filtros/copia/dirección completa; home/activity | Etiqueta no acredita identidad |
| UI-10 | Logrado | Campañas enlazables/progreso y fondos/reembolso; details/flows/dashboard | Desembolso no prueba entrega |
| UI-11 | Logrado | Consulta/ficha/voto revisado/respuesta/evidencia independientes; voting/proposals/responses/details | Voto público, agenda del consejo e identidad off-chain |
| UI-12 | Logrado | `activity.spec.ts`: traducción exacta, BigInt, filtro, URL, fallback técnico | Eventos completos en memoria y paginación local |
| UI-13 | Logrado | Flows/dashboard: rechazo, pendiente, recibo/revert/contexto; lecturas: error y recuperación | Proveedor EIP-1193 de prueba, sin wallet comercial certificada |
| UI-14 | Logrado | Estilos y regresión visual desktop/móvil, contraste medido en UI-E | No barrido exhaustivo de todas las combinaciones |
| UI-15 | Logrado | `reads.spec.ts` + home: snapshot desactualizado/bloque/fecha, sin escrituras; recuperación, cuenta/red | Cambios de cadena se detectan al leer o validar antes de firmar |
| UI-16 | Parcial | Teclado/foco/Escape/errores, 320/390 px, contraste y viewport equivalente a zoom; activity/details | Pendiente validación humana con lector de pantalla, zoom comercial real y dispositivo físico; sin certificación WCAG |
| UI-17 | Logrado | Incremental vs reconstrucción, rangos, checkpoint, reorganización, fallos parciales, tardías y scheduler; reads | Solo caché de eventos en sesión; estado de todas las entidades aún crece; sin benchmark de escala |

No quedan ampliaciones funcionales implícitamente autorizadas al cerrar esta
serie. Los pendientes de UI-16 son límites de validación explícitos. Editor
persistente, indexador, hitos, elecciones y nuevas facultades necesitan otra
especificación. El rediseño no garantiza persona única, secreto del voto,
entrega física, pagos bancarios ni cumplimiento legal.

[Comandos, métricas y resultados UI-F](10-desarrollo-local.md#cierre-ui-f22--lecturas-y-verificación),
[evidencia separada](evidencia/ui/fase-22/README.md).

## Evaluación de cuotas mensuales — 2026-11-03

Alta automática por pago, mes calendario UTC y gracia de diez días implementados.
`npm run check` correcto: 102 tests Foundry, cero fallos; typecheck/build correctos.
Nueva invariante: 8.192 llamadas sin revert inesperado. Runtime Governance 23.325
bytes, bajo EIP-170 sin cambiar configuración de compilador ni elevar límites.

50 casos distintos de navegador correctos en ejecuciones por grupos: cuotas,
lecturas, actividad, detalles, respuestas, fichas, votación, compatibilidad,
inicio, navegación, flujos y dashboard. Una expectativa antigua de alta manual
se adaptó al nuevo escenario y se volvió a verificar el grupo afectado y todos
los restantes. La demo adicional de voto y las guardas de exportación pasaron.

[Comandos, matriz, capturas y límites](evidencia/cuotas/README.md). Evidencia nueva
separada; artefactos de raíz restaurados byte por byte. No se migra ni reinicia
la demo abierta. Para usar cuotas se necesita nueva demo con manifiesto 4.

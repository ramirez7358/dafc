# Modelo de amenazas — MVP académico

Evaluación de fase 5, 2026-10-31. Alcance: código local de este repositorio,
ERC-20 mock de seis decimales y Anvil 31337. Evidencia y reproducción en
[evaluación](09-evaluacion.md). Es una revisión interna con tests, sin auditoría
externa ni certificación de seguridad de producción.

## Activos, actores y fronteras de confianza

Se protegen los saldos mock, reservas por categoría, obligaciones por campaña,
autoridad delegada e historial de decisiones. Treasury y Projects son custodias
distintas. Registry representa wallets admitidas fuera de cadena; no prueba
personas únicas. Los cargos son etiquetas locales sin permisos implícitos.

Se consideran un externo sin membresía, un socio, un delegado malicioso, una
clave de consejero comprometida, una mayoría coludida, un ejecutor público y
tokens con callbacks o transferencias defectuosas. Se confía en el código de
los módulos desplegados desde este repositorio, el mock exacto sin rebasing,
la ejecución EVM de Anvil y las claves no comprometidas necesarias para el
umbral. El enlace comprueba referencias y código existente, no certifica una
implementación elegida por un consejo malicioso.

La wallet, el navegador, los artefactos locales y el RPC son fronteras externas
al control de acceso Solidity. La interfaz valida cliente/red, bloque de
despliegue y hashes de código; simula y compara la instancia de la wallet antes
de solicitar firma. Un RPC o frontend malicioso y una firma engañosa siguen
siendo riesgos: estos checks no constituyen autenticación de infraestructura.

## Amenazas y tratamiento

Las severidades describen impacto potencial; «mitigado» significa que existen
controles y evidencia bajo estos supuestos, sin afirmar imposibilidad absoluta.
Los nombres son funciones exactas en `contracts/test/`, salvo donde se indica.

| ID / impacto potencial | Ataque o fallo | Control y evidencia | Riesgo residual / estado |
| --- | --- | --- | --- |
| T01 / alto | Externo, socio, presidente o desplegador altera reglas o paga sin autoridad | `ClubGovernanceTest.testBootstrapAtomicAndNoDeployerPrivileges`, `testAllCouncilRolesHaveSameWeight`; `ClubTreasuryTest.testNoImplicitAuthorityForAnyTreasuryMutation`; `ClubPaymentsTest.testInvalidPaymentsAndNoImplicitAuthority`, `testNoSelfExpansionAndThresholdForGrantsAndPause` | Mitigado: dos aprobaciones explícitas distintas; cargo y membresía no habilitan gasto. Una clave robada de delegado conserva sus facultades hasta revocar/vencer. |
| T02 / alto | Replay, aprobación repetida, propuesta antigua o cambio de parámetros | `ClubGovernanceTest.testTwoExplicitApprovalsAndPermissionlessExecution`, `testOperationDomainNonceAndImmutableParameters`, `testExpiryAtExactBoundaryAndApproval`, `testReplacementThenRemovalAndVersionInvalidation`; payloads tipados en tests Treasury/Payments/Projects | Mitigado por nonce, contrato/cadena, versión, generaciones y siete días; ejecución única. Un tercero puede ejecutar una acción ya aprobada. No existe cancelación individual; cambios de versión invalidan pendientes. |
| T03 / alto, disponibilidad | Pérdida de claves bloquea decisiones y pausa | `ClubGovernanceTest.testLostKeyCanBeReplacedAtTwoButBlocksRecoveryAtThree` | Límite aceptado ADR-007. Con 2/3, los otros dos reemplazan al ausente por un socio activo. Con 3/3, perder una clave impide bajar el umbral; con 2/3 perder dos también bloquea. Sin recuperación extraordinaria. Reembolsos fallidos y desembolsos ya habilitados siguen sus reglas, sujetos a pausa. |
| T04 / alto | Mayoría coludida asigna fondos a operadores aliados | `ClubPaymentsTest.testColludingMajorityAndDelegateCanPayCouncilBeneficiary` | Límite aceptado ADR-008. Consejeros no pueden ser delegados, pero sí beneficiarios. Una mayoría puede autorizar a un tercero y aprobar presupuestos; el contrato no decide legitimidad económica ni detecta beneficiarios indirectos. |
| T05 / alto | Revocar, dar de baja o incorporar al consejo y después reactivar permisos viejos | `ClubPaymentsTest.testExitReentryInvalidatesGrantAndPendingProposal`, `testCouncilAdmissionInvalidatesEveryCategoryPermanently`, `testPendingGrantCannotUndoRevocationOrReplacement`, `testExpiryExactReplacementAndRevocationEvents` | Mitigado con generación, época y revisión. La revocación requiere umbral y orden de inclusión: un pago válido minado antes de revocar puede ejecutarse. No revierte pagos anteriores. |
| T06 / medio/alto | Fraccionar una compra para evitar el límite por pago | `ClubPaymentsTest.testDemoCanchaEquipamientoMultiplePaymentsAndExhaustion` (tres pagos de 200 consumen Cancha=600) | Límite aceptado ADR-010. No hay cupo periódico ni individual. El presupuesto compartido limita el acumulado; varios delegados compiten por ese restante. No se promete impedir fraccionamiento. |
| T07 / alto | Reentrancia o ERC-20 falso, comisión o transferencia parcial altera contabilidad | `ClubTreasuryTest.testTokenFailuresAndInexactTransfersRollbackBalancesAllowanceAndAccounting`, `testDepositCannotReenterRecognitionAndDoubleCountIncomingTokens`; `ClubPaymentsTest.testOutgoingFailuresAndReentrancyRollback`, `testCallbackCannotExecuteGovernanceMutationDuringPayment`; equivalentes `CommunityProjectsTest.testTokenFailuresAndReentrancyRollbackAllMoneyPaths`, `testCallbackCannotExecutePauseDuringContributionOrDisbursementOrRefund` | Mitigado para mock exacto: SafeERC20, efectos antes de salidas, guard compartido, balances exactos y rollback de `executed`. No se soportan tokens arbitrarios, rebasing ni balances maliciosos. |
| T08 / alto | Sobregiro, doble reserva, reciclaje de gasto histórico o excedentes usados sin autorización | `ClubTreasuryTest.testInvalidCategoriesAmountsAndOverReservation`, `testDirectTransferRequiresThresholdRecognition`; test de agotamiento Payments y `ClubTreasuryInvariantTest.invariantConservationAndNoDoubleReservation` | Mitigado: 0 ≤ R ≤ A ≤ B, F=A−R, E=B−A; categorías y modelo independiente. Transferencia directa no es depósito reconocido. |
| T09 / alto | Gastar otra campaña, usar Treasury como garantía, doble cobro o cambiar beneficiario | `CommunityProjectsTest.testTwoCampaignsAndTreasuryIsolationBothDirections`, `testSuccessEarlyExactGoalEventsAndPublicFixedDisbursement`, `testExactDeadlineFailureMultipleContributionsAndFormerMemberRefund`; modelo `ProjectsHandler` | Mitigado: custodia separada, obligaciones por campaña, cobro único, beneficiario fijo. Una campaña puede designar Treasury como beneficiario: el desembolso legítimo llega como excedente, sin reserva automática. No hay rescate de excedentes directos de Projects. |
| T10 / medio/alto | Límites temporales, sobreaportes o pausa confiscan reembolsos | `CommunityProjectsTest.testLastSecondSuccessSurvivesDeadline`, `testExactDeadlineFailureMultipleContributionsAndFormerMemberRefund`, `testPauseKeepsRefundsAndTimeRunningAndIsIndependent`; `ClubPaymentsTest.testPauseBlocksExpansionAllowsReductionsAndTimeKeepsRunning` | Mitigado según ADR-011/012. Deadline exclusivo, meta exacta, éxito temprano persistente; pausa no suspende fechas ni reembolsos fallidos. Pausa prolongada puede inmovilizar desembolsos exitosos; no hay retiro de emergencia. |
| T11 / medio, disponibilidad | Agotamiento de gas por crecimiento de socios, categorías o aportantes | Inspección de escrituras: mappings y acceso directo; único loop de consejo limitado a tres. Reembolsos individuales; invalidación global de permisos por época O(1). Gas real en [evaluación](09-evaluacion.md) | Mitigación estructural; no se ejecutó benchmark de millones de entradas. Historial web recorre bloques en rangos de 2.000 y repagina localmente: crecimiento de RPC/memoria aceptado solo para demo local. |
| T12 / alto | Wallet equivocada, artefacto obsoleto, red errónea o firma engañosa | `apps/web/tests/dashboard.spec.ts`: lectura pública, recorrido multicuenta y despliegue obsoleto; `scripts/local/verify-guards.mjs` | Red/instancia comprobadas; cambios de cuenta/red invalidan lecturas. Riesgo residual de infraestructura, extensión y supply chain. Provider de tests EIP-1193; no se certifica una wallet comercial. |
| T13 / alto, organizativo | Identidades duplicadas, claves públicas reutilizadas, datos sensibles o bienes nunca entregados | Admisión off-chain, etiquetas genéricas y avisos en `App.tsx`, Membership/Projects; ADR-002/004/013 | Límites aceptados. Direcciones y movimientos públicos pueden ser vinculables; no introducir nombres/documentos/datos de menores. Mint público y claves públicas Anvil impiden todo uso económico real. Sin garantía de entrega, pagos fiat, cumplimiento legal ni identidad única. |

## Conclusión y pendientes

No se identificó en esta revisión un defecto reproducible que incumpla los
criterios aprobados y requiera modificar contratos. Los casos T03/T04/T06 son
límites demostrados, documentados desde las decisiones de producto; no se
presentan como vulnerabilidades corregidas. No hay corrección de arquitectura
pendiente para cerrar este MVP local.

Recuperación de claves, cuotas periódicas, prevención de colusión, indexación a
escala y verificación de bienes requerirían nuevas decisiones y otra evaluación.
La cobertura de líneas y las secuencias aleatorias no prueban ausencia de fallos;
el modelo se limita a actores, categorías, campañas y clases de token de los
handlers y tests. El umbral protege frente a autoridad individual y deja como
supuesto la actuación suficiente de los consejeros.

## Extensión A — Amenazas previstas, todavía no evaluadas

Prompt 11, 2026-11-01. Diseño V1–V8 aprobado explícitamente por el usuario, sin código ni tests de votación.
Esta sección no modifica la conclusión histórica del MVP ni declara mitigaciones
verificadas. Todos los controles de la tabla son **aprobados como diseño, pendientes de
implementación y evaluación** en prompts 12/13.

| ID | Amenaza | Tratamiento propuesto / riesgo residual | Criterios futuros |
| --- | --- | --- | --- |
| TV01 | Padrón falso del cliente, altas tardías, orden dentro del mismo bloque | Checkpoints de revisión on-chain y total histórico al ejecutar apertura. No aceptar listas/raíces arbitrarias ni r elegido por cliente. El consejo puede cambiar membresía antes de abrir. | VOT-04, VOT-10, VOT-11 |
| TV02 | Baja para excluir durante consulta o reingreso para duplicar voto | Elegibilidad histórica estable; unicidad por wallet/consulta. Acepta voto de cuenta dada de baja después del snapshot; claves comprometidas conservan ese derecho. No hay revocación electoral de emergencia. | VOT-05 |
| TV03 | Captura de agenda, spam y apertura unilateral | Umbral y cooldown global; acepta censura del consejo y no impide propuestas semánticamente duplicadas a lo largo del tiempo. Orden de ejecución de operaciones listas puede consumir el cooldown. | VOT-02, VOT-03 |
| TV04 | Identidades duplicadas, coerción, compra de votos fuera de protocolo | Igual peso y sin compra técnica de derechos, pero admisión off-chain no prueba unicidad ni impide sobornos externos. Votos públicos vinculables; sin secreto ni resistencia a coerción. | VOT-01, VOT-12 |
| TV05 | Baja participación, abstenciones o empate presentados como autorización | Fórmulas explícitas, estado parcial/final y aviso no vinculante. Una sola posición sí con dos abstenciones puede orientar con N=5; decisión de producto visible. Ningún resultado concede autoridad sobre fondos. | VOT-06, VOT-07, VOT-09 |
| TV06 | Metadatos ausentes, modificados, engañosos o ejecutables | Hash de bytes/URI/título congelados, límite de descarga y render como texto no confiable. Hash no prueba verdad ni disponibilidad; no elimina datos sensibles ya publicados por terceros. | VOT-08, VOT-12 |
| TV07 | Crecimiento de historial agota gas/RPC | Checkpoints O(1) por escritura y O(log h) por lectura; sin barrido de socios, resultados O(1), consultas abiertas acotadas por cooldown/plazo. Almacenamiento y eventos crecen; medir antes de afirmar escala. | VOT-03, VOT-11 |
| TV08 | Despliegue capturable, ABI/instancia equivocada o ejecución de fondos desde consulta | Referencias inmutables, enlace único por umbral, nuevo despliegue local y validación de artefactos; Voting sin executor ni autoridad sobre custodias. Transferencias forzadas pueden dejar activos atrapados sin rescate. | VOT-09, VOT-10, VOT-12 |
| TV09 | Cambio de reloj, cierre engañoso, voto reversible | Deadline exclusivo, estados por vista, voto inmutable, conteos estables tras cierre. Tiempo de bloque aproximado; Anvil permite manipulación deliberada solo para pruebas. | VOT-06, VOT-11 |
| TV10 | Consejo ignora orientación o presenta respuesta falsa como institucional | Deber organizativo de justificar; no hay exigibilidad contractual ni respuesta institucional autenticada en A–C. Los prompts 14–16 requieren su propia especificación/aprobación. | VOT-12 |

La evaluación futura deberá conservar evidencias nuevas separadas de fase 5 y
registrar riesgos aceptados, fallos y brechas reales. No hay evidencia actual
de que estos controles de Voting estén implementados o hayan pasado pruebas.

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

## Evaluación C/13 — riesgos de la interfaz consultiva

La tabla A/11 conserva el estado de diseño previo. C/13 verifica en navegador
las interacciones de [Voting](../apps/web/tests/voting.spec.ts) y conserva los
contratos evaluados en B/12. [Evidencia nueva](evidencia/votacion/dashboard/README.md).

| Amenazas | Control evaluado en C/13 | Límite que permanece |
| --- | --- | --- |
| TV01–02 | Lectura histórica por revisión, N fijo; alta posterior inelegible, baja conserva voto, reingreso no duplica; cuenta/red invalida snapshot | Admisiones/bajas estratégicas antes de abrir, identidad off-chain y claves comprometidas no se resuelven |
| TV03 | Formulario solo consejo, propuesta sin aprobación; dos aprobaciones distintas y ejecutor externo; operación vencida deshabilitada | Agenda/censura y colusión del consejo; cooldown no detecta duplicados semánticos |
| TV04 | Aviso de votos y wallets públicos; mismo peso de socio, consejero y tesorero | Sin secreto, resistencia a coerción, prueba de persona única ni prevención de sobornos externos |
| TV05, TV09 | Resultado contractual parcial/final, quórum exacto, abstención/no emitido separados; cierre, falta de quórum, empate y solo abstenciones | Baja participación y reloj aproximado; el RPC sigue siendo frontera de confianza |
| TV06 | Descarga explícita, límite 16 KiB incluso sin Content-Length, timeout/abort, sin redirects/credenciales; hash exacto antes de UTF-8/JSON/título; HTML visible como texto, copia local con igual validación | Hash no prueba verdad, autoría ni disponibilidad. HTTPS/IPFS/CORS/gateway pueden fallar. No se descarga contenido enlazado. Un hash correcto puede referenciar texto engañoso |
| TV07 | Eventos Voting en rangos de 2.000, snapshot al mismo bloque; sin indexador | Historial y memoria/RPC crecen; sin benchmark de escala |
| TV08 | Esquema 1 muestra ausencia del módulo, esquema 2 valida código/instancia/referencias; simulación y controles wallet existentes; resultado favorable no habilita pago y se conservan custodias/permisos | Frontend/RPC/wallet maliciosos y supply chain quedan fuera de estas garantías; no se certifica wallet comercial |
| TV10 | Aviso de obligación organizativa sin respuesta institucional autenticada | El consejo puede ignorar la orientación; registro/plazos de P1–P7 todavía no implementados |

El servidor estático de demo sirve únicamente bytes genéricos en loopback,
con TLS autofirmado temporal. Aceptar su certificado automáticamente ocurre
solo en los tests; el navegador de uso normal conserva su política TLS. No
hay hosting externo garantizado ni servicio de custodia/aplicación adicional.
La revisión no es una auditoría de producción y conserva los límites del MVP.

## Amenazas previstas D/14

Diseño documental conforme a P1–P7 aprobadas. **No evaluadas ni mitigadas por
código en esta fase.** PR remite a [pruebas futuras](05-criterios-aceptacion.md#aceptación-d14).
Se conservan conclusiones y evidencia históricas de fase 5/B12/C13.

| ID | Amenaza | Control diseñado / límite residual | Pruebas futuras |
| --- | --- | --- | --- |
| TP01 | Sustituir ficha tras voto, colisión ID/versión o historia incompleta | Hash de bytes congelado por Voting, versiones con predecesor y colisiones visibles; sin unicidad global ni autoría criptográfica de ficha | PR-01–06 |
| TP02 | JSON excesivo, claves duplicadas, Unicode, schema ambiguo o HTML ejecutable | 16 KiB, límites por bytes/campos, claves únicas, esquema discriminado y render texto; C/13 transporte endurecido conservado. Texto válido puede ser engañoso | PR-01–03 |
| TP03 | Publicación individual/commit presentada como decisión institucional | Acción 18 por umbral con dominio/versionado/replay, ancla y contenido separados; mayoría coludida sigue pudiendo justificar falsamente | PR-07–08, PR-12 |
| TP04 | Respuesta temprana, revisión vencida por demora, silencio o consejo nuevo reinicia plazo | Solo tras cierre, fechas absolutas revalidadas al ejecutar, reloj de bloque, pendientes heredados e historial de tardanza. Sin respuesta forzada/sanción; diferimientos sucesivos posibles | PR-08–11 |
| TP05 | Correcciones concurrentes borran historia o replay revoca respuesta | Predecesor esperado y append-only, latest por consulta; operación competidora obsoleta revierte, sin bucles de escritura | PR-07, PR-11, PR-16 |
| TP06 | Referencia a gasto inexistente, otro despliegue o payload parcial; ejecución inferida de aceptación | Comparación completa red/instancia/bloque/código/ID/acción/parámetros y estado por snapshot. No demuestra causalidad, pago delegado ni entrega; RPC comprometido sigue siendo riesgo | PR-04–05, PR-13–16 |
| TP07 | JSON ausente/alterado oculta motivo o contiene datos sensibles | Copias públicas versionadas y error visible conservando ancla; hash no garantiza disponibilidad/verdad. Publicación sensible no puede deshacerse en blockchain; prevenir fuera de cadena | PR-03, PR-12, PR-14 |
| TP08 | Nuevo registro ejecuta fondos o introduce privilegios; ABI 3 aplicado a instancia antigua | Registro dentro de Governance sin executor nuevo, acciones previas estables, manifiesto/capacidad validada y redespliegue completo local. Medir tamaño/gas; no asumir actualización en caliente | PR-07, PR-15–16 |
| TP09 | Conflictos omitidos, agenda censurada o separación organizativa confundida con control técnico | Motivo/conflictos exigidos por esquema, posición derivada de resultado, permisos actuales intactos. No detecta beneficiarios indirectos ni crea recusaciones; admisión off-chain y votos públicos permanecen | PR-06, PR-12, PR-14 |

La escritura de respuestas es O(1) respecto del historial, con cadenas URI
acotadas y sin recorrer operaciones referenciadas; lectura/eventos almacenados
crecen. No se midió escala ni gas de esta extensión. La implementación futura
deberá contrastar estas afirmaciones estructurales y guardar evidencia nueva.

## Evaluación E/15 — fichas públicas

TP01/02/07 se contrastan mediante validación estricta, hash previo al parseo,
contexto real, copias versionadas, historial explícito, colisión y reemplazo
rechazado. TP06 se evalúa únicamente para datos presupuestarios de la ficha:
instancia/token/categoría/captura histórica y restante actual. No evalúa todavía
referencias institucionales a operaciones ni registro/respuestas de F/16.
[Pruebas y evidencia](09-evaluacion.md#evaluación-e15--fichas-estructuradas).

Solo las versiones cargadas explícitamente pueden contrastarse; una colisión
no descubierta o una copia perdida permanece fuera de lo observable. JSON/hash
no prueban autoría, verdad ni disponibilidad, ni entrega de bienes. La UI
valida antes de proponer, pero una llamada directa puede comprometer JSON
inválido; no se oculta el ancla ni se altera el derecho de voto. Colusión, agenda
del consejo, votos públicos e identidad off-chain conservan sus límites.

## Evaluación F/16 — respuesta institucional

F/16 contrasta TP03–09 con el registro por umbral, negativos/invariantes Foundry,
pruebas de contenido/referencias y navegador. Evidencia separada en
[respuestas](evidencia/propuestas/respuestas/README.md); no modifica los resultados
históricos de fase 5/B/C/E ni sus porcentajes de cobertura.

| Amenaza | Control contrastado | Límite residual |
| --- | --- | --- |
| TP03/05 | Acción 18, aprobaciones explícitas 2/3 y 3/3, dominio completo, replay, predecesor concurrente y rollback; historial inmutable/modelo independiente | Una mayoría coludida puede registrar decisiones engañosas; autenticidad no prueba honestidad |
| TP04 | Cierre exacto, revisión absoluta revalidada, demora que invalida fecha, expiración, reemplazo/umbral y plazos con reloj de bloque | No hay respuesta forzada, sanción ni límite de diferimientos sucesivos; censura/demora del consejo permanecen |
| TP06 | Referencias con payload completo, contexto y contrato/ID/acción al snapshot; comparación de campos, operación inexistente/otra instancia y estados efectivos | No prueba causalidad, pago delegado, bienes ni cumplimiento de criterios; RPC/frontend maliciosos quedan fuera de estas garantías |
| TP07/09 | Hash previo al parseo, límites UTF-8/JSON, motivos/conflictos/posición, ancla visible ante integridad/disponibilidad fallida | No prueba verdad, ausencia real de conflictos ni disponibilidad permanente; no se pueden retirar datos sensibles publicados por terceros |
| TP08 | Registro sin nuevas llamadas a custodias; aislamiento con reservas/campañas/pausas y reembolso; runtime bajo límite; esquema 3 con ABI/build/código y referencias | No es actualización en caliente ni auditoría de producción; artefactos/local build/RPC son infraestructura confiada |

Historial web y almacenamiento crecen. No se ejecutó benchmark de escala ni
nueva cobertura de líneas. El reloj de bloque es aproximado; solo los runners
propios de Anvil adelantan fechas. La UI verifica metadatos antes de proponer o
aprobar respuestas, pero una llamada directa puede comprometer contenido
inválido. Los contratos garantizan autoridad y transiciones, no calidad narrativa.

## Cuotas por wallet — 2026-11-03

Solo la wallet identifica al socio, por decisión del usuario. Pagar desde varias
wallets permite obtener varias membresías y votos en consultas posteriores:
no hay prueba de persona única ni prevención de Sybil. Aportar más a una wallet
no aumenta su peso. La cuota mock no es dinero ni token de gobernanza.

La mora deriva del timestamp del bloque, con mes calendario UTC y gracia de
diez días. No depende de tareas automáticas ni del reloj del navegador. Los
padrones capturan revisión y fecha; renovar después no cambia votos ni quórum.
Una cuota requiere transferencia exacta y actualización atómica de contabilidad,
registro e historial. Registry no retiene fondos. La interfaz distingue
constancia de membresía del ingreso en Treasury en la misma transacción.

Un consejo entero en mora debe pagar para recuperar su capacidad. Las cuotas
siguen habilitadas durante pausa para permitirlo; esto no habilita pagos ni
retiros. Pérdida de claves, transferencia de control de wallet y colusión no
se resuelven. Los fundadores tienen el mes de bootstrap, sin exención perpetua.

## Extensión Soulbound

La no transferibilidad se impone en `_update`, incluyendo safeTransfer y burn;
no existe desbloqueo ni aprobación. Safe mint puede invocar código del receptor:
Registry comparte nonReentrant entre pago/alta/baja y revierte estado NFT,
registro y fondos si el receptor o cobro falla. No admitir contratos que rechacen
ERC721 es una limitación explícita del alta atómica con safe mint.

El mapping de votos usa identidad estable y no generación. La elegibilidad
histórica ignora validez actual, sin reactivar derechos fuera del snapshot.
Recuperación de wallet, verificación de persona única y protección frente a
múltiples wallets siguen fuera de alcance; no hay setter privilegiado incompleto.

## Solicitudes de ingreso — esquema 7

Secretaría concentra la decisión de admisión. Una clave comprometida puede
autorizar wallets y consultar las solicitudes pendientes, y la persona a
cargo puede demorar o rechazar solicitudes. La sustitución del asiento por
gobernanza cambia quién puede decidir y acceder a la bandeja. Las
autorizaciones ya emitidas se conservan.

La API comprueba el origen local, la firma de un desafío de uso único y el
cargo al leer o rechazar. La base de datos se guarda fuera del contenido
público de Vite, con permisos del usuario local. Los datos pueden ser vistos
por quien controle el proceso o el archivo. Las claves de la demo son
públicas, por lo que se usan exclusivamente perfiles ficticios. La aprobación
on-chain relaciona una wallet con el club y la wallet de Secretaría. El
formulario y el rechazo quedan fuera de cadena.

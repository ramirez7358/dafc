# Especificación funcional de contratos

## ClubRegistry
- `addMember(address)`: bootstrap por gobernanza, deshabilitado al activar cuotas.
- `approveAdmission(address)`: Secretaría autoriza un ingreso. `payMonthlyFee()`: ingreso de wallet autorizada o renovación propia. `removeMember(address)`: baja por gobernanza.
- `isMember(address)`: registrado sin baja; `isCurrent(address)`: al día o en gracia.
- Eventos `AdmissionApproved`, `MemberAdded`, `MemberRemoved`.
- Rechazar dirección cero, duplicados y altas/bajas inconsistentes.

## ClubGovernance
- Consejo inicial definido en despliegue: tres socios distintos (presidente, secretario y vocal), con umbral de dos aprobaciones distintas. El presidente no tiene voto adicional, veto ni facultad unilateral.
- Sin superadministrador ni privilegio residual del desplegador para eludir el umbral.
- Operaciones estructurales: baja de socios, asignar presupuestos, delegar/revocar roles, modificar consejo y activar cuotas una vez. Altas manuales solo en bootstrap.
- Aprobaciones on-chain por múltiples miembros del consejo; prevenir replay mediante identificador de operación, nonce, versión del consejo, chainId y dirección del contrato. Las firmas de acceso al formulario privado se verifican en el servidor local.
- Umbral mínimo y restricciones para no dejar el consejo inoperable.
- No implementar votación ERC-20.

## ClubTreasury
- Depósito de ERC-20 mock mediante `approve` + `deposit`.
- Presupuestos por categoría; asignación desde fondos libres sin exceder saldo.
- Delegaciones con `spender`, categoría, límite por transacción y vencimiento.
- Tesorero y responsable deportivo usan el mismo mecanismo de delegación. Ningún cargo concede permisos de gasto automáticamente; el tesorero inicial es un socio separado del consejo.
- Pago con destinatario, monto y categoría, sujeto a autorización, fondos y presupuesto restante.
- Eventos `Deposited`, `BudgetAllocated`, `DelegateGranted`, `DelegateRevoked`, `PaymentExecuted`.
- Prohibido: saldo negativo, gasto fuera de categoría, autorización expirada, modificación de presupuesto por delegado.

## CommunityProjects
- Campaña con objetivo, fecha límite, beneficiario, aportes y estado.
- Aportes en token mock; si no alcanza objetivo al vencer, reembolso reclamable por aportante.
- Si alcanza objetivo, liberación según autorización definida; no garantizar realización real del proyecto.
- Impedir doble reembolso, doble desembolso y uso de fondos de otras campañas.
- Eventos `ProjectCreated`, `Contributed`, `ProjectFunded`, `RefundClaimed`, `ProjectDisbursed`.

## Amenazas a probar
Reentrancy; autorizaciones vencidas; replay; llamadas no autorizadas; duplicación de desembolsos; doble conteo de fondos; campañas expiradas; fallos de ERC-20; agotamiento de gas; gobernanza capturada.

## Reglas aprobadas del prompt 02

Las siguientes reglas complementan la especificación; detalle y motivación en ADR-006–ADR-013.

### Membresía y gobernanza
- Governance construye y enlaza Registry con los tres fundadores; sin inicializador público ni privilegios residuales. Enlace único de módulos posteriores por acción tipada, verificando gobernanza/token; sin sustitución en MVP.
- Consejo siempre de tres, umbral 2 o 3 (inicial 2); reemplazo atómico por socio activo, distinto y elegible antes de dar de baja al saliente.
- Aprobaciones on-chain, parámetros inmutables, nonce, versión del consejo, vencimiento de siete días e ID que incorpora chainId y dirección de gobernanza. Una aprobación por consejero; ejecución única con revalidación. Cualquier cuenta puede ejecutar lo autorizado sin alterar parámetros.
- Cambiar consejo o umbral invalida operaciones pendientes. Acciones tipadas, sin target/calldata arbitrario; incluir cambios de umbral, reservas, campañas y pausa al incorporar sus módulos.
- Generación de membresía vinculada a permisos y propuestas de delegación; baja/reingreso no reactiva permisos. Revocar o reemplazar invalida el permiso anterior.
- No delegar a consejeros; invalidar permanentemente permisos antiguos antes de incorporar un delegado al consejo. Umbral 3 puede bloquearse al perder una clave; sin recuperación extraordinaria.

### Tesorería y mock
- Mock de 6 decimales; B = balance real, A = fondos contabilizados, R = suma de presupuestos restantes. F = A − R; E = B − A; 0 ≤ R ≤ A ≤ B.
- Depósito aumenta A/B; asignación aumenta R; pago reduce A/B y reserva de categoría. Liberación solo del restante reduce R; reasignación atómica conserva R.
- Transferencia directa aumenta E; reconocimiento específico por gobernanza aumenta A sin transferir tokens. Fondos de campañas excluidos.
- Presupuestos acumulativos sin período ni cupos periódicos. Delegación válida con membresía/generación vigente, cuenta fuera del consejo y timestamp < expiresAt. Categorías compartidas sin presupuesto individual adicional.

### Campañas
- Custodia separada de Treasury y saldo por campaña. Creación por gobernanza con meta positiva, fecha futura y beneficiario fijo no nulo, eventualmente externo.
- Aportante sin requisito de membresía; timestamp < deadline; rechazar aportes superiores a lo faltante. Meta exacta produce éxito temprano y cierra aportes.
- Cualquier cuenta puede disparar un único desembolso al beneficiario fijo, incluso después del vencimiento si hubo éxito previo. No puede cambiar el destinatario.
- Desde timestamp >= deadline, si no se alcanzó meta, cada aportante reclama su saldo una sola vez, aunque haya dejado de ser socio.
- Sin cancelación ni edición de meta, fecha o beneficiario. Transferencias directas no cuentan para meta/contribuciones; excedentes separados sin rescate.

### Pausa
- Pausa/reanudación por umbral vigente y por módulo. Treasury bloquea depósitos por función y pagos; permite revocar y reducir reservas, no ampliar presupuestos ni otorgar permisos.
- Projects bloquea creación, aportes y desembolsos; mantiene reembolsos fallidos. Membresía, consejo y aprobaciones continúan; vencimientos no se suspenden.
- Sin retiro unilateral/de emergencia. No se impiden transferencias ERC-20 directas al receptor.


## Implementación de fase 1

`contracts/src/ClubGovernance.sol` construye su propio `ClubRegistry` en el constructor. Recibe `address[3] founders`, valida cuentas distintas y no nulas y registra a las tres como socios de generación 1. `registry` y `registry.governance()` son referencias inmutables. No hay inicializadores, owner ni autoridad residual del desplegador. Los cargos se interpretan fuera de cadena: todos los consejeros tienen exactamente la misma autoridad.

API de gobernanza implementada:

| Función | Autoridad / efecto |
| --- | --- |
| `proposeAddMember(account)` | Consejero; wallet no nula y aún no socia. |
| `proposeRemoveMember(account)` | Consejero; socio activo fuera del consejo. |
| `proposeReplaceCouncil(previous, replacement)` | Consejero; saliente del consejo y entrante socio activo fuera del consejo. Reemplazo atómico; saliente conserva membresía hasta una baja posterior. |
| `proposeSetThreshold(value)` | Consejero; cambio efectivo a 2 o 3. |
| `approve(id)` | Consejero vigente; aprobación explícita única, proponer no aprueba. |
| `execute(id)` | Cualquier cuenta; solo con umbral vigente, operación válida y parámetros previamente fijados. |
| `getOperation(id)`, `hasApproved(id, account)` | Lectura pública del contenido, estado y aprobaciones. |

ID: `keccak256(abi.encode(chainId, governance, nonce, councilVersion, action, account, replacement, newThreshold, generation, expiresAt))`. El nonce es global por contrato. Las operaciones vencen exactamente a los siete días (`timestamp >= expiresAt`); no se prorrogan ni editan. Solo se ejecutan una vez. Cambiar consejo o umbral incrementa `councilVersion`: las operaciones pendientes anteriores quedan inutilizables, también para nuevas aprobaciones. La ejecución vuelve a validar membresía, composición y generación. La cadena también se revalida al aprobar/ejecutar. Eventos: `OperationProposed`, `OperationApproved`, `OperationExecuted`, `CouncilReplaced`, `ThresholdChanged`.

Registry expone `addMember`, `removeMember`, `isMember`, `membershipGeneration` y `governance`. Solo Governance puede mutar el Registry enlazado. Cada alta y cada baja incrementan la generación; no se borra el historial. Las operaciones de alta/baja capturan la generación de la cuenta y el reemplazo captura la del candidato, evitando aplicar aprobaciones anteriores a una nueva membresía. No hay enumeración no acotada de socios: el único recorrido de escritura es el consejo fijo de tres.

Límite de esta entrega: no existen permisos operativos, pagos, token, enlace de módulos, campañas ni pausa. ADR-008 se conserva como requisito para 2B: antes de incorporar un delegado al consejo deberá invalidarse permanentemente su permiso; todavía no hay delegados a los que aplicar ese control. La generación de membresía es la base para futuras autorizaciones, no una implementación de delegaciones. Umbral 3 exige las tres claves y no tiene recuperación extraordinaria.


### Verificación ejecutada — 2026-10-30

- Base previa: `npm run check` correcto; suite de fase 0 vacía, typecheck/build web correctos.
- Cierre de fase 1: `npm run check` correcto (incluye `forge fmt --root contracts --check`, `forge build --root contracts`, `forge test --root contracts`, typecheck y build web).
- Foundry: **23 tests contabilizados, 0 fallos, 0 omitidos**: 4 de Registry, 18 de Governance (dos fuzz tests, 256 casos cada uno) y una suite agrupada de invariantes que verifica dos propiedades.
- Invariantes: 128 secuencias de profundidad 64, 8.192 llamadas al handler, sin reverts no capturados; `fail_on_revert = true`. El handler captura los rechazos esperados y compara membresía, generación, consejo, versión y umbral con un modelo independiente. También verifica aprobaciones distintas, autorización y ejecución única. Configuración explícita en `contracts/foundry.toml`; la primera corrida con los valores por defecto se interrumpió para fijar una duración práctica y reproducible antes de ejecutar el cierre completo.
- Cobertura funcional: bootstrap/direcciones inválidas, duplicados, acceso, igualdad de consejeros, una aprobación insuficiente, repetición, ejecución por terceros, replay, expiración exacta, dominio de cadena/contrato, nonce, reemplazo antes de baja, candidatos inválidos, revalidación al ejecutar, cambio de umbral/versionado y baja/reingreso sin reutilizar operaciones anteriores.
- Advertencias revisadas del build: `AST source not found` del archivo de imports preexistente; `require-revert-in-loop` en validación de fundadores (recorrido fijo de tres); `block-timestamp` para el plazo aproximado de siete días aprobado; `reentrancy-events` por emitir ejecución después de llamar al Registry inmutable, que no invoca callbacks ni contratos externos. No hubo errores de compilación. No se declara seguridad de producción ni se ejecutaron despliegues.

No hay decisiones pendientes para esta fase. Siguiente entrega: [prompt 05 — tesorería y presupuestos](../prompts/05-fase-2a-tesoreria-presupuestos.md), con invocación separada.

## Implementación de fase 2A — custodia y reservas

`MockToken` es un ERC-20 de seis decimales, con `mint` público exclusivamente para pruebas locales. No representa dinero ni derechos de gobierno. `ClubTreasury` recibe referencias inmutables a Governance y al token, ambas con código. Governance enlaza Treasury una sola vez, mediante dos aprobaciones iniciales, comprobando su referencia a gobernanza y el token esperado incluido en la propuesta. Estas comprobaciones de referencias no certifican código arbitrario: la demo debe usar los contratos mock de este repositorio.

Las categorías son identificadores `bytes32` no nulos, creados explícitamente por gobernanza; las etiquetas genéricas se resolverán fuera de cadena. No hay eliminación, renombrado ni enumeración en transacciones. Se rechazan duplicados y operaciones sobre categorías inexistentes. Importes expresados en unidades mínimas (1 token = 1_000_000 unidades).

| Treasury | Efecto / autoridad |
| --- | --- |
| `deposit(amount)` | Cualquier aportante, sin adquirir membresía; requiere `approve(treasury, amount)` previo. SafeERC20, importe positivo y recepción exacta. |
| `createCategory(category)` | Solo Governance; registra categoría sin asignar fondos. |
| `allocateBudget(category, amount)` | Solo Governance; reserva desde fondos libres. |
| `releaseBudget(category, amount)` | Solo Governance; libera únicamente presupuesto restante. |
| `reallocateBudget(source, destination, amount)` | Solo Governance; mueve restante entre categorías distintas atómicamente, conservando la reserva total. |
| `recognizeSurplus(amount)` | Solo Governance; reconoce excedente real sin transferencia ERC-20. |
| `accountedFunds`, `totalReserved`, `freeFunds`, `externalSurplus`, `remainingBudget`, `categoryExists` | Vistas públicas de contabilidad y categorías. |

Nuevas propuestas de Governance: `proposeLinkTreasury(module, expectedToken)`, `proposeCreateCategory`, `proposeAllocateBudget`, `proposeReleaseBudget`, `proposeReallocateBudget` y `proposeRecognizeSurplus`. Conservan aprobaciones explícitas, nonce global, versión, dominio, vencimiento y ejecución única. El ID de estas acciones es `keccak256(abi.encode(chainId, governance, nonce, councilVersion, action, TreasuryParameters, expiresAt))`; `TreasuryParameters` contiene módulo, token, categoría, destino e importe. Los parámetros quedan almacenados sin setters y se publican en `TreasuryOperationProposed`. Las cuatro acciones de fase 1 conservan su formato de ID. No hay calldata ni destino arbitrario de ejecución.

La propuesta comprueba enlace y parámetros estáticos; existencia de categoría, duplicados y disponibilidad de fondos se comprueban al ejecutar en Treasury. Una propuesta puede esperar a que se cree su categoría o ingresen fondos. Si falla, toda la transacción revierte, incluido `executed`; puede reintentarse dentro de su vigencia cuando se cumplan las condiciones. Un enlace competidor aprobado antes del primero también se rechaza al ejecutar. `execute` y todas las mutaciones de Treasury tienen ReentrancyGuard. El bloqueo compartido impide reconocer como excedente una transferencia entrante durante el callback de un depósito; el test adversarial comprueba rollback de la operación, allowance y saldos.

### Ecuaciones

- B = `token.balanceOf(treasury)`, A = `accountedFunds`, R = `totalReserved` = suma de `remainingBudget`.
- F = A − R; E = B − A; se conserva 0 ≤ R ≤ A ≤ B.
- Depósito x: A y B aumentan x. Se exige incremento exacto de B; un token que devuelve false, revierte, no transfiere o descuenta comisión hace revertir toda la operación, allowance y balances incluidos.
- Transferencia directa x: aumenta B y E, sin alterar A/F/R. Reconocer x ≤ E aumenta A/F y reduce E.
- Asignar x ≤ F: aumenta R y reserva de categoría; reduce F.
- Liberar x ≤ restante: reduce R y restante; aumenta F.
- Reasignar x ≤ restante de origen: resta de origen y suma a destino; A/B/R/F/E no cambian.

Se soporta el mock de transferencias exactas, sin rebasing ni comisiones. El faucet es público y no es apto para activos reales. No hay retiros, pagos, delegaciones, campañas ni pausa en 2A. No hay cantidades gastadas todavía: en 2B los pagos deberán reducir A/B/restante antes de probar que liberaciones y reasignaciones no reutilicen gasto histórico. Las campañas futuras tendrán custodia separada.

### Verificación de fase 2A

La evidencia final de comandos y resultados se registra en [desarrollo local](10-desarrollo-local.md#cierre-de-fase-2a). Tests nuevos: `ClubTreasury.t.sol` (unitarios, integración con umbral y fuzz de conservación) y `ClubTreasury.invariant.t.sol` (handler con modelo independiente de depósitos, transferencias directas, reconocimientos y reservas de tres categorías). El modelo calcula importes válidos/inválidos desde su propio historial; un resultado inesperado falla el test. Verifica conservación, excedentes, ausencia de doble reserva, replay y rollback, sin construir los valores esperados a partir de saldos de Treasury.

## Implementación de fase 2B — delegaciones y pagos

| API | Comportamiento |
| --- | --- |
| Governance `proposeGrantDelegate(spender, category, limit, expiresAt)` | Propuesta para socio activo fuera del consejo, categoría existente, límite positivo y fecha futura. Revalida al ejecutar. |
| Governance `proposeRevokeDelegate(spender, category)` | Revoca permiso actual y vuelve obsoletos los otorgamientos pendientes de esa cuenta/categoría. Disponible en pausa y después de una baja. |
| Governance `proposeSetTreasuryPaused(value)` | Cambia pausa con umbral vigente; repetir el estado actual revierte. |
| Treasury `grantDelegate`, `revokeDelegate`, `setPaused` | Solo Governance; sin autoridad individual del consejero ni del delegado. |
| Treasury `invalidateDelegations(spender)` | Solo Governance; invalidación global O(1) al ingresar al consejo. |
| Treasury `pay(category, recipient, amount)` | Solo delegado vigente; importe positivo ≤ límite y restante, saldo suficiente; destinatario distinto de cero/Treasury. |
| Treasury `isDelegate`, `delegations`, `delegationEpoch`, `delegationRevision`, `paused` | Lecturas públicas. `isDelegate` informa vigencia del permiso; `paused` bloquea su ejercicio sin cambiarlo. |

Los permisos guardan generación de membresía y época de cuenta. Baja/reingreso y entrada/salida del consejo no reactivan permisos anteriores. Reemplazar una delegación sobrescribe sus límites y vencimiento. Cada otorgamiento/revocación incrementa la revisión de cuenta/categoría. Las propuestas de otorgamiento capturan generación, época y revisión, y fallan como obsoletas si cambiaron. La revocación se aplica al permiso actual, incluso si se reemplazó desde la propuesta.

ID de las tres nuevas acciones: `keccak256(abi.encode(chainId, governance, nonce, councilVersion, action, DelegationParameters, expiresAt))`. Payload: spender, categoría, límite, vencimiento del permiso, generación, época, revisión y estado de pausa. Se publica en `DelegationOperationProposed`. Conservan siete días de vigencia de operación, aprobación explícita, ejecución pública única y dominio/versionado. Un fallo revierte `executed`.

Eventos Treasury: `DelegateGranted`, `DelegateRevoked`, `DelegationsInvalidated`, `PaymentExecuted` y `PauseChanged`. El pago disminuye A/B/R/restante por igual, conservando F/E. SafeERC20, comprobación de débito/recepción exactos y ReentrancyGuard protegen la atomicidad con el mock; no se soportan comisiones ni rebasing. Sin cupo por período: pagos sucesivos pueden consumir todo el presupuesto compartido.

En pausa se bloquean depósitos por función, pagos, asignaciones, reasignaciones y otorgamientos. Continúan liberaciones, revocaciones, invalidación de permisos, categorías vacías, reconocimiento de excedentes, membresía y consejo. Los vencimientos siguen corriendo; no hay retiro de emergencia. Las campañas aún no están implementadas.

## Implementación de fase 3 — campañas comunitarias

`CommunityProjects` custodia el mock en una dirección separada de Treasury. Governance incorpora `proposeLinkProjects(module, expectedToken)`, `proposeCreateProject(beneficiary, goal, deadline)` y `proposeSetProjectsPaused(value)`. El enlace es único y comprueba código y referencias a gobernanza/token al proponer y ejecutar; no certifica implementaciones arbitrarias. El entorno local debe usar los módulos de este repositorio.

Las tres acciones agregan `ProjectParameters` (módulo, token, beneficiario, meta, vencimiento, pausa) al hash `keccak256(abi.encode(chainId, governance, nonce, councilVersion, action, parameters, expiresAt))`. Se publica en `ProjectOperationProposed`, junto al evento común. Conservan umbral vigente, nonce global, siete días de vigencia, versionado y ejecución única. Crear vuelve a validar la fecha al ejecutar: una propuesta aprobada puede fallar si la campaña ya venció. El fallo revierte también `executed`.

| API de Projects | Efecto |
| --- | --- |
| `createProject(beneficiary, goal, deadline)` | Solo Governance, sin pausa. Meta positiva, fecha futura, beneficiario fijo distinto de cero y del propio módulo. Retorna ID secuencial desde 1; `ProjectCreated` publica ID y parámetros. |
| `contribute(id, amount)` | Cualquier cuenta con approve previo, sin membresía. Solo campaña activa, sin pausa; importe positivo que no exceda lo faltante. |
| `disburse(id)` | Cualquier ejecutor, sin pausa, únicamente campaña financiada. Transfiere toda la meta una sola vez al beneficiario fijo; no acepta destinatario alternativo. |
| `claimRefund(id)` | Solo recupera el saldo del llamante en una campaña fallida, incluso en pausa o después de su baja como socio. |
| `setPaused(value)` | Solo Governance; exige cambio efectivo. Bloquea creación, aportes y desembolsos, sin detener el reloj ni los reembolsos. |
| `getProject(id)`, `state(id)`, `contributions(id, account)` | Parámetros, recaudación histórica, restante, desembolso y aportes acumulados de una cuenta, puestos en cero al reembolsar. |
| `totalObligations`, `externalSurplus`, `nextProjectId`, `paused` | Obligaciones globales, excedente externo, próximo ID y pausa independiente de Treasury. |

### Máquina de estados y vencimiento exacto

| Estado | Condición | Salidas posibles |
| --- | --- | --- |
| `Active` | `raised < goal` y `timestamp < deadline` | Aportar; al completar exactamente meta pasa a Funded; al vencer sin meta pasa a Failed. |
| `Funded` | `raised == goal` y aún no desembolsada | Desembolso único. El vencimiento posterior no revierte el éxito. |
| `Failed` | `raised < goal` y `timestamp >= deadline` | Reembolso individual; permanece Failed incluso tras devolver todo. |
| `Disbursed` | Desembolso realizado | Terminal; ni aportes, ni reembolso, ni segundo desembolso. |

`state` calcula el fracaso por tiempo: no requiere cerrar/finalizar mediante una transacción. El último instante admisible es `deadline - 1`; exactamente en `deadline` ya no se aceptan aportes. No hay cancelación, edición, hitos, oráculos ni loops sobre aportantes. Los eventos `Contributed`, `ProjectFunded`, `RefundClaimed` y `ProjectDisbursed` registran movimientos; no se emite un evento automático al avanzar el tiempo.

### Conservación y límites

Por campaña i: recaudación histórica Cᵢ = restante Oᵢ + reembolsos Qᵢ + desembolso Dᵢ. Oᵢ nunca se usa para otra campaña. Globalmente O = suma Oᵢ = `totalObligations`; balance B = O + excedente E. Aportar aumenta Cᵢ/Oᵢ/O/B; reembolsar reduce Oᵢ/O/B y borra el saldo del aportante; desembolsar reduce Oᵢ a cero y marca ejecución antes de transferir. Los aportes históricos de campañas exitosas se conservan para consulta, pero no son reembolsables.

Transferencias directas aumentan solo E, sin financiar metas ni otorgar derechos económicos; no existe reconocimiento o rescate en Projects. Los fondos no integran A/R/F de Treasury y Projects no tiene autoridad de retiro sobre Treasury. Un pago o desembolso cuyo destinatario fijado sea otro módulo es una transferencia explícita autorizada, no acceso al saldo de ese módulo; allí queda como excedente directo.

Todas las mutaciones de Projects comparten ReentrancyGuard; los movimientos usan SafeERC20 y verifican recepción exacta de aportes, débito/recepción exactos de salidas. Fallos revierten contabilidad, balances y allowance. Solo mock sin comisiones ni rebasing. El beneficiario propio se rechaza porque una transferencia a sí mismo no puede liquidar una obligación. No se garantiza entrega real de bienes. Evidencia reproducible en [cierre local](10-desarrollo-local.md#cierre-de-fase-3).

## Extensión A — Especificación propuesta de ClubVoting

Prompt 11, 2026-11-01. **V1–V8 aprobadas explícitamente por el usuario; no implementadas.** Registro en
[decisiones](06-decisiones.md#especificación-del-prompt-11--aprobada).
Las APIs siguientes son un diseño para el prompt 12, no evidencia de código.

### API, autoridad y contenido congelado

| API propuesta | Autoridad / regla |
| --- | --- |
| Registry `membershipRevision()`, `isMemberAt(account,r)`, `memberCountAt(r)` | Lectura pública, checkpoints por revisión; sin aceptar revisión futura. |
| Governance `proposeLinkVoting(module)` | Solo consejero; enlace único con aprobación por umbral, referencias correctas y revalidación al ejecutar. |
| Governance `proposeOpenConsultation(title,uri,contentHash,durationDays)` | Solo consejero; captura parámetros inmutables, no captura padrón. Proponer no aprueba. |
| Voting `openConsultation(title,uri,contentHash,durationDays)` | Solo Governance enlazada; captura padrón/reloj al ejecutar, aplica límites y retorna ID secuencial desde 1. |
| Voting `vote(id,choice)` | Solo wallet elegible en snapshot, personalmente vía `msg.sender`, una vez por dirección e ID. Sí/no/abstención; rechazar otros valores. |
| Voting `getConsultation(id)`, `state(id)`, `result(id)`, `isEligible(id,account)`, `voteOf(id,account)` | Lectura pública. ID inexistente revierte; `voteOf` distingue no emitido de abstención. |

Las dos acciones de Governance conservan dominio chainId/contrato, nonce,
versión del consejo, expiración de siete días, aprobación explícita y ejecución
única con rollback si falla. Hash/evento específicos incluyen todos los
parámetros del enlace/apertura. Revalidar al ejecutar: referencia del módulo,
duración, contenido válido y cooldown. Una operación lista puede esperar al
cooldown, pero no ejecutarse tras expirar; una operación nueva no puede cambiar
parámetros ya aprobados. El snapshot y `openedAt` se publican al abrir, no son
parámetros del cliente. Cambiar consejo/umbral invalida operaciones pendientes,
sin invalidar consultas abiertas ni votos históricos.

Duración entera 3 ≤ durationDays ≤ 14; `closesAt = openedAt + durationDays *
86400`. Primera apertura sin cooldown previo; siguientes requieren timestamp
≥ `lastOpenedAt + 86400`. Solo aperturas exitosas actualizan `lastOpenedAt`.
Parámetros de tiempo/quórum son constantes de esta versión, sin setters.
Se permiten consultas simultáneas: ese espaciamiento y duración máxima limitan
a 14 las abiertas a la vez sin recorrerlas ni mantener contadores de cierre.

Contenido mínimo V6: título UTF-8 de 1–120 bytes, URI pública de 1–256 bytes,
`contentHash` no nulo = keccak256 de los bytes exactos del JSON UTF-8 publicado,
sin reserializar ni normalizar. El JSON debe contener `title` (igual al título
on-chain), `motivation` y `expectedResult` como textos no vacíos. Cliente limita
la descarga a 16 KiB y admite solo HTTPS o IPFS mediante gateway configurado;
no ejecuta HTML/scripts ni descarga automáticamente enlaces internos. Contrato
valida tamaños de bytes/hash, no UTF-8, esquema, URL, disponibilidad ni veracidad.
El cliente informa contenido inválido, ausente, hash incorrecto o título distinto;
no inventa textos y deja visibles ID, hash, plazo y conteos on-chain. Aun así un
socio puede votar directamente sin frontend: no es una barrera contractual.
Publicar solo temas genéricos, sin información sensible ni hashes de documentos
sensibles. Mantener copia pública verificable para la demo; hash no garantiza
persistencia ni autenticidad del mundo real. No hay edición de URI/hash/título.

ID completo de referencia externa: `(chainId, votingAddress, consultationId)`;
no usar el entero aislado entre redespliegues ni confundirlo con ID de proyecto
o hash de operación de Governance. Fichas versionadas, autoría institucional y
respuestas formales corresponden a la especificación 14, aún pendiente.

Eventos previstos: `VotingLinked` en Governance, evento de payload tipado de
apertura, `ConsultationOpened` con ID/parámetros/revisión/N/timestamps y
`VoteCast(id,account,choice)`. Los votos son públicos. Al avanzar el tiempo no
se emite evento de cierre automáticamente; no se requiere finalizar por tx.
Errores custom previstos para autoridad, enlace, ID, parámetros, revisión,
cooldown, consulta cerrada, cuenta inelegible y voto duplicado.

### Padrón, bajas y reingresos (V4/V7)

N = cantidad de socios activos en revisión r capturada al abrir; N > 0.
Elegible si y solo si `isMemberAt(wallet,r)` es verdadero. No se exige membresía
actual ni coincidencia de generación al votar. Clave de voto `(id,wallet)`,
nunca `(id,wallet,generación)`. Ni bajas ni reingresos cambian N o los conteos.

| Secuencia | Efecto en consulta ya abierta |
| --- | --- |
| Ana estaba activa en r; baja antes de votar | Puede emitir su único voto aun de baja. En futuras consultas donde esté de baja no es elegible. Ana es una etiqueta ilustrativa, no un dato a registrar. |
| Cuenta vota sí, baja y reingresa con nueva generación | Se conserva sí; intentar no/abstención/otro sí revierte por duplicado. |
| Cuenta elegible baja y reingresa sin haber votado | Conserva un único voto por wallet; no obtiene dos. |
| Alta después de apertura, incluso en el mismo bloque | No vota en esa consulta. |
| Alta antes de apertura en el mismo bloque | Participa; snapshot incluye esa mutación. |
| Baja antes de apertura y reingreso posterior | No participa en esa consulta. |
| Consejero reemplazado o tesorero revocado después de abrir | Su derecho consultivo depende solo del snapshot, sin privilegio adicional. |

Perder la clave no permite reasignar ese voto a otra wallet. Una wallet nueva
admitida después no sustituye a la anterior para la consulta existente. Control
de personas duplicadas y exclusión antes del snapshot siguen siendo riesgos.

### Máquina de estados (V3/V5)

| Estado | Condición | Acciones |
| --- | --- | --- |
| Inexistente | ID no creado | Lecturas por ID/voto fallan; no confundir con una consulta de cero votos. |
| Abierta | ID existe y `timestamp < closesAt` | Voto único; conteos parciales públicos. No mostrar resultado definitivo ni concluir anticipadamente aunque todos hayan votado. |
| Cerrada | `timestamp >= closesAt` | Resultado definitivo calculado por vista, sin transacción de cierre. No admite más votos. |

Abre inmediatamente al ejecutar; no hay borrador almacenado en Voting, edición,
cancelación, pausa, prórroga, reapertura ni cambio de voto. La operación pendiente
de Governance es distinta de una consulta. Pausas Treasury/Projects no afectan
el reloj ni la participación. Exactamente en `closesAt` el voto revierte.

### Fórmulas y ejemplos (V5)

S = sí, C = no, A = abstenciones, P = S+C+A; no emitidos = N−P.
Quórum requerido Q = ceil(N/2) = N/2 + N%2 con división entera.
Participación = P/N; mostrar conteos exactos y porcentaje solo como presentación.
Con P < Q: `SinQuorum`. Con P ≥ Q y S > C: `Favorable`; con C > S:
`Desfavorable`; con S = C: `SinConclusion` (incluye solo abstenciones).
Las abstenciones cuentan para quórum, no para orientar sí/no. No hay segundo
umbral sobre votos válidos. La etiqueta general de SinQuorum también indica
«sin conclusión» y explica la causa. No usar «aprobado» como autorización.

| N | S | C | A | P / Q | Resultado al cerrar |
| ---: | ---: | ---: | ---: | --- | --- |
| 6 | 2 | 1 | 0 | 3 / 3 | Favorable |
| 6 | 1 | 2 | 0 | 3 / 3 | Desfavorable |
| 5 | 2 | 0 | 0 | 2 / 3 | SinQuorum, aunque sí supere a no |
| 5 | 1 | 1 | 1 | 3 / 3 | SinConclusion, empate |
| 5 | 0 | 0 | 3 | 3 / 3 | SinConclusion, solo abstenciones |
| 5 | 1 | 0 | 2 | 3 / 3 | Favorable; efecto deliberado de contar abstenciones |
| 6 | 0 | 0 | 0 | 0 / 3 | SinQuorum; nadie votó |

Una cuenta, incluido presidente, no desempata ni tiene ponderación adicional.
Consulta favorable y gasto autorizado son hechos distintos: cualquier gasto
posterior exige el proceso vigente de Governance/Treasury, sin ruta desde Voting.

### Invariantes propuestas (todavía sin tests)

- Votos unitarios: P = S+C+A ≤ N; cada wallet aporta como máximo una unidad
  por consulta, independientemente de generaciones, balances, aportes o cargos.
- Checkpoints ordenados por revisión estrictamente creciente por historial;
  total histórico igual al número de cuentas activas en esa revisión según
  modelo independiente. Lecturas históricas permanecen estables tras mutaciones.
- Parámetros/r/N/plazos inmutables después de abrir; IDs sin colisión en la
  instancia; consultas aisladas; solo Governance abre y solo se enlaza una vez.
- A partir de closesAt, conteos y resultado estables; no requiere llamada de
  cierre. Cambios de consejo, membresía y pausas no modifican resultados.
- Votar, abrir o consultar no altera balances, presupuestos, delegaciones,
  autoridades ni derechos de reembolso. Sin llamadas arbitrarias desde Voting.

Criterios negativos y trazabilidad en
[aceptación](05-criterios-aceptacion.md#extensión-a--criterios-propuestos-sin-evidencia-de-implementación).

## Implementación B/12 — consultas no vinculantes

Implementada el 2026-11-01 conforme a V1–V8. La sección anterior conserva la
especificación aprobada en A/11; ahora sus APIs de contrato existen. Frontend,
validación/descarga de metadatos y evaluación de interfaz siguen pendientes del
prompt 13. Evidencia nueva en [contrato](evidencia/votacion/contrato/README.md).

- `ClubRegistry`: revisiones desde 1 por alta/baja exitosa, incluidos fundadores;
  revisión 0 sin miembros. Checkpoints privados de estado y total, búsqueda
  binaria de última revisión ≤ r, error `FutureRevision`. Escritura O(1), lectura
  O(log h), almacenamiento creciente. Se mantienen eventos y generaciones.
- `ClubGovernance`: `LinkVoting=16` y `OpenConsultation=17` agregadas al final
  del enum, sin renumerar acciones previas. `VotingParameters` contiene module,
  title, uri, contentHash, durationDays; `getVotingParameters(id)` lee ese payload.
  ID = keccak256(abi.encode(chainId, governance, nonce, councilVersion, action,
  VotingParameters, expiresAt)). Eventos `VotingOperationProposed` y `VotingLinked`.
  Enlace único con código y referencias Governance/Registry; no certifica módulos
  arbitrarios. Proponer no aprueba. Fallos de apertura revierten `executed` y no
  consumen ID/cooldown. La versión y los siete días de vigencia siguen vigentes.
- `ClubVoting`: recibe Governance y deriva Registry inmutables; solo Governance
  puede abrir y solo tras enlazar esta instancia. Captura revisión/N al ejecutar,
  no al proponer. IDs desde 1, duración 3–14 días, cooldown global 86.400 segundos
  inclusivo. Título/URI/hash congelados; validación contractual de bytes/hash,
  sin validación UTF-8, URL, esquema ni disponibilidad. Sin setters/cancelación/pausa.
- `vote(id,uint8)`: `1=Yes`, `2=No`, `3=Abstain`; 0/otros rechazan. `voteOf`
  devuelve `0=None` para quien no votó. Cada wallet elegible conserva exactamente
  un voto en la consulta aun tras baja/reingreso. No se consulta generación actual.
- `state`: `0=Open`, `1=Closed`. `result`: `0=Pending`, `1=NoQuorum`,
  `2=Favorable`, `3=Unfavorable`, `4=Inconclusive`. Antes del cierre siempre
  Pending; desde closesAt calcula la fórmula aprobada sin transacción de cierre.
  Todas las vistas por ID rechazan consultas inexistentes. Conteos en el struct
  Consultation (title, uri, contentHash, revision, electorate, openedAt, closesAt,
  yes, no, abstain), sin recorrer votantes.

Voting no recibe ni ejecuta autoridad sobre Treasury/Projects ni recibe ETH por
entradas ordinarias. Transferencias forzadas/directas no conceden votos ni tienen
rescate. Solo lee Registry y el enlace de Governance; no hay llamadas arbitrarias,
allowances, pagos ni delegación política. No se modificó contabilidad de custodias.

Pruebas: `ClubVoting.t.sol` integra umbral 2/3 y 3/3, dominio/versionado/expiración,
metadatos/eventos, enlace competidor, snapshots en mismo bloque, bajas/reingresos,
plazos/cooldown exactos, los siete ejemplos numéricos y reembolsos en pausa.
`ClubRegistry.t.sol` añade fuzz de hasta 96 mutaciones y consulta cada revisión.
`ClubVoting.invariant.t.sol` mantiene un historial booleano independiente de ocho
cuentas y los votos de cada consulta; coteja revisión actual, inicial y una histórica
muestreada, así como todas las consultas/votos, sus campos y resultados tras cada
paso. Los checkpoints privados no se inspeccionan con almacenamiento inyectado:
se comprueba su semántica observable y orden mediante revisiones históricas.

## Actualización C/13 — interfaz de consultas

El prompt 13 implementa lista/detalle, apertura tipada mediante consejo, votos
públicos únicos y resultados consultivos sobre B/12. Validación de contenido
por bytes exactos/JSON y controles de cuenta/red/instancia, sin nuevas
autoridades ni cambios de contrato. Las secciones A/B anteriores conservan
su estado histórico. [Demo y verificación C/13](10-desarrollo-local.md#cierre-c13--dashboard-de-consultas);
[matriz de evaluación](09-evaluacion.md#evaluación-c13--interfaz-consultiva).
Los prompts 14–16 y las fichas/respuestas P1–P7 no se implementan en C/13.

## Especificación D/14

Fecha: 2026-11-01. Desarrollo documental de P1–P7 aprobadas; APIs y esquemas
siguientes son objetivos de 15/16, **todavía no implementados**. V1–V8 no cambian.
Las concreciones de formato y almacenamiento de esta sección implementan esas
reglas sin atribuir una nueva aprobación al usuario.

### Identificadores y asociación sin circularidad

Instancia = chainId 31337, direcciones Governance/Voting y bloque/hash del
despliegue de Governance comprobados contra el manifiesto local. Esos valores
son necesarios porque Anvil reiniciado puede reutilizar direcciones. Consulta
= instancia + `consultationId` entero positivo. Operación = instancia + dirección
Governance + ID bytes32. Nunca usar un entero o hash aislado entre despliegues.

Ficha = `proposalId` bytes32 no nulo, elegido una vez para el tema público
genérico, y `version` entero positivo creciente por historia editorial. Versiones
comparten instancia e ID; una instancia nueva tiene historia independiente.
El ID no identifica una persona. Publicar dos contenidos con el mismo ID/versión
produce una colisión editorial: mostrar ambos hashes y advertir, sin elegir uno
silenciosamente. No hay garantía contractual de unicidad de ID/versión.

La ficha no incluye `consultationId`, su propio hash ni el de una futura operación.
Primero se publican bytes; Governance compromete título/URI/keccak256 en apertura;
al ejecutarse Voting asigna ID. La asociación se verifica leyendo esa consulta y
comparando instancia, título y hash con la ficha. Un catálogo externo puede ayudar
a descubrir, nunca es autoridad. Una misma versión puede aparecer en varias
consultas reales; mostrar todas, sin sumar votos ni inventar una segunda consulta
para representar una apertura. Las versiones/cadenas históricas siguen visibles.

### Esquema de ficha v1 — E/15

JSON UTF-8 estricto, objeto con exactamente estas claves (sin campos extra).
`schemaVersion` es número entero 1; `version` es número entero entre 1 y
4.294.967.295. Texto no vacío tras trim, medido en bytes UTF-8, sin normalizar
el contenido comprometido. Sin claves JSON duplicadas en ningún objeto; el
validador debe detectarlas antes de perderlas con `JSON.parse`.

| Campo obligatorio | Tipo / límite y semántica |
| --- | --- |
| `schemaVersion` | 1; otro valor explícitamente desconocido, sin degradar a A–C |
| `proposalId`, `version` | bytes32 no cero y entero según regla anterior |
| `previous` | null para v1; para v>1 objeto exacto `{version, contentHash, uri}` de v−1, misma instancia/ID; hash bytes32 no cero y URI válida |
| `context` | Objeto exacto `{chainId, governance, voting, deploymentBlock, deploymentBlockHash}`; chainId y bloque como cadenas decimales; direcciones de 20 bytes no cero y hash de 32 bytes no cero |
| `title` | 1–120 bytes, idéntico al título on-chain |
| `motivation` | Problema, 1–2.048 bytes; conserva compatibilidad semántica V6 |
| `objective`, `expectedResult` | Cada uno 1–2.048 bytes |
| `alternatives` | Array de 2–5 objetos exactos `{id, description}`; ID ASCII único de 1–32 caracteres `[a-z0-9-]`; uno debe ser `status-quo`; descripción 1–1.024 bytes |
| `risks`, `successCriteria` | Cada uno array de 1–5 textos de 1–1.024 bytes; criterios son declaraciones, sin oráculo de cumplimiento |
| `authorship` | Texto público genérico 1–120 bytes, p.ej. «Sugerencia de socio»; autoría declarada sin firmas ni identidad certificada |
| `spending` | null para sin gasto; de otro modo objeto económico definido debajo |

Documento completo ≤16.384 bytes, aunque la suma de máximos individuales sea
mayor. Límites de URI: 1–256 bytes, HTTPS sin usuario/contraseña/fragmento o IPFS
por gateway fijo de C/13. Cada referencia se verifica explícitamente; no descargar
automáticamente `previous` ni enlaces de texto. Preservar copias públicas de cada
versión en repositorio; una ruta sobrescrita o redirección no cambia los bytes
comprometidos. Borradores/plantillas se distinguen de copias publicadas.

`spending` tiene exactamente `{amount, token, decimals, category, budgetReference}`:
`amount` es cadena decimal positiva de unidades mínimas, sin signo, exponentes,
espacios, fracción ni ceros iniciales; ≤uint256 máximo. `token` debe coincidir con
MockToken de la instancia, `decimals` es número entero 6 leído del token;
`category` bytes32 no cero existente en Treasury. No se permite `amount: "0"`
para reemplazar `spending: null` ni moneda fiat. `budgetReference` es objeto exacto
`{treasury, blockNumber, blockHash, remainingBudget}`: dirección Treasury de la
instancia, bloque decimal y hash verificados, restante decimal no negativo en
unidades mínimas ≤uint256. Es captura declarada de presupuesto en ese bloque,
no una autorización. Comparar con la vista histórica al bloque indicado si RPC
lo permite y, por separado, con el restante actual. Si RPC no conserva historia,
indicar «captura no verificable», sin sustituirla con estado actual. Una diferencia
actual o presupuesto insuficiente se muestra; no inventar reserva ni invalidar
el voto contractual. Token/categoría/instancia incoherentes impiden marcar la
ficha económica como verificada, pero no ocultan los datos on-chain.

No agregar un estado económico persistido ni autoría on-chain. Publicación es
un acto editorial de copia de bytes; apertura es acción tipada de consejo.
La UI distingue «JSON válido», «contenido comprometido por consulta» y
«datos presupuestarios contrastados». Datos/URI inválidos no bloquean un voto
directo en contrato ni prueban que un consejero actuó correctamente.

Compatibilidad: A–C sigue siendo exactamente `{title,motivation,expectedResult}`
sin `schemaVersion`. Preservar su lectura y tests. Objeto con `schemaVersion`
desconocida, o con campos de ficha pero sin esquema, produce error explícito.
Una consulta antigua A–C no se transforma retrospectivamente en ficha v1.

### Congelación y transiciones editoriales

| Estado de ficha | Acción | Resultado |
| --- | --- | --- |
| Borrador local | Editar/descartar | Sin publicación, consulta ni aprobación; no hay formulario que finja persistir en servidor |
| Borrador validado | Guardar copia pública versionada y conservar sus bytes | Publicada v; hash comprobable, sin autoridad institucional implícita |
| Publicada v | Abrir por Governance/umbral con esos bytes | Consulta real asociada al ejecutar; no reescribir título/URI/hash |
| Publicada v | Corrección incluso editorial | Crear v+1 enlazada a v; v permanece; la consulta original sigue referida a v |
| Consulta abierta/cerrada de v | Cambiar problema, costo, objetivo, alternativas, riesgos o criterios sometidos a voto | Nueva versión y nueva consulta si se desea votar el cambio; sin cancelar/reabrir la original |

Una corrección de formato puede conservarse como v+1 sin nueva consulta, pero
no sustituye lo votado ni se presenta como su contenido. Historial no descargado
o eslabón roto queda «historial no verificado»; validar una versión aislada no
certifica toda la cadena editorial. Buscar historia por eventos no crea un
registro contractual de ficha/autor.

### Registro mínimo institucional — F/16

Se agrega almacenamiento en Governance, sin nuevo módulo ni cambios en Voting:
`CouncilDecision {Accept=1, Reject=2, Defer=3}` (0/otros inválidos),
`nextResponseId` global desde 1, `latestResponseId[consultationId]` (0 si ausente)
y respuestas inmutables por ID. API objetivo:

| Función/evento futuro | Autoridad y contenido |
| --- | --- |
| `proposeCouncilResponse(consultationId, consultationContentHash, decision, uri, contentHash, reviewAt, previousResponseId)` | Solo consejero vigente; crea acción `RecordCouncilResponse=18`, sin aprobación implícita |
| `getResponseParameters(operationId)` | Payload exacto: Voting enlazado más todos los argumentos anteriores |
| `approve(id)`, `execute(id)` | Mecanismo existente, umbral vigente 2/3 o 3/3, siete días, versión/dominio/nonce y ejecución única |
| `getCouncilResponse(responseId)`, `latestResponseId(consultationId)` | Lectura pública; ID de respuesta inexistente revierte; consulta inexistente rechazada por vista que la use |
| `CouncilResponseOperationProposed(operationId, parameters)` | Publica payload tipado completo, además de evento común de propuesta |
| `CouncilResponseRecorded(responseId, consultationId, operationId, previousResponseId, decision, uri, contentHash, reviewAt, recordedAt, councilVersion, consultationContentHash)` | Identifica ancla institucional; registro solo después de ejecución exitosa |

Registro almacena los campos del evento y Voting asociado. `recordedAt` y
`councilVersion` se toman al ejecutar, nunca del cliente; `operationId` es el
ID ejecutado. El hash de operación usa
`keccak256(abi.encode(chainId, governance, nonce, councilVersion, action,
ResponseParameters, expiresAt))`, como los payloads dinámicos actuales. Incluye
todos los parámetros (Voting, consulta, hash de ficha, decisión, URI/hash de
respuesta, revisión y predecesor). Probar alteración de cada uno y replay entre
instancias. El registro no tiene setters, borrado ni executor de fondos.

Validar **al proponer y al ejecutar**: Voting enlazado correcto, consulta existe
y `timestamp >= closesAt`, hash de consulta igual al almacenado en Voting,
decisión válida, URI de 1–256 bytes y hash no cero. Contrato no descarga JSON,
ni valida UTF-8/HTTPS/esquema/argumentos del motivo: esos controles son del
cliente. Revalidar predecesor contra `latestResponseId` de esa consulta;
0 solo si aún no existe respuesta. Otra respuesta ejecutada primero deja la
propuesta competidora obsoleta: revierte, sin sobrescribir historia.

`reviewAt` = 0 para Accept/Reject. Para Defer, al ejecutar debe cumplir
`recordedAt < reviewAt <= recordedAt + 30*86400`; comprobar también ventana
desde timestamp de propuesta al proponer, y revalidar al ejecutar. Fecha absoluta
comprometida: nunca moverla automáticamente al demorar ejecución. Si dejó de
ser futura, se propone otra operación. Fallo revierte también `executed`, IDs,
latest e historial; puede reintentarse dentro de vigencia si se cumplen reglas.
No hay sanción ni prohibición de responder tarde. No se propone respuesta
institucional antes del cierre, aunque se haya reunido ya todo el padrón.

Cada reemplazo/corrección agrega un registro con predecesor, mismo mecanismo
y nueva justificación. No hay edición ni cancelación; ningún consejero puede
borrar una decisión anterior. Cambio de consejo/umbral invalida operaciones de
respuesta pendientes; no borra respuestas ejecutadas, consultas o votos. Una
aprobación vieja no permite al consejo nuevo ejecutar el contenido anterior.

El contrato puede registrar una respuesta a metadatos A–C: solo conoce hash y
consulta. Eso no convierte esos metadatos en ficha; la UI v1 no debe atribuirle
ficha/versión verificadas. Los recorridos nuevos de F/16 usarán fichas E/15.

### Esquema de justificación v1

JSON UTF-8 estricto ≤16 KiB, claves únicas y exactas, sin campos extra:

| Campo | Tipo y validación de cliente |
| --- | --- |
| `schemaVersion` | Número entero 1; versión de este esquema de respuesta, distinto del esquema de despliegue |
| `consultation` | Objeto exacto `{context, id, contentHash}`; context igual al de ficha, ID cadena decimal positiva ≤uint256, hash de ficha idéntico a Voting y al payload |
| `proposal` | Objeto exacto `{proposalId, version}` igual al JSON de ficha verificado; si ficha ausente, asociación editorial no verificable |
| `decision` | `accept`, `reject` o `defer`, corresponden exactamente a 1/2/3 del registro |
| `rationale` | Motivo público 1–4.096 bytes, siempre requerido |
| `orientation` | `favorable`, `unfavorable`, `no-quorum` o `inconclusive`, igual al resultado definitivo contractual |
| `position` | `accompanies`, `departs` o `no-conclusion`, conforme a tabla inferior |
| `departureReason` | Texto 1–2.048 bytes si `departs`; null en otro caso |
| `conflicts` | Declaración genérica 1–1.024 bytes, incluso «Sin conflictos declarados»; no certifica ausencia de conflictos |
| `reviewAt` | Timestamp absoluto como cadena decimal positiva para defer, cadena `"0"` para accept/reject; idéntico al parámetro on-chain |
| `previousResponseId` | Cadena decimal no negativa, igual al predecesor contractual |
| `operations` | Array 0–8 de referencias tipadas; no duplicar misma dirección Governance/ID |

Respuesta no incluye su propio ID, hash ni timestamp efectivo: se asignan al
ejecutar. Así se evita circularidad y fechas falsas por demora de minería.
El estado contractual puede tener contenido ausente/inválido: mostrar ancla
institucional y fallo por separado. No afirmar que se cumplieron P3/P6 por el
solo éxito de una transacción; el contrato no puede exigir una explicación
verdadera ni detectar texto vacío dentro del hash. Aprobar desde UI exige
verificación de los bytes y advertencias; llamadas directas pueden omitirla.

| Resultado final | Accept | Reject | Defer |
| --- | --- | --- | --- |
| Favorable | accompanies | departs | departs |
| Unfavorable | departs | accompanies | departs |
| NoQuorum / Inconclusive | no-conclusion | no-conclusion | no-conclusion |

Defer pospone la orientación concluyente y exige explicar el apartamiento
temporal. Siempre hay motivo y conflictos; `no-conclusion` debe explicar que
no hubo orientación concluyente y nunca se presenta como aprobación popular.
Posición se calcula/contrasta por cliente, no se acepta una etiqueta libre.

### Plazos y estados independientes

T = timestamp del bloque del snapshot, no reloj del navegador. Días corridos
de 86.400 s; fecha humana en zona visible sin cambiar la aritmética. Respuesta
inicial debida en `dueAt = closesAt + 7*86400`; ausente en T=dueAt todavía en
plazo, ausente con T>dueAt vencida. Registro en dueAt es puntual; después, tardío.
Antes de closesAt no se cuenta plazo ni se acepta respuesta. No requiere tx
de vencimiento y no se emiten eventos al pasar el tiempo.

| Dimensión | Estados/transiciones y señal derivada |
| --- | --- |
| Ficha | Borrador → publicada v; nueva versión conserva v, sin mutar consulta |
| Consulta | Abierta → cerrada en closesAt; orientación independiente, conservando reglas V1–V8 |
| Respuesta institucional | Ausente → aceptada/rechazada/diferida por ejecución; cualquiera → nueva aceptada/rechazada/diferida por sustitución aprobada; conservar todos los registros |
| Pendiente organizativo | Cerrada sin respuesta: pendiente o vencida según dueAt. Última diferida: revisión pendiente hasta reviewAt inclusive, revisión vencida si T>reviewAt sin sustitución |
| Operación referenciada | Pendiente de aprobaciones / lista para ejecutar / expirada / invalidada / ejecutada; además integridad de referencia declarada/verificada/discrepancia |

La UI mantiene fecha inicial y tardanza histórica aun después de reemplazar
una respuesta. Una respuesta diferida emitida tarde no borra el incumplimiento
inicial; sustituciones registran su propio timestamp. Revisar exige otra
respuesta por umbral que referencia la anterior. No hay límite contractual
de diferimientos sucesivos ni fuerza para responder; la política conserva
historial de demoras. Un consejo nuevo no reinicia dueAt ni reviewAt. No
confundir propuesta de respuesta pendiente en Governance con respuesta ya
publicada; ni la aceptación con permiso para pagar.

### Referencias a operaciones y comprobación

Referencia exacta `{context, governance, operationId, action, parameters}`:
context de la misma instancia; Governance igual al de context; ID bytes32
no cero; `action` entero 0–17 del catálogo existente. `parameters` contiene
**todo** el payload tipado de esa acción (según ABI del manifiesto) con sus
campos, incluidos ceros, no solo etiquetas o un resumen. Enteros uint como
cadenas decimales sin pérdida, direcciones/bytes con longitud exacta, bool
JSON. Acciones 0–3 usan account/replacement/newThreshold/generation de
Operation; 4–9 TreasuryParameters; 10–12 DelegationParameters; 13–15
ProjectParameters; 16–17 VotingParameters. No admitir acción 18 como vínculo
económico recursivo ni contratos/calldata arbitrarios. El objeto compromete
la afirmación del consejo, no una dependencia de ejecución.

1. Mostrar inicialmente «declarada», hasta descargar y validar JSON/hash de
   respuesta, asociación ficha/consulta y ancla institucional.
2. Comprobar manifiesto/bloque/hash/código y referencias de instancia; no
   consultar automáticamente una red o contrato arbitrario del JSON.
3. Leer `getOperation` y payload correspondiente al bloque del snapshot.
   Comprobar existencia, acción y todos los parámetros, incluido módulo,
   token, categoría, importe, beneficiario, plazo o permiso según acción.
   Operación desconocida, otra instancia o diferencias: «discrepancia».
   RPC no disponible: «no verificable», mantener declarada, sin inventar fallo
   económico ni estado ejecutado. Un bloque/hash desconocido nunca se verifica.
4. Solo coincidencia completa da «referencia verificada». Estado efectivo
   independiente: si executed, ejecutada aunque consejo cambie después;
   en otro caso versión/cadena distintas, invalidada; después timestamp
   >= expiresAt, expirada; después approvals < threshold, pendiente;
   si no, lista para ejecutar. Si también expiró una invalidada, mostrar
   ambas causas con prioridad invalidada. «Lista» indica umbral/tiempo,
   no garantiza éxito: simular y revalidar fondos/permisos antes de firmar.

La respuesta puede aceptar sin ninguna operación. Operaciones creadas después
se vinculan mediante una nueva respuesta aprobada: los bytes de la anterior
no se editan. No exigir que la operación se creara después de consulta o
respuesta: la referencia no prueba causalidad. Autorizar presupuesto no
equivale a pago. Un pago delegado `Treasury.pay` no es una operación de
Governance: no inventarle ID de operación; para esta fase el vínculo es a
acciones Governance reales, con eventos de pagos consultables por separado.
Ni referencia ni ejecución prueban entrega real o cumplimiento de criterios.

### Ejemplos públicos para las futuras demos

Todos son casos de diseño, no hechos de Anvil ya ejecutados. N=6 y Q=3 salvo
indicación; timestamps en segundos de bloque. Usar únicamente etiquetas
genéricas y valores reales del manifiesto al crear copias demo en 15/16.

| Caso | Ficha / consulta | Respuesta / operaciones y resultado esperado |
| --- | --- | --- |
| Equipamiento con gasto | 120 mock = `"120000000"`, decimals=6, categoría Equipamiento real; captura declarada de restante 200 mock. S=2/C=1/A=1, P=4≥3, favorable | Accept/accompanies, motivo y conflictos; inicialmente operations=[] permitido. Nueva respuesta puede enlazar AllocateBudget(Equipamiento,120000000) por su ID y payload reales, aprobada/ejecutada por cauce normal. Esa asignación no prueba pago ni entrega |
| Sin gasto | «Publicar un calendario genérico de uso de cancha», spending=null; dos alternativas incluida status-quo; S=2/C=0/A=1, favorable | Accept sin operación, sin importe ficticio; calendario se realiza fuera de cadena |
| Desfavorable | S=1/C=2/A=0, P=3, desfavorable | Accept/departs con departureReason público, p.ej. «Se prioriza una necesidad documentada en la ficha»; no autoriza fondos. Reject sería accompanies |
| Empate | S=1/C=1/A=1, P=3, inconclusive | Reject/no-conclusion con motivo; no alegar rechazo popular concluyente |
| Sin quórum | S=2/C=0/A=0, P=2<3, no-quorum | Defer/no-conclusion, motivo por participación insuficiente y fecha válida; sí>no no orienta |
| Diferimiento con orientación | Favorable; respuesta efectiva T=2000000 | Defer/departs; reviewAt=2604800 (7 días después) válido; reviewAt=4592000 (30 días) válido, 4592001 inválido; T o anterior inválido |
| Ausencia | closesAt=1000000; dueAt=1604800 | Sin respuesta en T=1604800: pendiente en plazo; T=1604801: vencida. Sin transacciones, sanciones ni aceptación automática |
| Consejo nuevo | Operación de respuesta propuesta en versión 1; reemplazo incrementa a 2 antes de ejecutar | Vieja operación invalidada, respuesta ausente, dueAt original. Nuevo consejo propone/aprueba otra; respuestas ya ejecutadas de v1 conservan su autoridad histórica y predecesor |
| Corrección concurrente | Última respuesta 4; dos operaciones con previousResponseId=4 | La primera ejecutada crea respuesta 5; la otra revierte por predecesor obsoleto. Para corregir, nueva operación referencia 5, sin borrar 4 |

Forma mínima concreta de ficha sin gasto (valores de contexto ilustrativos,
no manifiesto desplegado; las direcciones y hashes se sustituyen en la demo):

```json
{
  "schemaVersion": 1,
  "proposalId": "0x1111111111111111111111111111111111111111111111111111111111111111",
  "version": 1,
  "previous": null,
  "context": {
    "chainId": "31337",
    "governance": "0x1111111111111111111111111111111111111111",
    "voting": "0x2222222222222222222222222222222222222222",
    "deploymentBlock": "1",
    "deploymentBlockHash": "0x3333333333333333333333333333333333333333333333333333333333333333"
  },
  "title": "Calendario comunitario",
  "motivation": "Falta una referencia pública genérica de horarios.",
  "objective": "Facilitar la coordinación de uso de cancha.",
  "alternatives": [
    {"id": "status-quo", "description": "Conservar la coordinación actual."},
    {"id": "calendario", "description": "Publicar horarios genéricos sin datos personales."}
  ],
  "risks": ["Los horarios pueden quedar desactualizados."],
  "expectedResult": "Una referencia pública de horarios genéricos.",
  "successCriteria": ["La comunidad puede consultar el calendario publicado."],
  "authorship": "Sugerencia de socio",
  "spending": null
}
```

La respuesta correspondiente contendría ese context, consultation.id=`"1"`
y el contentHash **calculado de los bytes de la ficha real**, proposal con su
ID/version, decision=`"accept"`, rationale=`"Se publicará el calendario genérico."`,
orientation=`"favorable"`, position=`"accompanies"`, departureReason=null,
conflicts=`"Sin conflictos declarados"`, reviewAt=`"0"`,
previousResponseId=`"0"`, operations=[]. No asignar un hash inventado como si
fuera verificable. Cambiar cualquier byte, incluido salto final, cambia el hash.

## Implementación E/15 — fichas estructuradas

Prompt 15 implementado sobre Voting B/12, sin cambios Solidity/ABI, autoridad,
custodia o manifiestos 1/2. La sección D/14 conserva el diseño normativo; su
parte de fichas ahora existe. Registro institucional y acción 18 siguen en F/16.

`features/voting/proposal.ts` valida el esquema v1, límites UTF-8, campos exactos,
claves duplicadas incluso escapadas/anidadas, versiones/predecesor y uint256
decimal. `metadata.ts` verifica hash antes de UTF-8/JSON y discrimina A–C/v1 sin
fallback de esquema desconocido. Conserva transporte HTTPS/IPFS acotado.

`ProposalSheet.tsx` presenta contenido y estado por separado, sin ejecutar HTML
ni seguir enlaces. El nombre evita la resolución ambigua de `Proposal.tsx` con
`proposal.ts` en el filesystem sin distinción de mayúsculas. `Voting.tsx` ofrece
plantilla descargable local y verifica bytes/contexto antes de proponer; no
publica archivos. Solo el consejo propone; aprobar/ejecutar conserva el umbral.
Llamadas directas al contrato pueden comprometer un JSON inválido: el lector
conserva hash, padrón, plazos y votos, con fallo explícito de contenido.

La asociación usa la consulta leída en el snapshot: instancia/título/hash, con
ID/versión editoriales dentro de los bytes. El historial incluye solo copias
verificadas explícitamente; faltantes y colisiones no se resuelven silenciosamente.
Una copia histórica sin consulta se etiqueta como tal. No hay registro global
de unicidad, autoría o búsqueda automática de toda la historia.

`lib/chain.ts` contrasta token/decimales, categoría existente y Treasury contra
la instancia, sin consultas a contratos elegidos por JSON. Comprueba bloque/hash
y restante histórico; si RPC carece de historia, muestra captura no verificable.
Compara el restante actual al bloque del snapshot por separado, señalando
diferencia e insuficiencia. La ficha no reserva ni autoriza gasto; una diferencia
no cambia el derecho contractual a votar.

[Copias y reproducción](../deployments/content/proposals/README.md),
[verificación E/15](10-desarrollo-local.md#cierre-e15--fichas-estructuradas).

## Implementación F/16 — respuesta institucional

El registro D/14 ahora existe dentro de Governance, sin cambios de Voting,
Registry o custodias. Acciones 0–17 conservan números; `RecordCouncilResponse=18`.
`proposeCouncilResponse(consultationId, consultationContentHash, decision, uri,
contentHash, reviewAt, previousResponseId)` recibe decisión uint8 1/2/3.

`getResponseParameters(operationId)` devuelve `ResponseParameters {voting,
consultationId, consultationContentHash, decision, uri, contentHash, reviewAt,
previousResponseId}`. `getCouncilResponse(responseId)` devuelve
`CouncilResponse {parameters: ResponseParameters, operationId, recordedAt,
councilVersion}`; ID 0/inexistente revierte `UnknownResponse`.
`nextResponseId` empieza en 1; `latestResponseId(consultationId)` es 0 si ausente.

`CouncilResponseOperationProposed` contiene operación y payload completo;
`CouncilResponseRecorded` contiene todos los campos previstos en D/14. Evento
común `OperationExecuted` conserva ejecutor público. `InvalidResponse`,
`ResponseBeforeClose`, `StaleResponse`, `InvalidReviewAt` identifican negativos;
consulta inexistente propaga el error de Voting. Cierre y revisión se revalidan
antes de registrar; fallos revierten `executed`, contador, latest y eventos.

JSON/URI no se interpretan en contrato. Un hash válido no prueba justificación
correcta; el cliente verifica esquema, asociación y posición. Historial crece,
sin recorrerlo al escribir ni producir sanción automática por demora.
[Pruebas y evidencia](10-desarrollo-local.md#cierre-f16--respuesta-y-trazabilidad).

## Cuotas mensuales — diseño histórico del 2026-11-03

La membresía nueva se obtiene pagando la cuota del mes calendario UTC desde
la propia wallet, sin admisión por consejo. Gracia de 10 días; mora restringe
participación nueva y permisos operativos, conservando historia y voto ya
incluido en un padrón. La wallet es la única identificación del prototipo.
Las reglas originales y excepciones de bootstrap están en
[decisiones](06-decisiones.md#membresía-mensual-por-wallet--2026-11-03);
las secciones anteriores conservan el comportamiento histórico.

### API de cuotas mensuales

Governance agrega `EnableMonthlyFees=19` y `proposeEnableMonthlyFees(fee)`;
usa TreasuryParameters con módulo/token/importe y el dominio/umbral habitual.
Solo una activación, sin cambio posterior de tarifa ni renumerar 0–18.
Registry: `payMonthlyFee()`, `monthlyFee`, `paidPeriod(wallet)`,
`paidUntil(wallet)`, `membershipStatus(wallet)` (0 sin membresía, 1 al día,
2 gracia, 3 mora), `isCurrent(wallet)`, `currentPeriod()` (índice, inicio, fin),
`GRACE_PERIOD=864000`, `feesActivationRevision` y `duesTreasury`.
Treasury: `collectMembershipFee(payer, amount)` solo invocable por Registry;
recibe transferencia exacta directamente desde payer, aumenta A/B/F y emite
Deposited. Registry emite MembershipFeePaid con período, importe y fechas.
No sumar ambos eventos como dos entradas de fondos.

La renovación agrega revisión sin cambiar generación. Checkpoints por wallet
conservan período pagado; contadores por período mantienen elegibles del mes
y, durante gracia, del anterior. `eligibleCountAt(revision, timestamp)` e
`isEligibleAt(wallet, revision, timestamp)` permiten a Voting fijar ambos
valores al abrir. No se recorre el padrón en transacciones; búsquedas históricas
binarias. Revisiones anteriores a activación conservan semántica antigua.

## Carnets ERC-721/ERC-5192 — 2026-11-10

`ClubMembership`: construido por Registry, único emisor/invalidador. `activate`
crea memberId y token solo en el primer ingreso; después revalida la identidad.
`invalidate` conserva propiedad e historial. `memberIdOf`, `controllerOf`,
`tokenOf`, `memberOfToken`, `valid` separan sus dimensiones. Cada wallet conocida
conserva un token. No hay burn externo, transferencia, aprobación u operador;
`_update` solo admite mint. `locked` exige token existente y siempre retorna true.
Metadata JSON genérica embebida, sin wallet ni información personal. Eventos
MembershipIssued, MembershipValidityChanged, Locked y Transfer (solo mint).

`ClubEligibility`: `hasValidMembership`, `memberIdOf`, `membershipStatus`,
`canJoinNewVote`; consultas históricas `isEligibleAt`, `eligibleCountAt` delegan
en Registry. `consultationParticipation` y `bindingParticipation` consultan los
módulos enlazados para informar elegibilidad histórica y voto ejercido. Antes de
enlazar un módulo, o con ID inexistente, sus consultas pueden revertir; no se
inventa un estado electoral. No usar validez actual para interpretar un padrón.

Primer pago: Registry actualiza checkpoints y generación, activa identidad y
hace safe mint; Treasury cobra el importe exacto. Cualquier fallo revierte todo,
incluidos callbacks. Renovación no llama al NFT. Baja invalida el carnet sin
quemarlo; reingreso revalida el mismo memberId/token y avanza generación. Los
permisos anteriores siguen inválidos. Mora conserva validez institucional del
carnet, pero excluye de nuevos padrones hasta pagar el mes vigente.

Voting conserva `voteOf(id,wallet)` y Binding conserva `memberVoteOf(id,wallet)`;
ambos proyectan al mapping de votos por memberId. Binding agrega
`isMemberEligible(id,wallet)`. Los padrones siguen usando revisión y timestamp,
no balances NFT ni ERC20. Reingresar no concede otro voto. Un futuro cambio de
controlador exige diseñar historia de wallets y autorización antes de modificar
estas APIs: no existe recuperación disponible ahora.

## API de admisión — esquema 7

- `secretary()` lee `ClubGovernance.council(1)`. Un reemplazo de ese asiento
  por gobernanza transfiere la facultad. Quien ocupa el asiento puede revisar
  las solicitudes aunque deba renovar su cuota.
- `approveAdmission(wallet)` exige Secretaría, cuotas habilitadas y una wallet
  distinta de cero, sin membresía activa ni aprobación pendiente. Emite
  `AdmissionApproved(wallet, secretary)` y no cobra tokens.
- `admissionApproved(wallet)` indica si la wallet puede pagar su ingreso.
  `payMonthlyFee()` comprueba y consume la autorización al incorporar una
  wallet. Un fallo de cobro o emisión restaura la aprobación. Las renovaciones
  de socios registrados no la consultan. El reingreso exige otra aprobación.
- El formulario y el rechazo se manejan en el servicio local. Las funciones
  on-chain solo reciben la wallet. La cuota, el carnet y sus efectos sobre los
  padrones siguen las reglas del esquema 6.

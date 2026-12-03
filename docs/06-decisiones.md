# Registro de decisiones (ADR ligero)

Estado vigente de interfaz: [rediseño UI aprobado el 2026-11-02](#adr-015--rediseño-ui-por-tareas-y-capacidades).
La serie 17–22 está planificada; no implementada por este registro.

## ADR-001 — Sin token de gobernanza transferible
Estado: aprobado para el MVP el 2026-10-30. Motivo: evitar plutocracia y especulación en un club comunitario.

## ADR-002 — Token mock y Anvil
Estado: aprobado para prototipo. Motivo: no manejar dinero real ni requerir infraestructura externa.

## ADR-003 — Gobernanza acotada
Estado: aprobado para el MVP el 2026-10-30. Motivo: el TP ya cubrió votación; el valor diferencial es la tesorería delegada.

## ADR-004 — No almacenar datos sensibles on-chain
Estado: aprobado. Motivo: privacidad, inmutabilidad y exposición pública.

## ADR-005 — Estructura organizativa y separación de autoridad

Estado: aprobado para el MVP el 2026-10-27.

Decisión: el consejo fundador estará compuesto por presidente, secretario y vocal, tres socios distintos con umbral de dos de tres aprobaciones. El tesorero inicial será un socio diferente, con permisos operativos delegados. Los cargos organizativos no conceden autoridad de gasto por sí mismos. Tesorero y responsables deportivos utilizarán el mismo mecanismo de delegaciones limitadas por categoría, importe por operación y vigencia.

Motivo: conservar una organización reconocible de club comunitario y separar la aprobación de presupuestos de su ejecución. La presidencia coordina y representa al club, sin autorización unilateral, veto ni voto adicional. No habrá superadministrador ni privilegio residual del desplegador para eludir la gobernanza.

Consecuencias: reflejar la composición inicial en despliegue, documentación y demo; probar el umbral y la ausencia de permisos implícitos por cargo. La separación inicial no resuelve todavía todas las incompatibilidades futuras ni los conflictos de interés en delegaciones a consejeros. Estas políticas requieren una decisión posterior antes de implementarse.

Detalle: [Estructura organizativa](07-estructura-organizativa.md). Esta aprobación corresponde a la estructura organizativa; no implica aprobación del resto de las propuestas técnicas ni inicio de implementación.

## Aprobación del prompt 02 — 2026-10-30

El usuario aprobó expresamente el plan de fases y las recomendaciones D1–D8 presentadas en el prompt 02. Se registran a continuación como ADR-006–ADR-014. ADR-005 conserva su alcance histórico; ADR-008 resuelve la incompatibilidad que allí quedó pendiente. La aprobación permite sincronizar documentación, pero no inicia implementación: el siguiente paso requiere invocar el prompt 03.

## ADR-006 — D1: operaciones estructurales on-chain

Estado: aprobado para el MVP el 2026-10-30.

Aprobaciones on-chain sobre un catálogo cerrado de acciones tipadas: altas/bajas de socios, reemplazo de consejeros, cambio de umbral, presupuestos, delegaciones, campañas y pausa conforme se incorporen los módulos. Sin executor arbitrario de target/calldata ni firmas off-chain. Parámetros inmutables, nonce, versión del consejo y vencimiento de siete días por operación; su identificador incorpora también chainId y dirección de gobernanza. Una aprobación por consejero. Ejecución única, revalidando condiciones; cualquier cuenta puede ejecutar una operación autorizada sin alterar sus parámetros.

Motivo: reducir complejidad frente a firmas, aceptando más transacciones. Necesario antes de fase 1.

## ADR-007 — D2: bootstrap y continuidad del consejo

Estado: aprobado para el MVP el 2026-10-30.

Gobernanza crea y enlaza Registry en su construcción e incorpora a los tres fundadores, sin inicializador público ni privilegios residuales del desplegador. Consejo de tres integrantes durante el MVP, umbral inicial 2 y valores permitidos 2 o 3. Reemplazo atómico por otro socio activo, distinto y elegible; un consejero debe ser reemplazado antes de su baja como socio. Cambiar composición o umbral incrementa la versión del consejo e invalida todas las operaciones pendientes.

Los módulos posteriores se enlazan una sola vez mediante acción tipada de gobernanza, verificando sus referencias a gobernanza y al token correspondiente. No se sustituyen durante el MVP; la demo local puede redesplegarse completa.

Motivo: evitar apropiación durante bootstrap y estados con consejo incompleto. Con umbral 3, perder una clave puede bloquear la gobernanza; no hay recuperación extraordinaria en el MVP. Necesario antes de fase 1; enlace de módulos en sus fases respectivas.

## ADR-008 — D3: incompatibilidad operativa durante el MVP

Estado: aprobado para el MVP el 2026-10-30.

No se permiten delegaciones operativas a consejeros. Tesorero y responsables operativos quedan fuera del consejo durante todo el MVP. Antes de incorporar un delegado al consejo se invalidan permanentemente sus permisos anteriores. Quienes aprueban ampliar una categoría compartida no son sus ejecutores; la ampliación beneficia al conjunto de delegados de esa categoría, sin presupuestos individuales.

Motivo: simplificar conflictos de interés y evitar autoampliación técnica. No detecta beneficiarios indirectos ni colusión. Política necesaria en fase 1; controles completos en 2B. Una futura compatibilidad de cargos queda fuera del MVP, sin regla aprobada para esa evolución.

## ADR-009 — D4: baja, reingreso y permisos

Estado: aprobado para el MVP el 2026-10-30.

Cada cuenta tiene una generación de membresía. La baja invalida permisos de la generación anterior; el reingreso requiere nuevas delegaciones. Las propuestas de delegación también se vinculan a esa generación. Revocar o reemplazar una delegación invalida la anterior. Su vigencia requiere timestamp < expiresAt. El derecho económico a reembolso no depende de la membresía.

Motivo: impedir reactivación de permisos antiguos sin confiscar reembolsos. Modelo en fase 1, aplicación en 2B y 3.

## ADR-010 — D5: mock y contabilidad presupuestaria

Estado: aprobado para el MVP el 2026-10-30.

Mock de 6 decimales. B es el balance real de Treasury, A los fondos contabilizados y R la suma de presupuestos restantes. Saldo libre F = A − R; excedente externo E = B − A; invariante 0 ≤ R ≤ A ≤ B.

Depósitos aumentan A y B; asignaciones aumentan R; pagos disminuyen A, B y la reserva de su categoría por igual. Liberar presupuesto restante disminuye R y aumenta F; reasignarlo atómicamente entre categorías conserva R. Transferencias directas quedan como excedentes no asignables automáticamente; una acción específica de gobernanza puede reconocerlos aumentando A sin mover tokens. No se reutilizan cantidades gastadas.

Presupuestos acumulativos sin período; límites por operación y vencimiento de permisos, sin cupos diarios/mensuales ni presupuesto individual adicional. Los fondos de campañas no integran A, R ni F.

Motivo: evitar doble conteo y mantener el MVP acotado. Necesario antes de fase 2A; límites periódicos quedan en backlog.

## ADR-011 — D6: campañas y derechos económicos

Estado: aprobado para el MVP el 2026-10-30.

Custodia en CommunityProjects, separada de Treasury, con saldo por campaña. Creación por gobernanza: meta positiva, fecha futura y beneficiario fijo no nulo, que puede ser externo. Aportes de cuentas externas sin membresía; se rechaza el aporte que supere lo faltante. Solo se aporta con timestamp < deadline. Alcanzar exactamente la meta antes del vencimiento produce éxito inmediato y cierra aportes. Cualquier cuenta puede disparar el desembolso único al beneficiario fijado, sin autorización adicional. El éxito se conserva si el desembolso ocurre después del vencimiento.

Desde timestamp >= deadline, una campaña que no alcanzó la meta permite reclamar el total aportado por cada cuenta una sola vez por saldo elegible. Sin cancelación ni modificación de meta, beneficiario o fecha después de crearla. Sin loops sobre todos los aportantes. Transferencias directas no cuentan como contribuciones ni hacia la meta: quedan como excedentes separados, sin rescate en el MVP.

Motivo: evitar discrecionalidad del ejecutor y aislar obligaciones; no garantizar entrega real de bienes. Necesario antes de fase 3.

## ADR-012 — D7: pausa y reanudación

Estado: aprobado para el MVP el 2026-10-30.

Pausa y reanudación por el umbral vigente, separadas por módulo. Treasury bloquea depósitos por función y pagos; permite revocar permisos y reducir reservas, pero no ampliar presupuestos ni otorgar permisos mientras esté pausado. Projects bloquea creación, aportes y desembolsos; mantiene reembolsos de campañas fallidas. Membresía, consejo y aprobaciones siguen operativos; los vencimientos siguen corriendo. Las transferencias ERC-20 directas no pueden bloquearse desde el receptor. Sin retiro unilateral ni retiro de emergencia.

Motivo: emergencia acotada sin autoridad de extracción adicional; requiere coordinación del consejo. Necesario en fase 2B y extendido en fase 3.

## ADR-013 — D8: identidad y cargos

Estado: aprobado para el MVP el 2026-10-30.

Admisión fuera de cadena y alta de wallet por gobernanza. La organización controla una identidad autorizada por membresía; el contrato no demuestra unicidad de personas. Cargos como etiquetas genéricas en configuración local de direcciones, sin nombres personales, documentos ni hashes de documentos on-chain. La interfaz obtiene los permisos efectivos de los contratos.

Motivo: evitar promesas de identidad técnica y exposición de datos. Política básica antes de fase 1, presentación en 4B. KYC, recuperación de identidad/claves, elecciones y mandatos quedan fuera del MVP.

## ADR-014 — Plan de fases y base reproducible

Estado: aprobado el 2026-10-30; base de fase 0 implementada por invocación del prompt 03 el 2026-10-30.

npm workspaces, Foundry y React/TypeScript/Vite con viem. Solidity fijado en 0.8.24; dependencias con versiones compatibles fijadas y restauración reproducible. Las versiones concretas de OpenZeppelin, React, Vite y viem se verificarán en fase 0: no se declara compatibilidad ya validada.

El plan de archivos y verificaciones está en docs/04-roadmap.md; orden y autorización por fase en prompts/README.md. Cada fase se invoca por separado y cierra con verificaciones pertinentes, sin continuar automáticamente ni publicar PRs.

Verificación de herramientas realizada durante prompt 02: Git 2.39.2; Forge, Cast y Anvil 1.8.5; Node 24.19.0; npm 11.17.0; pnpm 11.25.0. solc y Yarn no disponibles en PATH; no se comprobó la caché de compiladores de Foundry. No existe repositorio Git inicializado. Estos resultados son inventario del entorno, no evidencia de build ni tests.

### Concreción de fase 0 — 2026-10-30

Sin cambios de arquitectura ni ampliación de alcance. Se concretó el plan aprobado con Node 24.19.0/npm 11.17.0, Foundry 1.8.5, solc 0.8.24/EVM cancun, OpenZeppelin 5.0.2 y forge-std 1.9.7 en submódulos fijados por commit. React/React DOM 19.3.1, TypeScript 5.9.3, Vite 8.3.5/plugin React 6.1.2 y viem 2.57.13 quedan fijados con lockfile. Se verificó compilación real de imports de OpenZeppelin, sin contratos de negocio; la suite aún está vacía. Instalación, referencias exactas y evidencia en [desarrollo local](10-desarrollo-local.md). Las fases posteriores requieren invocación separada.

## Fuera del MVP o diferido

Firmas off-chain, cupos periódicos, compatibilidad futura consejo/tesorería, recuperación de claves, identidad verificable, elecciones, mandatos, hitos y oráculos. No tienen una implementación aprobada. No quedan D1–D8 pendientes; las versiones concretas de dependencias se fijaron y verificaron durante fase 0.


## Concreción de fase 1 — 2026-10-30

Estado: implementada por invocación del prompt 04, dentro de ADR-006/007/009/013. Sin cambios de arquitectura ni ampliación de alcance.

Governance crea su Registry y los tres socios fundadores atómicamente. El catálogo inicial cerrado contiene alta, baja, reemplazo y cambio de umbral. Proponer no suma aprobación: cada consejero usa `approve` explícitamente. Se rechaza cambiar el umbral a su valor actual. Parámetros inmutables, expiración exacta a siete días, nonce global, versión y dominio de contrato/cadena; ejecución pública única con revalidación. Cambios de consejo/umbral invalidan todas las operaciones pendientes. Registry incrementa generación en cada alta y baja; las operaciones de membresía capturan también esa generación para no sobrevivir a un ciclo de baja/reingreso. No se agregan inicializadores ni privilegios de despliegue.

Las interfaces adicionales no fueron necesarias: Governance utiliza el tipo concreto e inmutable `ClubRegistry`. Los enlaces de módulos se incorporarán con sus acciones tipadas en sus propias fases. La incompatibilidad con delegaciones (ADR-008) y el uso de generaciones para permisos se completarán en 2B, junto con la invalidación permanente al ingresar al consejo; en fase 1 no existen permisos operativos. No se implementó tesorería ni campañas. Evidencia y API en [contratos](03-contratos.md#implementación-de-fase-1).

## Concreción de fase 2A — 2026-10-30

Estado: implementada por invocación del prompt 05, dentro de ADR-006/007/010. Sin ampliación de alcance ni decisiones de producto pendientes.

MockToken tiene seis decimales y faucet público para el entorno local. Treasury mantiene A/R y restante por categoría, con depósitos de recepción exacta mediante SafeERC20 y ReentrancyGuard. Las transferencias directas son excedentes hasta reconocimiento por umbral. Se implementan liberación del restante y reasignación atómica ya aprobadas, sin retiros. Categorías explícitas `bytes32` no nulas; nombres locales genéricos, sin datos sensibles.

El enlace único aprueba conjuntamente módulo y token esperado, revalidando referencias al ejecutarse. Las acciones de tesorería incorporan un payload específico inmutable al ID y evento, conservando las operaciones de fase 1. Se añade protección de reentrancia a `execute` al incorporar llamadas al módulo y se comparte el bloqueo entre todas las mutaciones de Treasury para impedir reconocimientos durante callbacks de depósitos. Los parámetros estáticos se validan al proponer; la disponibilidad y existencia de categorías se revalidan al ejecutar. Un fallo revierte también el estado de ejecución, permitiendo reintento antes de vencer. No hay executor arbitrario ni privilegios residuales.

Pausa, pagos e incompatibilidad de delegaciones se mantienen en 2B. La prueba de no reutilizar fondos **ya gastados** requiere pagos y queda explícitamente para esa fase; aquí se verifica no reutilizar reservas movidas o liberadas ni crear fondos. API, ecuaciones y evidencia en docs/03-contratos.md y docs/10-desarrollo-local.md. No se crearon despliegues ni PRs remotos.

## Concreción de fase 2B — 2026-10-30

Estado: implementada por invocación del prompt 06, dentro de ADR-006/008/009/010/012. Sin ampliación de alcance ni decisiones de producto pendientes.

Delegación por cuenta/categoría con límite por operación, vencimiento exclusivo, generación de membresía y época de permisos de la cuenta. Al incorporar una cuenta al consejo, Governance incrementa atómicamente su época en Treasury antes de cambiar el consejo: invalida todas las categorías en O(1), incluso si después sale del consejo. Registry no necesita cambios. Sustituir/revocar incrementa además una revisión por cuenta/categoría: propuestas de otorgamiento anteriores no pueden deshacer una revocación ni restaurar un permiso reemplazado. Nuevas propuestas incluyen generación, época y revisión en su ID inmutable; la revocación apunta al permiso actual de esa cuenta/categoría y puede ejecutarse incluso tras la baja.

Pagos con SafeERC20 y bloqueo de reentrancia compartido entre todas las mutaciones: reducen A/R/restante antes de transferir, exigen débito y recepción exactos y revierten atómicamente ante fallos. Se rechazan importe cero, destinatario cero y la propia Treasury (un envío a sí misma no constituye salida de fondos); no se añade lista de proveedores ni restricción de membresía al destinatario. La política de conflictos sigue siendo la incompatibilidad consejo/delegación aprobada, no una garantía sobre beneficiarios indirectos.

Pausa/reanudación mediante acciones tipadas y umbral vigente. Se bloquean depósito, pago, asignación, otorgamiento y reasignación (esta última amplía la categoría destino). Continúan revocación, invalidación por ingreso al consejo, liberación, creación de categorías vacías y reconocimiento de excedentes sin reserva; estos últimos no otorgan autoridad de gasto. Membresía, consejo y aprobaciones siguen operativos. No hay retiro de emergencia, cupos periódicos ni autoridad por etiqueta de cargo.

API y pruebas en docs/03-contratos.md y docs/10-desarrollo-local.md. Campañas y frontend permanecen para sus fases respectivas.

## Concreción de fase 3 — 2026-10-30

Estado: implementada por invocación del prompt 07, dentro de ADR-006/007/009/011/012. Sin ampliación de alcance ni decisiones pendientes.

CommunityProjects mantiene custodia separada, IDs secuenciales desde 1, recaudación histórica y obligaciones pendientes por campaña/globales. El estado fallido se deriva de la fecha sin transacción de cierre; el éxito temprano es permanente y permite desembolso después del vencimiento. Reembolsos acumulados por cuenta, sin dependencia de membresía, sin loops ni doble cobro. Las transferencias directas quedan como excedentes sin rescate.

Governance agrega enlace único, creación y pausa mediante payload tipado inmutable, conservando dominio, versión, vigencia, umbral y rollback. Crear rechaza beneficiario cero y el propio módulo: transferirse a sí mismo no liquida una obligación. No se restringen otros destinatarios por cargo/membresía ni se agrega autorización discrecional al desembolso. La pausa bloquea creación/aporte/desembolso, conserva reembolsos y no suspende fechas. Guard compartido, SafeERC20 y transferencias exactas, como en Treasury.

API, estados y ecuaciones en docs/03-contratos.md; pruebas y comandos en docs/10-desarrollo-local.md. La demo Anvil y la interfaz permanecen en prompts 08/09; esta fase no crea despliegues ni PRs remotos.

## Concreción de fase 4A — 2026-10-31

Estado: implementada por invocación del prompt 08, dentro del alcance aprobado.
Sin cambios de contratos, arquitectura ni decisiones de producto pendientes.
Se usa el equivalente permitido al script Solidity: módulos Node/viem en
`scripts/local/` para desplegar bytecode compilado por Foundry, firmar con las
cuentas públicas de Anvil, ejecutar el escenario y exportar ABI/metadatos.
Permite usar el mismo ABI para decodificar errores custom y eventos reales.
No se añaden dependencias: se reutiliza viem fijado en el workspace.

RPC HTTP de loopback exclusivamente, sin redirecciones, chainId 31337 y cliente
Anvil. Desplegador separado del consejo y del tesorero; enlaces por dos
aprobaciones on-chain sin privilegios de bootstrap adicionales. Se requiere
bloque cero y no se resetean procesos o cadenas ajenas automáticamente.
Los artefactos incluyen bloque/hash y hashes de código/build para detectar
reinicios y recompilaciones; se regeneran por completo tras un fallo parcial.
Solo etiquetas genéricas, cuentas y claves públicas de desarrollo; ningún
secreto real se lee del entorno ni se exporta. La integración web sigue en 4B.

## Concreción de fase 4B — 2026-10-31

Estado: implementada por invocación del prompt 09, dentro de ADR-006/008–013.
Sin modificaciones de contratos, custodia, autoridad ni alcance. No quedan
decisiones de producto pendientes.

Se reutilizan los artefactos públicos de 4A y viem para lectura directa, sin
indexador. Wallet EIP-1193 inyectada, sin claves ni selector de cuentas
desbloqueadas en la aplicación. La wallet debe configurar el mismo RPC local;
chainId y bloque inicial evitan enviar a otra instancia con el mismo chainId.
Los permisos orientan la interfaz y cada envío se simula/revalida en contrato.
Propuestas de acciones concretas, aprobaciones explícitas y ejecución pública
por umbral; sin plataforma genérica de votación. No se suman Treasury y
Projects ni sus subcuentas dos veces.

Pruebas con Playwright 1.56.1 y Chromium 141, compatibles con macOS 13. La
versión 1.64.1 no soportó instalación de Chromium en este host; se descartó
1.51.1 por el aviso de auditoría npm sobre descarga de browsers. El proveedor
de pruebas usa cuentas desbloqueadas exclusivamente en Anvil aislado y queda
fuera de `src`. El runner restaura los artefactos previos al terminar.
Ver comandos, resultados y límites en docs/10-desarrollo-local.md.

## Concreción de fase 5 — 2026-10-31

Estado: completada por invocación del prompt 10, dentro del plan aprobado.
Sin nuevas decisiones de arquitectura, autoridad, custodia ni alcance.
No se modificaron contratos ni interfaz. Se agregaron dos pruebas para
documentar límites ya aceptados: continuidad ante pérdida de una clave con
umbral 2 frente a bloqueo con umbral 3 (ADR-007), y colusión de mayoría con
delegado y beneficiario consejero (ADR-008). El fraccionamiento ya estaba
cubierto como límite de ADR-010; no se incorporaron cupos periódicos.

Se conservaron resultados de suite, navegador, gas, cobertura e invariantes
ampliadas con semilla fija, además de matriz y modelo de amenazas. Un script
de solo lectura reutiliza los guards locales para medir gas de recibos de la
demo; no introduce despliegues ni otra autoridad. La cobertura deja explícitas
sus ramas no recorridas y no se presenta como prueba de seguridad.

Estado final: MVP académico local completo respecto de los criterios
aprobados, sin incumplimientos reproducibles identificados en esta revisión;
límites de claves, colusión, identidad y bienes conservados. Resultados y
huellas en [evaluación](09-evaluacion.md), riesgos en
[modelo de amenazas](08-modelo-amenazas.md), presentación en la guía local.
Sin decisiones pendientes ni siguiente prompt de implementación autorizado.


## Propuesta posterior al MVP — Votación de socios — 2026-11-01

Estado: propuesta; solo se solicitó agregar los prompts de trabajo. No se
aprueban ni implementan cambios de autoridad, arquitectura o custodia.
El cierre anterior corresponde al MVP original de fases 0–5.

Se preparan los [prompts 11–13](../prompts/README.md#extensión-propuesta--votación-de-socios)
para especificación, contrato y dashboard. Base recomendada: consultas con
un voto por membresía elegible, sí/no/abstención y padrón fijado al abrir;
sin ejecución de fondos o permisos por el resultado. La modalidad consultiva,
reglas de admisión de propuestas, bajas/reingresos, quórum, plazos y mecanismo
de snapshot requieren resolución explícita en el prompt 11 antes del código.
Las restricciones del MVP original siguen vigentes hasta aprobar la extensión.


## Propuesta posterior al MVP — Propuestas y respuesta del consejo — 2026-11-01

Estado: propuesta; el usuario solicitó agregar prompts para los dos temas
priorizados. No se implementan ni aprueban mecanismos de almacenamiento,
autenticación, cambios de autoridad o custodia por crear esta colección.

Se preparan los [prompts 14–16](../prompts/README.md#extensión-propuesta--propuestas-y-respuesta-del-consejo):
especificación conjunta, fichas estructuradas y respuesta del consejo con
trazabilidad a operaciones. El 14 puede coordinarse con el 11 antes de código;
15/16 dependen de decisiones aprobadas e integración de votación verificada.

Se recomienda separar contenido de propuesta, resultado consultivo, respuesta
institucional y operación autorizada/ejecutada. Persistencia, integridad,
autoría, aprobación institucional por umbral, plazos, revisiones y referencias
requieren resolución en el 14. No se incorporan seguimiento de entrega real,
financiación por hitos ni ejecución de fondos desde consultas o respuestas.

## Especificación del prompt 11 — Aprobada

Fecha: 2026-11-01. Tras preparar y verificar la propuesta documental, el
usuario respondió expresamente **«Aprobar V1–V8»** a la solicitud conjunta de
aprobación. Se aprueban sin modificaciones las ocho decisiones y el plan de
archivos/fases de la especificación del prompt 11. La fase A queda completada.
V1–V8 se conservan como identificadores estables de estas decisiones aprobadas;
ADR-001–014 y el cierre de fase 5 conservan su estado histórico.

La aprobación es de especificación: no equivale a implementación, pruebas,
despliegues ni invocación de prompts 12/13. No quedan decisiones V1–V8 pendientes.

| ID / estado | Decisión aprobada | Alternativa y consecuencia |
| --- | --- | --- |
| V1 / aprobada | Consulta no vinculante, un voto público por wallet elegible, sí/no/abstención. Sin autoridad sobre fondos/permisos. | Vinculante: requiere rediseñar autoridad, alcance y prompts 12/13 antes de código. |
| V2 / aprobada | Todo socio sugiere temas off-chain; consejo abre por acción tipada con umbral vigente. Cooldown global de 24 h, sin dinero/tokens, contado desde apertura exitosa. | Apertura directa por todos los socios: más acceso a agenda, pero requiere otra política antispam y permisos. Se acepta filtrado de agenda por el consejo en la recomendación. |
| V3 / aprobada | Consejo compromete duración entera de 3–14 días (recomendado 7); apertura inmediata al ejecutar, cierre por timestamp. Voto único inmutable; sin cancelación, edición, pausa, prórroga o cierre anticipado. | Duración fija de 7 días reduce opciones; voto editable/cancelación añaden reglas, estados y pruebas. No se recomiendan en esta versión. |
| V4 / aprobada | Padrón de activos al abrir; bajas posteriores conservan derecho consultivo y votos; altas posteriores no entran. N fijo, unicidad por wallet/consulta pese a generaciones. | Exigir membresía actual al votar permite al consejo excluir después de abrir; borrar votos exige recomputar y debilita estabilidad. La recomendación acepta que vote una wallet posteriormente dada de baja. |
| V5 / aprobada | Quórum Q=ceil(N/2), abstenciones cuentan para P, sí/no definen orientación por mayoría simple entre ambos. Sin quórum, empate o solo abstenciones: sin conclusión. | Sin quórum simplifica pero una participación mínima podría orientar; exigir mayoría de todo N endurece la regla. Umbral y redondeos recomendados quedan fijos por versión. |
| V6 / aprobada | Título on-chain ≤120 bytes, URI ≤256 bytes y keccak256 de JSON público (title, motivation, expectedResult); integridad por bytes exactos, descarga cliente ≤16 KiB, contenido inmutable. Justificar apartamiento es deber organizativo, sin garantía contractual en A–C. | Texto completo on-chain aumenta costo/exposición; solo hash reduce disponibilidad/contexto. Fichas y respuesta institucional autenticada quedan para 14–16, sin presumir esquema ni aprobación de esas fases. |
| V7 / aprobada | Checkpoints por revisión de cada mutación de Registry y total activo, lectura histórica binaria; Voting inmutable enlazado una vez mediante umbral y aperturas tipadas. Redespliegue completo local, sin migración ni vías hacia fondos. Aprobar el plan de archivos/fases propuesto. | Merkle requiere confianza/disponibilidad de padrón/pruebas; bloque anterior excluye mutaciones del bloque de apertura. Revisión evita ambigüedad del mismo bloque sin copiar listas ni loops sobre socios. |
| V8 / aprobada | Votos/wallets públicos; identidad admitida off-chain, sin prueba de persona única. Sin tokens ponderados, voto secreto, delegación política, elecciones, recuperación o hitos. | Voto secreto/identidad fuerte exige otro alcance y evaluación; no se promete con esta arquitectura. |

Detalle de reglas/fórmulas y API en [contratos](03-contratos.md#extensión-a--especificación-propuesta-de-clubvoting),
snapshot/integración en [arquitectura](02-arquitectura.md#extensión-a--arquitectura-propuesta-no-implementada),
plan en [roadmap](04-roadmap.md#extensión-a--plan-propuesto-para-prompts-1113)
y pruebas futuras VOT-01–12 en [aceptación](05-criterios-aceptacion.md#extensión-a--criterios-propuestos-sin-evidencia-de-implementación).

Puerta de aprobación satisfecha para V1–V8. Cambiar estas reglas exige
registrar la revisión de alcance correspondiente antes de implementar la parte
dependiente. El siguiente paso es invocar el prompt 12 por separado; no se
inicia automáticamente. Los prompts 14–16 conservan su estado propuesto.

### Verificación documental de A/11 — 2026-11-01

Estado al realizar esta verificación: preparación documental terminada,
aprobación V1–V8 todavía pendiente (recibida posteriormente, según registro anterior). Se inspeccionaron
README, documentos 01–10, prompts 11–13, Registry/Governance, estructura real
de scripts/web y logs históricos: `check.txt` registra 64 tests correctos y
`dashboard.txt`, cuatro. Son resultados históricos, no corridas de esta fase.

Cambios de esta ejecución: únicamente secciones propuestas en documentos 01–08.
Se ejecutaron comprobaciones puntuales con Python: 13 enlaces locales de las
secciones nuevas con destinos/anclas existentes, ocho decisiones y doce criterios
presentes, siete ejemplos numéricos coherentes con fórmulas. Comparación SHA-256
antes/después: 44 archivos inspeccionados de fuentes web/contratos, scripts,
despliegues y evidencia histórica sin cambios. Revisión de espacios finales y
bloques Markdown en los ocho documentos: correcta. `git diff --check` sin errores;
como los documentos todavía no están versionados en este checkout, esa última
orden por sí sola no los valida. No se ejecutó suite de código: esta fase solo
cambia documentación. No se modificó el índice, ni se hicieron commits o PRs.

Cierre actualizado tras la respuesta del usuario: V1–V8 aprobadas sin cambios.
Siguiente recomendado: invocar prompt 12 por separado. Sin cambios de código.
Al registrar la aprobación se sincronizaron documentos 01–08, README y el índice
de prompts; se verificaron enlaces locales y los ocho estados aprobados.

## Ejecución del prompt 12 — B/12

Fecha: 2026-11-01. Autorizada por «Ejecutá el prompt 12», con V1–V8 previamente
aprobadas. Contratos, historia verificable, integración tipada y exportación local
implementados; no cambia modalidad, autoridad, custodia ni reglas aprobadas.
La especificación A/11 anterior describe el estado al aprobarse, no el código actual.

Detalles de implementación dentro de V7: interfaz `IClubVoting` evita importar
Voting dentro de Governance; getters de referencias address; payload dinámico
leído mediante `getVotingParameters`. Las acciones 16/17 se añaden sin renumerar
las existentes. `result` usa Pending explícito mientras esté abierta. Checkpoints
privados con búsquedas binarias; sin enumerar padrón en transacciones.

Exportación nueva con `schemaVersion: 2`, seis contratos y comprobación adicional
de las tres referencias del módulo. Artefactos previos conservados; no hay migración
ni actualización en caliente. `DAFC_OUTPUT_DIR` permite aislar salida; runner
`voting:test` inicia su propio Anvil efímero y guarda evidencia nueva separada.
El escenario que adelanta tiempo exige marca explícita del runner; el comando
público lo ejecuta únicamente dentro de esa instancia propia. Dashboard existente
sin cambios de código; interacción con consultas y metadatos pendiente del 13.

La copia de JSON genérico de demo es pública en `deployments/content/consultation.json`;
se compromete su hash exacto. URI example.org ilustrativa, sin afirmar publicación
externa ni disponibilidad. Para una presentación con frontend, el prompt 13 debe
servir una copia pública compatible y verificar su descarga/integridad; no se
presenta ese criterio de UI como satisfecho por guardar bytes locales.

Resultados y comandos reales en [cierre B/12](10-desarrollo-local.md#cierre-b12--contrato-de-consultas)
y [evidencia](evidencia/votacion/contrato/README.md). Sin decisiones V1–V8 pendientes.
Siguiente recomendado: prompt 13, con invocación separada. Los prompts 14–16
siguen propuestos y no se ejecutaron; evidencia de fase 5 permanece histórica.


## Aprobación de recomendaciones del prompt 14 — P1–P7

Fecha: 2026-11-01. El usuario respondió expresamente **«Apruebo tus
recomendaciones»** a la revisión de decisiones pendientes de los prompts 11 y
14. V1–V8 ya estaban aprobadas y no se reabren. Se aprueban los siete puntos
presentados para el prompt 14, identificados aquí como P1–P7 en el mismo orden.
Las secciones anteriores conservan su estado histórico al redactarse.

### P1 — Persistencia e integridad — Aprobada

Fichas como JSON públicos versionados, reutilizando URI y hash que Voting ya
congela. Respuestas institucionales mediante un registro on-chain mínimo con
referencia a consulta, decisión, hash y URI de la justificación. Conservar copias
públicas en el repositorio para reproducir la demo, sin backend ni IPFS
obligatorio. No guardar textos extensos en contratos. La disponibilidad depende
de las copias públicas; un hash no garantiza persistencia ni veracidad.

### P2 — Autenticación institucional y garantías — Aprobada

Acción tipada de Governance aprobada por el umbral vigente, comprometiendo
consulta, contenido y decisión. Reutilizar dominio de cadena/contrato, nonce,
versión del consejo, expiración y ejecución única del mecanismo existente.
Un JSON o commit no demuestra aprobación institucional. El contrato acredita
aprobación e integridad del contenido referenciado, sin certificar veracidad,
entrega ni cumplimiento. Aceptar una ficha no autoriza gastos. No se incorporan
firmas off-chain ni poderes unilaterales del presidente o secretario.

### P3 — Ficha, publicación y versiones — Aprobada

Plantilla JSON con esquema versionado y validación estricta. Cualquier socio
puede preparar sugerencias fuera de cadena; el consejo selecciona contenido y
abre por el mecanismo de V2. Abrir no certifica la identidad declarada del autor.

Campos: ID estable, versión, título, problema, objetivo, alternativas (incluida
mantener la situación actual), riesgos, resultado esperado y criterios de éxito.
Conservar `title`, `motivation` y `expectedResult` para compatibilidad. Gasto
opcional: importe entero en unidades mínimas del mock, token/decimales, categoría
y referencia presupuestaria. No exigir importe ficticio a propuestas sin gasto.

Mantener JSON de hasta 16 KiB, título de hasta 120 bytes y URI de hasta 256 bytes.
Borradores editables; versión publicada inmutable. Cambios sustanciales requieren
nueva versión y nueva consulta si alteran lo sometido a voto. Ante hash incorrecto,
datos ausentes o esquema desconocido, mostrar el error y los datos on-chain
disponibles. Tratar contenido externo como no confiable, sin HTML ejecutable.

### P4 — Plazos, silencio, consejo y correcciones — Aprobada

Compromiso organizativo de respuesta en siete días corridos desde `closesAt`.
Solo admitir respuestas institucionales después del cierre. El silencio se
muestra como «respuesta vencida», sin aceptación, sanción ni gasto automático.
Diferir exige motivo y fecha futura de revisión, como máximo 30 días desde la
respuesta. El consejo entrante hereda pendientes sin reiniciar plazos.

Preservar respuestas publicadas; sustituirlas requiere nueva aprobación y
referencia a la anterior. Las operaciones pendientes siguen sujetas a la
invalidación existente por cambio de consejo. Los plazos organizativos no
prometen forzar una respuesta ni activar transferencias.

### P5 — Referencias a operaciones — Aprobada

Permitir cero, una o varias referencias. Contrastar cadena, instancia, contrato,
ID, acción y parámetros relevantes; distinguir referencias declaradas,
verificadas o con discrepancias. Operaciones inexistentes o de otra instancia
no cuentan como verificadas. Mostrar estado efectivo: pendiente de aprobaciones,
lista para ejecutar, expirada, invalidada o ejecutada.

Puede haber aceptación sin operación creada. Una referencia no demuestra
causalidad ni entrega real; aprobar respuesta y autorizar/ejecutar fondos son
hechos independientes. No se incorpora una vía de ejecución desde respuestas.

### P6 — Desacuerdos y conflictos — Aprobada

Justificación pública obligatoria en toda respuesta; explicar expresamente
apartamientos del resultado. Con empate o falta de quórum, indicar que no hubo
orientación concluyente. Incluir declaración genérica de conflictos relevantes,
sin información sensible. Conservar incompatibilidades y umbral actuales.
Recusaciones que cambien quién puede aprobar requieren otra decisión de
gobernanza. No se promete detectar beneficiarios indirectos.

### P7 — Estados independientes — Aprobada

| Dimensión | Estados / presentación aprobada |
| --- | --- |
| Ficha | Borrador / publicada; conservar versiones anteriores. |
| Consulta | Abierta / cerrada, con resultado independiente. |
| Respuesta | Pendiente / aceptada / rechazada / diferida; indicador de vencimiento. |
| Operaciones | Sin referencias o estado efectivo de cada operación. |

No condensar estas dimensiones en un único estado «aprobada». Una respuesta
aceptada puede coexistir con una operación pendiente sin implicar gasto.

### Alcance de esta aprobación y trabajo pendiente

No quedan decisiones P1–P7 pendientes. Este registro aprueba las recomendaciones
presentadas; no declara ejecutado ni completo el prompt 14. Falta desarrollar
su especificación integral: esquema concreto, matriz de permisos,
estados/transiciones detallados, ejemplos, criterios de aceptación y plan de
archivos/verificaciones de 15/16, coherentes con estas decisiones.

Los prompts 13–16 requieren invocación separada; no se implementan contratos,
interfaz ni despliegues por registrar esta aprobación. El dashboard y la
validación de metadatos siguen pendientes del 13. Los prompts 15/16 conservan
sus prerrequisitos de especificación e integración verificada. Adaptarse a
Voting existente sin presumir actualización en caliente ni migración.

## Ejecución del prompt 13 — C/13

Fecha: 2026-11-01 (fecha de la sesión del usuario). Autorizada por «Ejecuta el
prompt 13», dentro de V1–V8. No se implementan P1–P7 ni prompts 14–16.

La interfaz consume `ClubVoting` real y el padrón por revisión de B/12, sin
modificar contratos, autoridad ni custodias. Todas las lecturas de consultas,
resultado, voto y elegibilidad usan el bloque del snapshot general. Esquema 1
conserva cinco módulos y muestra consultas no disponibles; esquema 2 exige
Voting, código/instancia y referencias Governance/Registry coherentes.

Se incorpora lista/detalle, apertura tipada por umbral y voto único público.
No emitido y abstención son estados distintos; el resultado usa la vista del
contrato, con conteos exactos y denominador histórico. El resultado parcial
nunca se presenta como definitivo. Los botones permanecen ocupados durante
firma, confirmación y refresco, también después de un rechazo/revert.

Concreción técnica de V6: descarga explícita HTTPS o IPFS por gateway fijo
`https://ipfs.io/ipfs/`, sin redirecciones, credenciales ni referrer; timeout de
10 s y máximo de 16 KiB, verificado por cabecera y acumulación del stream.
Validación de keccak256 antes de interpretar UTF-8 estricto/JSON; esquema A–C
con exactamente tres textos no vacíos (`title`, `motivation`, `expectedResult`),
título idéntico al on-chain. Esquemas de fichas versionadas se reservan a 14/15.
Contenido como texto React, sin HTML ni enlaces ejecutables. Fallos no ocultan
conteos/plazos/hash ni inventan motivación. Se permite verificar localmente una
copia JSON con los mismos controles, sin subirla a ningún servicio.

La copia pública genérica existente se sirve con `demo:content`: servidor
estático exclusivamente en 127.0.0.1:19443, sin estado de aplicación ni claves
de wallet. TLS de desarrollo autofirmado, temporal (requiere OpenSSL); solo
los tests aceptan ese certificado sin validarlo. No altera la política TLS del
frontend ni afirma hosting externo. La demo puede verificar la copia local si
el navegador no confía en ese certificado. Su hash no acredita veracidad.

Pruebas/evaluación y límites en [cierre C/13](10-desarrollo-local.md#cierre-c13--dashboard-de-consultas).
La evidencia histórica del MVP y B/12 se conserva; resultados nuevos en
`docs/evidencia/votacion/dashboard/`. No se agregan respuestas institucionales,
plazos de respuesta, gastos desde consultas, elecciones ni otras fases.

## Ejecución del prompt 14 — D/14

Fecha de sesión: 2026-11-01. Autorizada por «Ejecuta el prompt 14». Fase
exclusivamente documental, dentro de V1–V8 y P1–P7 ya aprobadas. No se solicita
de nuevo su aprobación ni se atribuye al usuario aprobación separada de cada
detalle técnico. Las secciones anteriores conservan su estado histórico.

Se completan esquemas concretos, IDs/contexto, matriz de permisos,
estados/transiciones, límites, política temporal, ejemplos y plan de archivos
para E/15 y F/16. Estado: **especificación D terminada; implementación E/F y
pruebas PR-01–16 pendientes**. No quedan decisiones P1–P7 necesarias pendientes.

Concreciones técnicas dentro del alcance aprobado:

| Decisión aprobada | Desarrollo de D/14 | Trazabilidad futura |
| --- | --- | --- |
| P1 | JSON público y copias versionadas; ficha reutiliza hash/URI Voting. Registro mínimo append-only dentro de Governance, sin nuevo módulo/backend/firmas | PR-01–03, PR-05, PR-14–15 |
| P2 | Nueva acción tipada 18, payload completo y mecanismo existente de umbral/dominio/nonce/versión/siete días/ejecución única; ancla institucional separada de contenido verificado | PR-06–08, PR-11–12, PR-16 |
| P3 | Esquema v1 estricto con límites, ID bytes32 y versión; conservar A–C, spending=null o uint256 decimal mock. Contexto de despliegue y hash, sin consultationId circular en ficha; historia editorial no certifica autor | PR-01–06, PR-14–15 |
| P4 | dueAt=closesAt+604800, en plazo hasta exacto inclusive y vencido en +1; defer futura hasta treinta días inclusive revalidada al ejecutar, predecesor esperado, historia y pendientes heredados | PR-08–11, PR-16 |
| P5 | Hasta ocho referencias en JSON, payload tipado completo, contraste de instancia/operación y estados independientes; sin referencias a calldata arbitrario ni ejecución de fondos | PR-04–05, PR-13–16 |
| P6 | Motivo y conflictos genéricos requeridos en esquema; posición contrastada con resultado, defer ante orientación concluyente es apartamiento temporal. Sin cambios de recusación/umbral/incompatibilidades | PR-06, PR-12, PR-14 |
| P7 | Ficha/consulta/respuesta/operaciones separadas, demora e integridad como indicadores independientes; aceptar puede carecer de operación | PR-09–16 |

Elegir almacenamiento dentro de Governance es la concreción mínima de P1/P2:
evita módulo/enlace nuevos y reutiliza autorización; no añade facultades
económicas. F/16 debe medir tamaño/gas (Governance B/12: runtime histórico
18.957 bytes) y conservar límite 24.576 bytes, sin presumir que el nuevo código
ya cabe. Si requiere otro módulo o cambiar reglas, proponer la revisión antes
de implementar la parte dependiente. No es una actualización del despliegue
actual: F/16 exige Anvil propio limpio y redespliegue completo/manifiesto 3.
E/15 no modifica contratos ni exige redesplegar B/12.

Garantías contractuales futuras: autoridad por umbral, cierre mínimo, hashes
comprometidos, ventana de revisión, predecesor e historial inmutable. Reglas
de esquema y concordancia narrativa se validan en cliente; el contrato no
descarga ni interpreta JSON. Plazo de respuesta, sinceridad, conflictos y
disponibilidad siguen siendo deberes organizativos sin sanción automática.
Sin secreto, persona única, evidencia de bienes, pagos fiat ni cumplimiento
legal automatizado. Las respuestas no alteran tesorería, permisos o reembolsos.

Especificación normativa en [contratos](03-contratos.md#especificación-d14),
[alternativas/arquitectura](02-arquitectura.md#arquitectura-d14--diseño-para-e15-y-f16),
[plan por fase](04-roadmap.md#plan-d14),
[permisos](07-estructura-organizativa.md#permisos-d14) y
[amenazas previstas](08-modelo-amenazas.md#amenazas-previstas-d14).

### Verificación documental D/14

Se inspeccionaron README, documentos 01–10, prompts 11–16 e índice, código
real Governance/Voting/interface, validador C/13 y estructura de scripts/tests.
Los cierres B/12 y C/13 son evidencia histórica; no se atribuyen sus pruebas a
esta entrega. No se ejecutan suites de código por cambios solo documentales.

Archivos de esta fase: README, índice de prompts y documentos 01–08. Se verifica
coherencia P1–P7/PR-01–16, enlaces/anclas, formato Markdown, esquema del ejemplo,
fórmulas de orientación y límites temporales. Conservación comparada por SHA-256
de 99 archivos de fuentes, tests, scripts, despliegues, evidencia y manifests,
además del índice Git. Comprobación ejecutada con Python (`python3`, bloque
heredoc de solo lectura): salida 0; diez documentos revisados, 127 enlaces
locales/anclas con destinos existentes, siete filas P1–P7 y dieciséis criterios
PR-01–16 completos. Ejemplo JSON parseado con campos/contexto/alternativa
status-quo/tamaño comprobados; cinco resultados numéricos y aritmética de
importe mock/plazos/diferimiento correctos. Markdown sin espacios finales ni
bloques sin cerrar. Los 99 archivos protegidos y el índice resultaron idénticos
a la captura previa guardada en `/tmp`; no se alteró evidencia histórica.

Siguiente recomendado: invocar el prompt 15 por separado; el 16 requiere su
implementación/verificación previa. No se implementaron código, despliegues,
tests nuevos, commits ni PRs remotos en D/14.

## Ejecución del prompt 15 — E/15

Fecha de sesión: 2026-11-01. Invocación explícita «Ejecuta el prompt 15», dentro
de V1–V8 y P1–P7 aprobadas y D/14 terminada. Sin nuevas decisiones de producto,
autoridad o custodia. No se inicia F/16 ni se modifica Solidity o ABI/manifiestos.

Concreciones técnicas: `proposal.ts` contiene esquema/JSON estricto/historia;
`ProposalSheet.tsx` contiene lector y vista. Se adapta el nombre previsto
`Proposal.tsx` porque TypeScript en el filesystem local resuelve antes
`proposal.ts` y reporta conflicto de casing. Sin efecto en arquitectura funcional.
Import JSON con atributo explícito permite reutilizar lecturas reales en tests
Node, además del bundler. Profundidad JSON limitada a 64 dentro de los 16 KiB.

Las copias públicas se escriben de manera exclusiva bajo hash de despliegue y
prefijo de hash de captura; si la ruta ya existe con bytes distintos, se rechaza.
El catálogo mutable solo descubre copias, nunca acredita autoridad. Servidor
estático lee allowlist al arrancar y omite symlinks; sin escrituras ni backend.
Borrador descargable con contexto local e ID aleatorio; editar/publicar bytes es
un acto fuera de cadena. El historial usa copias verificadas en la sesión, con
predecesoras/colisiones explícitas; no se promete descubrimiento global.

Antes de proponer, UI verifica copia local o descarga explícita, hash/esquema y
contexto/economía de instancia. No sustituye aprobación por umbral ni garantiza
que los consejeros usen este cliente. El voto sigue permitido contractualmente
con contenido inválido. Captura histórica y restante actual se contrastan por
separado; el RPC puede carecer de historia. Nada de esto reserva fondos.

Runner aislado conserva/restaura manifiesto, informe e índice editorial; sus
copias y logs se guardan exclusivamente en evidencia E/15, también las
regresiones C/13. No sobrescribe evidencia histórica. Casos adversariales de
contenido usan interceptación; consultas, votos, operaciones y capturas se
ejecutan/leen en Anvil real. [Resultados](10-desarrollo-local.md#cierre-e15--fichas-estructuradas).

Sin decisiones necesarias pendientes para E/15. Siguiente: invocación separada
del prompt 16 para registro institucional, plazos y referencias a operaciones.

## Ejecución del prompt 16 — F/16

Fecha de sesión: 2026-11-01. Autorizada por «Ejecuta el prompt 16», después de
E/15 verificada, dentro de V1–V8 y P1–P7. No requiere nuevas decisiones ni
cambia alcance, custodia o autoridad económica. Las secciones anteriores
conservan su estado histórico. Sin seguimiento de entrega, hitos o nuevas fases.

Se implementa el registro append-only **dentro de Governance**, acción 18.
`ResponseParameters` incluye Voting, consulta/hash, decisión `uint8` validada
1–3, URI/hash, revisión y predecesor. `CouncilResponse` agrupa esos parámetros
más operación, fecha efectiva y versión. El tipo numérico permite errores custom
para decisiones inválidas sin depender del panic de conversión a enum.
La proyección `IResponseVoting` lee la ABI existente sin cambiar ClubVoting.

La ejecución mantiene umbral explícito, dominio/cadena/nonce/versión/siete días,
ejecutor público y rollback. Se revalidan cierre, hash, ventana de revisión y
predecesor al proponer y ejecutar. No descarga JSON, no llama custodias, no
puede editar/borrar registros. Runtime medido: 22.914 bytes, bajo 24.576;
no se divide el registro ni se añade un módulo.

Manifiesto 3 declara capacidad de respuestas y compromisos ABI/build. CLI
compara ABI/build contra artefactos locales, código real y referencias;
web compara código/bloque/hash, ABI/build canónicos incluidos en el bundle, capacidad y vistas. `export-response-build.mjs` genera `lib/responseBuild.ts` al ejecutar `contracts:build`; ese archivo permite compilar la web sin importar `contracts/out`.
Los artefactos, frontend y RPC siguen siendo una frontera de confianza, no una
certificación independiente de código malicioso. Manifiestos 1/2 no hacen
llamadas a respuestas; F requiere redespliegue completo, sin migración.

UI separa ancla institucional, contenido verificado, ficha/consulta, posición y
operaciones. Justificación se valida por bytes exactos antes de UTF-8/JSON;
transporte acotado de C/13 reutilizado. Parámetros completos se contrastan con
operaciones de la misma instancia al bloque del snapshot. No se usan destinos
RPC del JSON ni se descargan enlaces de operaciones o historia. Antes de
proponer/aprobar/ejecutar una respuesta desde esta UI se verifica contenido;
llamadas directas pueden comprometer metadatos inválidos.

Los runners conservan/restauran manifiestos e índices y guardan evidencia nueva
exclusivamente en `docs/evidencia/propuestas/respuestas/`, incluidas regresiones.
Copias públicas versionadas se conservan; las transacciones y avances de reloj
ocurren solo en procesos Anvil propios. [Resultados y límites](10-desarrollo-local.md#cierre-f16--respuesta-y-trazabilidad).


## ADR-015 — Rediseño UI por tareas y capacidades

Fecha: 2026-11-02. Estado: **dirección, alcance y plan de seis fases aprobados;
implementación pendiente**. El usuario aprobó el análisis de interfaz con
«Me gusta todo lo que propones, registralo en las decisiones y escribe los
prompts en la carpeta correspondiente». Esta solicitud autoriza esta entrega
documental; cada fase de código se invoca por separado conforme a AGENTS.md.
No se requiere volver a aprobar las mejoras ya incluidas en este alcance.

### Diagnóstico y objetivo

La captura y la inspección del frontend muestran una única página con anclas,
presentación extensa, formularios deshabilitados, acciones operativas y de
consejo mezcladas con lectura pública y evidencia técnica. Depósito y aprobación
ERC-20 están separados y presentados en orden inverso a su dependencia. El
historial prioriza eventos crudos; las consultas reúnen demasiados niveles de
información. Se revisó código y documentación, sin una auditoría interactiva ni
mediciones de contraste, rendimiento o accesibilidad. No se atribuyen resultados
de pruebas a esta aprobación.

Objetivo: conservar el carácter académico, la identidad verde/crema y la lectura
pública, organizando una única aplicación React por tareas, con rutas, contexto,
jerarquía y acciones comprensibles. No cambiar reglas contractuales.

### Decisiones UI aprobadas

| ID | Decisión y criterio observable |
| --- | --- |
| UI-01 | Rutas para Inicio, Tesorería, Consejo, Socios, Campañas, Consultas y Actividad. Socios puede comenzar como pestaña de Consejo. Detalles enlazables de operación/campaña/consulta; recarga, atrás/adelante, filtros y página activa coherentes. |
| UI-02 | Navegación lateral compacta en escritorio, menú móvil accesible, encabezado con cuenta/red y presentación inicial reducida. Formularios breves en panel/modal accesible; tareas largas en ruta propia. |
| UI-03 | Inicio con resumen público, composición de fondos, campañas/consultas activas, decisiones pendientes y actividad reciente. Pendientes personales solo derivados de estados reales de cuenta/consulta/operación/reembolso. |
| UI-04 | Información pública visible; formularios bajo demanda. Capacidades efectivas, no cargos, determinan acciones. Cada bloqueo explica su causa; ejecución pública autorizada y reembolsos sin membresía se conservan. |
| UI-05 | Tesorería muestra contabilizado = libre + presupuesto restante, con composición visual y conciliación aparte: custodia, contabilizado y excedente. Fórmulas disponibles en detalle. Unidades mock consistentes, sin sumas dobles ni porcentajes presupuestarios sin base histórica. |
| UI-06 | Depósito y aporte como flujos guiados: importe único → verificar allowance → autorizar importe exacto si hace falta → confirmar transferencia → resultado. No fusionar transacciones ni firmar automáticamente. |
| UI-07 | Pago con categoría, restante, límite por operación, vencimiento y destinatario completo en revisión previa. Validación anticipada y simulación existentes; ninguna ampliación de presupuesto o permiso desde el flujo. |
| UI-08 | Consejo prioriza pendientes de aprobación y listos para ejecutar. Estados separados: pendiente, umbral alcanzado, ejecutada, vencida e invalidada. Creación agrupada por tema y entradas contextuales que usan las mismas acciones tipadas. |
| UI-09 | Directorio compacto, búsqueda por etiqueta local/dirección, filtros y copia accesible de dirección. Generación de membresía en detalle; etiquetas no acreditan identidad ni autoridad. |
| UI-10 | Campañas con lista/detalle, filtros activas/finalizadas, progreso, meta, cierre y acción contextual. Diferenciar aporte registrado, custodia y derecho reembolsable; reembolso disponible durante pausa. Sin inventar títulos ni metadatos inexistentes. |
| UI-11 | Consultas con lista/detalle y filtros; ficha, participación/voto, resultado, respuesta y evidencia separados. Revisión de voto público e inmutable antes de firma. Orientación, decisión institucional, autorización y ejecución son dimensiones independientes. |
| UI-12 | Actividad con descripciones humanas, importes legibles, filtros y enlaces contextuales; evento/contrato/payload/hash completos accesibles. No presentar eventos desconocidos con una interpretación inventada. |
| UI-13 | Estados de validación, firma, pendiente, confirmado, cancelado, revertido y error con nombre/contexto de tarea. Cancelación no se presenta como falla global; errores de campo junto al campo, fallos de red/lectura en su contexto. Sin ocultar silenciosamente errores relevantes. |
| UI-14 | Mantener paleta institucional con jerarquía de superficies/acciones, cifras consistentes, avisos académicos breves globales y precisiones junto a cada decisión. Estados con texto, no solo color. |
| UI-15 | Conexión real y última lectura exitosa visibles; separar red de wallet, lectura RPC y reloj de bloque. Ante falla transitoria, última lectura marcada desactualizada y escrituras bloqueadas; nunca reutilizar datos de otra cuenta/instancia como actuales. |
| UI-16 | Teclado, foco, errores asociados, avisos accesibles y navegación activa; medir contraste y verificar zoom/móvil 320–390 px. Listas móviles propias, direcciones completas sin depender de hover. Entrada decimal clara y exacta, sin conversiones flotantes ni separadores ambiguos. |
| UI-17 | Optimizar lectura de eventos incrementalmente después del rediseño funcional. Mantener snapshot a bloque común, validación de instancia/código, invalidación de cuenta/red y recuperación ante reinicio/reorganización. Caché solo derivada y no autoritativa; sin backend/indexador nuevo. |

### Alcance conservado y ampliaciones separadas

Solo Anvil 31337 y ERC-20 mock, sin mainnet ni dinero real. No modificar Solidity,
ABI, esquemas de manifiestos ni reglas de custodia/gobernanza/voto; conservar
compatibilidad de manifiestos 1/2/3 y metadatos históricos. Roles locales no
confieren permisos. Consejo y operadores conservan incompatibilidades, umbral,
vencimientos y ejecución pública. Consulta, ficha, aceptación o plazo nunca
reservan ni transfieren fondos. Sin datos sensibles ni promesas de identidad
única, entrega de bienes, pagos fiat o cumplimiento legal automatizado.

La propuesta de editor de fichas dentro de la aplicación se acepta como dirección
futura **a especificar por separado**, tal como se presentó en el análisis. Los
prompts 17–22 mejoran instrucciones, validación y vista previa sobre los archivos
y mecanismos existentes; no agregan editor con persistencia, publicación,
backend, autenticación nueva ni recepción on-chain de iniciativas. Tampoco
incluyen elecciones, hitos, seguimiento de entrega, notificaciones externas,
indexador o recuperación de claves. No inferir estas ampliaciones de la
aprobación general del análisis.

### Plan aprobado de archivos y fases UI

Rutas canónicas previstas: `/`, `/tesoreria`, `/consejo`, `/socios`,
`/campanas`, `/campanas/:id`, `/consultas`, `/consultas/:id`, `/actividad` y
`/consejo/operaciones/:id`. Los IDs se resuelven dentro de la instancia validada;
un enlace no certifica que dos despliegues locales sean el mismo. Se puede
concretar router/estructura equivalente al iniciar 17 sin reabrir la aprobación;
registrar dependencia, fallback del servidor y motivos de la elección.

| Fase | Prompt | Plan de archivos previsto | Verificación |
| --- | --- | --- | --- |
| UI-A | [17](../prompts/17-ui-rutas-navegacion.md) | `App.tsx`, nuevos `app/{AppLayout,router,AppProvider}.tsx`, `pages/`, `components/layout/`, estilos, `package.json`/lock solo si requiere router; adaptar tests existentes | Rutas directas/recarga/atrás, lectura pública, guardas y regresiones tras separar vistas |
| UI-B | [18](../prompts/18-ui-inicio-capacidades.md) | `pages/HomePage.tsx`, `lib/capabilities.ts`, `components/{summary,wallet}/`, tesorería/directorio y tests pertinentes | Cifras sin doble conteo, capacidades reales, estados de cuenta y pendientes sin datos ficticios |
| UI-C | [19](../prompts/19-ui-flujos-operativos.md) | `features/{treasury,projects}/`, `lib/{ui,amounts,transactions}.ts*`, componentes de formularios/transacciones y pruebas | Allowance real, autorización exacta, depósito/aporte/pago, recuperación y multicuenta |
| UI-D | [20](../prompts/20-ui-listas-detalles.md) | `features/{membership,projects,voting}/`, páginas de lista/detalle y tests de gobernanza/consultas/respuestas | Estados efectivos, URLs, filtros, revisión de voto y evidencia de integridad conservada |
| UI-E | [21](../prompts/21-ui-actividad-accesibilidad.md) | `features/activity/`, componentes accesibles, estilos y pruebas/capturas nuevas | Eventos traducidos con detalle exacto, teclado/foco/contraste, zoom y móvil |
| UI-F | [22](../prompts/22-ui-lecturas-verificacion.md) | `lib/chain.ts`, nuevo `lib/snapshotStore.ts` o equivalente, provider, tests de datos/runner y documentación de cierre | Consistencia de bloque, recuperación/invalidation, mediciones RPC y regresión integral |

Los nombres nuevos son una propuesta concreta para reutilizar o adaptar al código
real, sin duplicar proveedores, validadores o módulos existentes. Cada ejecución
presenta su plan de archivos antes de editar, implementa solo su fase, corrige
fallos y reporta verificaciones reales. No iniciar automáticamente la siguiente.

En cada fase: `npm run typecheck`, `npm run build` y pruebas de comportamiento
pertinentes; conservar/adaptar regresiones existentes al cambiar navegación.
En 17, 19 y 20 ejecutar `npm run web:test` por afectar recorridos compartidos;
en 21 verificar visualmente y con teclado; en 22 ejecutar `npm run check` y
`npm run web:test`. No reducir aserciones económicas/de autoridad para acomodar
el diseño. Pruebas con Anvil propio y evidencia nueva en
`docs/evidencia/ui/fase-17/` … `fase-22/`, sin reemplazar la histórica ni
resetear la instancia del usuario. El cierre actual es documental: no se
modificó frontend ni se ejecutaron suites de código.

Siguiente recomendado: invocar el prompt 17. La creación de 17–22 no constituye
su ejecución ni una declaración de que sus criterios ya fueron verificados.

## Ejecución UI-A/17 — rutas y navegación

Fecha: 2026-11-02. Invocación explícita del prompt 17, dentro de ADR-015.
Se concreta `app/AppProvider.tsx` con la lógica previa de wallet, refresco,
snapshot e invalidación y el bloqueo de transacciones hasta finalizar la lectura.
Se monta una vez, por encima de las rutas. `AppLayout.tsx` mantiene cuenta/red,
avisos y transacción globales; `pages/RoutePage.tsx` monta solo la vista elegida.
Socios y Consejo reutilizan Membership con vistas independientes de directorio
y operaciones, sin copiar lógica de permisos. Inicio es un resumen mínimo.

Router elegido: `app/router.tsx`, adaptador pequeño de History API sin dependencia
nueva. Siete rutas fijas y tres familias de destinos reservados; enlaces HTML
reales, pushState/popstate/hashchange, query string conservada en recarga/historial,
modificadores y enlaces externos con comportamiento nativo. Vite sirve fallback
SPA en desarrollo/preview. En hosting estático debe configurarse fallback a
`index.html`; un servidor que responda 404 antes de entregar HTML no sirve estas
rutas. La 404 interna ofrece retorno. IDs positivos uint256 y operaciones bytes32
no nulas se validan sin Number; los detalles válidos se anuncian pendientes del
20 y nunca muestran un registro alternativo. Anclas antiguas conocidas en `/`
se reemplazan por la ruta correspondiente, preservando query string.

Navegación lateral en escritorio y menú desplegable móvil con botón expandido,
Escape y retorno de foco; ruta activa aria-current, título de documento/h1,
foco en h1 al navegar y enlace de salto. Ninguna vista monta listeners de wallet
ni inicia su propio refresco global. La estrategia de lectura no se optimiza aquí.

Runner de navegador: evidencia nueva bajo `docs/evidencia/ui/fase-17/`, sin
sobrescribir cierres anteriores. Se permite `DAFC_CONTENT_PORT` para el servidor,
las copias y tests; demo manual conserva 19443 y runner usa 29443 por defecto.
Esto evita tocar un servidor de contenido previo en 19443. Anvil/Vite de pruebas
siguen siendo procesos propios; se conservan/restauran manifiesto e índices.
No cambia Solidity, ABI, esquemas, permisos, custodia, votos ni plazos.

Resultados y límites comprobados en el [cierre UI-A](10-desarrollo-local.md#cierre-ui-a17--rutas-y-navegación).
Las frases de ADR-015 sobre implementación pendiente describen su aprobación
original; solo UI-A se ejecuta en esta entrega. UI-B–F requieren invocación propia.

## Ejecución UI-B/18 — inicio y capacidades

Fecha: 2026-11-02. Invocación explícita del prompt 18 sobre UI-A/17 verificada.
Se conserva ADR-015 sin nuevas facultades, dependencias, Solidity, ABI ni
esquemas de despliegue. No se ejecuta UI-C/19 automáticamente.

- `lib/capabilities.ts` centraliza precondiciones y explicaciones de conexión,
  propuesta, aprobación, ejecución, depósito, pago, aporte, desembolso, voto y reembolso. Se basa
  en el snapshot al bloque común, nunca en etiquetas locales. Los chequeos UI
  no sustituyen simulación/contratos. Umbral alcanzado no garantiza ejecución:
  las condiciones del efecto pueden cambiar o revertir. Se descartan operaciones
  ejecutadas, de versión/cadena inválida, vencidas y de generación obsoleta
  detectable con los miembros del snapshot.
- `HomePage.tsx` compone fondos, campañas activas, consultas abiertas,
  operaciones y últimos eventos reales; cada grupo enlaza a su pantalla, sin
  anticipar detalles por ID de UI-D/20. Pendientes de aprobación, voto,
  ejecución y reembolso se calculan para la cuenta actual; sin cuenta se
  prioriza lectura pública. No hay descargas nuevas ni contenido ficticio.
- `FundsSummary.tsx` comparte composición A=F+R entre Inicio y Tesorería;
  porcentajes solo visuales con aritmética entera y base A positiva. La
  conciliación B=A+E y custodia separada Projects se presentan en detalle.
  Depósito/pago, autorización/aporte a campañas y propuesta de consejo usan disclosures nativos bajo demanda;
  mantienen formularios y simulación anteriores hasta UI-C/19.
- `MemberDirectory.tsx` filtra etiquetas genéricas/direcciones y membresías
  activas/inactivas/consejo, muestra dirección completa, copia con `role=status`
  y abre generación bajo demanda. No se incorpora un registro de identidad.
- `ConnectionStatus.tsx` deriva estado de lectura, cuenta y red por separado;
  muestra bloque, timestamp de bloque y hora local de finalización de lectura.
  Ante fallo se conserva solo esa referencia temporal, sin reutilizar el
  snapshot inválido. Retención de snapshot desactualizado/caché incremental y
  recuperación avanzada siguen reservadas a UI-F/22.
- Runner aislado conserva/restaura artefactos de raíz y escribe evidencia en
  `docs/evidencia/ui/fase-18/`; `--home-only` permite repetir solo los casos de
  esta fase. Las aserciones heredadas de autoridad y contabilidad se conservan;
  los tests abren los disclosures antes de interactuar y distinguen expiración.

Resultados y límites comprobados se registran en
[desarrollo local](10-desarrollo-local.md#cierre-ui-b18--inicio-y-capacidades).

## Ejecución UI-C/19 — flujos operativos

Fecha: 2026-11-02. Invocación explícita del prompt 19 sobre UI-A/B verificadas.
Se concreta la fase C de ADR-015 sin dependencias, cambios Solidity, ABI,
manifiestos, custodia, autoridad, voto ni plazos nuevos.

- `components/forms/TokenFlow.tsx` comparte depósito y aporte seleccionado:
  un importe, revisión, lectura real de allowance por token/owner/spender,
  autorización exacta solo si no alcanza y transferencia explícita separada.
  Cada paso relee snapshot validado y allowance al mismo bloque; la revisión
  conserva bloque, saldo y faltante de esa lectura. `Send` y
  simulación siguen siendo la única vía de escritura. Tras recibo se refresca
  estado y allowance. Nunca se firma automáticamente el segundo paso.
- `features/treasury/PaymentFlow.tsx` muestra categoría efectiva, restante,
  límite y vencimiento; valida importe/dirección con errores asociados y
  requiere revisión del destinatario completo antes de ejecutar. Conserva en
  la revisión el bloque, restante, límite y vencimiento comprobados. Antes de
  enviar relee permiso/presupuesto y conserva simulación contractual.
- `AppProvider` conserva borradores/revisiones en memoria entre rutas. Una
  generación síncrona invalida revisiones y respuestas async por cambios de
  cuenta/red/desconexión. Fallo de lectura retira revisiones/allowance pero
  conserva campos para corregir/reintentar; no permite usar estado inválido.
  Cambiar cuenta/red borra los borradores anteriores. Recargar la página no
  persiste tareas: no se agrega almacenamiento local ni backend. La instancia
  se valida en cada inspección y firma; manifiesto nuevo requiere recarga.
- `transactions.ts` distingue validación, firma, pendiente con hash real,
  confirmación, cancelación previa al envío, reversión y error. El estado
  global incluye nombre de tarea y cuenta original, conserva hash tras envío
  y detalle técnico de errores. No cambia al navegar y mantiene exclusión de
  firmas concurrentes. Algunos errores contractuales conocidos se traducen.
- Importes siguen en BigInt con punto decimal estricto, sin coma ni separador
  de miles, exponentes, redondeo o conversión a Number. Se corrige el caso de
  tokens con cero decimales; el mock vigente mantiene seis. Teclado decimal y
  unidad mock visibles; el reembolso nunca pide allowance y se distingue del
  histórico de recaudación.
- El runner conserva su Anvil propio y restauración de artefactos; escribe en
  `docs/evidencia/ui/fase-19/` y agrega `--flows-only` para diagnóstico acotado.
  Regresiones conservan aserciones de autoridad y contabilidad y se adaptan a
  revisión y autorización explícitas, sin formularios de importe duplicado.
  El helper de confirmación espera un hash distinto del recibo anterior, además
  del recibo confirmado y del refresco, para no confundir validación en curso
  con el éxito de la tarea previa.

Verificaciones y límites reales en el [cierre UI-C](10-desarrollo-local.md#cierre-ui-c19--flujos-operativos).
UI-D/20 queda pendiente de invocación separada.

## Ejecución UI-D/20 — listas y detalles

Fecha: 2026-11-02. Invocación explícita del prompt 20 sobre UI-A/B/C verificadas,
dentro de ADR-015. Sin cambios Solidity, ABI, manifiestos, dependencias, autoridad,
custodia, padrón o plazos. No se inicia UI-E/21.

- Router existente: detalles canónicos de operación bytes32, campaña y consulta
  uint256. Cada ID se busca exactamente en el snapshot de la instancia validada;
  inexistencia no selecciona otro registro. URL no elige contrato ni RPC.
- `components/lists/ListControls.tsx`: filtros y página en query string
  `estado`/`pagina`, seis registros por página sobre el snapshot común. El enlace
  al detalle conserva la query y la vuelta a la lista restaura contexto; History
  API conserva atrás/adelante. Esto pagina presentación, sin optimizar RPC (22).
- Consejo reutiliza `operationEffect`, capacidades y formularios tipados. Ordena
  vigentes por aprobación personal/umbral, separa historial mediante filtro y
  muestra aprobación personal. `operationCauses` conserva causas concurrentes
  de invalidez/vencimiento; permisos siguen dependiendo de `operationStatus`.
  Detalle expone payload completo, versión, vencimiento y aprobaciones por eventos
  al bloque común. Grupos y entradas contextuales comparten el mismo formulario.
- Campañas conservan ID real, estados y cuentas completas. Progreso es solo
  presentación calculada con BigInt; custodia global y restante por campaña no
  se suman. Aporte guiado de 19, desembolso fijo y reembolso viven en su detalle.
- Consultas separan lista, contenido/ficha, participación, orientación, ancla
  institucional, justificación y referencias. Se reutilizan `inspectReference`,
  validadores estrictos y transporte acotado; enlaces de evidencia se habilitan
  solo para referencias verificadas en esta instancia. No se infiere causalidad.
- Revisión explícita antes de votar con elección, consulta, cuenta y advertencia
  pública/inmutable. Se invalida por cambio de identidad de cuenta/red y no firma
  automáticamente. Contenido ausente/inválido advierte sin bloquear voto contractual.
- Los componentes de contenido se reinician por ID/cuenta. `AppProvider` conserva
  únicamente copias editoriales ya verificadas durante la sesión para contrastar
  colisiones/predecesoras entre detalles; cada contenido visible requiere su
  descarga explícita. No es historia global certificada ni persistencia en disco.
  Recarga pierde esa memoria; instancia nueva requiere recarga del manifiesto.

Pruebas y límites comprobados en el [cierre UI-D](10-desarrollo-local.md#cierre-ui-d20--listas-y-detalles).

La copia JSON seleccionada para apertura/respuesta dispone de vista previa
local con tamaño, hash original y estructura validada. Esa previsualización no
certifica asociación: los controles existentes de instancia, consulta, ficha,
predecesor y ancla se repiten al proponer. No se normalizan bytes para firmar.
El historial del Consejo se consulta por filtro separado; su entrada inicial
muestra vigentes. Las acciones enlazadas desde contextos reinician el formulario
compartido por tipo, sin reusar una selección anterior de otra pantalla.

## Ejecución UI-E/21 — actividad y accesibilidad

Fecha: 2026-11-02. Invocación explícita «Ejecuta prompt 21», dentro de ADR-015.
Se implementa exclusivamente UI-E sobre las entregas 17–20. Sin dependencias
nuevas, cambios Solidity/ABI/manifiestos, autoridad, custodia o plazos.

- `features/activity/describeEvent.ts` traduce pares contrato/evento conocidos.
  Solo campos monetarios explícitos se formatean con los decimales del snapshot;
  generaciones, IDs, votos, umbrales y timestamps conservan sus unidades.
  Desconocidos tienen fallback técnico sin interpretación económica. Actores
  provienen de parámetros del evento, sin inferir firmante o persona real.
- `Activity.tsx` usa lista de movimientos, módulo/tipo/búsqueda/página en URL,
  diez eventos por página y búsqueda explícita sobre descripción y evidencia.
  Resolución local sobre snapshot validado; enlaces solo a IDs presentes en sus
  colecciones. No introduce indexador, caché, lectura incremental ni fuente RPC.
  Respuestas siguen perteneciendo a Governance. Cada detalle conserva evento,
  dirección contractual, bloque, logIndex, hash y JSON con enteros exactos.
- `TaskPanel` conserva semántica nativa de `details` para tareas no modales.
  Apertura explícita lleva al primer control habilitado; Escape cierra y retorna
  al disparador. No contiene Tab porque la página continúa interactiva. Evidencia
  usa disclosures nativos sin simular un diálogo. Revisión de voto recibe foco,
  cancela con Escape y retorna al botón; no cambia reglas ni manda transacciones.
- Cambios de query no mueven foco al h1 ni cierran menú por sí solos; navegación
  entre rutas sí. Errores de ActionForm quedan asociados al formulario y reciben
  foco; errores de campos operativos conservan asociaciones individuales.
- Estado RPC anuncia transiciones de lectura; bloque/hora de lectura quedan fuera
  de la región viva para no anunciar cada refresco. Estado transaccional conserva
  contexto/hash. Aviso breve ampliable y advertencias de decisión se conservan.
- Verde/crema, superficies y acciones compartidas; acciones de baja/revocación/
  reemplazo/pausa distinguidas. Se retira numeración de secciones, sticky de
  transacciones que podía cubrir controles y tabla mínima 820 px en móvil.
  Delegaciones se presenta como filas apiladas con etiquetas, dirección completa
  y encabezados accesibles; evidencia no depende de hover.

Resultados, mediciones y límites en el [cierre UI-E](10-desarrollo-local.md#cierre-ui-e21--actividad-y-accesibilidad).
No se declara certificación WCAG ni evaluación de lectores de pantalla por estas
mejoras. UI-F/22 mantiene su alcance y requiere invocación separada.

Ajustes finales de UI-E: la búsqueda conserva el mismo nodo al enviar con
Enter y sincroniza su valor al volver por historial. Parámetros anidados de
propuestas se interpretan solo según la acción tipada de una operación presente;
campos cero no usados y duración no se presentan como importes. Approval distingue
cuenta autorizada de operador de un pago; ceros de parámetros no usados de
Governance no se anuncian como actores. La dirección completa de la wallet queda
en un disclosure de conexión, sin depender del texto abreviado del encabezado.
La tabla móvil fija también `caption` a ancho completo; comprobar solo ausencia
de scroll horizontal no basta para detectar texto apilado letra por letra.

## Ejecución UI-F/22 — lecturas y verificación

Fecha: 2026-11-02. Autorizada exclusivamente por «Ejecuta prompt 22», sobre
17–21 verificadas. Se conserva ADR-015/UI-01–17; sin cambios de alcance,
contratos, ABI, manifiestos, dependencias, autoridad, fondos o plazos.

Decisión técnica: caché de **eventos**, derivada y solo en memoria; se mantienen
lecturas de estado de todas las entidades al bloque común. La identidad de
instancia incluye génesis y compromisos de despliegue/código, además de RPC y
esquema. Se comprueba continuidad del último bloque y se reconstruye todo ante
retroceso/reorganización. No se usa una ventana de confirmaciones fija ni se
presume finalización de Anvil. Preparar/confirmar separa lectura parcial de
publicación atómica; deduplicación estable y comprobación final de headers.

Se desactiva la caché temporal de transporte de viem para no esconder reinicios
o cambios inmediatos. Validación de código precede las vistas que podrían
revertir con código inválido. Bloque inexistente, origen/hash/código incorrecto
y cambio durante lectura son errores de invalidación; fallos de transporte
conservan únicamente una lectura explícitamente desactualizada, nunca habilitan
escrituras. Al cambiar identidad se retiran datos anteriores, aun con solicitudes
en curso. Una cola y un intervalo compartidos agrupan refrescos y conservan un
seguimiento tras recibo/cambio de identidad; se preserva simulación preenvío.

La medición antecede al cambio de lector: demo de respuestas, 4.096 bloques
vacíos extra, cuenta pública, carga inicial y dos refrescos manuales al mismo
bloque. Se conservan rangos y conteos por método; tiempos de loopback son
observaciones de una muestra, sin umbrales ni garantía de rendimiento. La
evaluación final distingue pruebas automatizadas, inspección de capturas y
limitaciones de accesibilidad/escala. [Resultados](10-desarrollo-local.md#cierre-ui-f22--lecturas-y-verificación).

Cierre de la serie 17–22, sin commits, PRs, publicación ni nuevas fases.

La suite integral detectó una carrera de UI-F: una lectura periódica podía
iniciarse durante la verificación asíncrona de contenido y hacer que Send
retornara sin enviar la acción pedida. Se corrige esperando ese refresco, con
exclusión de envíos concurrentes y nueva comprobación de identidad/red/vigencia
antes de validar/simular. Una prueba fuerza el cruce mediante allowance y
una lectura de snapshot retenida; exige approve real exacto, sin Transfer.
No se eliminan guardas ni se reintentan transacciones automáticamente.

Send comprueba vigencia y wallet mediante referencias actuales, sin decidir por
el booleano `enabled` capturado en el render que creó un callback asíncrono.
Se conserva la identidad capturada para impedir trasladar intención a otra
cuenta/red/rama. Respuestas y fichas repiten sus recorridos completos con este
control; los reportes editoriales y de votos se copian por separado antes de
que la siguiente suite escriba su informe común.

La regresión de voto reveló además que deshabilitar fieldsets durante cada
refresco normal podía cancelar el clic entre pointerdown y submit. Se conservan
controles utilizables mientras existe una captura validada sin error; Send
espera el refresco en curso y luego revalida antes de firmar. Las fallas, cambios
de identidad y falta de captura siguen bloqueando acciones. Una prueba nueva
pulsa Autorizar con el snapshot retenido: cero envíos hasta liberarlo y un solo
approve exacto después. Esto no elimina simulación ni permite firmas sobre una
lectura fallida.

## Membresía mensual por wallet — 2026-11-03

Esta decisión sustituye la admisión individual por consejo en las nuevas demos.
El usuario autorizó identificar únicamente por wallet, alta por cuota mensual,
gracia de **10 días** y restricciones por mora. Una wallet es una membresía;
no se garantiza persona única y varias wallets pagadas pueden votar.

Reglas concretas de implementación:

- Mes calendario UTC: cada cuota cubre el mes en que se confirma, no 30 días.
  Demo: 10 tokens mock de seis decimales, fijados por activación única del consejo.
  No hay débito automático, prepago ni deuda acumulada: pagar el mes actual
  regulariza; no se cobran meses sin servicio. Cambiar tarifa requiere nuevo
  diseño autorizado, no facultad individual del tesorero.
- Alta automática mediante pago propio, sin aprobación del consejo. El dinero
  entra directamente a Treasury y se contabiliza una vez como fondo libre.
  Donaciones y aportes a campañas no pagan la cuota ni dan membresía.
- Al día hasta el inicio del mes siguiente; gracia hasta ese inicio +10 días
  (exclusivo); desde ese instante, mora automática sin transacción de cron.
  La mora conserva registro, historial y generación. Renovar restaura derechos;
  no extiende delegaciones vencidas ni revocadas. Una baja administrativa sí
  invalida la generación; reingresar pagando no revive permisos antiguos.
- Mora bloquea nuevas propuestas/aprobaciones del consejero, candidatura al
  consejo, otorgamiento/ejercicio de delegaciones y entrada a nuevos padrones.
  Para ejecutar se revalida que las aprobaciones provengan del umbral de
  consejeros al día o en gracia. Ejecución pública conserva ese requisito.
- Consultas fijan en apertura la revisión y el timestamp: altas, renovaciones,
  bajas o mora posteriores no alteran padrón, quórum ni voto histórico.
- Siempre disponibles: lectura pública, pago de cuota, donaciones, aportes y
  reembolsos según reglas del módulo. Las cuotas pueden pagarse con Treasury
  pausada para evitar bloquear la regularización del consejo; depósitos
  generales/pagos siguen sujetos a pausa.
- Excepción de arranque: tres fundadores reciben el mes de despliegue; antes
  de activar cuotas por operación tipada (acción 19) se conserva el bootstrap
  de pruebas. Al activar se deshabilita permanentemente el alta manual, incluso por umbral.
- Rediseño local completo: contratos no actualizables, manifiesto esquema 4;
  no migrar fondos ni reiniciar una instancia ajena. Evidencia histórica intacta.

Decisión técnica: conservar compilador y optimizador originales. La comprobación
repetida de consejo/cuota se centraliza en helpers internos de Governance para
evitar duplicación del modificador en cada acción. Se miden tamaños y se vuelve
a ejecutar la suite completa. No se eleva el límite de Anvil ni se divide la
autoridad. La activación crea su propia revisión; consultas anteriores conservan
su semántica histórica de membresía.

## Fichas de consulta en Markdown e IPFS — 2026-11-03

**Decisión aprobada.** La preparación habitual de una consulta usa un campo
Markdown precargado con una plantilla editable. El encabezado inicial aporta
el título. Las secciones orientan al autor sobre propuesta, motivación, opciones
y gasto. La duración conserva el valor inicial de siete días. La vista de ficha
muestra encabezados y texto escapado. El formulario avanzado y la lectura de
copias JSON históricas siguen disponibles.

**Publicación local.** Vite añade un endpoint para enviar los bytes UTF-8 de un
archivo `.md` de hasta 16 KiB a Pinata en IPFS público. El consejero firma un
mensaje que vincula origen, instancia, hash, vencimiento y nonce. El servidor
valida la firma y los permisos efectivos en Anvil, limita las solicitudes y
rechaza reusos de firmas durante su vigencia en el proceso. La firma de
publicación no equivale a un voto ni a una aprobación del consejo. IPFS público
puede conservar copias aunque se retire un pin. Usar exclusivamente contenido
apto para publicación, sin información personal o sensible.

**Configuración.** Copiar `apps/web/.env.example` a `apps/web/.env.local` y asignar
`PINATA_JWT` al JWT de Pinata con permiso de subida pública. El archivo local
está ignorado por Git. Reiniciar `npm run dev` y abrir
`http://127.0.0.1:5173/consultas`. La publicación está disponible con el servidor
de desarrollo local. El build estático permite la lectura de fichas.

**Compromiso y gobernanza.** Pinata devuelve el CID. La web forma la URI
`ipfs://…`, calcula el keccak256 y comprueba los bytes descargados antes de
proponer la apertura. Si el gateway todavía no sirve la copia, el consejero puede
reintentar la propuesta con el mismo CID. La operación mantiene los parámetros
y el umbral vigentes. Una edición exige otra publicación. Para el JSON de
respuesta institucional v1, una ficha Markdown usa el hash de contenido de la
consulta como `proposal.proposalId` y `1` como `proposal.version`. La consulta
conserva su carácter consultivo y el gasto sigue su cauce independiente.

## Propuestas vinculantes en dos instancias — 2026-11-03

El usuario definió una revisión inicial del consejo, publicación posterior del
Markdown en IPFS y decisión final por voto de socios. Confirmó exigir quórum
como participación mínima al cierre y mayoría afirmativa. El 50 %, las
ventanas de siete días, la abstención, el CID raw y la ejecución explícita
contra presupuesto existente son parámetros propuestos para el MVP.
La [especificación](11-propuestas-vinculantes.md) fija su alcance, casos de
aceptación y orden de implementación. Esta entrega registra diseño y prompts.

## Prompt 23 — implementación contractual

- Treasury crea `ClubBindingProposals` en su constructor y conserva su dirección
  inmutable. El despliegue nuevo requiere esquema 5 y un Anvil limpio. La
  lectura web mantiene esquemas 1–4 con las huellas históricas correspondientes.
- El consejo se captura recorriendo sus tres plazas con la misma condición
  de cargo y cuota vigente que usa Governance. El padrón de socios se fija
  con la revisión de Registry y el timestamp. Los checkpoints por período
  dan el tamaño histórico sin recorrer wallets en una escritura.
- Un ID global identifica cada revisión. El ID de propuesta cero abre una
  propuesta nueva. Una revisión posterior se abre tras un estado terminal.
  Cualquier wallet puede cerrar una votación o marcar un vencimiento. Las
  ventanas de publicación y ejecución se cuentan desde el cierre programado.
- `openMembers` exige los 36 bytes canónicos del CID y los contrasta con el
  SHA-256 congelado. Se deriva la referencia desde el digest. Un fallo de
  validación deja disponible la misma revisión para otro intento.
- `payBinding` recibe solo el ID. Treasury autentica el módulo y consulta el
  pago congelado durante la ejecución. Ambos usan la contabilidad del pago
  delegado. Una reversión restaura la aprobación y permite reintentar dentro
  del plazo. El gasto consume presupuesto existente sin reserva previa.

### Transporte histórico de propuestas vinculantes — prompt 24

La demo del prompt 24 usó Kubo en loopback para importar y fijar un bloque raw con SHA-256.
Vite exige el CID esperado y confirma el bloque con una lectura antes de
responder. La autorización reutiliza el límite temporal y el control de
replay de la publicación consultiva, con un mensaje específico por instancia
y revisión. Un reintento usa firma nueva y conserva el CID de los mismos
bytes. [Evidencia histórica](11-propuestas-vinculantes.md#transporte-local-del-prompt-24). La decisión de transporte vigente figura más abajo.

### Interfaz del prompt 25

El detalle de propuestas vinculantes usa revisiones on-chain del manifiesto
5 en el snapshot común de la aplicación. El borrador y la copia exacta se
manejan fuera de cadena mediante edición, descarga e importación. La
interfaz pide una copia verificada para el voto del consejo y una lectura
IPFS verificada para el voto de socios. Publicación, apertura y ejecución
requieren acciones explícitas separadas. Se mantienen las reglas
contractuales de los prompts 23 y 24.


### Pinata como transporte de propuestas vinculantes

La API pública de Pinata rechazó CAR para el plan gratuito. La subida estándar
con el perfil `cid_version=v1` devolvió el CID raw previsto para los fixtures de
10 y 16.384 bytes, que también se verificaron al descargar. Se usa Pinata para
publicación y lectura, con comparación estricta del CID y SHA-256. El JWT queda
en el servidor y las lecturas del gateway son públicas. La demo automatizada
simula el transporte HTTP. El compromiso contractual y el flujo de edición
conservan las reglas de la revisión congelada.

## Navegación según wallet y permisos — 2026-11-09

Se aprueba una aplicación compartida con menú e inicio adaptados a la wallet,
sin agregar autenticación ni modificar contratos. `lib/navigation.ts` deriva
el perfil del snapshot de la cuenta: visitante/donante, socio, consejo u
operador con permiso efectivo de gasto. Las etiquetas locales de cargos no
conceden autoridad. Una transacción pendiente no reorganiza el menú.

Inicio, membresía, campañas, actividad y guía quedan en el menú principal.
Socios y consejeros ven consultas y propuestas; el padrón histórico conserva
esos accesos para wallets con derechos anteriores. Consejo agrega decisiones
y aprobaciones; operadores habilitados agregan pagos y presupuestos. La mora
destaca regularización y conserva participación histórica. Pausa, vencimiento,
red incorrecta o lectura inválida impiden presentar gasto como habilitado.

Las demás rutas se agrupan bajo «Transparencia», se abren automáticamente al
visitar su ruta y siguen admitiendo enlaces públicos directos. La interfaz
conserva las restricciones y explicaciones de cada acción; el menú no es una
barrera de seguridad. No se alteran el umbral, presupuestos, delegaciones,
cuotas, votos, reembolsos ni la simulación previa a la firma.

Plan aplicado por fases: (1) módulo de navegación, menú, inicio y estilos,
verificados con build; (2) pruebas de perfiles, cambios de wallet, móvil,
transparencia y derechos históricos, más esta documentación.

Verificación: `npm run build` correcto y runner aislado
`node scripts/local/test-dashboard.mjs --navigation-only`: 2 pruebas de
membresía, 4 de inicio/capacidades y 3 de navegación correctas. Incluye
teclado, anchos de 320/390 px, cambio de cuenta/red y enlaces públicos.
Captura móvil revisada visualmente. Artefactos de despliegue originales
restaurados byte por byte; sin cambios Solidity ni redespliegue requerido.

## Pantalla común de decisiones y guía de circuitos — 2026-11-09

El usuario solicita reunir las votaciones en una pantalla y permitir que el
consejo compare qué clase de decisión abrir. Se implementa `/decisiones`, con
vista general paginada y filtros de vigentes/historial, más vistas de consejo,
consultas y propuestas vinculantes. La selección queda en `tipo` en la URL.
Los formularios reutilizan Membership, Voting y Binding con sus permisos,
simulación y validación de contenido existentes. Elegir tipo no firma ni
envía transacciones. Los detalles y enlaces públicos anteriores se conservan.

El menú principal de socios, consejeros y wallets con derechos históricos
concentra estos recorridos en Decisiones; las rutas anteriores permanecen
en Transparencia. El acceso directo no concede permisos de escritura.

DecisionTypes comparte la explicación de propósito, aprobación y efecto entre
la comparación inicial y Cómo funciona. La guía agrega pasos, ejemplos,
plazos, quórum y separación entre aprobación y ejecución. El pago delegado
se presenta como ejecución operativa y enlaza a Tesorería, sin crear una
votación ficticia. Se explicita que no existe actualmente un umbral monetario
que obligue a usar propuestas vinculantes; ambas vías de gasto conviven.

Plan por fases: (1) componente compartido, DecisionsPage, rutas, menú y acceso
desde Inicio, estilos y pruebas de pantalla/permisos; (2) ampliar la guía,
actualizar README y esta decisión, y verificar explicación y acceso sin RPC.
No se modifican Solidity, ABI, umbrales, padrones, presupuestos ni la custodia;
no hay automatización de servidor ni se requiere redespliegue.

Verificación reproducible con `npm run typecheck`, `npm run build` y
`node scripts/local/test-dashboard.mjs --decisions-only`. El runner utiliza
Anvil/Vite propios, ejecuta decisiones y navegación antes de Inicio (que
modifica membresías y presupuestos de prueba) y restaura los artefactos
originales byte por byte. La evidencia nueva usa un directorio separado.

Resultado: typecheck y build de producción correctos, y 11 pruebas de navegador correctas (4 de
decisiones/guía, 3 de navegación y 4 de Inicio/capacidades). Incluyen selección
sin firma, cambio de cuenta/red, recarga y filtros en URL, teclado y anchos
320/390 px, derechos históricos y guía disponible con RPC bloqueado. Capturas
de escritorio y móvil revisadas visualmente. No se atribuye nueva cobertura
Solidity ni certificación de accesibilidad a esta entrega.

## Rediseño de Decisiones centrado en participación — 2026-11-09

Pedido autorizado: reemplazar la comparación inicial por decisiones reales y
acciones por wallet. Plan: (1) adaptador de registros/etapas desde Snapshot;
(2) listado compacto, filtros/búsqueda/páginas en URL, modal y rutas específicas;
(3) pruebas de permisos, participación, navegación, lectura y revisión visual.
Se implementan las fases de forma secuencial, comprobando TypeScript antes de
la integración y navegador después del diseño.

`lib/decisions.ts` presenta operaciones de Governance, consultas y última
revisión de cada propuesta vinculante. Reutiliza capacidades y descripciones
existentes. Las operaciones de apertura/respuesta se conservan como operaciones
del consejo independientes de la consulta: nunca se suman sus aprobaciones
como votos de socios. Los indicadores cuentan registros, no temas únicos.
El historial previo de revisiones vinculantes sigue en el detalle.

Se distingue aprobación registrada y efectiva del consejo, participación y
quórum consultivos, consejo/publicación/socios/pago en vinculantes y ejecución
posterior. Las barras administrativas representan umbral; las consultivas,
participación del padrón. No hay porcentaje agregado para vinculantes.
Los pendientes personales incluyen aprobación, voto y ejecución autorizada;
los enlaces llevan al detalle para revisar antes de firmar. Las tareas de
publicación/cierre de etapas se consultan desde «Ver etapas».

No se agrega «Próximas»: el contrato no programa inicios futuros. Una etapa
que espera publicación o cierre conserva su estado real y plazo de bloque.
No se inventan títulos Markdown de propuestas vinculantes: el snapshot solo
contiene su compromiso, importe, categoría e identificadores; el documento
se verifica en el detalle existente. No se descargan documentos al listar.
Pago delegado permanece en Tesorería, sin nuevas votaciones.

`/decisiones/nueva/{administrativa,consulta,vinculante}` reutiliza Membership,
Voting y Binding en modo de creación sin duplicar historial. Se conservan
validaciones, publicación, JSON avanzado, simulación y Send compartido.
Los enlaces anteriores con `?tipo=` siguen funcionando. `bindingDraft`
centraliza los permisos de preparación para modal y formulario vinculante;
`bindingVote` comparte la elegibilidad histórica y el plazo entre lista y detalle.
El modal nativo conserva foco/teclado/Escape y no firma al seleccionar.
Si no hay permisos, muestra motivos por opción y bloquea Continuar.

Carga inicial con skeleton, vacío sin coincidencias y recuperación de lectura
se integran con AppProvider; datos retenidos se marcan desactualizados sin
habilitar acciones. Ayuda secundaria enlaza a DecisionTypes en Cómo funciona.
Sin dependencias nuevas, cambios Solidity, ABI, endpoints, custodia o despliegue.

Verificación del rediseño: TypeScript y build correctos, 15 casos distintos
de navegador correctos (7 decisiones, 3 navegación, 4 Inicio, 1 vinculante),
más repetición correcta de los 7 de decisiones junto al recorrido vinculante.
Se verifica aprobación real y actualización del pendiente de la misma wallet
tras recargar, además de pago vinculante de 1 MOCK y presupuesto −1 MOCK.
Capturas escritorio/320 px/modal revisadas. Evidencia y comandos en
[evidencia del rediseño](evidencia/ui/decisiones-redisenadas/README.md).
Los artefactos de despliegue de entrada se restauraron byte por byte;
sin nueva cobertura Solidity ni certificación de accesibilidad.

## Rediseño de Socios y membresías — 2026-11-09

Pedido autorizado: jerarquizar estado personal, acciones y directorio sin
alterar reglas de negocio. Plan de archivos comunicado antes de implementar:
(1) `MembersPage.tsx`, presentación de estados/fechas y estilos personales,
reutilizando TokenFlow/TaskPanel/capacidades; (2) `MemberDirectory.tsx`, estilos
responsive, carga/recuperación en RoutePage y pruebas de membresías/regresión.
TypeScript y build de la primera fase correctos antes del cierre de integración.

La ruta `/socios` monta MembersPage directamente; Membership conserva solamente
las operaciones del consejo. No hay nuevo proveedor, endpoint ni lectura RPC.
`presentation.ts` traduce estados contractuales y fechas UTC desde el snapshot
común. `CopyAddress.tsx` comparte copia y feedback accesible. Se conservan Send,
simulación, autorización exacta y pago por otra acción explícita en TokenFlow.
El formulario de cuota se abre a pedido; una cuota cubierta prioriza su estado.
El aviso «Vence pronto» señala los últimos tres días antes de `monthly.end`,
según el reloj de bloque, sin cambiar el estado contractual «Al día».

Las métricas cuentan socios al día/en gracia, consejeros con cuota vigente,
mora y tarifa real. «Registrada sin baja» y «participación vigente» se distinguen:
una membresía en mora conserva su registro. Los filtros Consejo/Socios/Activas/
En mora/En gracia/Bajas, búsqueda y paginación local de seis registros se guardan
en URL mediante Router/useList. Los conteos de filtros representan el directorio
completo; el total de resultados incorpora también la búsqueda.
Los detalles desplegables incluyen dirección completa, permisos efectivos,
historial de MembershipFeePaid y generación. No se duplican entradas contables
con Deposited. El historial puede no tener pagos para la cobertura inicial.

En modo mensual, cada wallet ingresa pagando: se ofrece «Registrar mi membresía»
a la cuenta sin membresía y no se inventa un alta administrativa. En esquemas
anteriores, «Nueva membresía» solo aparece si propose permite proponer y enlaza
al formulario existente con aprobación por umbral. No se introduce identidad
personal, permisos implícitos por cargo, estado de suspensión nuevo ni registro
de nombres on-chain. Los estados vacíos, carga y error reutilizan el proveedor;
la última lectura retenida queda marcada y las escrituras permanecen bloqueadas.
Sin dependencias nuevas ni cambios Solidity, ABI, custodia o despliegue.

La verificación aislada se reproduce con
`DAFC_WEB_EVIDENCE=docs/evidencia/ui/socios-redisenados/ node scripts/local/test-dashboard.mjs --members-redesign-only`.
El runner inicia sus propios Anvil/Vite y restaura artefactos de entrada byte
por byte; verifica membresía/pago, navegación e Inicio. Resultados y capturas
en el README de evidencia de esta entrega.

Resultado del cierre: 12 casos distintos de navegador correctos (5 de
membresías, 3 de navegación y 4 de Inicio), con repetición de los cuatro casos
de membresías iniciales tras compactar la tarjeta y apilar acciones móviles.
Incluye ingreso real, contabilidad única, gracia/mora/baja, padrón histórico,
firma cancelada, paginación, carga inicial y recuperación. Capturas finales
revisadas; anchos 320/390/640/768 px sin desborde. TypeScript/build correctos.
[Evidencia y límites](evidencia/ui/socios-redisenados/README.md).

## Inicio como centro de operaciones personal — 2026-11-09

Pedido: rediseñar Inicio según la referencia visual aportada, con datos y
permisos efectivos. Plan anunciado antes de código: (1) composición y componentes
`pages/HomePage.tsx`, `components/home/DashboardParts.tsx`, con TypeScript;
(2) estilos acotados en `styles.css` y carga/error en `pages/RoutePage.tsx`, con
build; (3) pruebas de Inicio/navegación/vinculantes y evidencia separada.

Inicio reutiliza `decisionRecords`, `capabilities`, `navigation`, las funciones de
presentación de membresía y `describeEvent`. No añade lecturas RPC, API,
dependencias ni otra fuente de roles. La cancha decorativa es SVG inline.
Los indicadores cuentan membresías vigentes (al día o en gracia), decisiones
en curso de los tres circuitos, campañas abiertas antes del vencimiento y
fondos contabilizados de Treasury. El saludo usa la etiqueta local disponible,
sin atribuirle autoridad contractual.

Los pendientes contienen únicamente acciones habilitadas por las capacidades
existentes: decisiones, reembolsos y cuota actual sin cubrir de una membresía
registrada. Mora prioriza regularización; el consejo prioriza decisiones administrativas y
propuestas vinculantes, con vencimiento como orden secundario. Incorporarse es una acción voluntaria;
una cuota cubierta no se presenta como obligación ni se ofrece pago anticipado.
Las listas llevan al detalle para revisar, verificar contenido y simular; Inicio
no firma transacciones. Se muestran hasta cinco tareas, con enlaces para
consultar las restantes por módulo. Las oportunidades de ejecución pública se
conservan como acciones separadas de aprobar o votar.

La membresía resume estado, importe, período efectivamente cubierto y vencimiento
UTC; no duplica el formulario de pago. Libre y presupuesto reservado restante
se presentan con los importes existentes y una proporción visual BigInt. No se
suman custodia externa, excedentes ni campañas a los fondos contabilizados.
Conciliación y fórmulas siguen disponibles en Tesorería.

Actividad toma cuatro eventos reales del snapshot, omitiendo duplicados técnicos
de payload y movimientos ERC-20 auxiliares. Usa el bloque del evento porque la
lectura existente no trae timestamps individuales; no se inventan fechas ni
se añaden solicitudes únicamente para decorar el timeline. Se incorporan
traducciones y enlaces de los eventos reales de propuestas vinculantes al
traductor compartido.

Se preserva la captura atómica del proveedor: una falla transitoria conserva
los datos marcados como desactualizados y retira los pendientes operativos;
una falla inicial muestra error recuperable sin cifras. No se publica un
snapshot parcial como válido. Móvil prioriza pendientes antes de indicadores,
membresía, fondos, actividad y accesos. La navegación pública a directorio,
decisiones, campañas y tesorería no otorga permisos de operación.

Validaciones y limitaciones ejecutadas: ver
[evidencia del rediseño](evidencia/ui/inicio-redisenado/README.md).

## Explorador público de Actividad — 2026-11-09

Pedido: rediseñar Actividad según la referencia visual, conservando el significado
y la evidencia de los eventos. Implementación exclusivamente frontend; no cambia
Solidity, ABI, autoridad, despliegue ni endpoints.

- `activityModel.ts` clasifica por contrato emisor: Governance/Voting/Binding en
  Decisiones, CommunityProjects en Campañas, Treasury/MockToken en Tesorería y
  Registry en Membresías. Las propuestas de parámetros de campaña emitidas por
  Governance siguen perteneciendo a Decisiones. No se infiere módulo por texto.
- Indicadores sobre **todo el snapshot desde el despliegue**, independientes de
  filtros/página. Decisiones y Campañas cuentan logs de sus módulos, no recursos
  únicos. Transferencias cuenta únicamente `MockToken.Transfer`, incluida emisión;
  no agrega depósitos/pagos/reembolsos como movimientos adicionales ni suma
  importes de logs distintos. Las categorías de las tarjetas no son sumandos de
  Eventos totales. La ayuda visible bajo demanda explica estas bases.
- Se conserva el servicio incremental existente y la paginación local de diez
  logs. Filtros combinados, búsqueda y página viven en URL; se mantienen enlaces
  históricos por nombre de contrato además de los nuevos módulos legibles.
- Los períodos 7/30 días se anclan al timestamp del snapshot. Una búsqueda binaria
  de encabezados encuentra el primer bloque con timestamp mayor o igual al límite;
  comprueba el hash del bloque del snapshot antes/después. No usa Date.now ni
  obtiene todos los encabezados históricos. Se omite rango personalizado.
- Las fechas UTC de filas/detalle se leen bajo demanda desde el RPC existente;
  caché de hasta 512 encabezados por instancia/generación de historia, sin
  persistencia. Se contrasta el blockHash del log cuando está disponible; error
  explícito y reintento conservan evidencia, sin inventar fecha. Respuestas async
  de una selección anterior no se publican. El esquema de tipos ahora explicita
  blockHash/transactionIndex que ya entrega el lector de logs.
- Orden descendente por bloque/logIndex, con desempate determinista. logIndex es
  global por bloque EVM e incluye el orden entre transacciones. Identidad individual
  txHash/logIndex; nunca se fusionan logs de la misma transacción.
- Filas compactas y detalle modal lateral nativo, adaptado a móvil: foco inicial,
  Escape/retorno, valores completos copiables, parámetros organizados y JSON exacto,
  navegación entre logs de una transacción y enlaces a recursos existentes. No se
  infiere el remitente de una transacción a partir de un actor arbitrario del evento.
- Confirmado describe el registro del snapshot, separado del estado de negocio.
  Reversiones siguen en el estado transaccional global: no generan logs finales.
  La red soportada es Anvil sin explorador configurado, por lo que se mantiene
  evidencia dentro de DAFC y no se construyen enlaces externos ficticios.

La memoria del historial completo y las vistas contractuales siguen creciendo con
el historial conforme a UI-F/22; este rediseño no incorpora indexador ni paginación
en la fuente. Accesibilidad automatizada no reemplaza revisión humana asistida.
La verificación reproducible y sus resultados se documentan en
`docs/evidencia/ui/actividad-redisenada/README.md`.

## Carnets Soulbound e identidad institucional — 2026-11-10

Extensión autorizada por la solicitud de carnets ERC-721/ERC-5192. Base
inspeccionada: commit `94048f7`, árbol limpio. Runtime inicial de Governance:
23.325 bytes; el informe completo de auditoría no está en el repositorio.
Se contrastan los hallazgos incluidos en la solicitud, sin afirmar una auditoría
integral nueva.

- Registry construye un ClubMembership inmutable. No hay enlace sustituible,
  administrador individual ni vía de emisión fuera del registro autorizado.
- `memberId`, token y generación son conceptos separados. IDs secuenciales
  opacos, sin datos personales; mappings explícitos identidad/controlador/token.
  Token IDs comienzan en 1.000.001 para hacer visible la separación de espacios.
- La baja invalida la membresía institucional, conserva NFT e identidad y
  avanza la generación existente. El reingreso revalida el mismo carnet. Mora
  no modifica su validez institucional ni su titularidad: Registry deriva cuota
  y elegibilidad económica. No se cambia gracia, cobro ni readmisión.
- Safe mint con estado registrado antes del callback. Alta, emisión y cobro
  son atómicos; add/remove/pay comparten protección contra reentrada. Receptores
  contractuales deben aceptar ERC721; rechazarlo revierte el alta completa.
- ClubEligibility es una proyección sin almacenamiento económico adicional.
  La elegibilidad histórica sigue consultando revisión y fecha de Registry;
  nunca depende de la validez actual del NFT. El contador usa la misma fuente.
- El voto de socios se guarda por memberId; la API por wallet se conserva como
  proyección. No se transfieren cargos ni delegaciones. No hay recuperación de
  wallets ni setters de controlador. Una futura recuperación necesitará diseñar
  autorización e historial de controladores antes de incorporar cualquier cambio.
- Un NFT no demuestra unicidad de personas físicas. Una persona puede controlar
  varias wallets. No se incorporan KYC, datos personales ni recuperación en esta etapa.
- Nuevo despliegue local completo y esquema 6. Contratos anteriores y su evidencia
  no se migran ni se reinterpretan. Solo Anvil y ERC20 mock.

Integración concretada: Registry también construye ClubEligibility; Voting y
Binding usan su referencia inmutable, sin nuevas acciones en Governance. El
runtime de Governance sigue en 23.325 bytes; initcode 40.565 bytes. El nuevo
safe mint exige adaptar el receptor del harness TreasuryHandler (contrato que
actúa como socio), manteniendo intactas sus aserciones financieras. AppProvider
y EventStore no necesitan cambios de implementación: la carga y las claves de
instancia existentes incluyen los módulos nuevos desde chain.ts. No se crea
un segundo ciclo de refresco o firma.

## Asistente para propuestas vinculantes — 2026-11-17

- **Gasto** es el único tipo vinculante de `ClubBindingProposals`. El selector
  general de Decisiones distingue propuestas vinculantes, consultas y operaciones
  administrativas. Su opción vinculante preselecciona Gasto en el asistente.
  El listado de propuestas y la acción para crear otra revisión reutilizan los
  pasos Tipo, Configuración, Revisión y Confirmación.
- El borrador vive en la memoria del navegador mientras la aplicación está
  abierta. Se conserva al navegar dentro de DAFC y se asocia a la cuenta, la red,
  la instancia y, cuando corresponde, a la revisión de origen. El navegador
  advierte al recargar o cerrar la página si hay datos pendientes en el
  asistente o un envío sin resolver. Una recarga aceptada descarta el borrador. Las copias
  revisada y congelada se pueden descargar antes y después de la apertura.
- Título, motivación, destino y resultado se incorporan al Markdown que ya
  acepta el lector. Se usa una sola representación UTF-8 de hasta 16 KiB para
  la revisión, la descarga y el SHA-256. Los campos de pago conservan su
  representación contractual y su precisión. La categoría debe existir al
  abrir. El presupuesto restante se informa y Tesorería lo valida al ejecutar.
- El resultado se obtiene del evento `RevisionOpened` y de la revisión
  observada en el snapshot validado. La recuperación usa el hash de transacción
  cuando está disponible. Ante una respuesta perdida sin hash se exige un único
  evento posterior a la lectura inicial que coincida con la cuenta, el digest
  y el pago. Mientras el resultado sea incierto, el asistente bloquea el reenvío.
- Abrir la propuesta inicia la votación del consejo. La publicación en IPFS
  sigue después de la aprobación del consejo, y el voto de socios tiene su
  propia apertura. La ejecución del pago sigue siendo una acción posterior.
  El asistente usa el contrato y las rutas de publicación existentes.

## Interfaz optativa para Sepolia — 2026-11-25

- Se agrega `vite --mode sepolia` mediante `npm run dev:sepolia` para conectar el
  dashboard a una instancia Sepolia desplegada manualmente, por ejemplo con
  Remix. El modo predeterminado `npm run dev` sigue siendo Anvil 31337; no se
  reemplaza la ruta reproducible local.
- Las direcciones se suministran por `apps/web/.env.sepolia.local`, ignorado por
  Git. Solo contiene direcciones y configuración RPC pública; nunca claves de
  wallet. El modo verifica chainId, hash del bloque de despliegue, bytecode,
  versiones/ABI esperados y referencias entre módulos antes de habilitar lecturas
  y operaciones.
- Se reutilizan ABI y metadatos de esquema 6 existentes. No cambian Solidity,
  contratos, autoridad, token, despliegue automático ni el alcance académico.
  Sepolia y MockToken son solo de prueba; mainnet y dinero real quedan fuera.

## Faucet MOCK desde Socios — 2026-11-29

- Se expone en la interfaz de Socios la función `MockToken.mint` ya existente,
  solo para chainId Anvil 31337/Sepolia 11155111 y un token validado como MOCK
  de seis decimales. La cuenta conectada es el único destinatario permitido por
  la UI; el botón muestra la cantidad y la wallet confirma la transacción. En
  Socios, el carnet vigente aparece primero y las opciones de obtener MOCK y
  mostrarlo en MetaMask quedan separadas y plegables.
- Obtener MOCK no cambia membresía, padrón, voto, cargos, autoridad ni permisos.
  MetaMask puede registrar el ERC-20 mediante `wallet_watchAsset`; el flujo
  «Mostrar MOCK en MetaMask» incluye instrucciones manuales si se rechaza o no
  se soporta el método.
- No se cambia Solidity: `mint` sigue abierto y sin límite en el contrato. La
  restricción de destinatario es solo UX, no una garantía de seguridad. Uso
  exclusivamente educativo en redes de prueba; nunca mainnet/activos reales.

## Refresco manual del RPC de Sepolia — 2026-11-30

- Se desactiva el refresco periódico del dashboard cuando usa Sepolia para
  reducir solicitudes al RPC público. Se conservan la carga inicial, el botón
  **Actualizar estado**, los refrescos al cambiar cuenta/red y los posteriores
  a transacciones.
- Anvil conserva el refresco automático cada diez segundos para la demo local.
- Las lecturas siguen pasando por el proveedor y la cola existentes; no cambia
  el snapshot, la validación de instancia ni los requisitos de simulación antes
  de firmar.

## Sepolia como única red de ejecución — 2026-12-01

- La interfaz y los scripts de usuario apuntan solo a Sepolia (chainId
  11155111). `npm run dev` ya no usa Anvil y se elimina `dev:sepolia`.
- Las direcciones públicas, el bloque/hash de despliegue, ABI y huellas viven en
  `deployments/sepolia.json`, versionado y generado con
  `npm run sepolia:manifest` desde un archivo de entorno con las direcciones.
  Las variables `VITE_DAFC_*` de direcciones dejan de usarse.
- Anvil queda solo como fixture de pruebas: el runner e2e define
  `VITE_DAFC_MANIFEST=localhost` y la build de producción elimina ese manifiesto
  por constante de compilación. No cambia Solidity, autoridad ni alcance.
- La RPC se configura con `VITE_DAFC_RPC_URLS` (lista con fallback). Toda URL
  `VITE_` es visible en el navegador: usar claves restringidas por dominio.

## Despliegue en Vercel con funciones propias — 2026-12-01

- La SPA y la publicación IPFS se despliegan en Vercel (plan gratuito). La build
  genera `.vercel/output` (Build Output API v3) con `npm run build:vercel`: la
  SPA estática y cuatro funciones Node empaquetadas por nosotros
  (`/api/consultations/publish`, `/api/binding/publish`,
  `/api/binding/content/:digest`, `/api/graphql`). Empaquetar evita depender de
  la compilación por archivo de Vercel.
- Los handlers son agnósticos de framework (`server/publish.ts`, Request →
  Response) y los reutiliza el middleware local de Vite. Las verificaciones de
  origen firmado, ventana, firma, consejero vigente y CID no cambian.
- Los nonces de un solo uso pasan de un `Map` en memoria a Upstash Redis
  (`SET NX PX`), obligatorio en Vercel porque las instancias no comparten
  memoria. El cerrojo global de una publicación a la vez se reemplaza por un
  límite de 30 publicaciones por minuto. Local y pruebas usan memoria.
- Secretos (`PINATA_JWT`, `GRAPH_API_KEY`, `SUBGRAPH_URL`, Upstash) solo en
  variables de servidor sin prefijo `VITE_`.

## Indexador no autoritativo y lecturas agrupadas — 2026-12-01

Reemplaza la parte «sin backend/indexador nuevo» de UI-17. Motivo: con RPC
gratuitas cada refresco hacía ~195 solicitudes secuenciales y tardaba ~34 s.

- Lecturas: en Sepolia viem agrupa las lecturas del mismo bloque en llamadas
  Multicall3. La validación completa del despliegue corre una vez por sesión;
  después solo se confirma el hash del bloque de despliegue. Los rangos de
  `getLogs` van en paralelo (3) con tamaño configurable (`VITE_DAFC_LOG_CHUNK`).
- Caché persistente (IndexedDB): historial de eventos y timestamps de bloques
  finalizados (128+ bloques bajo la cabeza). El historial persistido solo se
  usa si el hash de su bloque de control coincide con la cadena; si no, se
  descarta como antes.
- Indexador: subgraph de The Graph (`indexer/`, generado desde
  `deployments/sepolia.json`) que guarda cada log de los contratos con sus
  argumentos ABI-codificados. La web decodifica con los mismos ABI y alimenta
  el `EventStore` existente; toda la lógica derivada se conserva.
- Límite de confianza: el indexador solo siembra historial. Antes de usarlo se
  compara su bloque cabeza con la RPC; la cola hasta la cabeza se lee por
  `getLogs`. Estados, saldos, permisos, validación, simulación y verificación
  previa a firmar se leen siempre de la RPC. Cualquier error, atraso o hash
  distinto vuelve a la lectura por RPC. La UI muestra «Historial: indexador /
  RPC / caché local».
- Acceso por `/api/graphql`: solo consultas fijas (meta y página de logs fijada
  a un bloque), clave en el servidor y respuestas cacheables en la CDN. En
  Sepolia se vuelve a sondear cada 30 s, pero solo al indexador, y se refresca
  únicamente si apareció un log nuevo del club.
- Alternativas descartadas: Ponder (requiere servidor y Postgres permanentes,
  incompatibles con Vercel gratuito); Envio/Goldsky quedan como alternativas
  compatibles con el mismo subgraph.

## Lecturas en rondas paralelas — 2026-12-02

- Problema medido: con indexador, la carga inicial seguía tardando ~9,5 s con
  Tenderly (~1 min con RPC lentas o limitadas). No era el historial: eran ~28
  ida-y-vueltas a la RPC encadenadas por `await` (validación, snapshot y
  comprobaciones finales), y Multicall3 solo agrupa lecturas del mismo instante.
- Decisión (fase A, sin cambiar el modelo de confianza): agrupar las lecturas
  en rondas. Validación del despliegue en una sola ronda (los chequeos estáticos
  de ABI/build van antes, sin RPC; los resultados se evalúan en el orden
  original para conservar los mensajes de error). Lecturas que no dependen del
  historial arrancan junto con él; las derivadas del historial arrancan todas a
  la vez y solo encadenan dependencias reales (carnet → token → dueño,
  revisión → elegibilidad de socios). El chequeo del bloque de control del
  historial persistido corre en paralelo con el incremento, que se descarta si
  el hash no coincide; lo mismo para el bloque cabeza del indexador.
- Transporte: JSON-RPC batch en Sepolia (peticiones del mismo tick en un solo
  HTTP) y reintentos acotados (1 por RPC con varias RPC y `fallback`; 3 con una
  sola, desde 500 ms). Antes, 6 reintentos con backoff exponencial desde 1 s
  podían frenar una lectura ~1 min.
- Resultado medido (preview de producción, Tenderly): carga en frío 9,3 s / 40
  peticiones → 2,9 s / 11; recarga con caché 9,7 s → 3,2 s.
- Pendiente de aprobación: fase B (recordar la validación del despliegue entre
  recargas) y fase C (mostrar el último snapshot mientras se verifica el nuevo).

## Validación del despliegue persistida — 2026-12-02

- Contexto: tras la fase A, la validación completa del despliegue (chainId,
  bytecode de los 9 contratos, referencias cruzadas, configuración de cuotas)
  seguía costando una ronda RPC propia en cada carga de página.
- Base de la decisión: lo que se valida no puede cambiar después de validado.
  Los contratos no tienen `selfdestruct`, `delegatecall` ni ruta de
  actualización; las referencias son `immutable` o de asignación única
  (`LinkProjects`/`voting` revierten si ya están enlazados, las cuotas solo se
  habilitan una vez). Lo único que puede invalidarlo es una reorganización del
  bloque de despliegue, que se sigue comprobando en cada carga.
- Decisión (fase B): en Sepolia, el resultado de una validación completa
  exitosa se guarda en IndexedDB (`validation:<chainId>:<deploymentBlockHash>`)
  con los `codeHash` leídos de la cadena. En cargas siguientes se restaura si:
  la huella coincide (manifiesto sin `rpcUrl`, builds esperados y el código
  de `validateDeploymentFully`), no superó 24 h y los `codeHash` son válidos y
  compatibles con el manifiesto. Aun así, el bloque de despliegue se compara
  con la cadena; ahora viaja en la primera ronda junto al bloque cabeza.
- Invalidación: hash de anclaje distinto, cualquier error de validación,
  huella distinta (cambio de manifiesto, de builds o de las comprobaciones) o
  vencimiento. En todos los casos se borra el registro y se valida completo.
  El fixture de Anvil siempre valida completo.
- Fuera de alcance: no se persisten estados, saldos ni permisos; esos se leen
  siempre de la RPC al bloque del snapshot.
- Resultado medido (preview de producción, Tenderly): recarga con caché 3,2 s
  / 10 peticiones → 1,8 s / 7. Prueba de manipulación: con la huella alterada
  se ejecutó la validación completa y se reescribió el registro.
- Observación: el gateway público de Tenderly respondió 429 tras recargas
  seguidas; viem reintenta a los 500 ms. Para Vercel conviene una RPC con clave
  propia como primera URL de `VITE_DAFC_RPC_URLS`.

# Roadmap incremental

La [secuencia de prompts](../prompts/README.md) prepara cada entrega con prerrequisitos, archivos previstos y pruebas. El plan y las recomendaciones D1–D8 del prompt 02 fueron aprobados el 2026-10-30 (ADR-006–ADR-014). Las fases 0–5 están completadas y evaluadas; el prompt 10 cierra la secuencia aprobada. Las fases 2 y 4 se dividen en entregas A/B, sin ampliar alcance. Crear prompts nuevos no autoriza su ejecución.

## Fase 0 — Base (medio día)
Monorepo, Foundry, Vite, scripts, README, tests y Anvil local. Criterio: build limpio.

Estado: completada el 2026-10-30. Formato/build Solidity, typecheck/build web, restauración de dependencias y RPC Anvil verificados. Aún no existen tests de negocio; `forge test` informa suite vacía. Comandos finales y advertencias observadas en [desarrollo local](10-desarrollo-local.md).

## Fase 1 — Membresía y gobernanza mínima (2–3 días)
Registry, consejo con umbral, tests de permisos y revocación. Criterio: ningún miembro individual altera reglas sin aprobaciones requeridas.

Estado: implementada el 2026-10-30. Bootstrap atómico, altas/bajas con generación, cuatro acciones tipadas, aprobaciones explícitas, expiración y cambio de versión. Suite y evidencia en [contratos](03-contratos.md#implementación-de-fase-1). Revocación de delegaciones operativas se implementará en fase 2B.

## Fase 2 — Tesorería y presupuestos (3–4 días)
MockToken, depósitos, categorías, límites y delegación. Criterio: tests positivos/negativos de pagos y conservación de fondos.

Estado 2A: custodia mock y reservas implementadas el 2026-10-30, con liberación, reasignación y reconocimiento de excedentes por umbral. Ecuaciones y API en docs/03-contratos.md; evidencia en docs/10-desarrollo-local.md. Fase 2B implementada: delegaciones, pagos, invalidación permanente, pausa y pruebas adversariales; evidencia en docs/10-desarrollo-local.md. Campañas incorporadas en fase 3.

## Fase 3 — Proyectos comunitarios (2–3 días)
Campaña con meta/vencimiento, contribuciones, desembolso o reembolso. Criterio: fondos de campañas segregados y no duplicables.

Estado: implementada el 2026-10-30, con enlace/creación/pausa por umbral, aportes externos, éxito temprano y reembolsos individuales independientes de membresía. Estados y conservación en docs/03-contratos.md; evidencia en docs/10-desarrollo-local.md. Demo local incorporada en fase 4A y dashboard en fase 4B.

## Fase 4 — Frontend y demo (3–4 días)
Conectar wallet, panel socios, tesorería, proyectos, historial. Criterio: flujo end-to-end con varias cuentas Anvil.

Estado 4A: implementada el 2026-10-31 con scripts Node/viem equivalentes al despliegue Foundry previsto, escenario completo en Anvil limpio y exportación de artefactos públicos. Diez pasos, reverts y eventos verificados; comandos y evidencia en docs/10-desarrollo-local.md. Fase 4B implementada por invocación del prompt 09: dashboard viem, lectura pública y wallet EIP-1193, operaciones concretas por umbral, permisos efectivos y custodia separada; pruebas de navegador multicuenta en Anvil aislado. Evidencia y límites en docs/10-desarrollo-local.md. Su siguiente entrega fue el prompt 10, ahora completado como fase 5.

## Fase 5 — Evaluación académica (2–3 días)
Threat model, gas report, pruebas de invariantes, comparación conceptual con administrador centralizado, límites y presentación.

Estado: completada el 2026-10-31 por invocación del prompt 10. Matriz completa
en [evaluación](09-evaluacion.md), amenazas en [modelo](08-modelo-amenazas.md)
y guion en la guía local. Cierre: 64 tests Foundry, cuatro de navegador,
98.304 llamadas de invariantes ampliadas, cobertura/gas y evidencia conservada.
Dos tests adicionales reproducen pérdida de clave y colusión aceptadas; sin
cambios de contratos ni arquitectura. Sin criterios incumplidos identificados
ni decisiones pendientes para el MVP académico local. No hay siguiente fase
de implementación autorizada.

## Backlog posterior
Débito automático de cuotas; presupuestos periódicos; patrocinios; proyectos por hitos con verificación externa; identidad y recuperación de socios; multi-club; integración contable; módulos deportivos y fixtures.

## Plan de archivos y verificaciones aprobado el 2026-10-30

Rutas relativas a la raíz. Cada entrega requiere invocación separada; aprobar el plan no ejecuta las fases.

| Fase / prompt | Archivos principales | Cierre verificable |
| --- | --- | --- |
| 0 / 03 | package.json, package-lock.json, .gitignore, .nvmrc, contracts/foundry.toml, dependencias Foundry fijadas, apps/web/, README.md, docs/10-desarrollo-local.md | Formato/build Solidity, typecheck/build web y Anvil/RPC local. Sin contratos de negocio; suite vacía no demuestra funcionalidad. |
| 1 / 04 | contracts/src/ClubRegistry.sol, ClubGovernance.sol, interfaces y contracts/test/ | Umbral, duplicados, replay, vencimiento, reemplazo, baja/reingreso, bootstrap e invariantes. |
| 2A / 05 | contracts/src/mocks/MockToken.sol, ClubTreasury.sol, acciones de gobernanza, tests y handlers | Contabilidad independiente, depósitos, fallos de token, transferencias directas, reservas y reasignación. |
| 2B / 06 | Extensiones de Treasury/Registry/Governance, tests y mocks adversariales | Límites, revocación, generaciones, incompatibilidad, pausa, reentrancia y atomicidad. |
| 3 / 07 | contracts/src/CommunityProjects.sol, gobernanza y tests | Estados, vencimiento exacto, cobro único y aislamiento entre campañas/tesorería. |
| 4A / 08 | contracts/script/DeployLocal.s.sol, SeedDemo.s.sol, scripts/, deployments/, guía local | Diez pasos de aceptación en Anvil limpio, artefactos reproducibles y reverts comprobados. |
| 4B / 09 | apps/web/src/features/{membership,treasury,projects,activity}, viem y artefactos generados | Typecheck/build, lectura pública y recorridos end-to-end multicuenta. |
| 5 / 10 | docs/08-modelo-amenazas.md, docs/09-evaluacion.md, guía de presentación y tests de brechas | Suite, invariantes, cobertura, gas y matriz de aceptación con evidencia real. |

Dependencias aprobadas: base npm workspaces/Foundry/React/TypeScript/Vite/viem en fase 0; D1–D4 y política D8 antes de fase 1; D5 en 2A; controles D3/D4 y D7 en 2B; D6/D7 en 3; etiquetas D8 en 4B. No quedan pendientes de aprobación estas recomendaciones. Las versiones concretas de dependencias se verificarán y fijarán en fase 0; no se presume compatibilidad validada.

## Comandos previstos en el plan original (registro histórico)

El siguiente bloque conserva el plan previo a implementación. Para instalar y restaurar usar los comandos finales verificados de [desarrollo local](10-desarrollo-local.md); la instalación inicial de Foundry se ejecutó dentro de `contracts`, no con `--root` desde la raíz.

```sh
git init
npm install
forge install --root contracts
npm ci
forge fmt --root contracts --check
forge build --root contracts
forge test --root contracts
npm run typecheck --workspace apps/web
npm run build --workspace apps/web
```

Anvil en terminal dedicada:

```sh
anvil --host 127.0.0.1 --port 8545 --chain-id 31337
```

En otra terminal, verificar chainId 31337 y respuesta del RPC; levantar web:

```sh
cast chain-id --rpc-url http://127.0.0.1:8545
cast block-number --rpc-url http://127.0.0.1:8545
npm run dev --workspace apps/web -- --host 127.0.0.1
```

No hay tests de negocio en fase 0. Inventario de herramientas observado en prompt 02: ADR-014. No instalar ni iniciar procesos como parte del registro de aprobación.

## Extensión A — Plan propuesto para prompts 11–13

Fecha: 2026-11-01. El usuario invocó el prompt 11 y luego aprobó
explícitamente V1–V8, incluido este plan. La fase A documental queda cerrada;
12/13 requieren invocaciones separadas. El cierre del MVP anterior permanece
vigente. Registro de aprobación en
[decisiones](06-decisiones.md#especificación-del-prompt-11--aprobada).

| Etapa | Plan definitivo propuesto de archivos | Verificación / puerta de salida |
| --- | --- | --- |
| A / 11 | Secciones de extensión en `docs/01-producto.md` a `docs/08-modelo-amenazas.md` | Coherencia, enlaces locales, ejemplos y trazabilidad V1–V8 / VOT-01–12; aprobación explícita recibida el 2026-11-01. No tests de código. |
| B / 12 | Nuevos `contracts/src/ClubVoting.sol`, `contracts/src/interfaces/IClubVoting.sol`; ampliar `ClubRegistry.sol` con revisiones/checkpoints y `ClubGovernance.sol` con dos acciones tipadas. No modificar contabilidad de Treasury/Projects. | Requiere aprobación de la especificación y posterior invocación del 12. Formato/build, suite Foundry completa, invariantes con modelo histórico independiente y tamaño/gas de módulos. |
| B / 12, pruebas | Nuevos `contracts/test/ClubVoting.t.sol`, `ClubVoting.invariant.t.sol`; ampliar `ClubRegistry.t.sol`, `ClubGovernance.t.sol` y handler Governance si lo requiere el modelo de snapshots | Casos VOT-01–12 de contrato; intercalar apertura/altas/bajas en el mismo bloque, límites exactos y regresiones MVP. No presentar pruebas futuras como ejecutadas. |
| B / 12, integración local | Ampliar `scripts/local/{common,deploy,export,verify-guards}.mjs`; crear `scripts/local/voting-demo.mjs`; adaptar `seed.mjs` solo para compatibilidad del artefacto nuevo. Actualizar `deployments/README.md`, `package.json`, `docs/03-contratos.md`, `docs/06-decisiones.md`, `docs/10-desarrollo-local.md` | Nuevo esquema versionado de exportación con Voting; desplegar/enlazar por umbral y verificar código/instancia. Escenario base y exportación regresados. Si cambia lo consumido por web: typecheck/build y checks afectados. |
| C / 13 | Nuevo `apps/web/src/features/voting/Voting.tsx`; ampliar `App.tsx`, `styles.css`, `lib/{chain,transactions}.ts`, tests `apps/web/tests/voting.spec.ts` y runner `scripts/local/test-dashboard.mjs`; adaptar demo/exportación | Requiere 12 verificado e invocación del 13; lectura pública, wallet, votos reales, quórum, metadatos y cuenta/red. `npm run check`, `npm run web:test` e inspección visual. |
| C / 13, documentación | `README.md`, `docs/05-criterios-aceptacion.md`, `docs/08-modelo-amenazas.md`, `docs/09-evaluacion.md`, `docs/10-desarrollo-local.md`, `docs/06-decisiones.md`; evidencia nueva en `docs/evidencia/votacion/` | Matriz nueva con comandos/resultados reales, separada de fase 5. No reescribir hashes o conclusiones históricas. |

Despliegue propuesto: Anvil propio limpio, loopback y chainId 31337; reconstruir
Governance/Registry con historia desde fundadores, mock, Treasury, Projects y
Voting. Enlazar Voting mediante aprobaciones explícitas del consejo, desplegador
separado y sin facultades. No hay actualización en caliente ni migración de
saldos/historia. Usar salida temporal aislada para pruebas y restaurar JSON
previos al salir como hace el runner existente; nunca regenerar evidencia de
fase 5. Los artefactos de una nueva demo se publican localmente solo tras
validar bloque/hash/código y completar el escenario. No resetear RPC ajeno.

La demo de diez pasos mantiene reglas y expectativas de negocio, aunque cambien
hashes, gas, bloques o eventos por el enlace nuevo. Diferenciar conteos nuevos
de los 99 recibos/119 eventos históricos. El esquema anterior permite mostrar
el MVP sin Voting; la UI futura debe indicar módulo no disponible y continuar
con sus cinco contratos, sin inventar consultas ni reutilizar ABI de otra red.

Demo adicional propuesta: partir de los seis socios de la demo, abrir consulta
mediante dos consejeros, leer sin wallet, votar sí/no/abstención desde socio,
consejero y tesorero; intentar externo/alta posterior/doble voto; dar de baja y
reingresar un elegible sin doble peso; avanzar solo el Anvil aislado al cierre,
ver resultado y constatar que no cambian permisos/fondos. Cubrir ejemplos de
empate, abstenciones y falta de quórum en tests independientes. El cooldown y
los plazos se ejercitan con reloj del bloque, sin reducir constantes para demo.

Los prompts 14–16 siguen siendo otra propuesta; no se ejecutan por completar
esta fase. Si el 14 modifica IDs/metadatos antes de implementar el 12, registrar
la revisión y aprobación correspondiente, evitando dos fuentes contradictorias.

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

## Plan D/14

Fecha: 2026-11-01. Prompt 14 ejecutado como especificación documental conforme
a P1–P7 aprobadas, sobre B/12 y C/13 existentes/verificados según sus cierres.
No se volvieron a ejecutar sus tests ni se implementa 15/16. Las instrucciones
anteriores de pendientes describen su momento histórico. Este es el plan de
archivos concreto para las próximas invocaciones; no crea archivos futuros hoy.

| Fase | Archivos definitivos previstos | Verificación y salida |
| --- | --- | --- |
| D / 14, actual | `docs/01-producto.md`–`docs/08-modelo-amenazas.md`, `README.md`, `prompts/README.md` | Coherencia P1–P7, esquemas, permisos, estados, ejemplos, criterios PR-01–16 y enlaces/anclas; huellas de código/artefactos/evidencia intactas. Sin tests de código |
| E / 15, contenido | Nuevos `deployments/content/proposals/{README.md,template-v1.json,calendar-v1.json,equipment-v1.json}`; copias publicadas de demo bajo ID/versión; ampliar `deployments/README.md` | Plantilla marcada borrador; ejemplos genéricos sin gasto y con mock, bytes/URI/hash exactos, historial v1/v2 sin sustituir contenido votado |
| E / 15, UI | Nuevos `apps/web/src/features/voting/proposal.ts`, `Proposal.tsx`; ampliar `metadata.ts`, `Voting.tsx`, `lib/chain.ts` si necesita lecturas presupuestarias históricas y `styles.css` | Discriminación A–C/ficha v1, validación estricta, unidades enteras, asociación real por hash/instancia, comparación presupuestaria, lectura pública y degradación explícita |
| E / 15, demo/tests | Nuevo `apps/web/tests/proposals.spec.ts`; ampliar `scripts/local/{serve-content,test-dashboard}.mjs` y `apps/web/tests/helpers.ts`; integrar en `Voting.tsx` verificación antes de proponer | PR-01–06/14–15: fixtures por bytes, negativos adversariales, dos versiones y consultas reales en Anvil propio, multicuenta y regresión de votos. Servidor solo allowlist de copias públicas, sin backend de escritura |
| E / 15, documentación | `docs/03-contratos.md`, `docs/05-criterios-aceptacion.md`, `docs/06-decisiones.md`, `docs/10-desarrollo-local.md`, README y evaluación separada en `docs/09-evaluacion.md`; evidencia nueva `docs/evidencia/propuestas/fichas/` | Typecheck/build y pruebas de navegador pertinentes; `npm run web:test` para regresión de apertura/cuenta/voto. Sin cambios Solidity ni redespliegue exigido por ficha |
| F / 16, contrato | Ampliar `contracts/src/ClubGovernance.sol`, `contracts/src/interfaces/IClubVoting.sol` con tipos/vistas necesarias de consulta, conservando ABI de Voting | Acción 18 y payload, registro inmutable dentro de Governance; sin nuevo módulo ni permisos de custodias. Comprobar tamaño antes de publicar artefactos |
| F / 16, tests contrato | Nuevos `contracts/test/ClubCouncilResponses.t.sol`, `ClubCouncilResponses.invariant.t.sol`; ampliar `ClubGovernance.t.sol` y su handler si exige catálogo | PR-07–13/16: umbral 2/3 y 3/3, cierre, revisión, replay/domino/versionado, predecesor concurrente, rollback y modelo independiente de historial/autoridad/fondos |
| F / 16, exportación/demo | Ampliar `scripts/local/{common,deploy,export,verify-guards,test-dashboard}.mjs`; nuevos `scripts/local/{responses-demo,test-responses}.mjs`; ampliar `package.json`, `deployments/README.md`; nuevos `deployments/content/responses/{README.md,template-v1.json}` y copias por ID | Anvil propio nuevo, despliegue completo, manifiesto 3 validado antes de usar; casos aceptación/equipamiento, apartamiento y silencio/diferimiento. Guardas de capacidad/ABI/código/instancia y conservación de artefactos anteriores |
| F / 16, UI | Nuevos `apps/web/src/features/voting/response.ts`, `Responses.tsx`, `operationReferences.ts`; ampliar `Voting.tsx`, `lib/chain.ts`, `features/membership/Membership.tsx`, `features/activity/Activity.tsx` y estilos; reutilizar `lib/transactions.ts` | Respuesta institucional vs opinión/contenido, estados separados, plazo por bloque, historial, referencias contrastadas y estado de operaciones al snapshot |
| F / 16, navegador/cierre | Nuevo `apps/web/tests/responses.spec.ts`; ampliar helpers/runner/config según casos; documentación 01–10 y README/índice de prompts; evidencia `docs/evidencia/propuestas/respuestas/` | `npm run check`, `npm run web:test`, Foundry negativos/invariantes, guards, tamaños/gas del nuevo registro e inspección visual. Reportar solo resultados ejecutados, con matriz nueva |

Orden dentro de E/15: esquema/fixtures → lector y apertura integrada → demo y
regresión → cierre. Dentro de F/16: registro tipado y tests → despliegue aislado
y exportación → lector/escritura UI → referencias y demo/evaluación. Ejecutar
y verificar cada etapa antes de la siguiente; si falla una regla, corregir
antes del cierre. No usar backend, firmas off-chain o registro de fichas on-chain.

Prerrequisitos de E: invocación explícita del 15 y especificaciones V1–V8/P1–P7
con D/14 desarrollada; comprobar que la base no haya cambiado desde B/C. F:
invocación explícita del 16 y E implementada/verificada. No hace falta volver
a solicitar aprobación de P1–P7. Una desviación de esas reglas o división del
registro en otro módulo debe proponerse antes de implementar la parte afectada.

Compatibilidad: E conserva A–C y manifiestos 1/2. F incorpora 3 sin reinterpretar
los anteriores; demo base mantiene sus reglas, no sus hashes/gas/conteos exactos.
Redespliegue completo en Anvil propio limpio; sin migración, reset ajeno ni
reemplazo de evidencia histórica. Los runners conservan y restauran artefactos
de raíz; salidas/evidencia nuevas por fase, publicadas solo después de validar.
Pruebas de reloj solo en Anvil aislado; no reducir siete/treinta días o cooldown
para facilitar demo. El siguiente recomendado es 15 por separado; 16 no se inicia.

## Cierre E/15

Fichas de la fase E implementadas sobre B/C sin cambiar contratos. El lector se
llama `ProposalSheet.tsx` para evitar conflicto con `proposal.ts` en resolución
de TypeScript local. Se añade `prepare-proposals.mjs` y comando `demo:proposals`
para generar copias con contexto real, además del plan de D/14.
[Verificación](10-desarrollo-local.md#cierre-e15--fichas-estructuradas).
F/16 conserva su alcance y requiere invocación separada.

## Cierre F/16

Implementado el plan F de D/14 dentro de Governance y módulos de voting web.
Se concreta lectura ABI existente mediante `IResponseVoting` y manifiesto 3.
Nuevos runners `responses-demo.mjs`/`test-responses.mjs`, tests de contrato y
navegador y copias públicas. Regresiones se guardan en evidencia F sin reemplazar
B/C/E. [Verificación](10-desarrollo-local.md#cierre-f16--respuesta-y-trazabilidad).
La serie 11–16 termina aquí; no hay siguiente prompt aprobado en esta serie.
Entrega real, hitos y nuevas facultades requieren propuesta separada.

## Entrega UI-A/17

Se concreta la fase de rutas de ADR-015 en `app/{AppProvider,AppLayout,router}.tsx`
y `pages/RoutePage.tsx`, con `App.tsx` como raíz de composición. Membership se
reutiliza para Socios/Consejo; pruebas existentes navegan a su tarea y se añade
`navigation.spec.ts`. El runner guarda evidencia separada y permite puerto HTTPS
propio mediante `DAFC_CONTENT_PORT`, conservando 19443 para demo manual.
[Mapa, verificación y límites](10-desarrollo-local.md#cierre-ui-a17--rutas-y-navegación).
UI-B/18 sigue como próxima fase por invocación separada; no se implementa el
tablero completo ni los detalles/optimizaciones de fases posteriores.

## Entrega UI-B/18

Inicio se concreta en `pages/HomePage.tsx`, composición financiera en
`components/summary/FundsSummary.tsx`, conexión en
`components/wallet/ConnectionStatus.tsx`, reglas en `lib/capabilities.ts` y
directorio en `features/membership/MemberDirectory.tsx`. Se integran en el
provider/layout y módulos existentes; pruebas nuevas en `tests/home.spec.ts`.
[Verificaciones y alcance](10-desarrollo-local.md#cierre-ui-b18--inicio-y-capacidades).
UI-C/19 requiere invocación separada; no se inicia al cerrar esta entrega.

## Entrega UI-C/19

Se concreta el flujo compartido en `components/forms/TokenFlow.tsx` y el pago
en `features/treasury/PaymentFlow.tsx`; se integran en Treasury/Projects.
`AppProvider` conserva tareas en memoria e invalida revisiones; AppLayout y
`lib/transactions.ts` muestran tarea, cuenta original, fases y errores con hash
real cuando existe. `lib/amounts.ts` mantiene precisión BigInt y admite el caso
entero de tokens sin decimales. Sin dependencias nuevas ni cambios Solidity.

Nuevas pruebas `tests/flows.spec.ts`; adaptación de dashboard/helpers/navigation
y runner con `--flows-only`, evidencia separada en fase-19. Se conservan
aserciones económicas y se exige recibo distinto de la transacción anterior.
[Verificación y archivos](10-desarrollo-local.md#cierre-ui-c19--flujos-operativos).
UI-D/20 requiere invocación separada; no se inicia al cerrar esta fase.

## Entrega UI-D/20

Se concretan listas y detalles en los módulos existentes de membresía, campañas
y consultas, con `components/lists/ListControls.tsx`, vista previa local en
`components/forms/JsonCopyPreview.tsx` y rutas por ID. Se comparten capacidades,
formularios tipados, validadores e inspectores de referencias. Nuevos casos en
`tests/details.spec.ts`; regresiones adaptadas al detalle y revisión del voto.
Evidencia separada en fase-20. [Resultados y límites](10-desarrollo-local.md#cierre-ui-d20--listas-y-detalles).
UI-E/21 requiere su propia invocación; no se inicia automáticamente.

## Entrega UI-E/21

Actividad se concreta en `features/activity/{Activity.tsx,describeEvent.ts}` con
traducción, filtros/búsqueda/página en URL, entidades verificadas y evidencia
exacta. Nuevo `components/forms/TaskPanel.tsx`, ajustes de foco en layout/voto,
errores en `lib/ui.tsx`, conexión sin anuncios periódicos de timestamps y
estilos de contraste/jerarquía/tablas móviles. Inicio reutiliza traducciones.
Pruebas nuevas `activity.spec.ts`, adaptación de dashboard/details y runner
con evidencia exclusiva de fase-21 y diagnóstico `--activity-only`.
[Verificación y límites](10-desarrollo-local.md#cierre-ui-e21--actividad-y-accesibilidad).
UI-F/22 requiere invocación separada; no se inicia automáticamente.

## Entrega UI-F/22

Se concreta el cierre de ADR-015 en `lib/snapshotStore.ts`, `lib/chain.ts`,
`app/AppProvider.tsx` y `components/wallet/ConnectionStatus.tsx`. Pruebas de
lecturas en `tests/reads.spec.ts`, regresión de recuperación en `home.spec.ts`
y runner `scripts/local/test-dashboard.mjs` con `--reads-only`. Evidencia nueva
en `docs/evidencia/ui/fase-22/`. Sin nuevas dependencias ni cambios Solidity,
ABI, manifiestos o autoridad. [Resultados y límites](10-desarrollo-local.md#cierre-ui-f22--lecturas-y-verificación).

La serie 17–22 termina aquí. No hay siguiente prompt de implementación en esta
serie. Las ampliaciones del backlog requieren especificación e invocación
separadas; no se inicia editor persistente, hitos ni publicación.

## Implementación autorizada: cuotas mensuales — 2026-11-03

1. Documentar reglas en docs/01–07 y criterios en 05. Plan previo a código.
2. Contratos: CalendarMonth.sol, ClubRegistry.sol, ClubGovernance.sol,
   ClubTreasury.sol, ClubVoting.sol; tests de cuotas, límites temporales,
   snapshots, conservación, negativos e invariantes. Ejecutar Foundry antes de UI.
3. Integración: scripts/local/{deploy,seed,export,common,voting-demo}.mjs,
   manifiesto 4 y huellas; apps/web/src/lib/{chain,capabilities,transactions}.ts,
   features/membership, actividad y tests. Ejecutar check y navegador en Anvil
   aislado; documentar resultados reales. Preservar cambios previos del usuario.

### Cierre de cuotas mensuales

Fases documentales, contratos e interfaz completadas. 102 tests Foundry y 50
casos distintos de navegador correctos por grupos, más demo de votación y
build. [Evaluación](09-evaluacion.md#evaluación-de-cuotas-mensuales--2026-11-03)
y [evidencia](evidencia/cuotas/README.md). Requiere nuevo despliegue local; la
instancia anterior se conserva. Sin nuevas fases automáticas ni mainnet.

## Extensión de carnets NFT — plan autorizado 2026-11-10

Implementación incremental solicitada en esta sesión:
1. Inspección de `94048f7`, documentación y medición base.
2. `ClubMembership.sol`, `IClubMembership.sol`, `IERC5192.sol` y tests.
3. Integración atómica en Registry, tests de pago/receptor/reentrada.
4. `ClubEligibility.sol`, `IClubEligibility.sol` y tests históricos/fuzz.
5. Voting y Binding: voto por memberId, APIs por wallet, regresión electoral.
6. Scripts deploy/seed/export/common, esquema 6, ABIs y huellas versionadas.
7. Socios/Inicio/Actividad y lectura común de carnet; tests de navegador.
8. Regresión completa, límites runtime/initcode y documentación de cierre.

Las fases son secuenciales y se verifican antes de dar por cerrada la extensión.

## Rendimiento y despliegue Sepolia/Vercel — 2026-12-01

Plan aprobado por el usuario; decisiones en [06](06-decisiones.md#indexador-no-autoritativo-y-lecturas-agrupadas--2026-12-01).

1. Fase 0 — Sepolia como única red: `deployments/sepolia.json`, RPC con fallback, Anvil solo para e2e, `vercel.json`.
2. Fase 1 — Publicación IPFS serverless con nonces en Upstash; mismo handler en Vite local.
3. Fase 2 — Multicall3, validación por sesión, historial y timestamps persistidos, `getLogs` en paralelo.
4. Fase 3 — Subgraph (`indexer/`), proxy `/api/graphql`, siembra de historial con verificación y fallback, sondeo por indexador.

Estado al 2026-12-02:

- [x] Fases 0–3 implementadas (commit `4485501`).
- [x] Subgraph `dafc-sepolia` v0.0.1 desplegado en Subgraph Studio y sincronizado;
  110/110 logs idénticos a la RPC. Consulta (desarrollo, con límite de tasa):
  `https://api.studio.thegraph.com/query/1765124/dafc-sepolia/v0.0.1`.
- [x] `apps/web/.env.local` local con RPC e indexador habilitado (no versionado).
- [x] Vercel (2026-12-03): proyecto `dafc1/dafc` creado por CLI (Root Directory
  `apps/web`, archivos fuera de la raíz incluidos, Node 22.x); variables públicas
  `VITE_DAFC_RPC_URLS`, `VITE_DAFC_INDEXER_URL`, `SUBGRAPH_URL` cargadas; deploy
  de producción en https://dafc-sib.vercel.app con lectura y badge «indexador»
  verificados. Se corrigió `installCommand` (`--workspace @dafc/web`) y se agregó
  `.vercelignore` (sin `.env*` ni carpetas ajenas al build).
- [x] Runtime `nodejs22.x` de las funciones aceptado por Vercel.
- [x] Vercel (2026-12-03): `PINATA_JWT` y Upstash Redis (`KV_REST_API_*`) cargados,
  redeploy. Sonda con clave descartable: origen ajeno → 403; firma válida de
  no consejero → 403 «Se requiere un consejero habilitado» (pasa por Upstash y
  validación on-chain); `/api/graphql` → 200.
- [x] Dominio `dafc-sib.vercel.app` (2026-12-03); `dafc-flax.vercel.app` redirige con
  308 y `DAFC_ALLOWED_ORIGINS` apunta al nuevo origen.
- [ ] MetaMask (Blockaid) marca el dominio nuevo como posible phishing al conectar:
  reportar falso positivo y, si persiste, evaluar un dominio propio.
- [ ] Prueba de publicación IPFS con wallet consejera en
  https://dafc-sib.vercel.app (201 con CID) y réplica de la misma firma → 409.
- [ ] Vercel: conectar GitHub (agregar Login Connection de GitHub a la cuenta y
  acceso de la app al repo) para deploys automáticos por push; hoy se despliega
  con `vercel deploy --prod` desde la raíz del repo.
- [ ] Ejecutar `npm run web:test` (e2e en Anvil) en una máquina con Foundry.
- [ ] Producción: publicar el subgraph en The Graph Network, crear API key y
  usar la URL del gateway en `SUBGRAPH_URL` + `GRAPH_API_KEY`.
- [x] Lecturas en rondas paralelas (fase A de rendimiento, 2026-12-02): carga
  9,3 s → 2,9 s en frío; ver [06](06-decisiones.md#lecturas-en-rondas-paralelas--2026-12-02).
  Falta correr la suite e2e en Anvil.
- [x] Rendimiento fase B (validación persistida, 2026-12-02): recarga 3,2 s →
  1,8 s; ver [06](06-decisiones.md#validación-del-despliegue-persistida--2026-12-02).
- [ ] Rendimiento fase C (snapshot en caché mientras se verifica): requiere
  aprobación y ADR.
- [ ] Al cambiar contratos: `npm run sepolia:manifest`, `npm run indexer:deploy --
  --version-label v0.0.N` y actualizar `SUBGRAPH_URL`.

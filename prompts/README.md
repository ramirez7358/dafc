# Secuencia de prompts para DAFC

**Estado vigente — 2026-11-02:** rediseño UI aprobado en
[ADR-015](../docs/06-decisiones.md#adr-015--rediseño-ui-por-tareas-y-capacidades).
Prompts 17–22 ejecutados y verificados; serie UI cerrada.
No hay siguiente prompt de implementación en esta serie.
Las referencias anteriores a «no hay siguiente prompt aprobado» describen el
cierre histórico de cada serie, no el estado de esta nueva secuencia.

Estos prompts conservan la secuencia de trabajo; escribirlos no ejecuta ni aprueba las fases. El diagnóstico inicial y la estructura organizativa ya se trabajaron. El plan y las recomendaciones D1–D8 del prompt 02 fueron aprobados el 2026-10-30 (docs/06-decisiones.md). Las fases 0–5 están completadas y evaluadas; el prompt 10 cierra la secuencia aprobada. Evidencia final en [evaluación](../docs/09-evaluacion.md).

## Uso

1. Ejecutar un prompt por vez, copiando su contenido o pidiendo explícitamente a Codex que ejecute el archivo indicado.
2. Resolver y aprobar las decisiones necesarias mediante el prompt 02. Registrar las aprobaciones en los documentos; un estado «propuesto» no equivale a aprobación.
3. Invocar cada prompt de implementación cuando la fase anterior esté verificada. Esa invocación autoriza únicamente la fase indicada, dentro de las decisiones aprobadas.
4. Revisar el resultado y las pruebas antes de invocar la siguiente fase. No continuar automáticamente ni crear/publicar PRs remotos.

Los nombres de archivos y carpetas de los prompts integran el plan aprobado el 2026-10-30, detallado en docs/04-roadmap.md. Adaptarlos al repositorio si existe una estructura aprobada posterior, sin duplicar módulos ni descartar cambios del usuario. Las pruebas se ejecutan al implementar; esta colección no es evidencia de tests pasados.

## Orden y entregables

| Prompt | Fase del roadmap | Resultado esperado |
| --- | --- | --- |
| [01 — Diagnóstico inicial](01-inicio-codex.md) | Preparación | Lectura y propuesta inicial; ya realizado, conservar como referencia. |
| [02 — Decisiones y plan](02-decisiones-y-plan.md) | Preparación | Resolver ambigüedades y aprobar plan antes de código. |
| [03 — Base](03-fase-0-base.md) | 0 | Foundry, Vite, dependencias y verificaciones locales. |
| [04 — Membresía y gobernanza](04-fase-1-membresia-gobernanza.md) | 1 | Consejo, umbral y control de membresía. |
| [05 — Tesorería y presupuestos](05-fase-2a-tesoreria-presupuestos.md) | 2A | Custodia mock y reservas sin doble conteo. |
| [06 — Delegaciones y pagos](06-fase-2b-delegaciones-pagos.md) | 2B | Gastos acotados, revocación y emergencia. |
| [07 — Campañas](07-fase-3-campanas.md) | 3 | Fondos restringidos, desembolsos y reembolsos. |
| [08 — Demo local](08-fase-4a-demo-local.md) | 4A | Despliegue reproducible y escenario completo en Anvil. |
| [09 — Dashboard](09-fase-4b-dashboard.md) | 4B | Interfaz conectada a contratos y pruebas end-to-end. |
| [10 — Evaluación](10-fase-5-evaluacion.md) | 5 | Evidencia académica y matriz de aceptación. |

Las subdivisiones 2A/2B y 4A/4B reducen el tamaño de cada entrega sin ampliar el alcance del roadmap. Las invariantes comienzan junto con los contratos; la evaluación final reúne y amplía la evidencia.

## Cierre de la secuencia

El prompt 10 fue ejecutado. No hay otro prompt de implementación aprobado.
Siguiente actividad recomendada: presentar la demo con el
[guion de fase 5](../docs/10-desarrollo-local.md#guion-de-presentación--fase-5).
El backlog del roadmap requiere una nueva propuesta de alcance.

## Extensión propuesta — Votación de socios

Especificación del prompt 11 completada y V1–V8 aprobadas explícitamente
por el usuario el 2026-11-01: modalidad consultiva, padrón histórico y plan de
archivos/fases. Registro en [decisiones](../docs/06-decisiones.md#especificación-del-prompt-11--aprobada).
B/12 ya implementó y verificó contratos/exportación; dashboard y evaluación de
interfaz pendientes del 13. Las restricciones
anteriores sobre votación describen el MVP original.

| Prompt | Etapa | Resultado esperado |
| --- | --- | --- |
| [11 — Especificación](11-votacion-especificacion.md) | A, documental | Reglas de participación, padrón, cómputo, permisos y plan con estado de aprobación explícito. |
| [12 — Contrato](12-votacion-contrato.md) | B | ClubVoting, snapshots verificables, tests y exportación local; requiere especificación aprobada. |
| [13 — Dashboard](13-votacion-dashboard.md) | C | Votación multicuenta, resultados consultivos y demo/evaluación de la extensión. |

Ejecutar una etapa por vez. Siguiente paso: pedir «Ejecutá el prompt 13».
Los prompts 12 y 13 no están autorizados por la mera creación de estos archivos.

## Extensión propuesta — Propuestas y respuesta del consejo

Preparada el 2026-11-01 a pedido del usuario. Agrega los dos temas priorizados:
fichas estructuradas y respuesta justificada del consejo. Crear estos prompts
no ejecuta las fases ni aprueba sus decisiones de implementación.

| Prompt | Etapa | Resultado esperado |
| --- | --- | --- |
| [14 — Especificación conjunta](14-propuestas-respuestas-especificacion.md) | D, documental | Esquemas, integridad, autoridad de respuesta, plazos y vínculo con consultas/operaciones. |
| [15 — Propuestas estructuradas](15-propuestas-estructuradas.md) | E | Fichas versionadas, contenido congelado y vínculo verificable con consultas. |
| [16 — Respuesta y trazabilidad](16-respuesta-consejo-trazabilidad.md) | F | Respuesta del consejo, justificación, historial y referencias a operaciones reales. |

El prompt 14 puede trabajarse junto al 11 antes del código de 12/13, para
coordinar IDs y metadatos. La numeración no obliga a implementar Voting antes
de especificar las fichas. Los prompts 15/16 requieren las especificaciones
aprobadas y los componentes de votación necesarios implementados/verificados.
No duplicar decisiones ya resueltas ni ejecutar fases dependientes automáticamente.
Seguimiento de entrega real y financiación por hitos quedan fuera de esta serie.


### Actualización — Recomendaciones del 14 aprobadas

El 2026-11-01 el usuario aprobó los siete puntos P1–P7 de la revisión de
pendientes; [registro y alcance](../docs/06-decisiones.md#aprobación-de-recomendaciones-del-prompt-14--p1p7).
V1–V8 del 11 conservan su aprobación. P1–P7 ya no requieren nueva aprobación;
el 14 debe desarrollar la especificación integral conforme a esas reglas.
Esto no declara completado el 14 ni inicia 13, 15 o 16. El siguiente paso de
implementación de votación sigue siendo el 13, con invocación separada.

## Cierre del prompt 13

Dashboard y metadatos implementados sobre B/12 por invocación explícita.
[Demo, verificaciones y límites](../docs/10-desarrollo-local.md#cierre-c13--dashboard-de-consultas).
Las indicaciones anteriores de «siguiente: 13» conservan su estado histórico.
Siguiente recomendado: completar el prompt 14 con P1–P7 ya aprobadas, mediante
invocación separada; no ejecutar 15/16 antes de su especificación verificada.

## Cierre del prompt 14

Ejecutado por invocación explícita el 2026-11-01, únicamente como especificación
documental dentro de P1–P7 aprobadas. Las indicaciones anteriores de pendientes
conservan su estado histórico. No se implementan fichas/respuestas ni se inician
automáticamente otras fases.

[Esquemas y transiciones](../docs/03-contratos.md#especificación-d14),
[plan definitivo de archivos](../docs/04-roadmap.md#plan-d14),
[matriz PR-01–16](../docs/05-criterios-aceptacion.md#aceptación-d14) y
[registro de ejecución/verificación](../docs/06-decisiones.md#ejecución-del-prompt-14--d14).
Sin decisiones P1–P7 pendientes ni nueva aprobación requerida para esas reglas.
Siguiente recomendado: invocar **15** por separado, con base B/C verificada;
16 requiere 15 implementado/verificado y su propia invocación. No se modifican
los prompts históricos 11–13 ni se reabre V1–V8.

## Cierre del prompt 15

Fichas E/15 implementadas por invocación explícita, conforme a D/14 y P1–P7.
[Copias/plantillas](../deployments/content/proposals/README.md),
[verificación y límites](../docs/10-desarrollo-local.md#cierre-e15--fichas-estructuradas).
Las indicaciones anteriores sobre 15 pendiente conservan su estado histórico.
Sin cambios Solidity ni nueva autoridad; contratos Voting y manifiestos 1/2
se conservan. Siguiente recomendado: **16**, con invocación separada; no se
ejecuta automáticamente ni se implementan respuestas al cerrar esta fase.

## Cierre del prompt 16

F/16 ejecutado por invocación explícita dentro de D/14 y P1–P7. Registro
institucional en Governance, justificación/historial/plazos y referencias
verificadas a operaciones independientes. Manifiesto 3 y redespliegue completo
Anvil; compatibilidad 1/2. [Demo, verificaciones y límites](../docs/10-desarrollo-local.md#cierre-f16--respuesta-y-trazabilidad).
Las indicaciones anteriores sobre 16 pendiente conservan su estado histórico.
La serie termina aquí. No hay siguiente prompt aprobado en 11–16; seguimiento
de entrega, hitos y nuevas facultades requieren propuesta separada.

## Rediseño UI aprobado — serie 17–22

El 2026-11-02 el usuario aprobó el análisis de UI y pidió registrar las decisiones
y preparar los prompts. [ADR-015](../docs/06-decisiones.md#adr-015--rediseño-ui-por-tareas-y-capacidades)
reúne UI-01–17, alcance, plan de archivos, fases y verificación. No se requiere
aprobar de nuevo estas mejoras. Esta entrega es documental: no ejecuta fases
ni modifica contratos o frontend.

| Prompt | Fase | Resultado esperado |
| --- | --- | --- |
| [17 — Rutas y navegación](17-ui-rutas-navegacion.md) | UI-A | Una aplicación con pantallas independientes, layout compartido y navegación accesible. |
| [18 — Inicio y capacidades](18-ui-inicio-capacidades.md) | UI-B | Tablero público/personal, contabilidad comprensible y acciones según permisos reales. |
| [19 — Flujos operativos](19-ui-flujos-operativos.md) | UI-C | Depósito/aporte guiados, revisión de pagos y estados de transacción contextuales. |
| [20 — Listas y detalles](20-ui-listas-detalles.md) | UI-D | Consejo, campañas y consultas enlazables, con estados, filtros y evidencia separados. |
| [21 — Actividad y accesibilidad](21-ui-actividad-accesibilidad.md) | UI-E | Movimientos comprensibles, sistema visual coherente, teclado, contraste y móvil. |
| [22 — Lecturas y verificación](22-ui-lecturas-verificacion.md) | UI-F | Lectura incremental coherente, recuperación segura y evaluación integral UI-01–17. |

Ejecutar en ese orden, una fase por invocación, después de verificar la anterior.
Cada prompt contiene plan de archivos, restricciones, pruebas y criterios de
salida. Conservar manifiestos 1/2/3, metadatos anteriores, guardas multicuenta y
evidencia histórica; nuevas pruebas/capturas bajo `docs/evidencia/ui/fase-N/`.

No incluye cambios contractuales, backend/indexador, dinero real, elecciones,
hitos ni nuevas facultades. El editor de fichas dentro de la app sigue como
dirección futura a especificar aparte; esta serie mejora el recorrido JSON
existente. No crear publicación o persistencia nueva bajo ese nombre.

Siguiente paso: pedir «Ejecutá el prompt 17». Al cerrar el 22, reportar resultados
y pendientes, sin iniciar ampliaciones automáticamente.

## Cierre del prompt 17

UI-A implementada por invocación explícita: siete pantallas independientes,
proveedor único, navegación escritorio/móvil, foco/título y destinos por ID
explícitamente reservados hasta 20. Router History API sin dependencias nuevas.
[Mapa, fallback, pruebas y límites](../docs/10-desarrollo-local.md#cierre-ui-a17--rutas-y-navegación).
Typecheck/build correctos, 24 tests de navegador correctos y dos de navegación
repetidos tras ajuste visual. Evidencia separada en `docs/evidencia/ui/fase-17/`.
Las indicaciones anteriores sobre 17 pendiente son históricas.
Siguiente recomendado: **18**, por invocación separada; no iniciado.

## Cierre del prompt 18

UI-B implementada por invocación explícita: tablero público/personal,
capacidades desde snapshot, contabilidad A=F+R y conciliación separada,
formularios bajo demanda, directorio compacto y conexión RPC/cuenta/red.
Se conservan voto histórico, ejecución pública y reembolso durante pausa.
[Pruebas y evidencia](../docs/10-desarrollo-local.md#cierre-ui-b18--inicio-y-capacidades).
Las indicaciones anteriores de 18 pendiente son históricas.
Siguiente recomendado: **19**, por invocación separada; no iniciado.

## Cierre del prompt 19

UI-C implementada por invocación explícita: importe único, allowance real,
autorización exacta condicional, depósito/aporte explícitos, revisión de pagos
y transacciones con contexto y recuperación. Revisión al bloque comprobado;
cuenta/red invalidan los pasos anteriores. Se conserva una sola vía de firma.
[Verificación y límites](../docs/10-desarrollo-local.md#cierre-ui-c19--flujos-operativos),
[evidencia nueva](../docs/evidencia/ui/fase-19/README.md).
Las indicaciones anteriores de 19 pendiente son históricas.
Siguiente recomendado: **20**, por invocación separada; no iniciado.

## Cierre del prompt 20

UI-D implementada por invocación explícita: listas filtradas/paginadas en URL,
detalles de operación/campaña/consulta, historial separado, revisión del voto y
vista previa local JSON. Parámetros, permisos y dimensiones institucionales se
conservan; sin cambios Solidity ni dependencias. Typecheck/build correctos,
34 tests Chromium y tres casos de detalle repetidos tras ajustes visuales.
[Resultados y límites](../docs/10-desarrollo-local.md#cierre-ui-d20--listas-y-detalles),
[evidencia separada](../docs/evidencia/ui/fase-20/README.md).
Las indicaciones anteriores de 20 pendiente son históricas.
Siguiente recomendado: **21**, por invocación separada; no iniciado.


## Cierre del prompt 21

UI-E implementada: actividad con descripción/actores/importes y evidencia exacta,
filtros/búsqueda/paginación en URL, paneles por teclado, foco, contraste medido,
wallet completa, errores persistentes y permisos móviles. Typecheck/build
correctos; 38 tests Chromium y cuatro casos repetidos con ajustes finales.
[Resultados y límites](../docs/10-desarrollo-local.md#cierre-ui-e21--actividad-y-accesibilidad),
[evidencia final](../docs/evidencia/ui/fase-21/README.md).
Sin cambios contractuales, dependencias ni nueva autoridad. No es certificación
WCAG ni prueba manual asistiva; las indicaciones anteriores de 21 pendiente son
históricas. Siguiente recomendado: **22**, por invocación separada; no iniciado.

## Cierre del prompt 22

UI-F implementada y verificada: lecturas incrementales por instancia, snapshot
atómico, reconstrucción ante reorganización/retroceso, recuperación marcada y
controles multicuenta. Corregidas carreras entre refresco, preflight y clics.
`check`: 88 Foundry, typecheck/build correctos; `web:test`: 48 Chromium correctos,
cero fallos/omitidos. [Cierre y límites](../docs/10-desarrollo-local.md#cierre-ui-f22--lecturas-y-verificación),
[matriz final](../docs/09-evaluacion.md#evaluación-ui-f22--cierre-de-ui-0117) y
[evidencia](../docs/evidencia/ui/fase-22/README.md).
Las indicaciones anteriores de 22 pendiente son históricas. La serie termina
aquí; accesibilidad asistiva humana permanece sin validar. No iniciar editor
persistente, hitos, publicación, nuevas facultades ni otro prompt automáticamente.

## Propuestas vinculantes

La [especificación](../docs/11-propuestas-vinculantes.md) define el flujo y los
criterios de aceptación. Invocar cada prompt por separado y verificar la fase
previa antes de continuar.

1. [23 — Contratos y despliegue local](23-propuestas-vinculantes-contratos.md)
2. [24 — Publicación IPFS verificable](24-propuestas-vinculantes-ipfs.md)
3. [25 — Interfaz y demo multicuenta](25-propuestas-vinculantes-web.md)


Los prompts 23–25 se completaron. El prompt 24 conserva la evidencia histórica
con Kubo. La publicación y lectura vigentes usan [Pinata](../docs/11-propuestas-vinculantes.md#publicación-vigente-con-pinata).
El [guion del prompt 25](../docs/10-desarrollo-local.md#cierre-25--propuestas-vinculantes-en-navegador)
distingue la prueba multicuenta simulada de las subidas reales a Pinata.

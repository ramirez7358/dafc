# Criterios de aceptación y demo

## Escenario principal
1. Desplegar contratos y token mock en Anvil con tres socios fundadores distintos: presidente, secretario y vocal; umbral de dos de tres aprobaciones.
2. Tres wallets pagan su cuota e ingresan automáticamente; el consejo delega tesorería a una, distinta de los consejeros.
3. Dos socios depositan tokens; dashboard muestra saldo y eventos.
4. Consejo asigna presupuesto a `Cancha` y `Equipamiento`.
5. Tesorero paga alquiler dentro del límite: operación exitosa.
6. Tesorero intenta exceder presupuesto o usar categoría no autorizada: revert.
7. Consejo revoca permiso; nuevo pago del delegado: revert.
8. Crear campaña para equipamiento; aportantes financian y se desembolsa según regla.
9. Crear segunda campaña fallida; vencido plazo, aportantes recuperan fondos.
10. Mostrar trazabilidad on-chain de todos los movimientos.

## Tests mínimos
- Acceso por roles y umbral de gobernanza.
- Una sola aprobación del presidente, secretario o vocal no ejecuta una decisión estructural; dos aprobaciones distintas sí, si se cumplen las demás condiciones.
- Repetir una aprobación no incrementa el conteo; el desplegador no conserva una vía privilegiada para eludir el umbral.
- Tener un cargo o ser socio no habilita pagos sin delegación explícita; el tesorero no puede ampliar su presupuesto ni sus permisos.
- Imposibilidad de sobregiro de presupuestos.
- Fondos de campaña no gastables desde tesorería general.
- Un desembolso/reembolso por saldo elegible.
- Revocación y expiración efectivas.
- Conservación de saldos y ausencia de transferencias no autorizadas.

## Métricas
Gas por depósito, asignación, delegación, pago, contribución y reembolso; cobertura de tests; número de escenarios negativos; comparación cualitativa con sistema centralizado.

## Entregables
Código, tests, scripts reproducibles, demo local, arquitectura, riesgos, resultados y límites legales/operativos.

## Cobertura adicional exigida por las decisiones aprobadas

Estos requisitos se definieron antes de la implementación. La fase 5 los
vincula con pruebas ejecutadas y resultados en la
[matriz de evaluación](09-evaluacion.md); esta enumeración por sí sola no es
evidencia de tests.

- Operaciones on-chain con parámetros inmutables, vencimiento de siete días, ejecución única e invalidación al cambiar consejo/umbral; ejecución por un tercero no altera la acción aprobada.
- Consejo siempre de tres, umbral 2 o 3, reemplazo antes de baja y enlace único de módulos sin autoridad residual.
- Rechazar delegaciones a consejeros; invalidar permanentemente permisos antes de incorporar un delegado al consejo. Reingreso no reactiva delegaciones ni propuestas de generaciones anteriores.
- Mock de 6 decimales; comprobar 0 ≤ R ≤ A ≤ B, F = A − R y E = B − A con modelo independiente, fallos de transferencias, reconocimiento de excedentes, liberación y reasignación sin crear fondos.
- Sin cupos periódicos: varios pagos dentro del límite pueden consumir el presupuesto restante completo.
- Campañas creadas por gobernanza, meta positiva, beneficiario fijo y plazo futuro; rechazo de sobreaportes y de aportes desde el vencimiento exacto. Éxito temprano habilita desembolso único por cualquier ejecutor únicamente al beneficiario fijado.
- Campaña fallida reembolsa aportes acumulados una sola vez por saldo elegible incluso tras baja del socio. Probar dos campañas simultáneas, aislamiento en ambos sentidos con Treasury y excedentes directos no contabilizados como aportes.
- Pausa/reanudación por umbral: bloquear operaciones indicadas en ADR-012, conservar revocación/reducción de reservas y reembolsos fallidos; vencimientos siguen corriendo. Sin retiro de emergencia.
- Dashboard: cargos locales genéricos sin datos personales, permisos efectivos on-chain y saldos sin doble conteo. No presentar identidad única ni entrega real de bienes como garantías del contrato.

## Extensión A — Criterios propuestos, sin evidencia de implementación

Prompt 11, 2026-11-01. Todos los criterios siguientes están **aprobados como
especificación y pendientes de implementación y pruebas**. La matriz histórica de fase 5 no los acredita.
Definiciones normativas de la propuesta en [contratos](03-contratos.md#extensión-a--especificación-propuesta-de-clubvoting);
decisiones V1–V8 en [ADR](06-decisiones.md#especificación-del-prompt-11--aprobada).

| ID | Decisión | Criterio positivo y negativo / pruebas futuras |
| --- | --- | --- |
| VOT-01 | V1, V8 | Sí/no/abstención con peso 1 para socio/consejero/tesorero; aportes, balances o cargo no agregan votos. Rechazar elección inválida, externo y doble voto. Votos/eventos públicos, sin promesa de secreto. |
| VOT-02 | V2, V7 | Solo apertura por Governance enlazada después de umbral vigente; consejero individual, socio, tesorero y deployer no abren directamente. Proponer no aprueba. Probar 2/3 y 3/3, replay, expiración, dominio y versión. |
| VOT-03 | V2, V3 | Duraciones enteras 3 y 14 aceptadas, 2/15/cero rechazadas; cooldown global 86.400 s exactos. Apertura fallida no consume cooldown/ID ni marca operación ejecutada. Dos aperturas en mismo timestamp no pasan. |
| VOT-04 | V4, V7 | Padrón y total verificables al abrir, no al proponer/aprobar. Misma altura de bloque: alta antes entra, alta después no; baja antes excluye, baja después conserva voto. Revisión futura rechazada y ausencia de checkpoint equivale a no miembro. |
| VOT-05 | V4 | Baja sin votar conserva derecho histórico; baja/reingreso antes o después de votar no duplica peso. Voto anterior no se borra; N permanece fijo. Reingreso de un inelegible no lo incorpora. Probar generaciones múltiples. |
| VOT-06 | V3, V5 | Voto en closesAt−1 válido y en closesAt rechazado; antes del cierre solo parcial, después resultado definitivo estable sin finalizar por transacción. Rechazar IDs inexistentes y cambio/repetición de voto. Sin edición/cancelación/pausa/prórroga. |
| VOT-07 | V5 | Tabla numérica completa: N par/impar, redondeo, cero votos, solo abstenciones, empate, favorable/desfavorable y sí>no sin quórum. Distinguir abstención de no emitido; no usar porcentajes redondeados para decidir. |
| VOT-08 | V6 | Título/URI/hash fijos e incluidos en operación/eventos; límites de bytes, campos vacíos/hash cero rechazados. UI comprueba bytes exactos, esquema/título y límite de descarga; muestra fallos de integridad/disponibilidad sin inventar motivación. Tratar HTML/enlaces como contenido no confiable. |
| VOT-09 | V1, V7 | Resultado favorable no autoriza gasto ni cambia reservas/delegaciones/consejo. Voting sin executor ni autoridad sobre custodias. Probar pausas independientes y reembolsos todavía disponibles conforme al MVP; ETH no aceptado por entradas ordinarias. |
| VOT-10 | V7 | Enlace único, código/referencias correctas, competidor/repetición y dirección cero rechazados. Sin privilegio residual ni inicialización capturable. Nuevo despliegue validado por bloque/hash/código; export antiguo no prueba Voting. |
| VOT-11 | V3–V7 | Invariantes independientes: total histórico, checkpoints ordenados/estables, P=S+C+A≤N, un voto por wallet/consulta, consultas aisladas, campos congelados y resultado estable tras cierre. Crecer historial sin recorrer padrón; documentar costo O(log h). |
| VOT-12 | V1, V6, V8 | Dashboard público/multicuenta con snapshot coherente, cuenta/red/instancia validadas, transacciones pendientes/rechazadas/revertidas y cuenta inelegible. Aviso «Consulta no vinculante: no autoriza gastos ni modifica permisos». Demo base conservada y nueva evidencia separada; justificación del consejo se presenta como obligación organizativa aún no exigible por contrato. |

Aceptación de A/11: especificación revisable, alternativas y recomendaciones
con estado explícito, fórmulas/ejemplos, permisos, estados, amenazas previstas,
plan y enlaces comprobados. La aprobación del documento y la ejecución del
contrato son pasos distintos; no se marca aceptación de B/C por cerrar A.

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

## Aceptación C/13 — extensión consultiva

Los criterios VOT-01–12 anteriores pasan de diseño a evaluación conjunta de
contrato B/12 e interfaz C/13 en la [matriz de la extensión](09-evaluacion.md#evaluación-c13--interfaz-consultiva).
La evidencia nueva se guarda en [dashboard](evidencia/votacion/dashboard/README.md);
no modifica cobertura, hashes ni conclusiones históricas de fase 5/B12.
Controles de metadatos A–C no equivalen a las fichas versionadas P1–P7 todavía
pendientes de especificación integral en 14 e implementación en 15/16.

## Aceptación D/14

Especificación documental terminada el 2026-11-01, dentro de P1–P7 aprobadas.
La tabla es trazabilidad de **pruebas futuras**, no evidencia ejecutada ni nueva
aceptación del código. Esquemas/reglas en [D/14](03-contratos.md#especificación-d14),
archivos de pruebas y fases en [plan](04-roadmap.md#plan-d14).

| ID | Decisiones | Criterio positivo / negativo | Prueba futura y fase |
| --- | --- | --- | --- |
| PR-01 | P1, P3 | Aceptar ficha v1 completa/sin gasto y metadatos A–C históricos; rechazar campos extra/ausentes, tipos incorrectos, claves duplicadas anidadas, UTF-8 inválido, esquema desconocido sin fallback | `proposals.spec.ts`, fixtures adversariales del validador, E/15 |
| PR-02 | P3 | Límite global 16.384 bytes inclusivo, título 120 y URI 256 bytes; probar máximo/+1 con UTF-8 multibyte, arrays y campos acotados, alternativa status-quo requerida | Validador/descarga y UI, E/15 |
| PR-03 | P1, P3 | Hash por bytes antes de parsear; cambiar espacios/salto final produce fallo. No descarga automática de enlaces/historial, sin HTML, redirect, credenciales; timeout/stream excedido/copia local conforme C/13 | `proposals.spec.ts`, regresión de `voting.spec.ts`, E/15 |
| PR-04 | P3, P5 | Importe string uint256 positivo/6 decimales y spending=null; rechazar flotante, exponente, cero, signo, precisión inventada, token/categoría/instancia incorrectos. Captura presupuestaria distinta/no disponible se etiqueta, nunca reserva fondos | `proposals.spec.ts` con RPC Anvil y fixtures, E/15 |
| PR-05 | P1, P3 | ID/versión enlazados por contenido y consulta real; preservar v1 al publicar v2, colisión ID/versión visible, eslabón ausente no se certifica; rechazar consulta inexistente/otra instancia y sustitución silenciosa | `proposals.spec.ts`, dos consultas reales respetando cooldown, E/15 |
| PR-06 | P2, P3 | Socio sugiere fuera de cadena; solo consejo propone apertura, proponer no aprueba, requiere umbral y tercero ejecuta. Lectura pública, sin formulario que finja publicación/autoría institucional | Navegador multicuenta, regresión VOT-02/12, E/15 |
| PR-07 | P1, P2 | Respuesta solo acción 18 aprobada, 1/2 no basta, repetición no suma, 2/3 y 3/3; socio/tesorero/desplegador no publican unilateralmente; comprobar dominio, nonce, todos los parámetros, expiración exacta y replay | `ClubCouncilResponses.t.sol` y UI, F/16 |
| PR-08 | P2, P4 | Rechazar propuesta/ejecución antes de closesAt, admitir en closesAt; consulta/hash/Voting erróneos y enums inválidos rechazados; URI/hash nulos o excesivos fallan; rollback conserva IDs/latest/operación | Unitarios negativos/eventos y modelo independiente, F/16 |
| PR-09 | P4, P7 | dueAt=closesAt+604800: pendiente en exacto, vencida en +1; respuesta tardía permitida y etiquetada. Sin sanciones, gastos o aceptación por silencio; UI usa reloj del bloque, no sistema | Unitarios de vistas/fixtures y navegador con Anvil propio, F/16 |
| PR-10 | P4 | Defer exige recordedAt<reviewAt≤recordedAt+2592000; probar −1/exacto/+1 y demora entre propuesta/ejecución que vuelve la fecha obsoleta. Accept/Reject reviewAt=0. Revisión vence en +1 sin sustituir respuesta diferida | Unitarios y navegador, F/16 |
| PR-11 | P2, P4 | Nuevo consejo invalida operaciones pendientes, conserva respuestas ejecutadas y fechas heredadas. Sustitución con predecesor correcto, dos competidoras: solo primera ejecuta; segunda no borra historial | Unitarios, handler independiente y UI, F/16 |
| PR-12 | P2, P6 | Ancla de consejo y justificación se verifican separadas. Motivo/conflictos siempre; apartamiento exige razón, defer con orientación también; empate/sin quórum indican no conclusión. JSON individual/commit no acredita umbral | `responses.spec.ts` y validador, F/16 |
| PR-13 | P5, P7 | operations 0/1/8 válidas, 9/duplicadas inválidas. Verificar instancia/contrato/ID/acción/payload completo; inexistente, red reiniciada, otra acción o importe/beneficiario erróneo no verifican. Estado ejecutada no se invalida retrospectivamente | `responses.spec.ts` + demo RPC, F/16 |
| PR-14 | P1–P7 | Ficha, consulta, respuesta y operaciones se muestran separadas: aceptar sin operación y aceptar con operación pendiente/expirada/invalidada/ejecutada. Datos no disponibles/hash/schema inválidos conservan campos on-chain sin inventar vínculos | Navegador público, E/15 y F/16 |
| PR-15 | P1, P3, P5 | Manifiestos 1/2 conservados; ausencia de registro explícita. 3 comprueba ABI/build/código/bloque/hash/referencias; cambio de cuenta/red invalida snapshot y escrituras requieren simulación/instancia coherente | `legacy.spec.ts`, `responses.spec.ts`, guards, F/16; regresión E/15 |
| PR-16 | P2, P4–P7 | Invariantes: IDs monotónicos, registros inmutables, latest por consulta, predecesores sin ciclos/cross-consulta; solo umbral crea respuestas; ninguna respuesta/vencimiento altera saldos, reservas, delegaciones, consejo, votos o reembolsos | `ClubCouncilResponses.invariant.t.sol` con modelo independiente e integración de custodias/pausas, F/16 |

Aceptación documental de D: matriz completa P1–P7/PR-01–16, esquemas concretos,
permisos, transiciones, ocho escenarios mínimos, enlaces/anclas y conservación
del código/evidencia comprobados. Las pruebas PR siguen pendientes de E/F.
No sumar esta matriz al porcentaje de cobertura ni al cierre histórico del MVP.

## Aceptación E/15 — fichas

La tabla D/14 conserva los criterios originales y sus fases. E/15 acredita solo
fichas/lector/apertura; PR-07–13/16 y partes de respuestas de PR-14/15 siguen
pendientes de F/16. No se extrapola a registro institucional ni cobertura Solidity.
[Resultados ejecutados](09-evaluacion.md#evaluación-e15--fichas-estructuradas).

| Criterio | Verificación E/15 |
| --- | --- |
| PR-01–02 | `proposals.spec.ts`: completo/sin gasto/A–C, campos ausentes/extra, tipos, schema desconocido, claves anidadas/escapadas duplicadas, UTF-8 inválido, profundidad, 16.384/+1 bytes, título/URI multibyte exacto/+1, arrays y status-quo |
| PR-03 | Hash exacto previo al parseo, salto final alterado, texto HTML sin nodos activos, enlaces no descargados, opciones fetch y timeout abortado; regresiones C/13 de stream sin Content-Length, exceso/cabecera, protocolos y contenido no disponible |
| PR-04 | uint256 mínimo/positivo/máximo y rechazo de número, decimal, exponente, cero, signo/ceros iniciales; mock/6 decimales/categoría/Treasury reales; captura histórica exacta/discrepante/no verificable y actual insuficiente tras liberación independiente |
| PR-05 | Tres consultas reales (equipamiento v1/v2 y calendario) con cooldown intacto; hash/ID/versión/contexto, consulta inexistente, otra instancia, copia predecesora explícita, versión original conservada, colisión visible y sustitución rechazada |
| PR-06 | Plantilla local sin transacción; solo consejo propone; bytes verificados antes de firma; proponer no aprueba, 1/2 no ejecuta, dos cuentas aprueban y tercero ejecuta; lectura pública y voto único |
| PR-14 parcial | Ficha/consulta separadas, sin gasto ficticio, ancla visible ante esquema/hash/contexto inválidos; registro de respuesta no disponible, ninguna autorización económica inferida |
| PR-15 parcial | Regresión manifiestos 1/2, red/cuenta/instancia, simulación y votos; manifiesto 3/ABI de respuestas no implementados |

Las copias editoriales solo permiten detectar colisiones/historia que se hayan
cargado explícitamente. No prueban autoría, persona única ni disponibilidad
permanente. Faltantes no se certifican. Una llamada directa puede publicar
contenido inválido; ese hecho no bloquea el derecho contractual de voto.

## Aceptación F/16 — respuestas

D/14 conserva su diseño original y E/15 su evidencia. F/16 incorpora registro,
lector/escritura, plazos e integridad de referencias. La [evaluación F](09-evaluacion.md#evaluación-f16--respuesta-y-trazabilidad)
detalla comandos/resultados y límites; no extrapola cobertura histórica.

| Criterio | Verificación F/16 |
| --- | --- |
| PR-07–08 | `ClubCouncilResponses.t.sol`: autoridad, umbral 2/3–3/3, nonce/dominio y todos los campos, replay, cierre, consulta/hash/decisión/URI inválidos y rollback; evento completo |
| PR-09–10 | Cierre/exactos de revisión, revisión obsoleta por demora, aceptación/rechazo sin revisión, respuesta tardía; `responses.spec.ts` verifica dueAt/reviewAt exacto/+1 y señales UI por bloque |
| PR-11 | Cambio de umbral y reemplazo de consejero invalidan pendientes, conservan registros/fechas; correcciones concurrentes y predecesor cruzado rechazados |
| PR-12 | Validador de respuesta exacto, hash/UTF-8/claves/límites, asociación a ficha/versión/consulta, posición derivada, motivo/apartamiento/conflictos; ancla separada de justificación |
| PR-13 | Cero/ocho/nueve referencias, duplicadas/acción18 rechazadas; payload completo y comparación de todos los campos de familias 0/6/10/14/17 reales; estados pendientes/listos/expirados/invalidados/ejecutados |
| PR-14 | Demo real acepta sin operación, sustituye con presupuesto ejecutado, se aparta de orientación desfavorable y difiere sin quórum; UI verifica rechazo por umbral, silencio, historial y ancla ante fallos de contenido |
| PR-15 | Manifiesto 3/capacidad/ABI/build/código/referencias, guards CLI; compatibilidad de 1/2 y cuenta/red; escrituras simuladas y metadatos alterados impiden aprobación UI |
| PR-16 | Handler de respuestas con modelo propio de IDs/predecesores/contenido/versión y snapshots de custodias/votos/permisos; recorrido explícito de reembolso durante pausa y regresión de los handlers anteriores |

El catálogo 0–17 se valida con familias ABI cerradas; se ejercitan referencias
reales de cada familia, sin afirmar una demo económica exitosa para cada una
de las dieciocho acciones. Operaciones no verificables nunca se presentan como
ejecutadas. Disponibilidad/veracidad, colusión y entrega real conservan sus límites.

## Aceptación UI-A/17 — navegación

Se evalúa únicamente la parte de rutas/layout de ADR-015; UI-03–17 no se
consideran completadas por esta fase. [Comandos y evidencia](10-desarrollo-local.md#cierre-ui-a17--rutas-y-navegación).

| Comportamiento | Pruebas |
| --- | --- |
| Siete pantallas independientes, acceso directo, recarga/query, título/foco, ubicación activa, atrás/adelante y anclas | `navigation.spec.ts`, entrega de HTML de `vite preview` en `fallback.txt` |
| 404, IDs inválidos y detalles reservados sin mostrar otro registro | `navigation.spec.ts` |
| Menú por teclado/Escape, enlace activo devuelve foco, móvil 320/390 y encabezado sin cuenta comprimida | `navigation.spec.ts` y capturas revisadas |
| Proveedor único: navegación no agrega listeners ni repite conexión wallet | Instrumentación EIP-1193 y recorrido por siete rutas en `navigation.spec.ts` |
| Lectura pública, cuenta/red e invalidación de instancia | `navigation.spec.ts`, `dashboard.spec.ts`, `voting.spec.ts`, manifiestos 1/2 |
| Transacción pendiente persiste entre pantallas e impide segunda escritura | Depósito real con automine deshabilitado y navegación Tesorería → Campañas → Tesorería, `dashboard.spec.ts` |
| Autoridad, saldos, voto, fichas y respuestas conservados | Suites previas adaptadas a rutas; ningún criterio económico/de umbral eliminado |

Los detalles completos, filtros, tablero de capacidades, flujos guiados,
accesibilidad integral y optimización de lecturas pertenecen a fases posteriores.

## Aceptación UI-B/18 — inicio y capacidades

Se concreta UI-03/04/05/09 y el estado de conexión de UI-15, dentro de la fase
18 de ADR-015. La retención de datos desactualizados y optimización incremental
siguen en 22. [Resultados reales](10-desarrollo-local.md#cierre-ui-b18--inicio-y-capacidades).

| Comportamiento | Verificación |
| --- | --- |
| Inicio público con cifras y resúmenes derivados del bloque común, sin formularios ni pendientes de otra wallet | `home.spec.ts`: contabilidad contrastada con Anvil; capturas público/personal y móvil |
| Consejo propone/aprueba; tercero ejecuta por umbral; ninguna etiqueta concede permiso operativo | Capacidades y recorrido real con distintas cuentas; regresiones de consejo/tesorería |
| Permiso vigente/vencido, socio sin permiso, cuenta externa, red incorrecta, lectura ausente y transacción en curso | Prueba de capacidades y guardas reales de cuenta/red |
| Elegibilidad histórica tras baja, voto único y reembolso sin membresía durante pausa | Pendientes sobre consulta/campaña reales y regresiones Voting/dashboard |
| A=F+R, conciliación B=A+E separada, campañas fuera de Treasury, porcentajes solo con base positiva | `FundsSummary.tsx`; `home.spec.ts` contrasta 800=500+300 mock con el snapshot |
| Directorio con búsqueda/filtro, dirección completa, generación bajo demanda y copia accesible | `home.spec.ts`: búsqueda, consejo, vacío, clipboard y ancho 320 px |
| RPC/cuenta/red por separado, reloj de bloque y última lectura exitosa; fallo retira datos actuales | `home.spec.ts`: falla RPC inducida y recuperación; guardas de instancia heredadas |

Los indicadores de capacidad no certifican que todo efecto económico vaya a
ser válido; la simulación y el contrato revalidan condiciones actuales. No se
suman nuevos porcentajes de cobertura Solidity a la evaluación histórica.

## Aceptación UI-C/19 — flujos operativos

Se concretan UI-06/07/13 y la entrada decimal/errores asociados de UI-16.
No se declara completada la accesibilidad integral ni las listas de UI-D/20.
[Comandos/resultados](10-desarrollo-local.md#cierre-ui-c19--flujos-operativos).

| Comportamiento | Verificación real |
| --- | --- |
| Un importe, allowance cero/insuficiente/suficiente y autorización exacta sin transferencia automática | `flows.spec.ts`: valores reales de allowance, cambio posterior a revisión, meta aún vacía tras approve, saldo/evento Transfer al depositar |
| Cancelar approve o depósito sin hash, reanudar con importe/allowance conservados al navegar | Rechazo EIP-1193 4001 inyectado antes del envío; resto real en Anvil; reintento sin nuevo approve cuando alcanza |
| Cambio de importe tras approve y cambio cuenta/red entre pasos | Nueva revisión y autorización por el nuevo importe; cuenta/red retiran campos/revisión ajenos y exigen revisar de nuevo |
| Campaña seleccionada, sobreaporte, saldo insuficiente, meta exacta y beneficiario fijo | Nuevo caso de aportes más regresión de desembolso; cap/saldo/plazo/pausa revalidados antes de firmar |
| Pago con dirección completa, restante, límite, vigencia y errores por campo | Pago real de 10 mock, restante 100→90 y saldo del beneficiario +10; importe 26 ante límite 25, 101 ante restante 100 y revocación bloqueados |
| BigInt, precisión y límite uint256 | Dashboard: valor mayor a Number seguro, seis decimales, cero decimales, max uint256 válido y overflow/mezclas/exponentes/cero rechazados |
| Validación/firma/pendiente/confirmado/cancelado/revertido/error con contexto | Estado global y cuenta original; pending real con automine deshabilitado conserva hash y bloqueo al navegar; reversión minada conserva hash y contabilidad |
| Reembolso externo durante pausa sin autorización ERC-20 | Dashboard: obligaciones 3→0, saldo del aportante +3 mock y cero eventos Approval durante el reclamo |
| Compatibilidad y guardas conservadas | Suites completas de manifiestos 1/2, Voting, fichas, respuestas, Inicio, navegación y despliegue obsoleto; evidencia 17/18 intacta |

La revisión no reserva fondos ni fija condiciones futuras. Simulación y contrato
revalidan; los tests usan un proveedor de prueba y no certifican una wallet
comercial. No hay nueva cobertura Solidity ni evaluación integral UI-01–17.

## Aceptación UI-D/20 — listas y detalles

Se concretan detalles por ID de UI-01 y recorridos UI-08/10/11 dentro de ADR-015.
Los criterios históricos mantienen su evidencia. [Resultados reales](10-desarrollo-local.md#cierre-ui-d20--listas-y-detalles).

| Comportamiento | Prueba |
| --- | --- |
| Filtros/páginas en URL, enlace a detalle, recarga, retorno/atrás y formulario desde Socios | `details.spec.ts`: historial página 2, payload del mismo ID, finalizadas/activas sin registros, entrada contextual de alta |
| ID válido inexistente, ID inválido y lectura pública de instancia validada | `navigation.spec.ts`, `details.spec.ts`, guardas de dashboard y compatibilidad |
| Umbral, aprobación personal, parámetros completos y causas simultáneas | `details.spec.ts`: dos aprobaciones reales, cambio de umbral y avance temporal; invalidada/vencida visibles y acciones deshabilitadas; helpers ejecutan desde detalle |
| Campaña seleccionada, beneficiario completo, progreso, aporte/desembolso y reembolso durante pausa | `details.spec.ts`, `flows.spec.ts`, `dashboard.spec.ts`; conservan importes, saldos y ausencia de Approval al reembolsar |
| Selección/revisión del voto no envía transacción; cancelación y cambio de cuenta la retiran | `details.spec.ts`: cero votos antes de confirmar, cuenta distinta y cancelación, confirmación única real |
| Metadatos inválidos no bloquean voto contractual; historial/snapshot y votos únicos | Nuevo voto con contenido indisponible; regresiones Voting con baja/reingreso, padrón, reversión, quórum/empate/cierre |
| Contenido no se filtra a otra consulta, historial solo de copias de sesión | `details.spec.ts`: ficha cargada en #1 ausente al navegar/recargar #2; fichas prueban predecesora ausente tras recarga, copia explícita y colisiones entre detalles |
| Ancla, justificación y referencias conservan dimensiones independientes | Regresiones de respuestas: bytes alterados, asociación editorial ausente, payload discrepante y plazos por bloque; enlaces solo a operaciones verificadas de esta instancia |
| Manifiestos 1/2/3 y flujos anteriores | Suite completa del runner con artefactos conservados/restaurados; evidencia UI-D separada |

La paginación es local sobre lectura completa; optimización/caché siguen en 22.
Accesibilidad integral y actividad siguen en 21. Ninguna nueva regla contractual
ni porcentaje de cobertura Solidity se acredita por estas pruebas de interfaz.

## Aceptación UI-E/21 — actividad y accesibilidad

Se concretan UI-12/14 y revisión de teclado/contraste/reflujo de UI-02/13/16.
Resultados y límites en el [cierre UI-E](10-desarrollo-local.md#cierre-ui-e21--actividad-y-accesibilidad).
No acredita certificación WCAG ni evaluación integral de UI-F/22.

| Comportamiento | Verificación |
| --- | --- |
| Movimiento comprensible con importe/actores reales, bloque/logIndex/hash/payload exactos | `activity.spec.ts` contrasta un pago con logs de Anvil, sin inventar importe de meta alcanzada o ID monetario |
| Precisión BigInt/decimales reales, fallback técnico, sin enlaces a entidades ausentes | Test del traductor con valor mayor a Number seguro, cero/seis decimales, umbral/voto y evento desconocido |
| Módulo/tipo/búsqueda/página en URL, recarga, atrás, filtro vacío y página acotada | Prueba de actividad; respuesta registrada permanece en Governance y enlaza a consulta real |
| Foco conservado al filtrar, paneles con entrada/Escape/retorno, errores asociados y copia accesible | `activity.spec.ts`, navegación y directorio; disclosures no modales dejan Tab en la página |
| Revisión de voto con foco, Escape y retorno sin enviar transacción | `details.spec.ts` conserva negativos, cambio de cuenta y voto único real |
| Móvil 320/390, toque y escritorio; tabla de permisos apilada y direcciones completas | Capturas y comprobaciones de ancho; inspección visual detecta/corrige caption vertical, prueba de ancho/alto del título |
| Contraste, foco visible, carga/error/recuperación sin presentar datos antiguos como actuales | Muestras computadas de texto/fondo/control y fallo RPC inducido; reporte sRGB y límites explícitos |

El zoom se comprueba mediante viewport CSS equivalente a 200 % de escritorio;
no se certifica zoom de la interfaz de un navegador comercial ni dispositivo
físico. Teclado/toque automatizados y revisión visual de capturas; sin sesión
humana con lector de pantalla. Lectura incremental y datos desactualizados
siguen en 22; esta fase no amplía autoridad ni automatiza fondos o plazos.

## Aceptación UI-F/22 — coherencia y recuperación

| Comportamiento | Evidencia de verificación |
| --- | --- |
| Incremental igual a reconstrucción al mismo bloque; sin duplicados | `reads.spec.ts`: captura completa comparada, Transfer real, claves únicas; prueba adicional de lote duplicado |
| Estado y validación al bloque común; rangos ≤2.000 | Interceptación de RPC real comprueba block tag de cada eth_call/getCode y rangos nuevos exactos |
| Fallo parcial no publica/avanza cursor | Fallo inducido en decimals después de logs; reintento recupera el mismo rango y equivale a reconstrucción |
| Reorganización/retroceso/clave distinta invalidan | Dos ramas Anvil con mint distinto a igual altura, evm_revert y reconstrucción; claves distintas y headers alterados controladamente |
| Código incorrecto/reinicio no usan caché válida | Código mock alterado, header de reinicio controlado; reinicio real en regresión final de dashboard |
| Falla transitoria conserva datos marcados, sin escritura | Captura antes/después, controles deshabilitados, bloque/fecha visibles y recuperación explícita |
| Cuenta/red tardías no publican datos ajenos | Solicitud balanceOf retenida, cambios rápidos de wallet, observación de DOM y listeners únicos |
| Refresco compartido sin solapamiento de snapshots | Cola con puerta controlada y seguimiento único; navegación/recibo pasan por provider existente |

Matriz integral UI-01–17 y límites en [evaluación](09-evaluacion.md#evaluación-ui-f22--cierre-de-ui-0117). No se atribuye seguridad
de producción, certificación WCAG ni escala ilimitada.

La regresión fuerza además un refresco durante la comprobación de allowance:
la autorización explícita espera estado vigente, produce approve exacto y no
transfiere fondos. El cambio de cuenta/red o una falla mantienen el bloqueo;
no se convierte la espera en una firma automática de una segunda acción.

## Faucet de MOCK en UI — 2026-11-29

- Solo se presenta para el ERC-20 `MOCK` de seis decimales en Anvil/Sepolia.
- El carnet vigente se prioriza en Socios; obtener MOCK y mostrarlo en MetaMask
  son secciones plegables separadas. La guía manual pertenece a «Mostrar MOCK
  en MetaMask», no a la obtención.
- Requiere wallet y lectura vigentes; el botón muestra la cantidad ingresada y
  la wallet confirma la transacción. Entrada inválida no produce una transacción.
- La operación emite exclusivamente al `account` conectado al enviarla; cambios
  de identidad/red durante la preparación se rechazan. El receipt y balance
  actualizado siguen el flujo de transacciones y snapshot existente.
- La UI explica que obtener MOCK no otorga membresía, voto ni permisos y que el
  faucet es de test. Añadir a MetaMask con `wallet_watchAsset` es opcional; ante
  rechazo/soporte ausente se muestran dirección, símbolo, decimales e
  instrucciones de importación manual.
- El contrato conserva `mint` público ilimitado. El control de destino de la UI
  no es seguridad contractual; no usar con activos reales ni habilitar mainnet.

## Cuotas mensuales — aceptación 2026-11-03

- Alta propia sin consejo, rechazo de doble cuota del mes, falta de allowance,
  saldo insuficiente, rollback de transferencia y alta, sin dinero en Registry.
- Meses de 28/29/30/31 días, año nuevo, vencimiento y fin de gracia exactos.
- Renovación tras mora sin duplicar identidad; baja/reingreso invalida permisos.
- Cuota aumenta saldo/contabilizado/libre exactamente una vez; no toca reservas
  ni campañas; transferencias directas y donaciones no renuevan.
- Mora impide voto en nuevas consultas y gasto delegado; conserva padrón abierto,
  voto único, quórum histórico y reembolsos. Consejo en mora debe regularizar.
- Interfaz muestra importe, mes UTC, estado y fechas; approve exacto y pago
  separados; consulta on-chain al bloque común, sin reloj local como autoridad.
- Demo nueva en instancia propia, esquema 4 explícito; no alterar evidencia vieja.

## Carnet Soulbound — aceptación de la extensión

- ERC721/metadata/ERC5192 detectables; locked siempre true para tokens existentes.
- Alta y cobro atómicos, rollback por receptor o token adversarial y reentrada.
- Un carnet por identidad, sin transferencias/aprobaciones/burn, también en baja.
- Renovación y reingreso conservan identidad/token; generaciones y delegaciones
  mantienen sus reglas. Gracia exacta de diez días, mora sin transacción auxiliar.
- Consultas y propuestas vinculantes conservan padrón y quórum históricos,
  elegibilidad individual coherente con contador y un voto por memberId.
- Socios, detalle e Inicio muestran carnet, cuota y elegibilidad; Actividad no
  interpreta emisión como dinero. Estados de firma/confirmación/error existentes.
- Esquema 6 verifica builds/ABI/code hashes/referencias/recibos; despliegue local
  nuevo, sin migración retroactiva ni datos personales on-chain.
- Resultados efectivamente ejecutados y limitaciones en docs/13-carnets.md.

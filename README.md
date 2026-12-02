# DAFC — Decentralized Autonomous Football Club

Prototipo académico de un club deportivo comunitario con membresía verificable, tesorería programable y gestión delegada.

## Objetivo
Demostrar que una comunidad puede custodiar fondos digitales, asignar presupuestos y delegar gastos con reglas verificables, sin que una sola persona pueda alterar unilateralmente el historial o exceder su autoridad.

## Alcance
Los seis pilares están documentados en `docs/01-producto.md`. El MVP implementa membresía, tesorería, presupuestos, permisos delegados, proyectos con fondos restringidos y auditoría de eventos. Las funciones deportivas y los patrocinios reales quedan fuera del MVP.

## Inicio con Codex
La [estructura organizativa](docs/07-estructura-organizativa.md) define presidente, secretario y vocal como consejo fundador (umbral 2 de 3), con un tesorero separado que ejecuta gastos delegados.

1. Leer `AGENTS.md` y los documentos de `docs/`.
2. Consultar la [secuencia de prompts](prompts/README.md); el plan y las recomendaciones D1–D8 fueron aprobados el 2026-10-30 y registrados en [decisiones](docs/06-decisiones.md). Las fases 0–5 están completadas y evaluadas; la secuencia aprobada termina con el prompt 10.
3. Invocar una fase por vez, empezando por la base local; verificar cada entrega antes de continuar.

## Membresía mensual — actualización 2026-11-03

La demo nueva usa esquema 4: una wallet ingresa pagando 10 tokens mock por
mes calendario UTC, sin aprobación individual. Hay 10 días de gracia; después
entra en mora y se suspenden nuevas participaciones y permisos operativos.
Pagar el mes actual regulariza, sin acumular cuotas de meses anteriores.
Se conservan historial, reembolsos y padrón de consultas ya abiertas.
En **Socios** se revisa la cuota, se autoriza el importe exacto y se confirma
el pago mediante otra acción. Los aportes/donaciones no pagan la cuota.
Solo la wallet identifica al socio: no hay garantía de persona única.

Requiere redespliegue local completo; no actualiza contratos existentes.
`npm run demo:local` requiere un Anvil nuevo propio. No reiniciar una instancia
ajena. Las secciones siguientes conservan los cierres históricos.
[Reglas y decisiones](docs/06-decisiones.md#membresía-mensual-por-wallet--2026-11-03).
Verificación: 102 tests Foundry y 50 casos distintos de navegador correctos por
grupos; [resultados y evidencia](docs/evidencia/cuotas/README.md).

## Estado
Fase 5 completada: MVP académico local con `ClubRegistry`, `ClubGovernance`, `ClubTreasury`, `CommunityProjects` y `MockToken`, demo de diez pasos y dashboard multicuenta. Cierre: 64 tests Foundry, cuatro tests de navegador e invariantes ampliadas con 98.304 llamadas; cobertura Solidity de líneas 99,30 %. [Evaluación y matriz de aceptación](docs/09-evaluacion.md), [modelo de amenazas](docs/08-modelo-amenazas.md) y [guion de presentación](docs/10-desarrollo-local.md#guion-de-presentación--fase-5).

El umbral limita autoridad individual; colusión, fraccionamiento de pagos y pérdida de claves conservan los límites documentados. Los contratos verifican transferencias mock y permisos, sin garantizar identidad única, entrega de bienes ni cumplimiento legal. La evaluación no es una auditoría de producción.

## Entorno local

Requiere Node 24.19.0, npm 11.17.0 y Foundry 1.8.5. Seguí la instalación para
[Windows con WSL 2](docs/10-desarrollo-local.md#windows-con-wsl-2) o para
[macOS y Linux](docs/10-desarrollo-local.md#macos-y-linux).

Desde la raíz, restaurar y verificar:

```sh
nvm use
git submodule update --init --recursive
npm ci
npm run check
```

Para publicar documentos desde **Consultas** o **Propuestas vinculantes**,
configurá un `PINATA_JWT` con permiso de subida pública en `apps/web/.env.local`.
Usá [el ejemplo de configuración](apps/web/.env.example) si todavía no tenés
ese archivo. Para leer y explorar la app podés omitir el JWT.

Arrancar en dos terminales separadas:

```sh
npm run anvil
```

```sh
cast chain-id --rpc-url http://127.0.0.1:8545
npm run demo:local
npm run dev
```

Anvil usa 127.0.0.1:8545 y chainId 31337; web en http://127.0.0.1:5173. `forge test` ejecuta las pruebas de membresía, gobernanza, tesorería y campañas; `npm run web:test` verifica la interfaz en Anvil aislado. La evidencia histórica de la base se conserva en la guía local.

La demo exige Anvil nuevo (bloque 0). Tras reiniciar, regenerar con `npm run demo:local`; validar artefactos con `npm run demo:export`. ABI, direcciones y evidencia en `deployments/`. Receta y cuentas públicas en [demo local](docs/10-desarrollo-local.md#demo-local--fase-4a). El frontend importa estos artefactos y valida el despliegue antes de leer u operar; recargar la web tras regenerarlos.

### Interfaz con contratos de Sepolia desplegados desde Remix

La interfaz corre solo sobre Sepolia; las direcciones están en
[`deployments/sepolia.json`](deployments/sepolia.json). No hace falta Foundry
ni Anvil. Copiá [`apps/web/.env.example`](apps/web/.env.example) a
`apps/web/.env.local`, poné tu RPC en `VITE_DAFC_RPC_URLS` y ejecutá
`npm run dev`. Para otro despliegue Remix, indexador opcional y detalles, ver
[desarrollo local](docs/10-desarrollo-local.md#interfaz-contra-sepolia-desplegada-con-remix).

### Despliegue en Vercel (plan gratuito)

1. Importá el repositorio en Vercel con **Root Directory** `apps/web`
   (`vercel.json` define instalación y build; la build genera `.vercel/output`).
2. Variables de build (navegador): `VITE_DAFC_RPC_URLS` (RPC con clave restringida
   al dominio, más una pública de respaldo) y `VITE_DAFC_INDEXER_URL=/api/graphql`.
3. Variables de servidor: `PINATA_JWT`, `PINATA_GATEWAY` (opcional),
   `SUBGRAPH_URL`, `GRAPH_API_KEY` y Upstash Redis
   (`UPSTASH_REDIS_REST_URL`/`_TOKEN`, desde el Marketplace de Vercel).
   Opcional: `DAFC_ALLOWED_ORIGINS` con el dominio de producción.
4. Subgraph: `npm run indexer:deploy` tras `npx graph auth` en `indexer/`.

Probar la salida localmente: `npm run build:vercel --workspace apps/web`.
Decisiones en [06](docs/06-decisiones.md#despliegue-en-vercel-con-funciones-propias--2026-12-01).
En **Socios**, el carnet vigente aparece primero. Debajo hay opciones plegables
separadas para obtener MOCK y mostrarlo en MetaMask; obtenerlo no crea
membresía ni derechos de voto.
Usá únicamente Sepolia y el token mock; no es dinero real.

## Extensión de votación — especificación aprobada

El prompt 11 quedó completado y el usuario aprobó V1–V8 el 2026-11-01.
Reglas y plan en [decisiones](docs/06-decisiones.md#especificación-del-prompt-11--aprobada).
El prompt 12 implementó y verificó contratos, padrón histórico y exportación
local (esquema 2). Evidencia y reproducción en el
[cierre B/12](docs/10-desarrollo-local.md#cierre-b12--contrato-de-consultas).
`npm run voting:test` ejecuta la demo adicional en Anvil aislado y conserva
los artefactos actuales. El prompt 13 incorpora el dashboard público/multicuenta, apertura por umbral,
votos reales, resultados consultivos y validación de metadatos.
[Demo y cierre C/13](docs/10-desarrollo-local.md#cierre-c13--dashboard-de-consultas),
[evaluación separada](docs/09-evaluacion.md#evaluación-c13--interfaz-consultiva).
`npm run web:test` reproduce consultas y conserva los recorridos de tesorería y
campañas. `npm run demo:content` sirve la copia pública genérica por HTTPS local.
El prompt 14 completa la especificación documental de fichas/respuestas P1–P7.
Siguiente recomendado: prompt 15 mediante invocación separada; no se implementa
automáticamente al cerrar la especificación.


## Propuestas y respuesta del consejo — recomendaciones aprobadas

El usuario aprobó P1–P7 del prompt 14 el 2026-11-01: fichas JSON versionadas,
registro mínimo de respuestas institucionales por umbral, plazos organizativos,
historial y referencias verificables a operaciones con estados independientes.
[Decisiones y alcance de la aprobación](docs/06-decisiones.md#aprobación-de-recomendaciones-del-prompt-14--p1p7).
El prompt 14 fue ejecutado como fase documental, sin implementar fichas ni
respuestas. [Esquemas, estados y ejemplos](docs/03-contratos.md#especificación-d14),
[permisos](docs/07-estructura-organizativa.md#permisos-d14),
[criterios futuros](docs/05-criterios-aceptacion.md#aceptación-d14) y
[plan de archivos de 15/16](docs/04-roadmap.md#plan-d14).
P1–P7 conservan su aprobación; no quedan decisiones necesarias pendientes.
El registro de respuestas previsto en Governance requiere redespliegue local
completo en 16; las fichas del 15 reutilizan Voting existente. No hay migración
ni cambio de autoridad sobre fondos. El MVP y su evidencia histórica se conservan.
Siguiente: invocar el prompt 15; 16 requiere antes su entrega verificada.

## Fichas estructuradas — E/15

El prompt 15 implementa fichas v1 con validación estricta, borrador descargable,
copias públicas versionadas, vínculo con consultas reales e historial explícito.
Muestra gasto mock opcional y contrasta captura/restante actual sin reservar
fondos. Conserva metadatos A–C, manifiestos 1/2 y contratos B/12.
[Plantillas y copias](deployments/content/proposals/README.md),
[demo y verificación](docs/10-desarrollo-local.md#cierre-e15--fichas-estructuradas).
`npm run demo:proposals` prepara copias sobre demo ready; `npm run demo:content`
las sirve. `npm run web:test` verifica fichas y regresiones en Anvil propio.
Las indicaciones anteriores sobre 15 pendiente son históricas. Sin decisiones
necesarias pendientes; siguiente recomendado: prompt 16 por invocación separada.
No existe todavía registro institucional de respuestas ni acción 18.

## Respuesta institucional y trazabilidad — F/16

El prompt 16 incorpora aceptar/rechazar/diferir por acción 18 y umbral,
justificación verificable, historial y referencias a operaciones reales.
Governance requiere redespliegue completo local y manifiesto 3; 1/2 conservan
sus recorridos y muestran ausencia del registro. No hay migración de fondos.
`npm run responses:test` ejecuta una demo en Anvil propio sin modificar los
artefactos de raíz; `npm run web:test` incluye el recorrido multicuenta y las
regresiones. [Reproducción, resultados y límites](docs/10-desarrollo-local.md#cierre-f16--respuesta-y-trazabilidad).
Aceptar, vencer un plazo o cerrar una consulta nunca transfiere fondos.
Las indicaciones anteriores de 16 pendiente son históricas. Esta serie termina
en 16; no hay siguiente prompt aprobado ni seguimiento de entrega/hitos.

## Navegación por tareas — UI-A/17

El prompt 17 separa Inicio, Tesorería, Consejo, Socios, Campañas, Consultas y
Actividad con rutas propias, menú móvil y proveedor compartido. Wallet, lectura
y transacción pendiente se conservan al navegar. [Mapa de rutas, fallback y
verificación](docs/10-desarrollo-local.md#cierre-ui-a17--rutas-y-navegación).
Typecheck/build correctos; 24 tests de navegador correctos, más repetición de
dos casos de navegación tras ajuste visual. Detalles por ID reservados hasta
20. Siguiente recomendado: **prompt 18**, por invocación separada.
Las indicaciones anteriores sobre fin de secuencias describen su cierre histórico.

## Inicio y capacidades — UI-B/18

El prompt 18 incorpora tablero público y pendientes por wallet, composición
contable sin doble conteo, capacidades efectivas con explicaciones, formularios
bajo demanda y directorio con búsqueda/filtros/copia. Conexión distingue RPC,
cuenta, red y reloj de bloque. Se conservan ejecución pública por umbral,
voto histórico y reembolsos sin membresía durante pausa.
[Archivos, verificación y límites](docs/10-desarrollo-local.md#cierre-ui-b18--inicio-y-capacidades).
Evidencia separada en `docs/evidencia/ui/fase-18/`. Las indicaciones anteriores
de 18 pendiente son históricas. Siguiente recomendado: **prompt 19**, mediante
invocación separada; no iniciado.

## Flujos operativos — UI-C/19

El prompt 19 incorpora depósito y aporte con un único importe, revisión,
allowance real, autorización exacta solo si hace falta y transferencia mediante
otra acción explícita. El pago muestra presupuesto, límite, vencimiento y
destinatario completo antes de firmar. Las transacciones conservan nombre,
cuenta, hash real y estado al navegar; se puede reanudar tras una cancelación.
Las revisiones se invalidan por cambios de cuenta/red/instancia; no reservan
fondos ni sustituyen simulación y contrato. Sin cambios Solidity o dependencias.
[Archivos, pruebas y límites](docs/10-desarrollo-local.md#cierre-ui-c19--flujos-operativos),
[evidencia de 31 tests Chromium](docs/evidencia/ui/fase-19/README.md).
Las indicaciones anteriores de 19 pendiente son históricas.
Siguiente recomendado: **prompt 20**, por invocación separada; no iniciado.

## Listas y detalles — UI-D/20

El prompt 20 incorpora detalles enlazables de operaciones, campañas y consultas,
con filtros/paginación en URL, historial separado del Consejo, aprobación personal,
parámetros completos, revisión de voto y vista previa de copias JSON. Conserva
permisos, simulación y validación de instancia; no modifica Solidity ni ABI.
[Archivos, pruebas y límites](docs/10-desarrollo-local.md#cierre-ui-d20--listas-y-detalles),
[evidencia](docs/evidencia/ui/fase-20/README.md). Suite completa: 34 tests correctos;
tres casos de detalles repetidos tras ajustes de presentación. Las indicaciones
anteriores de 20 pendiente son históricas. Siguiente recomendado: **prompt 21**,
por invocación separada; no iniciado.

## Actividad y accesibilidad — UI-E/21

El prompt 21 incorpora movimientos comprensibles con filtros/búsqueda/página en
URL y evidencia exacta; conserva respuestas en Governance y decimales reales.
Unifica estilos, contraste, foco/Escape/retorno, errores asociados, direcciones
completas y permisos adaptados a móvil. Typecheck/build correctos; 38 tests de
navegador y cuatro casos repetidos tras ajustes finales.
[Resultados, mediciones y límites](docs/10-desarrollo-local.md#cierre-ui-e21--actividad-y-accesibilidad),
[capturas finales](docs/evidencia/ui/fase-21/README.md).
No es certificación WCAG; teclado/toque automatizados, zoom mediante viewport
equivalente y revisión visual. Las indicaciones anteriores de 21 pendiente son
históricas. Siguiente recomendado: **prompt 22**, por invocación separada;
no iniciado.

## Lecturas y cierre del rediseño — UI-F/22

El prompt 22 incorpora caché incremental de eventos en memoria, snapshot al
bloque común, invalidación por reorganización/instancia, recuperación y
protección de datos por cuenta/red. La lectura desactualizada se conserva
marcada, con escrituras bloqueadas; las acciones explícitas esperan un refresco
normal sin perderse. Typecheck/build, 88 tests Foundry y 48 tests Chromium
correctos; guardas y evidencia histórica conservadas.
[Resultados y métricas](docs/10-desarrollo-local.md#cierre-ui-f22--lecturas-y-verificación),
[matriz UI-01–17](docs/09-evaluacion.md#evaluación-ui-f22--cierre-de-ui-0117) y
[evidencia](docs/evidencia/ui/fase-22/README.md).
La serie 17–22 termina aquí. La validación humana de accesibilidad sigue
pendiente; no hay siguiente prompt de implementación en esta serie.

## Propuestas vinculantes en dos instancias

Diseño de una extensión con revisión del consejo, Markdown comprometido en
IPFS, quórum de socios y autorización de un pago mock por propuesta.
[Especificación y plan de implementación](docs/11-propuestas-vinculantes.md).

La interfaz del esquema 5 ofrece **Propuestas vinculantes** en `/propuestas`.
El consejo revisa la copia congelada, los socios votan tras verificar el
bloque IPFS y una transacción separada ejecuta el pago mock aprobado.
Configurá `PINATA_JWT` en `apps/web/.env.local` para publicar en Pinata.
La suite web usa un transporte Pinata simulado con Anvil y Chromium.
[Guion y verificación del prompt 25](docs/10-desarrollo-local.md#cierre-25--propuestas-vinculantes-en-navegador).

## Menú según la wallet

Al conectar o cambiar de cuenta, el menú y el inicio priorizan las tareas de
socio, consejo u operador con permiso de gasto vigente. «Mi membresía» pasa
a «Regularizar cuota» cuando corresponde. Las otras pantallas permanecen
accesibles en «Transparencia» y mediante enlaces públicos directos.
Los permisos se verifican por acción; el cargo local no habilita pagos.
[Decisión y alcance](docs/06-decisiones.md#navegación-según-wallet-y-permisos--2026-11-09).

## Decisiones en una pantalla

**Decisiones** (`/decisiones`) reúne operaciones del consejo, consultas a socios
y propuestas vinculantes. El listado prioriza decisiones en curso y pendientes de la wallet, con búsqueda
por título/ID, filtros, paginación y enlaces a los detalles existentes.
«Nueva decisión» permite elegir un circuito y abrir su pantalla específica
de creación, respetando permisos y sin firmar al seleccionar.
El pago delegado se explica como ejecución de una autorización previa y enlaza
a Tesorería. **Cómo funciona** incluye los cuatro recorridos, ejemplos, plazos
y quórum. No cambian las reglas de los contratos ni se requiere redespliegue.
Pruebas aisladas: `node scripts/local/test-dashboard.mjs --decisions-only`.

## Carnets Soulbound — esquema 6

El pago inicial emite automáticamente un carnet ERC-721/ERC-5192 no transferible.
Mora conserva el NFT; baja lo invalida institucionalmente y reingreso reactiva
el mismo carnet e identidad. Votos por identidad estable y padrones históricos
conservados. No acredita unicidad de personas ni permite recuperar wallets.
Requiere nuevo despliegue local completo en Anvil propio; sin migración de votos.
[Modelo, pruebas, tamaños y reproducción](docs/13-carnets.md).

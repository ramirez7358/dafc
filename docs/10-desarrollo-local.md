# Desarrollo local — base y verificaciones

Base implementada el 2026-10-30. La evidencia de fase 0 que sigue es histórica; fase 1 agrega contratos de membresía/gobernanza y tests, detallados en [contratos](03-contratos.md#implementación-de-fase-1). Solo entorno académico local; fase 4A agrega despliegue Anvil al final de esta guía. La conexión de wallet está implementada en 4B; ver la sección de dashboard al final. El token mock de seis decimales y las reservas se incorporaron en fase 2A; véase el cierre al final de este documento. No usar dinero real ni mainnet.

## Versiones fijadas

| Herramienta / dependencia | Versión |
| --- | --- |
| Node / npm | 24.19.0 / 11.17.0 |
| Forge / Cast / Anvil | 1.8.5, commit 51a52c59cffd940f76eddd0b4bb1791aa4b5ac7f |
| Solidity / EVM | 0.8.24 / cancun |
| OpenZeppelin Contracts | v5.0.2, dbb6104ce834628e473d2173bbc9d47f81a9eec3 |
| forge-std | v1.9.7, 77041d2ce690e692d6e03cc812b57d1ddaa4d505 |
| React / React DOM | 19.3.1 |
| TypeScript | 5.9.3 |
| Vite / plugin React | 8.3.5 / 6.1.2 |
| viem | 2.57.13 |
| Tipos Node / React / React DOM | 24.19.2 / 19.3.0 / 19.3.0 |

Los manifests no usan rangos; `package-lock.json` fija las dependencias transitivas e integridad. `.nvmrc`, `engines` y `.npmrc` verifican Node/npm. `contracts/foundry.toml` fija compilador, EVM, optimizador y remappings. `.gitmodules`, los gitlinks y `contracts/foundry.lock` fijan las dependencias Solidity por commit. Conservarlos al versionar el proyecto.

OpenZeppelin 5.0.2 es compatible con Solidity 0.8.24 para los imports previstos. `contracts/src/Dependencies.sol` solo importa ERC20, SafeERC20 y ReentrancyGuard para comprobar compilación real: no declara contratos ni despliega un token. forge-std se utiliza en las pruebas desde fase 1.

Referencias: [Vite](https://vite.dev/guide/), [OpenZeppelin 5.0.2](https://github.com/OpenZeppelin/openzeppelin-contracts/tree/v5.0.2), [Foundry 1.8.5](https://github.com/foundry-rs/foundry/releases/tag/v1.8.5). Las versiones npm se comprobaron contra el registro y la compatibilidad efectiva mediante typecheck/build.

## Herramientas

### Windows con WSL 2

Usá Ubuntu 24.04 en WSL 2 para instalar y ejecutar las herramientas del proyecto.
El navegador y la extensión de wallet pueden quedar en Windows.

**1. Preparar WSL.** En Windows 11 o Windows 10 versión 2004 (build 19041) o
posterior, abrí PowerShell como administrador. Si todavía no tenés Ubuntu 24.04,
ejecutá:

```powershell
wsl --install -d Ubuntu-24.04
```

Reiniciá Windows si se solicita. Abrí Ubuntu 24.04 desde el menú Inicio y creá
el usuario y la contraseña de Linux cuando te lo pida. En PowerShell, comprobá
con `wsl --list --verbose` que `Ubuntu-24.04` figure con `VERSION 2`.
[Instalación y solución de problemas de WSL](https://learn.microsoft.com/es-es/windows/wsl/install).

**2. Instalar las herramientas base.** A partir de acá, usá la terminal de Ubuntu:

```bash
sudo apt update
sudo apt install -y git curl ca-certificates openssl
curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.8/install.sh | bash
source ~/.bashrc
command -v nvm
```

El último comando debe mostrar `nvm`. [Instalador oficial de nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

**3. Obtener el proyecto.** Si todavía no lo clonaste en Ubuntu:

```bash
cd ~
git clone https://github.com/ramirez7358/dafc.git dafc-starter
cd dafc-starter
```

Guardá el checkout en el sistema de archivos de Linux, por ejemplo
`~/dafc-starter`, para que Git, npm y Vite trabajen en el mismo entorno.
[Ubicación de archivos en WSL](https://learn.microsoft.com/en-us/windows/dev-environment/wsl-interop).

**4. Instalar Foundry y seguir con el entorno común.** Desde Ubuntu:

```bash
curl -fsSL https://foundry.paradigm.xyz | bash
source ~/.bashrc
command -v foundryup
```

Si `foundryup` aún no aparece, abrí una terminal nueva de Ubuntu y volvé a la
raíz del repositorio. Seguí con [Node, npm y Foundry](#node-npm-y-foundry) y
después con la restauración de dependencias.

### macOS y Linux

Con Git y [nvm](https://github.com/nvm-sh/nvm#installing-and-updating) instalados,
obtené `foundryup` siguiendo la [instalación oficial de Foundry](https://getfoundry.sh/introduction/installation/).
Abrí una terminal en la raíz del repositorio y seguí los pasos comunes.

### Node, npm y Foundry

Desde la raíz del repositorio:

```sh
nvm install
nvm use
npm install --global npm@11.17.0
node --version
npm --version
```

Con `foundryup` disponible, instalá la versión fijada:

```sh
foundryup --install v1.8.5
forge --version
cast --version
anvil --version
```

La instalación inicial y la primera descarga de solc requieren red. No se requiere solc global, Rust, pnpm ni Yarn.

## Restaurar dependencias

En un checkout del repositorio, desde la raíz:

```sh
git submodule update --init --recursive
npm ci
git submodule status
```

Los submódulos deben coincidir con los commits de la tabla, sin prefijo `+` ni `-`. No usar `git submodule update --remote`, porque cambia la referencia fijada.

Durante la creación de esta base se ejecutó `git init` porque no existía repositorio y `npm install` para generar el lockfile. Las dependencias Foundry se instalaron así:

```sh
cd contracts
forge install OpenZeppelin/openzeppelin-contracts@v5.0.2 foundry-rs/forge-std@v1.9.7
cd ..
git add .gitmodules contracts/lib/openzeppelin-contracts contracts/lib/forge-std
```

Este es un registro de creación, no el procedimiento habitual de restauración. Foundry 1.8.5 rechazó `forge install --root contracts ...` desde la raíz con «Library directory is not relative to the repository root»; ejecutar dentro de `contracts` resolvió la instalación. Los gitlinks quedaron preparados en el índice, sin crear commits ni configurar remotos.

## Verificar

```sh
npm run check
```

Ejecuta estos pasos en orden y se detiene ante un fallo:

```sh
forge fmt --root contracts --check
forge build --root contracts
forge test --root contracts
npm run typecheck --workspace apps/web
npm run build --workspace apps/web
```

Durante fase 0, `forge test` informó **No tests found**: era una suite vacía, sin evidencia de funcionalidad. Desde fase 1, el mismo comando ejecuta tests unitarios, negativos, de integración e invariantes de membresía/gobernanza. En el primer build, Foundry puede advertir `AST source not found` para el archivo que solo contiene imports; solc compila correctamente las diez fuentes de la base.

## Levantar Anvil y web

En Windows, abrí dos terminales de Ubuntu (WSL 2) y ubicá ambas en la raíz del
repositorio. Si una terminal nueva usa otra versión de Node, ejecutá `nvm use`.

Para publicar Markdown, configurá `PINATA_JWT` en `apps/web/.env.local`
con permiso de subida pública. La variable se lee en el servidor de Vite.
Podés indicar el origen HTTPS de tu gateway en `PINATA_GATEWAY`.
La configuración de Pinata se aplica al reiniciar Vite.
[Flujo de publicación y verificación](11-propuestas-vinculantes.md#publicación-vigente-con-pinata).

En una terminal desde la raíz:

```sh
npm run anvil
```

Equivale a `anvil --host 127.0.0.1 --port 8545 --chain-id 31337`. Es una instancia nueva, sin persistencia. Las claves de Anvil son públicas de prueba; no reutilizarlas fuera del entorno local. Detener con Ctrl+C.

En otra terminal:

```sh
cast chain-id --rpc-url http://127.0.0.1:8545
cast block-number --rpc-url http://127.0.0.1:8545
curl --fail --silent --show-error \
  -H 'Content-Type: application/json' \
  --data '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}' \
  http://127.0.0.1:8545
npm run demo:local
npm run dev
```

Antes de `demo:local` se esperan `31337`, bloque `0` y resultado RPC `0x7a69`. El comando genera el manifiesto 5 y carga los datos mock. La web abre en [localhost:5173](http://127.0.0.1:5173); Vite falla si el puerto está ocupado para evitar cambiarlo silenciosamente. Detener con Ctrl+C. También se admite `npm run dev --workspace apps/web -- --host 127.0.0.1`.

Desde el navegador de Windows, abrí `http://127.0.0.1:5173`. Para firmar
operaciones, agregá la red de prueba a tu wallet con RPC
`http://127.0.0.1:8545` y chain ID `31337`.
[Acceso desde Windows a servicios de WSL](https://learn.microsoft.com/es-es/windows/wsl/networking#accessing-linux-networking-apps-from-windows-localhost).

En fase 0 la página solo identificaba el prototipo. Desde fase 4B consulta el RPC y permite operaciones locales mediante viem; ver la sección final de dashboard.

## Evidencia de cierre

- `npm install` y `npm ci`: instalación y restauración correctas; auditoría sin vulnerabilidades reportadas en ese momento. npm avisó de un script opcional no aprobado de `fsevents`; no impidió typecheck/build ni el arranque de Vite.
- `git submodule update --init --recursive`: referencias fijadas restauradas correctamente.
- Formato Solidity y build: correctos; compilación inicial de diez fuentes con solc 0.8.24.
- `forge test`: sin tests; no demuestra comportamiento de negocio.
- Typecheck y build Vite: correctos.
- `npm run dev`: arranque correcto en 127.0.0.1:5173 y pantalla comprobada en navegador con los avisos de fase 0 y tokens de prueba.
- Anvil en 127.0.0.1:8545: chainId 31337, bloque inicial 0 y JSON-RPC `0x7a69`.

Cierre histórico de fase 0, sin decisiones pendientes. El siguiente prompt en ese momento fue: [prompt 04 — membresía y gobernanza](../prompts/04-fase-1-membresia-gobernanza.md), con invocación separada.

## Cierre de fase 2A

Fecha: 2026-10-30. Implementada únicamente custodia mock y reservas; sin despliegues, PRs remotos ni cambios de frontend. La fase 1 se verificó primero con `npm run check`: 23 tests correctos y typecheck/build web correctos.

Comandos ejecutados durante esta entrega:

- `forge fmt --root contracts`: formato aplicado a contratos/tests nuevos y Governance.
- `forge build --root contracts`: compilación correcta con solc 0.8.24.
- `forge test --root contracts --match-path test/ClubTreasury.t.sol`: cierre de suite específica, 12 tests correctos, incluido fuzz con 256 casos y callback adversarial depósito/reconocimiento.
- `forge test --root contracts --match-path 'test/ClubTreasury*'`: corrida intermedia de la suite y el handler; detectó el nombre reservado `testFail*`, corregido posteriormente. También se corrigieron expectativas de eventos que abarcaban propuestas previas a la ejecución. No se omitieron estos tests.
- `npm run check`: cierre final correcto; ejecuta formato, build Solidity, todos los tests, typecheck y build web. **36 tests contabilizados, 0 fallos, 0 omitidos**, en cinco suites: 4 Registry, 18 Governance, 12 Treasury y dos suites de invariantes. Tres tests de fuzzing, 256 casos cada uno.
- Ambas suites de invariantes: 128 secuencias de profundidad 64, **8.192 llamadas por handler**, 0 reverts no capturados, `fail_on_revert = true`. Gobernanza verifica sus dos propiedades agrupadas; tesorería comprueba conservación y ausencia de doble reserva con modelo propio, distinguiendo depósitos y excedentes externos.

Cobertura funcional nueva: depósitos de varias cuentas, seis decimales, importes nulos, allowance y balance insuficientes, token que devuelve false después de transferir, revierte, no transfiere o entrega menos; rollback de balances, allowance y contabilidad. Creación y duplicados de categorías, autoridad, una aprobación insuficiente, enlace inválido/competidor/repetido, parámetros comprometidos en ID, expiración/versionado/replay, sobreasignación, liberación, reasignación, excedentes directos y reconocimiento parcial/total. Un callback que intenta reconocer el depósito como excedente revierte sin doble contabilización.

Advertencias revisadas del build final: `AST source not found` en el archivo preexistente de imports; `require-revert-in-loop` en validación fija de tres fundadores; `block-timestamp` para el vencimiento aprobado; `missing-zero-check` en Treasury, que rechaza dirección cero mediante `code.length == 0`; `incorrect-strict-equality` por la comprobación deliberada de recepción exacta del token. `non-reentrant-not-first` aparece porque `onlyGovernance` precede al guard: ese modificador solo compara `msg.sender` con una referencia inmutable y no realiza llamadas externas. Las advertencias `reentrancy-no-eth`/`reentrancy-events` señalan llamadas protegidas por ReentrancyGuard; Registry es inmutable y no tiene callbacks, y la ejecución queda marcada antes de la interacción con Treasury. No hubo errores de compilación. Estas verificaciones no son una auditoría de producción.

Archivos de código: `contracts/src/mocks/MockToken.sol`, `contracts/src/ClubTreasury.sol`, `contracts/src/ClubGovernance.sol`, `contracts/test/ClubTreasury.t.sol`, `contracts/test/ClubTreasury.invariant.t.sol`. Documentación sincronizada: README.md, docs/03-contratos.md, docs/04-roadmap.md, docs/06-decisiones.md, este documento y prompts/README.md. Se conservaron los archivos y el estado del índice preexistentes, sin crear commits.

Sin decisiones pendientes para 2A. Pagos, delegaciones, pausa y pruebas sobre cantidades ya gastadas corresponden a [prompt 06 — delegaciones y pagos](../prompts/06-fase-2b-delegaciones-pagos.md), con invocación separada.

## Cierre de fase 2B

Fecha: 2026-10-30. Implementada únicamente autoridad delegada, pagos y pausa. Sin despliegues, cambios de frontend, commits ni PRs remotos. Se conserva el índice preexistente y los archivos sin seguimiento.

Comandos y resultados ejecutados:

- `npm run check` antes de cambios: base 2A correcta, 36 tests, typecheck/build web correctos.
- `forge fmt --root contracts`: formato de las extensiones y tests.
- `forge build --root contracts`: compilación correcta.
- `forge test --root contracts --match-contract ClubPaymentsTest`: primera corrida detectó dos expectativas de revert ubicadas antes de crear propuestas; corregidas para observar la ejecución de la mutación. Corrida posterior: 11 tests correctos; se agregaron después dos pruebas adicionales, verificadas en el cierre completo.
- `forge test --root contracts`: corrida intermedia con invariantes ampliadas; conserva los dos fallos de expectativas anteriores, corregidos en el cierre. El handler de tesorería pasó 128 secuencias × 64 llamadas.
- `forge build --root contracts --sizes`: Governance 12.414 bytes de runtime y Treasury 7.783 bytes, ambos por debajo de 24.576 bytes.
- `npm run check` final: formato/build Solidity, regresión completa, typecheck/build web correctos. **49 tests, 0 fallos, 0 omitidos**, seis suites: Registry 4, Governance 18, Treasury 12, Payments 13 y dos suites de invariantes. Cuatro tests fuzz, 256 casos cada uno. Ambas invariantes: 128 secuencias, profundidad 64, **8.192 llamadas por handler**, 0 reverts no capturados, `fail_on_revert = true`.

Cobertura nueva: demo Cancha/Equipamiento con límite exacto/exceso, categoría equivocada, presupuesto agotado por pagos sucesivos, imposibilidad de liberar/reasignar cantidades gastadas, destinatarios/importes inválidos, vencimiento exacto, revocación/reemplazo y eventos; baja/reingreso y propuestas de generaciones anteriores; entrada/salida del consejo sin reactivar permisos de ninguna categoría; prohibición de delegar a consejeros y de autoampliar autoridad; propuestas anteriores a revocación/reemplazo invalidadas; payload comprometido en ID; pausa/reanudación con dos y tres aprobaciones, reducciones y membresía durante pausa, vencimientos continuos, rollback de ejecución fallida. Token adversarial devuelve false después de transferir, revierte, no transfiere, transfiere menos, reentra al pago o ejecuta una pausa previamente aprobada mediante callback: balances, contabilidad y estado de gobernanza se preservan ante el revert.

El handler de tesorería combina depósitos, transferencias directas, reconocimientos, reservas, liberaciones, reasignaciones, otorgamientos, revocaciones y pagos válidos/inválidos. Su modelo independiente resta pagos de A/B/restante y comprueba el saldo recibido y la vigencia de los permisos; no deriva los resultados esperados de Treasury. Los escenarios de tiempo, membresía, consejo y pausa se cubren en tests deterministas.

Advertencias revisadas: timestamps usados deliberadamente para vencimientos; igualdad estricta para transferencias exactas; guard posterior a `onlyGovernance` que solo compara una referencia inmutable; llamadas/eventos protegidos por el guard compartido y por `execute`; invalidación de época antes del cambio de consejo sin callbacks del módulo conocido. La advertencia de eventos de acceso señala el borrado de delegación, que sí emite `DelegateRevoked`. Las comprobaciones de referencias usan `code.length`; invalidación global solo admite Governance. La advertencia de lectura temporal en tests corresponde al uso deliberado de `vm.warp`. Persisten la validación del consejo fijo en loop y avisos de análisis estático ya registrados en 2A. No hubo errores de compilación; no equivale a una auditoría de producción.

Archivos modificados: `contracts/src/ClubTreasury.sol`, `contracts/src/ClubGovernance.sol`, `contracts/test/ClubTreasury.invariant.t.sol`, README.md, docs/03-contratos.md, docs/04-roadmap.md, docs/06-decisiones.md, este documento y prompts/README.md. Nuevo: `contracts/test/ClubPayments.t.sol`, que incluye el mock adversarial de pagos. Registry se reutiliza sin modificaciones.

Sin decisiones pendientes para 2B. Siguiente: [prompt 07 — campañas](../prompts/07-fase-3-campanas.md), con invocación separada. La demo completa en Anvil y el dashboard siguen en fases 4A/4B.

## Cierre de fase 3

Fecha: 2026-10-30. Implementada únicamente la fase 3 del prompt 07. Se conservaron archivos y estado del índice previos; sin commits, PRs remotos, despliegues ni cambios de frontend. La ejecución de la demo en Anvil corresponde al prompt 08.

Comandos y resultados ejecutados:

- `forge test --root contracts -q` antes de cambios: base 2B correcta, salida 0.
- `forge fmt --root contracts`: formato aplicado a Governance y archivos nuevos. Primera pasada detectó `partial`, palabra reservada usada en un test; se corrigió a `portion`.
- `forge test --root contracts --match-contract CommunityProjectsTest`: detectó una expectativa de `ProjectCreated` colocada antes de emitir las propuestas; se movió después de las aprobaciones y antes de `execute`.
- `forge test --root contracts --match-path 'test/CommunityProjects*'`: cierre específico correcto, **13 tests, 0 fallos, 0 omitidos**; 11 tests funcionales (incluido fuzz con 256 casos), una invariante agrupada y un recorrido determinista del handler que exige aportes, desembolso y reembolso exitosos. La corrida intermedia aún contenía la expectativa de evento anterior; la posterior pasó completa.
- `forge build --root contracts --sizes`: compilación correcta; runtime Governance **15.262 bytes**, Projects **4.971 bytes**, Treasury **7.783 bytes**, inferiores al límite de 24.576 bytes.
- `npm run check`: cierre completo correcto, salida 0. Ejecuta `forge fmt --root contracts --check`, `forge build --root contracts`, `forge test --root contracts`, typecheck y build web. **62 tests, 0 fallos, 0 omitidos**, ocho suites. Cinco tests fuzz, 256 casos cada uno. Las tres suites de invariantes completaron **128 secuencias × profundidad 64 = 8.192 llamadas por handler**, cero reverts no capturados y `fail_on_revert = true`.

Cobertura nueva: creación/enlace/pausa autorizados, enlace competidor/incorrecto/repetido, payload comprometido en ID, umbral 2/3, expiración/versionado/replay, creación vencida al ejecutar, beneficiario/importes/IDs inválidos, falta de allowance/balance, aportantes externos, meta exacta, sobreaporte rechazado, éxito un segundo antes del vencimiento y fracaso exactamente al vencer, éxito temprano conservado después del plazo, aportes múltiples acumulados, baja de socio sin confiscación, doble reembolso/desembolso rechazados, ejecutor público sin posibilidad de cambiar destinatario, pausa independiente y reembolsos disponibles. Dos campañas simultáneas se prueban junto con reservas/pagos de tesorería: ninguna puede gastar el saldo de la otra; excedentes directos no financian metas.

El token adversarial devuelve false después de transferir, revierte, no transfiere, transfiere menos o reentra en aporte/desembolso/reembolso. Se comprueba rollback de contabilidad, balances, allowance entrante y flags. Callbacks que intentan ejecutar una pausa previamente aprobada fallan por el guard compartido y revierten también `executed` de Governance.

El handler independiente modela tres campañas, tres aportantes, tiempo, pausa, transferencias directas y depósitos en Treasury. Conserva su propio historial de aportes/reembolsos/desembolsos, compara estados y saldos individuales y verifica Cᵢ = Oᵢ + Qᵢ + Dᵢ, O = suma Oᵢ y B = O + E. Comprueba balances de aportantes/beneficiario y aislamiento respecto de Treasury. Los rechazos esperados se verifican por selector; un resultado distinto falla la secuencia. Un test determinista adicional ejercita las tres rutas monetarias exitosas del modelo para evitar una comprobación puramente vacía.

Advertencias de build revisadas: timestamps deliberados para vencimientos; igualdad estricta para transferencias exactas; referencias cero rechazadas mediante `code.length`; guard después de `onlyGovernance`, que solo compara una referencia inmutable; retorno de `createProject` no consumido por Governance, porque `ProjectCreated` publica el ID; llamadas/eventos protegidos por `execute` y guard compartido. Se mantienen advertencias históricas de Treasury/Governance y lecturas temporales en tests con `vm.warp`. Compilación sin errores; estas pruebas no son una auditoría de producción.

Archivos nuevos: `contracts/src/CommunityProjects.sol`, `contracts/test/CommunityProjects.t.sol`, `contracts/test/CommunityProjects.invariant.t.sol`. Modificados: `contracts/src/ClubGovernance.sol`, `README.md`, `docs/03-contratos.md`, `docs/04-roadmap.md`, `docs/06-decisiones.md`, `docs/10-desarrollo-local.md` y `prompts/README.md`.

Sin decisiones pendientes. Siguiente: [prompt 08 — demo local](../prompts/08-fase-4a-demo-local.md), con invocación separada.

## Demo local — fase 4A

Desde la raíz, restaurar con `nvm use`, `git submodule update --init --recursive`
y `npm ci`. En una terminal iniciar una instancia nueva:

```sh
npm run anvil
```

En otra terminal:

```sh
npm run check
npm run demo:local
```

`demo:local` compila con Foundry, despliega, ejecuta seed y exporta/verifica
la trazabilidad. Sus partes se pueden invocar como `npm run demo:deploy`,
`npm run demo:seed` y `npm run demo:export`. Solo export es repetible sin
reiniciar; deploy exige bloque 0 y seed exige el estado recién desplegado.
El RPC predeterminado es `http://127.0.0.1:8545`; para otro puerto local usar
`DAFC_RPC_URL=http://127.0.0.1:18545 npm run demo:local`. Se rechazan URLs
externas, redirecciones HTTP, clientes distintos de Anvil y chainId diferente
de 31337. No se aceptan claves ni mnemonics por variables de entorno.

Para repetir: Ctrl+C únicamente en la terminal de Anvil que se inició para
esta demo, volver a ejecutar `npm run anvil` y luego `npm run demo:local`.
No cargar estado anterior. Direcciones iguales tras reiniciar no significan
que los artefactos sigan vigentes: regenerarlos siempre. Un seed interrumpido
queda marcado `seeding`; reiniciar todo, sin continuar parcialmente.
`demo:export` comprueba bloque/hash inicial, código, build/ABI y recibos antes
de regenerar el informe. Si falla, no usar los archivos anteriores como estado
actual. Las pruebas de esta entrega detuvieron solo las instancias propias.

### Cuentas y autoridad

Mnemonic público estándar de Anvil: `test test test test test test test test
test test test junk`, ruta `m/44'/60'/0'/0/i`. No usar estas cuentas fuera de
Anvil. El script deriva únicamente estas cuentas públicas, sin leer secretos.

| Índice | Etiqueta local | Uso |
| --- | --- | --- |
| 0, 1, 2 | presidente, secretario, vocal | Consejo inicial 2 de 3 |
| 3 | tesorero | Socio adicional, delegado de Cancha y luego revocado |
| 4, 5 | socioA, socioB | Socios adicionales, depositan 500 mock cada uno |
| 6, 7 | aportanteA, aportanteB | Externos sin membresía, financian campañas |
| 8 | beneficiario | Recibe alquiler y desembolso |
| 9 | desplegador | Despliega y ejecuta decisiones ya aprobadas, sin membresía |

Mint público solo para el mock. No hay autoridad residual de gobernanza del
desplegador: se comprueban rechazos de propuesta, alta directa y creación
directa de categoría. Presidente y tesorero sin delegación no pueden pagar.
Una aprobación no alcanza; repetirla revierte. Proponer no aprueba.

### Escenario y artefactos

Los diez pasos de aceptación se automatizan. La delegación del paso 2 se
completa después de crear categorías/presupuestos (pasos 3/4), por su
prerrequisito técnico. Dos socios depositan 1.000 mock en total; se reservan
300 para Cancha y 200 para Equipamiento. El tesorero recibe límite por pago
250 y vigencia de un día, paga alquiler de 200 y luego se revoca el permiso.
Se rechazan exceso de límite (251), de restante (101), categoría no delegada,
autoampliación y pago tras revocación. Cada negativo exige el error custom
exacto en simulación y un recibo revertido real; un error distinto detiene todo.

Dos campañas simultáneas con meta 100: la primera recibe 40+60 y desembolsa
100 al beneficiario fijo, manteniendo 50 de la segunda en custodia. Se rechazan
sobreaporte y segundo desembolso. Solo en Anvil se avanza hasta el vencimiento
exacto de la segunda, se rechaza aporte tardío y se devuelven 20+30 incluso en
pausa; se rechaza un segundo reembolso por cuenta. Se reanuda Projects al final.

Los JSON públicos en `deployments/` incluyen ABI, direcciones, chainId, bloque
inicial, cuentas, categorías, proyectos, hashes y evidencia de todos los
movimientos. Ver `deployments/README.md` para consumo en fase 4B. La web aún
no está conectada; los saldos y eventos se verifican por RPC y se exportan.

### Evidencia de cierre de fase 4A — 2026-10-31

- `npm run check` previo: salida 0; 62 tests, 0 fallos, 0 omitidos,
  formato/build Solidity y typecheck/build web correctos.
- `npm run demo:local` desde Anvil limpio: salida 0. **Diez pasos correctos,
  99 transacciones (17 reverts esperados), 119 eventos**, bloques 1 a 100
  (incluye un bloque de avance temporal sin transacción). Se repitió desde
  una segunda instancia limpia con los mismos conteos y saldos.
- La primera ejecución parcial detectó el getter incorrecto `nonce` en el
  script; se corrigió a `nextNonce`. No se modificaron los contratos para
  adaptar la demo. La repetición completa posterior pasó.
- `npm run demo:test-guards`: salida 0. Rechaza RPC externo, path remoto,
  HTTPS, chainId incorrecto y exportación contra una cadena reiniciada.
  Las instancias auxiliares usan puertos libres y se terminan en `finally`.
- Reintentar deploy y seed sobre la demo lista: ambos salen con error
  explícito antes de enviar transacciones; número de bloque sin cambios.
- `npm run demo:export`: reexportación con validación de recibos y eventos.
  Los errores inesperados no se aceptan como negativos correctos.

Estado final comprobado (tokens mock): Treasury B=A=800, R=300, F=500, E=0;
Cancha restante 100 y Equipamiento 200. Beneficiario recibe 200 de alquiler
más 100 de campaña. Projects B=O=0; campaña 1 Disbursed, campaña 2 Failed,
ambos aportantes reembolsados, permisos del tesorero revocados y Projects sin
pausa. La conexión de wallet y visualización de estos resultados quedan en 4B.

Archivos de esta fase: `scripts/local/{common,deploy,seed,export,verify-guards}.mjs`,
`deployments/{localhost.json,demo-report.json,README.md}`, `package.json`,
`README.md`, `docs/04-roadmap.md`, `docs/06-decisiones.md`, esta guía y
`prompts/README.md`. Se conserva el estado previo del índice y no se crean
commits ni PRs. No hay decisiones pendientes. Siguiente: prompt 09, con
invocación separada.

Regresión final: `npm run check` terminó con salida 0: **62 tests correctos,
0 fallos y 0 omitidos**, ocho suites; formato/build Solidity, typecheck y build
web correctos. Se conservan las advertencias de análisis estático ya registradas
para los contratos y tests preexistentes. `node --check` pasó para los cinco
módulos nuevos. Los JSON exportados corresponden a la segunda ejecución limpia;
tras detener esa instancia son evidencia histórica y deben regenerarse para
la siguiente sesión.

## Dashboard — fase 4B

Fecha: 2026-10-31. Implementada únicamente la fase 4B. Los contratos y sus
reglas permanecen como en fase 3; la interfaz consume artefactos públicos de
4A y lee datos vivos. No contiene claves ni un selector de cuentas Anvil.

### Uso de la interfaz

1. Levantar Anvil y generar la demo según la receta 4A. Si ya está generada,
   comprobarla con `npm run demo:export`; no reiniciar una cadena ajena.
2. Ejecutar `npm run dev` y abrir http://127.0.0.1:5173. Sin wallet se pueden
   consultar socios, consejo, presupuestos, campañas e historial.
3. Configurar una wallet EIP-1193 para Anvil, chainId 31337, RPC que figura en
   la pantalla (normalmente http://127.0.0.1:8545). Importar exclusivamente
   cuentas de prueba de Anvil desde la wallet. No introducir claves en la web.
4. Conectar y seleccionar cuentas desde la wallet. Las etiquetas locales de
   presidente/secretario/vocal/tesorero no conceden autoridad. El consejo
   vigente y las delegaciones efectivas se consultan on-chain.
5. Para depositar o aportar: autorizar primero el importe exacto ERC-20 y
   luego enviar el depósito/aporte. Usar punto decimal y hasta seis decimales;
   se rechazan exponentes, importes nulos y precisión excedente sin redondear.
6. Para acciones estructurales: proponer el efecto concreto, aprobar
   explícitamente desde dos consejeros distintos y ejecutar con cualquier
   cuenta. Proponer no aprueba. El umbral/versión vigentes determinan si una
   operación pendiente puede ejecutarse; fondos y permisos se revalidan.

La demo 4A termina con el tesorero revocado y dos campañas ya terminadas.
Para demostrar nuevos pagos, el consejo debe otorgar una nueva delegación;
para nuevos aportes, crear otra campaña. El reloj de Anvil fue avanzado por
la demo: usar la fecha de bloque mostrada como referencia para vencimientos.
La interfaz no amplía permisos automáticamente para facilitar la demostración.

Al regenerar artefactos, reiniciar Vite y recargar. Un build estático requiere
`npm run build` nuevamente. La interfaz bloquea despliegues incompletos,
reiniciados o con código distinto. Refresca cada diez segundos, al cambiar
cuenta/red y tras una transacción; también tiene actualización manual.

### Pruebas reproducibles de navegador

En Ubuntu, incluido Windows con WSL 2, después de `npm ci` instalá Chromium de
Playwright junto con sus dependencias de Linux:

```bash
npm exec --workspace apps/web -- playwright install --with-deps chromium
```

Para macOS, alcanza con `npm exec --workspace apps/web -- playwright install chromium`.
Estos pasos son para las pruebas automatizadas de navegador.
[Instalación de navegadores y dependencias de Playwright](https://playwright.dev/docs/browsers#install-system-dependencies).

Desde la raíz, con las dependencias y Chromium instalados:

```sh
npm run web:test
npm run check
```

Playwright está fijado a 1.56.1 (Chromium 141), compatible con macOS 13.
`web:test` requiere puertos 18545 y 15173 libres; falla si están ocupados.
Inicia exclusivamente su propio Anvil/Vite, regenera el escenario 4A y prueba
la aplicación con un proveedor EIP-1193 de pruebas que usa cuentas
desbloqueadas en ese Anvil. No firma con claves en la aplicación ni usa el
RPC 8545 existente para mutaciones. Al salir detiene sus procesos y restaura
ambos JSON de `deployments/`, incluso si fallan los tests.

Las capturas y trazas quedan en `apps/web/test-results/` (ignoradas por Git).
Los tests comprueban importes exactos y entradas inválidas; lectura pública;
cuenta/red y permisos; rechazo de firma; pendiente con automine desactivado;
revert minado con gas deliberadamente insuficiente y saldos intactos;
depósito, delegación con dos aprobaciones y ejecutor externo, pago válido y
exceso de límite, revocación, aporte/desembolso, reembolso en pausa y
artefactos obsoletos después de reiniciar el Anvil de pruebas.

Límites: los eventos se consultan en rangos de 2.000 bloques desde el despliegue
con paginación local de 20 eventos; se vuelve a recorrer el historial al
refrescar. Adecuado para este MVP local, sin indexador ni promesa de escala.
La validación de wallet se prueba con proveedor EIP-1193 inyectado, sin
certificar una extensión comercial específica. Los parámetros crudos del
historial usan unidades mínimas; los paneles monetarios usan decimales del
mock. Los cargos no prueban identidad única y los desembolsos no prueban
entrega real de bienes.

Archivos de fase 4B:

- `apps/web/src/App.tsx`, `styles.css`: composición del dashboard, conexión,
  estados de red/transacción y diseño adaptable.
- `apps/web/src/lib/{chain,amounts,transactions}.ts`, `lib/ui.tsx`: artefactos,
  validación de despliegue, estado/eventos, parseo entero, envíos y formularios.
- `apps/web/src/features/membership/Membership.tsx`,
  `treasury/Treasury.tsx`, `projects/Projects.tsx`, `activity/Activity.tsx`.
- `apps/web/tests/dashboard.spec.ts`, `apps/web/playwright.config.ts`,
  `scripts/local/test-dashboard.mjs`: pruebas y runner aislado.
- `apps/web/tsconfig.json`, `apps/web/package.json`, `package.json`,
  `package-lock.json`, `.gitignore`: typecheck de tests, dependencia fijada,
  comando de integración y exclusión de resultados temporales.
- `README.md`, `deployments/README.md`, `docs/02-arquitectura.md`,
  `docs/04-roadmap.md`, `docs/06-decisiones.md`, esta guía y
  `prompts/README.md`: uso, decisiones y cierre de fase.

### Evidencia de cierre de fase 4B

- `npm run demo:export` inicial: salida 0, 99 transacciones y 119 eventos de
  4A verificados contra el RPC 8545 que estaba disponible al iniciar.
- `npm run web:test` final: salida 0, **4 tests correctos, 0 fallos**, Chromium
  141, aproximadamente 1,5 minutos de tests, además del seed aislado. La
  regeneración previa vuelve a verificar los diez pasos de 4A, 99
  transacciones (17 reverts esperados) y 119 eventos.
- El recorrido UI usa socioA, presidente, secretario, desplegador externo,
  tesorero y dos aportantes. Deposita 12,345678 mock; autoriza límite 25,
  rechaza pago 26, paga 10 en Cancha y revoca el permiso; crea campaña de
  meta 10, aporta/desembolsa 10; crea otra de meta 10, aporta 3 y reembolsa
  íntegramente tras vencer, con Projects en pausa. Saldo libre final
  **512,345678**, reserva **290**, Cancha **90**, Equipamiento **200**;
  obligaciones de campañas **0**. Sin doble contabilización.
- Comprobados rechazo de firma, transacción pendiente con minería manual,
  revert real con recibo fallido y saldos intactos, cambio de cuenta/red,
  aprobación repetida deshabilitada, imposibilidad de ejecutar con una sola
  aprobación, pago deshabilitado tras revocar y segundo reembolso
  deshabilitado. El test final reinicia solo su Anvil y verifica que la web
  deje de mostrar saldos al detectar artefactos obsoletos.
- Inspección visual realizada sobre capturas reales desktop (1280 px), móvil
  (390 px) y recorrido completado. Se corrigió la tabla móvil: parámetros
  desplegables y scroll horizontal contenido. El test comprueba ausencia de
  desbordamiento horizontal de la página. No se certificó una extensión de
  wallet específica: se probó el protocolo EIP-1193 con el proveedor de tests.
- `npm run check` final: salida 0. Formato/build Solidity, **62 tests correctos,
  0 fallos y 0 omitidos**, ocho suites; tres handlers de invariantes con
  128 secuencias × 64 llamadas (8.192 cada uno), cero reverts no capturados;
  typecheck (incluye tests/config) y build web correctos.
- `npm audit`: salida 0, **0 vulnerabilidades**. `node --check` del runner:
  correcto. Build conserva avisos de análisis estático ya documentados de
  Solidity; Vite avisa por un bundle de ~592 kB y externalización de
  `node:worker_threads` en una dependencia de viem. Los recorridos reales
  pasan en navegador; no se declara optimización del bundle para producción.

Corridas intermedias: se corrigieron tipos de provider/JSON, el tipo del
artefacto incompleto durante seed y el nombre accesible de los selectores.
Una corrida agotó su tiempo esperando ese selector; se inspeccionó su traza,
se corrigió y la corrida completa posterior pasó. No se contabilizan esos
intentos como verificaciones exitosas.

El runner final cerró sus procesos de 18545/15173 y restauró los dos JSON de
4A. El RPC 8545 dejó de responder antes de la comprobación final:
`demo:export` final falló con `ECONNREFUSED`; no se atribuye a ese comando una
verificación exitosa ni se presume viva la cadena histórica. Para la próxima
sesión levantar Anvil nuevo y ejecutar `npm run demo:local` antes de abrir la
web. No se reiniciaron cadenas ajenas como parte de las pruebas.

Se conservó el índice Git preexistente. Sin commits ni PRs remotos; no hay
decisiones pendientes. Siguiente recomendado: [prompt 10 — evaluación
académica](../prompts/10-fase-5-evaluacion.md), con invocación separada.

## Cierre de fase 5

Fecha: 2026-10-31. El prompt 10 completa la evaluación académica del MVP local.
Se conservaron contratos, interfaz y el índice Git previo. Cambios de código:
dos pruebas de límites ya aprobados y un script de medición de recibos sin
transacciones. Sin cambios de arquitectura ni de alcance.

Verificaciones reales: `FOUNDRY_FUZZ_SEED=0xdafc10 npm run check` correcto
(64 tests Foundry, typecheck/build); `npm run web:test` correcto (cuatro tests,
demo de diez pasos regenerada); gas report, cobertura, guards y medición de
99 recibos correctos. Invariantes ampliadas con 256 secuencias × 128 pasos por
handler: 98.304 llamadas en conjunto, sin reverts no capturados. Cobertura
Solidity: 99,30 % líneas, 93,70 % ramas, 100 % funciones; no es auditoría de
seguridad. Comandos exactos, versiones, resultados y brechas de evidencia en
[evaluación](09-evaluacion.md).

El runner detuvo sus Anvil/Vite aislados y restauró los dos JSON anteriores;
estos son evidencia histórica, no confirmación de una cadena viva. Generar
una demo nueva antes de presentar. No se reiniciaron procesos ajenos ni se
desplegó fuera de Anvil. Sin defectos pendientes identificados contra los
criterios aprobados ni nuevas decisiones necesarias para esta fase.

## Guion de presentación — fase 5

La evaluación final y la matriz de aceptación están en
[evaluación](09-evaluacion.md); los riesgos en
[modelo de amenazas](08-modelo-amenazas.md). Este guion usa únicamente las
cuentas públicas de Anvil de la tabla anterior, sin datos personales.

### Preparación reproducible

1. Restaurar dependencias como al inicio de esta guía. Ejecutar `npm run check`.
2. En una terminal propia iniciar `npm run anvil` sobre una cadena nueva,
   bloque 0. Si 8545 está ocupado, usar un puerto local libre y establecer
   `DAFC_RPC_URL` para los scripts; no reiniciar una instancia ajena.
3. En otra terminal ejecutar `npm run demo:local`, luego `npm run demo:export`.
   Deben verificarse diez pasos, 99 transacciones y 119 eventos. Para medir
   gas de esa ejecución usar `node scripts/local/evaluate-receipts.mjs`.
4. Ejecutar `npm run dev` y abrir http://127.0.0.1:5173. Configurar la wallet
   con el mismo RPC/chainId 31337. Importar solo cuentas de desarrollo mediante
   la wallet; la web no recibe claves. Para repetir la demo, detener solo el
   Anvil propio, iniciar uno nuevo y regenerar artefactos; reiniciar Vite.

### Presentación sugerida (12–15 minutos)

| Tiempo | Participante / acción | Evidencia que mostrar |
| --- | --- | --- |
| 0–2 min | Auditor sin wallet: explicar objetivo, reglas y custodias | Dashboard público: Treasury B=A=800, R=300, F=500; Cancha=100, Equipamiento=200. Projects B=O=0; no sumar reservas a balance ni recaudación histórica a custodia actual. Solo tokens mock. |
| 2–4 min | Presidente, secretario y vocal: identificar tres cuentas distintas, umbral 2; tesorero en otra cuenta | Socios/consejo e historial del seed: altas, presupuestos, aprobación explícita y rechazos de deployer/presidente sin permiso. El vocal tiene igual peso y puede sustituir al secretario como segundo aprobante. |
| 4–7 min | Presidente propone **nueva delegación** del tesorero en Cancha, límite 25, vencimiento futuro según timestamp de bloque | La demo termina con el permiso revocado: no hay que asumirlo activo. Presidente aprueba: ejecución aún deshabilitada. Cambiar a secretario (o vocal), aprobar la misma operación; un tercero puede ejecutarla. Proponer no aprueba y repetir una aprobación no suma. |
| 7–9 min | Tesorero intenta pagar 26 y luego paga 10 a beneficiario de demo | 26 rechaza `LimitExceeded`; 10 confirma. Cancha 90, R=290, B=A=790, F=500 si no se hicieron depósitos adicionales. El cargo no permite ampliar presupuesto. |
| 9–10 min | Consejo revoca delegación con dos aprobaciones y ejecución | Nuevo pago deshabilitado; historial conserva el pago previo. Mostrar `npm run demo:local`/informe para el revert real tras revocar; no saltar controles UI para forzar una transacción. |
| 10–12 min | Auditor muestra campañas de la demo | Campaña 1: meta exacta 100, éxito, desembolso único fijo. Campaña 2: 50 de meta 100, vencimiento y reembolsos 20/30 incluso en pausa; recibos y eventos en informe. Que el beneficiario recibió mock no demuestra entrega de equipamiento. |
| 12–15 min | Explicar resultados y límites de evaluación | Matriz, cobertura, gas y pruebas de pérdida de clave/colusión. Fraccionar pagos puede consumir todo el restante; umbral 3 y una clave perdida bloquean gobernanza. No se prueba identidad única, entrega real ni cumplimiento legal. |

Las campañas del seed ya terminaron y no se editan. Para mostrar aportes en
vivo, el consejo puede crear una campaña nueva con meta 10 y fecha futura,
aprobar con dos cuentas y ejecutar; un aportante externo autoriza ERC-20 y
aporta exactamente 10, y cualquier cuenta desembolsa al beneficiario fijo.
El reembolso al vencimiento se demuestra de forma reproducible con
`npm run web:test`: su instancia aislada controla el tiempo y comprueba el
recorrido completo. No usar el reloj del sistema como referencia: el seed
adelanta el tiempo de Anvil. El runner conserva los JSON de la demo de la
presentación y detiene solo sus procesos.

Para mostrar los límites con tests aislados:

```sh
forge test --root contracts --match-test 'test(LostKey|Colluding)' -vv
forge test --root contracts --match-test testDemoCanchaEquipamientoMultiplePaymentsAndExhaustion -vv
```

El [cierre de fase 5](09-evaluacion.md#estado-final-y-límites) sustituye la
indicación histórica de «siguiente prompt 10». La secuencia aprobada termina
aquí; nuevas funciones requieren una propuesta de alcance.

## Cierre B/12 — contrato de consultas

Fecha: 2026-11-01. Prompt 12 ejecutado conforme a V1–V8. Contratos, snapshots
históricos, enlace/apertura por umbral y exportación implementados. Sin cambios
al código web, Treasury ni Projects. Sin despliegues públicos ni PRs remotos.

Reproducción desde la raíz con las herramientas fijadas al principio de esta guía:

```sh
FOUNDRY_FUZZ_SEED=0xdafc12 npm run check
forge test --root contracts --gas-report --no-match-path 'test/*.invariant.t.sol' --fuzz-seed 0xdafc12
forge build --root contracts --sizes
npm run web:test
npm run demo:test-guards
npm run voting:test
```

Todos terminaron con salida 0. [Evidencia B/12](evidencia/votacion/contrato/README.md)
con configuración, logs, ABI/manifiesto e informes de las dos demos de esta fase.

| Verificación ejecutada | Resultado |
| --- | --- |
| `npm run check` con semilla 0xdafc12 | Formato/build Solidity, 76 tests en diez suites (0 fallos/omitidos), typecheck y build Vite correctos |
| Invariantes incluidas en check | Cuatro handlers, 128 secuencias × 64 pasos cada uno; 8.192 llamadas por handler, 32.768 totales, sin reverts no capturados |
| Gas report sin handlers | 71 tests funcionales correctos; incluye seis funciones fuzz × 256 casos, una nueva para búsquedas históricas |
| Tamaños runtime optimizados | Governance 18.957 B, Registry 1.926 B, Voting 4.682 B; Treasury 7.783 B, Projects 4.971 B y MockToken 1.883 B; todos bajo 24.576 B |
| `npm run web:test` | Cuatro tests Chromium correctos sobre esquema 2; demo base en Anvil propio, restauración de los JSON originales al salir |
| Guardas existentes | RPC externo/path/HTTPS, cadena incorrecta e instancia reiniciada rechazados |
| `npm run voting:test` | Anvil propio en puerto disponible y carpeta temporal; demo base con diez pasos, 104 recibos y 125 eventos. Demo Voting con 27 recibos, cinco eventos (una apertura y cuatro votos), N=6, S=2/C=1/A=1, resultado Favorable |
| Guardas nuevas de exportación | Esquema antiguo y ABI/build/código de Voting alterados rechazados; referencias Governance/Voting/Registry verificadas en `load` |
| Conservación | 30 archivos de evidencia histórica, fuentes web y custodias cotejados contra SHA256SUMS de fase 5, todos idénticos |

El modelo nuevo de invariantes almacena admisiones y votos independientemente del
contrato. Tras cada paso comprueba revisión inicial, actual y una revisión histórica
muestreada; todos los campos/votos de consultas abiertas y cerradas, aislamiento,
quórum y resultado estable. El fuzz de Registry recorre todas las revisiones de
hasta 96 mutaciones. Escrituras críticas no recorren socios; lecturas históricas
son binarias. No se ejecutó un benchmark de millones de checkpoints ni cobertura
adicional: la cobertura histórica de fase 5 no evalúa Voting.

Casos deterministas VOT-01–11 de contrato en `ClubVoting.t.sol`: umbral 2/3 y 3/3,
replay, dominio/versión/expiración, enlace competidor, errores de parámetros e IDs,
metadatos y eventos, siete filas numéricas de la especificación, snapshots dentro
del mismo bloque, baja antes/después, múltiples reingresos, cambio de consejo,
cooldown en −1/exacto, cierre en −1/exacto, conservación de fondos/permisos y
reembolsos durante pausa. Regresiones completas del MVP incluidas. VOT-08 de UI
y VOT-12 siguen pendientes del prompt 13; no se declara aceptación integral.

Gas real de la demo adicional: ejecución Governance que abre la consulta **373.053**;
cuatro votos exitosos **87.816 / 87.848 / 90.435 / 70.716**. Estos recibos incluyen
costo intrínseco y contexto concreto, no representan máximos ni precio monetario.
Propuesta/aprobaciones de apertura son transacciones adicionales, conservadas en
`voting-report.json`. El gas report Foundry mezcla éxitos/rechazos y contextos de
tests; no usar su media como costo de una apertura exitosa.

Persisten avisos de análisis estático: timestamps para vencimientos, comparación
de balances exactos, código/referencias y lecturas de tiempo en tests. El cero de
Governance/Registry se rechaza por `code.length`; el linter también señala la
asignación de referencias inmutables. Vite conserva los avisos de bundle >500 kB y
externalización de node:worker_threads. No impidieron verificaciones; no se afirma
seguridad de producción.

### Demo y artefactos de B/12

`npm run voting:test` (alias `npm run demo:voting`) compila y arranca exclusivamente
su Anvil en loopback/31337, con salida temporal vía `DAFC_OUTPUT_DIR`. No resetea
RPC ajeno ni reemplaza `deployments/localhost.json` o `demo-report.json`. Al terminar
copia evidencia nueva a `docs/evidencia/votacion/contrato/` y detiene solo sus hijos;
los hashes describen una cadena efímera ya detenida. Las nuevas corridas reemplazan
solo esa evidencia B/12, nunca fase 5. No correr dos evaluaciones contra la misma
carpeta de evidencia a la vez.

La demo parte de los seis socios base, abre por dos consejeros, consulta sin wallet,
rechaza externo, admite esa cuenta tarde y vuelve a rechazar su voto; votan consejero,
tesorero, socio dado de baja y otro socio; reingreso no permite repetir. Avanza su
reloj al cierre y rechaza el voto tardío. Compara saldos, reservas, obligaciones,
permiso de tesorero, versión y umbral antes/después. La rutina con avance de reloj
exige el entorno explícito del runner; invocar directamente `voting-demo.mjs` falla.

La demo base exporta 104 recibos/125 eventos nuevos; no confundirlos con los
99/119 históricos. Se añadió despliegue/enlace de Voting y no se alteraron las
reglas de los diez pasos. El esquema 2 contiene seis ABI/direcciones/hashes y sus
referencias; el 1 conserva significado histórico. Para generar un nuevo artefacto
interactivo de raíz usar `npm run demo:local` solo con Anvil propio limpio según la
receta previa. No hay actualización en caliente, migración de historia ni de fondos.

Los bytes públicos de metadatos están en `deployments/content/consultation.json`,
incluido salto final; el reporte conserva su keccak256 y título. URI example.org
ilustrativa, sin disponibilidad externa afirmada. Servir y verificar una copia
HTTPS/IPFS, controlar descarga/esquema/renderizado, wallet y flujos Voting en web
corresponde al prompt 13. La web actual conserva el MVP y no implementa la UI de
consultas. Identidad off-chain, votos públicos, agenda del consejo, admisiones previas,
colusión y pérdida de claves siguen siendo límites aceptados. No hay garantías de
persona única, voto secreto, entrega de bienes o cumplimiento legal.

Sin decisiones V1–V8 pendientes. **Siguiente recomendado: prompt 13**, únicamente
con invocación separada. No se ejecutaron prompts 13–16.

## Cierre C/13 — dashboard de consultas

Fecha de sesión: 2026-11-01. Interfaz real sobre B/12; contratos sin cambios.
[Evaluación de la extensión](09-evaluacion.md#evaluación-c13--interfaz-consultiva)
y [evidencia nueva](evidencia/votacion/dashboard/README.md). Las secciones
anteriores describen sus respectivas entregas históricas.

### Demo reproducible de consultas

```sh
FOUNDRY_FUZZ_SEED=0xdafc13 npm run check
npm run web:test
```

`web:test` inicia sus propios Anvil/Vite en 18545/15173 y el servidor estático
HTTPS de contenido en 19443; los tres puertos deben estar libres. Requiere
OpenSSL y Chromium de Playwright ya instalado. La copia JSON se descarga
realmente desde HTTPS local; únicamente los contextos de prueba aceptan el
certificado de desarrollo autofirmado. Los fallos de contenido se reproducen
mediante respuestas interceptadas; las consultas, votos, permisos y fondos
se leen/escriben en Anvil real. El proveedor EIP-1193 de tests usa cuentas
públicas desbloqueadas, sin claves en la aplicación.

El runner regenera los diez pasos base (104 recibos/125 eventos en B/12),
ejecuta Voting con snapshots/reversiones entre casos, verifica un manifiesto
esquema 1 sin Voting y finalmente los cuatro tests previos de tesorería/campañas.
La prueba de instancia obsoleta resetea exclusivamente su propio Anvil al final.
Se restauran los dos JSON originales de raíz y se detienen los procesos propios.
Las capturas de Voting se conservan antes de que Playwright limpie sus temporales.
No correr dos runners que compartan puertos/artefactos al mismo tiempo.

Para presentación manual, iniciar Anvil propio nuevo, ejecutar `npm run demo:local`
y `npm run dev` según la receta anterior. En otra terminal ejecutar
`npm run demo:content`, que imprime URI y keccak256 de
`deployments/content/consultation.json` (incluye salto final). Solo sirve ese
archivo genérico y elimina su certificado/clave TLS temporal al salir. La URI
es `https://127.0.0.1:19443/consultation.json`; no se afirma disponibilidad externa.
Confiar únicamente en ese certificado local de desarrollo desde el navegador
de la demo, o usar «Verificar copia JSON local» para los mismos bytes. HTTPS
público real con CORS o IPFS mediante gateway son alternativas de transporte;
la UI siempre verifica el compromiso on-chain.

1. Auditor sin wallet abre Consultas: ve lista/detalle público y el aviso
   «Consulta no vinculante: no autoriza gastos ni modifica permisos».
2. Presidente propone apertura en Consultas con el título del JSON, URI, hash
   y 3 días enteros (7 recomendado). Proponer no aprueba ni fija el padrón.
3. En Socios y consejo, presidente aprueba la operación; una aprobación no
   permite ejecutar. Secretario/vocal aprueba la misma operación y cualquier
   cuenta puede ejecutarla. El contrato verifica cooldown de 24 horas entre
   aperturas exitosas y fija revisión/N al ejecutar.
4. Descargar/verificar contenido, o seleccionar la copia JSON pública local.
   Ante fallo, hash, plazos y conteos continúan visibles; no se inventan textos.
5. Presidente vota Sí, tesorero No, socioA Abstención y socioB Sí. Todos pesan
   uno. Cambiar cuenta/red invalida el snapshot; la wallet debe apuntar a la
   misma instancia. Una wallet externa o admitida después de abrir no vota.
6. Mostrar padrón fijo N=6, participación 4/6, quórum 3 y conteos todavía
   parciales. Baja posterior conserva elegibilidad; reingreso no permite
   repetir. «No emitido» es distinto de «Abstención».
7. `web:test` demuestra el cierre exacto adelantando solo su Anvil efímero:
   resultado favorable 2/1/1, voto tardío deshabilitado y fondos/permisos
   idénticos. No se incluye un botón de avance de reloj en la aplicación.
   También prueba sin quórum, empate y solo abstenciones como sin conclusión.
8. Resultado favorable no habilita pagar ni amplía autoridad. El consejo
   mantiene sus acciones tipadas. La justificación de apartamientos sigue
   siendo obligación organizativa sin canal institucional exigible en A–C.

La UI consulta eventos en tramos de hasta 2.000 bloques y vuelve a leer el
historial al refrescar; no se promete escala ni autenticación de infraestructura.
No hay votos secretos, prueba de persona única ni garantías de entrega real.

### Verificación ejecutada de C/13

- `FOUNDRY_FUZZ_SEED=0xdafc13 npm run check`: salida 0; 76 tests Foundry,
  diez suites y cuatro handlers (32.768 llamadas), typecheck/build correctos.
- `npm run web:test`: salida 0; seis tests Voting, uno de compatibilidad y
  cuatro originales: 11 correctos. Demo base 104 recibos/125 eventos; caso UI
  favorable 2/1/1 con N=6, sin cambios de custodias/permisos. Seis tests Voting
  en 3,1 minutos, compatibilidad en 7 segundos y regresión en 1,9 minutos,
  además de despliegue/seed; duraciones orientativas de esta ejecución.
- `npm run demo:test-guards`: salida 0; red/RPC/instancia inválidos rechazados.
- `npm run build` tras restaurar el manifiesto original esquema 1: incluye
  typecheck para fuentes/tests; salida final en `build.txt`.
- Inspección visual desktop/móvil/cierre, enlaces locales y sintaxis de ambos
  scripts correctos. 47 archivos de contratos/evidencia histórica conservados;
  runner comprueba restauración exacta de ambos JSON de raíz.

Código nuevo en `features/voting/`, `tests/{voting,legacy}.spec.ts`,
`tests/helpers.ts` y `scripts/local/serve-content.mjs`. Integración en
`lib/chain.ts`, App/estilos, Membership/Activity, runner/config de Playwright,
refactor de helpers del test anterior y comando `demo:content` en package.json.
Se reutiliza `lib/transactions.ts` con simulación/guardas existentes; App prolonga
el bloqueo hasta terminar el refresco. Documentos 01–10, README e índice de
prompts reflejan C/13 sin reescribir evidencia histórica ni contratos.

Sin decisiones necesarias pendientes para C/13, commits ni PRs. Siguiente
recomendado: completar la especificación del prompt 14 (P1–P7 aprobadas), con
invocación separada. No se implementaron fichas versionadas ni respuestas.

## Cierre E/15 — fichas estructuradas

Fecha de sesión: 2026-11-01. Implementación del prompt 15 dentro de D/14/P1–P7,
sin cambios a Solidity, ABI, manifiestos 1/2 ni autoridad económica.
[Evaluación](09-evaluacion.md#evaluación-e15--fichas-estructuradas),
[aceptación](05-criterios-aceptacion.md#aceptación-e15--fichas),
[evidencia](evidencia/propuestas/fichas/README.md).

### Demo reproducible de fichas

Desde Anvil propio nuevo y las versiones fijadas al inicio de esta guía:

```sh
npm run demo:local
npm run demo:proposals
npm run demo:content
```

En otra terminal `npm run dev`. `demo:proposals` no hace transacciones: comprueba
manifiesto ready/instancia y genera copias editoriales con contexto/captura
reales. Imprime título, URI y keccak256 de calendario, equipamiento v1 y v2.
El servidor carga su allowlist al arrancar: iniciarlo después de generar las
copias. Certificado temporal de desarrollo; confiar explícitamente en él solo
para la demo local o usar la verificación de copia JSON. No hay hosting público
ni servicio de publicación automática.

1. Auditor sin wallet descarga un borrador desde Consultas. Se edita fuera de
   cadena; descargar no publica nada. [Plantillas y política de copias](../deployments/content/proposals/README.md).
2. Presidente completa apertura con valores de `demo:proposals`, duración 3–14
   días. UI verifica descarga o copia local exacta antes de proponer; proponer
   no aprueba ni abre. Sin datos personales ni promesa de autoría certificada.
3. Dos consejeros aprueban por separado; tercero ejecuta. Consultas muestra ID
   real, padrón, hash y estado independiente. Descargar/verificar ficha permite
   examinar problema, objetivo, alternativas, riesgos, resultado y criterios.
4. La ficha de equipamiento pide 120 mock; captura y restante actual se leen por
   separado. El consejo puede liberar presupuesto por su operación habitual;
   la UI señala diferencia/insuficiencia al actualizar, sin reservar fondos.
5. Para votar el cambio de costo se conserva v1 y abre otra consulta con v2,
   después del cooldown. No se sustituye el contenido de la consulta original.
   Cargar explícitamente su predecesora permite contrastar la cadena editorial.
   Si falta copia, muestra historial no verificado. Colisiones cargadas muestran
   los hashes sin elegir una versión canónica. No hay descarga de eslabones.
6. Calendario usa spending=null; sin importe ficticio. Ficha, consulta y ausencia
   de registro institucional permanecen separados. El prompt 16 todavía no está
   implementado; una ficha no permite asignar fondos ni acredita ejecución.

La prueba automatizada adelanta solo el Anvil efímero propio para abrir tres
consultas, nunca el RPC de una presentación ajena. `npm run web:test` usa
18545/15173/19443; no ejecutar runners concurrentes ni `npm run check` mientras
se regenera el manifiesto, que pasa temporalmente por estado deployed.
Guarda evidencia E/15, restaura exactamente los dos JSON de raíz y el catálogo
previo, y detiene solo sus procesos. Copias públicas versionadas se conservan.

### Archivos de E/15

- `apps/web/src/features/voting/{proposal.ts,ProposalSheet.tsx,metadata.ts,Voting.tsx}`
  y `apps/web/src/lib/chain.ts`: esquema, lector, historia, apertura y captura.
- `apps/web/tests/{proposals,voting}.spec.ts`: cinco casos nuevos y adaptación
  de aperturas previas a la verificación de bytes; suites existentes conservadas.
- `scripts/local/{prepare-proposals,serve-content,test-dashboard}.mjs` y
  `package.json`: generación editorial, allowlist y runner aislado con opción
  `--proposals-only` para repetir únicamente las pruebas afectadas.
- `deployments/content/proposals/`, `deployments/README.md`, README/índice de
  prompts y documentación 02–06/08–10; evidencia nueva bajo
  `docs/evidencia/propuestas/fichas/`. No se modifican contratos, ABI, lockfile,
  dependencias o estilos; se reutiliza el layout responsive existente.

### Verificación ejecutada de E/15

Todas las corridas finales terminaron con salida 0:

| Comando | Resultado |
| --- | --- |
| `npm run web:test` | 16 tests Chromium: cinco de fichas, seis Voting, uno manifiesto 1 y cuatro de tesorería/campañas. Base de diez pasos regenerada en Anvil propio y artefactos restaurados |
| `npm run web:test -- --proposals-only` | Cinco casos de fichas nuevamente correctos después del ajuste de historia: hash antes de parsear, sin título on-chain ficticio para copias editoriales. Evidencia final de tres consultas y 17 recibos exitosos, cuatro operaciones Governance (tres aperturas y una liberación independiente) |
| `FOUNDRY_FUZZ_SEED=0xdafc15 npm run check` | Formato/build Solidity, 76 tests en diez suites sin fallos/omitidos; cuatro handlers con 128×64 pasos cada uno (32.768 llamadas), typecheck y build Vite correctos |
| `npm run demo:test-guards` | RPC externo/path/HTTPS, cadena incorrecta e instancia reiniciada rechazados |
| Comprobaciones de scripts/documentos/artefactos | Tres scripts con sintaxis correcta; 15 documentos y 184 enlaces locales/anclas correctos; tres hashes/consultas/capturas contrastados; 65 archivos protegidos idénticos; índice Git y JSON originales conservados |

Se inspeccionaron capturas desktop y móvil de 390 px, sin scroll horizontal.
Los avisos de Vite por externalización de `node:worker_threads` y chunk de
617,55 kB permanecen; no se afirma optimización ni seguridad de producción.
No se ejecutó cobertura ni nuevo gas report, porque Solidity no cambia.

Intentos intermedios corregidos: import de JSON requerido por Node, fixture de
URI con un byte de más y check lanzado durante seed que encontró el manifiesto
transitorio sin categorías. El conflicto de nombre Proposal/proposal se resolvió
con `ProposalSheet.tsx`. No se cuentan esos intentos como verificaciones exitosas.
La corrida final del check se realizó después de restaurar los artefactos.

Sin decisiones necesarias pendientes, commits ni PRs remotos. Autoría,
veracidad, disponibilidad, identidad única y entrega siguen sin certificación.
Historia/colisiones solo se contrastan para copias cargadas explícitamente.
**Siguiente recomendado: prompt 16**, por invocación separada. No se implementa
registro de respuestas, acción 18 ni seguimiento de entrega al cerrar E/15.

## Cierre F/16 — respuesta y trazabilidad

Fecha de sesión: 2026-11-01. Implementa únicamente prompt 16 dentro de D/14 y
P1–P7 aprobadas. Registro por umbral dentro de Governance, justificación,
historial, plazos organizativos y referencias completas a operaciones reales.
[Evidencia nueva](evidencia/propuestas/respuestas/README.md) y
[evaluación](09-evaluacion.md#evaluación-f16--respuesta-y-trazabilidad).
Las secciones anteriores conservan sus fechas/estados históricos.

### Reproducción F/16

```sh
FOUNDRY_FUZZ_SEED=0xdafc16 npm run check
npm run responses:test
npm run web:test
npm run demo:test-guards
forge build --root contracts --sizes
```

Requiere las herramientas fijadas al principio de esta guía y Chromium de
Playwright. `responses:test` arranca Anvil propio en puerto libre, salida
temporal e índices conservados. `web:test` usa 18545/15173/19443 libres y
restaura manifiesto, informe base, informe de respuestas e índices anteriores.
No ejecutar ambos runners simultáneamente: comparten índices públicos de copias.
Los avances de reloj se limitan al Anvil aislado de cada runner. No se resetean
RPC ajenos. `web:test -- --responses-only` repite solo los casos de F.

Para demo manual, Anvil propio nuevo → `npm run demo:local` →
`npm run demo:proposals` → `npm run demo:content` → `npm run dev`.
Ahora `demo:local` genera manifiesto 3 y Governance nuevo: no hay actualización
en caliente, migración de fondos o historia. Raíz conserva artefactos históricos
al terminar las pruebas; regenerarlos antes de una presentación interactiva.

1. Abrir la ficha de equipamiento por umbral, verificar JSON, votar y esperar
   el cierre real (3–14 días). Las pruebas adelantan exclusivamente su Anvil.
2. Preparar/publicar JSON de respuesta usando el [borrador](../deployments/content/responses/README.md),
   con consulta/hash y ficha/versión reales, motivo, orientación definitiva,
   posición calculada y conflictos genéricos. Sin datos sensibles.
3. Presidente propone desde Consultas cargando URI y copia exacta. Proponer no
   suma aprobación ni crea respuesta. Presidente y secretario/vocal aprueban
   por separado desde Socios y consejo; se verifican bytes antes de aprobar.
4. Cualquier cuenta ejecuta, sin cambiar parámetros. Mostrar ancla de consejo,
   hash/fecha/versión, justificación y estado separado de resultado consultivo.
   La lectura pública no requiere wallet. JSON ausente/alterado conserva ancla.
5. Aceptar inicialmente con operations=[] es válido. Asignar 120 mock mediante
   la operación presupuestaria habitual. Una segunda respuesta con predecesor
   correcto puede referenciar ID/acción/payload completos de esa operación.
   La respuesta anterior permanece. Asignación no es pago ni entrega de bienes.
6. La demo automatizada añade calendario aceptado con apartamiento de una
   orientación desfavorable y equipamiento v2 diferido sin quórum. Navegador
   también sustituye por rechazo real y comprueba silencio/revisión vencidos.
7. Reloj/plazos vienen del bloque del snapshot, con zona visible. dueAt y
   reviewAt siguen vigentes para el consejo entrante; no producen sanción,
   aceptación ni gasto automático. Reemplazos requieren nueva respuesta aprobada.

### Archivos F/16

- `contracts/src/ClubGovernance.sol`, `interfaces/IClubVoting.sol` y nuevos
  `contracts/test/ClubCouncilResponses{,.invariant}.t.sol`.
- `apps/web/src/features/voting/{response.ts,Responses.tsx,operationReferences.ts}`;
  integración en `metadata.ts`, `proposal.ts`, `ProposalSheet.tsx`, `Voting.tsx`,
  `lib/{chain,responseBuild}.ts`, Membership y estilos. Activity ya presenta eventos por ABI.
- `scripts/local/{responses-demo,test-responses}.mjs`, integración en
  `{common,deploy,export,serve-content,test-dashboard,export-response-build}.mjs` y `package.json`.
- `apps/web/tests/{responses,responsesCompatibility}.spec.ts`; locadores de fichas y
  destinos de evidencia de regresión adaptados. No cambia reglas de sus casos.
- Copias/plantilla en `deployments/content/responses/`, documentación 01–10,
  README e índice de prompts. Evidencia nueva separada, sin commits ni PRs.

### Límites F/16

El registro acredita aprobación por umbral y compromiso de contenido; no prueba
verdad, autoría de la ficha, ausencia real de conflictos, persona única,
disponibilidad permanente, causalidad económica, bienes, pagos fiat o legalidad.
Colusión, censura, demora, diferimientos sucesivos y pérdida de claves conservan
sus límites. Una llamada directa puede registrar contenido inválido; el cliente
no lo promueve a justificación verificada. Si falla la ficha, las referencias
permanecen declaradas aunque el hash de justificación se verifique. Si falla la
validación de RPC/instancia, la aplicación retira el snapshot y bloquea escrituras.
Historial/eventos crecen; no se midió escala ni nueva cobertura de líneas.

Sin decisiones necesarias pendientes. La serie 11–16 termina aquí: no hay
siguiente prompt aprobado. Seguimiento de entrega, hitos o nuevas facultades
requieren propuesta separada.

### Resultados ejecutados F/16

Todas las corridas finales siguientes terminaron con salida 0:

| Comando / comprobación | Resultado real |
| --- | --- |
| `FOUNDRY_FUZZ_SEED=0xdafc16 npm run check` | Formato/build Solidity, **88 tests** en doce suites, sin fallos/omitidos; typecheck y build Vite correctos |
| Invariantes incluidas | Cinco handlers, 128 secuencias × 64 pasos: **40.960 llamadas**, sin reverts no capturados; modelo nuevo de respuestas: 8.192 |
| `npm run web:test` | **22 tests Chromium**: cinco respuestas, cinco fichas, seis Voting, uno manifiesto 2, uno manifiesto 1 y cuatro tesorería/campañas. Artefactos/índices restaurados |
| `npm run responses:test` | Anvil propio/puerto libre; diez pasos base, 104 recibos/125 eventos; tres consultas y cuatro respuestas reales; 48 recibos adicionales (diez reverts esperados). Nueve alteraciones de esquema/capacidad/ABI/build/código/referencias rechazadas |
| `npm run demo:test-guards` | RPC externo/path/HTTPS, cadena incorrecta y exportación contra cadena reiniciada rechazados |
| `forge build --root contracts --sizes` | Runtime Governance **22.914 B**, margen 1.662 frente a 24.576. Registry 1.926, Treasury 7.783, Voting 4.682, Projects 4.971 y MockToken 1.883 B |
| `forge test --root contracts --match-contract ClubCouncilResponsesTest --gas-report --fuzz-seed 0xdafc16` | Diez tests funcionales correctos; reporte separado, sin confundir media de éxitos/rechazos con recibo exitoso |
| Integridad/documentos | Quince documentos y 212 enlaces locales/anclas correctos; setenta archivos protegidos idénticos (evidencia histórica, Voting/custodias, índice Git y dos JSON originales). ABI Voting exactamente igual a B/12 |

Gas real de las cuatro transacciones de registro en el runner aislado:
**490.991 / 493.803 / 491.003 / 511.006**. Incluye costo intrínseco y contexto
concreto; propuesta y aprobaciones son transacciones adicionales. No es máximo,
precio monetario ni prueba de escala. Cada recibo se enlaza al evento completo
y operación registrada en `contrato/responses-report.json` y `gas-recibos.json`.

Se inspeccionaron capturas reales desktop, móvil de 390 px y diferimiento;
sin desbordamiento horizontal. Se corrigió contraste hover y se muestran
orientación/posición en español y zona horaria visible. Provider EIP-1193 de
pruebas; no se certifica una wallet comercial. Vite conserva avisos por
externalización de node:worker_threads y bundle de 633,41 kB; compilación correcta.
Persisten avisos Solidity por timestamps deliberados, checks de balances y
referencias, y manipulación de reloj de tests; no hubo errores de compilación.

Intentos intermedios corregidos: tipos IERC20/nombre claimRefund del handler,
import JSON con export default para Node (luego reemplazado por fingerprints
pequeños generados), aserción de botón oculto tras cambiar red y colisión del
filtro Playwright `legacy.spec.ts` con el nombre del nuevo test. El archivo se
llama `responsesCompatibility.spec.ts`. No se cuentan esos intentos como éxitos;
la corrida completa final es la de 22 tests conservada en evidencia F.

## Cierre UI-A/17 — rutas y navegación

Fecha: 2026-11-02. Prompt 17 dentro de ADR-015. Una aplicación con proveedor
único y layout compartido; solo se monta la pantalla seleccionada. No hay scroll
que encadene todos los módulos. Inicio presenta únicamente estado verificado;
el tablero completo corresponde al prompt 18.

| Ruta | Pantalla efectiva |
| --- | --- |
| `/` | Inicio, resumen mínimo público |
| `/tesoreria` | Contabilidad, autorizaciones ERC-20, depósito y pago existentes |
| `/consejo` | Creación, aprobación y ejecución de operaciones tipadas |
| `/socios` | Directorio de membresías/etiquetas locales, sin autoridad implícita |
| `/campanas` | Campañas, aportes, desembolsos y reembolsos existentes |
| `/consultas` | Consultas, fichas, voto y respuesta institucional existentes |
| `/actividad` | Historial de eventos existente |
| `/campanas/:id`, `/consultas/:id`, `/consejo/operaciones/:id` | Destinos reservados: identificador válido muestra «Detalle pendiente» sin resolver registros; inválido tiene salida explícita. Detalles completos en 20 |
| Otras | Página no encontrada con retorno al inicio |

Anclas históricas `/#tesoreria`, `/#consejo`, `/#socios`, `/#campanas`,
`/#consultas` y `/#historial` se traducen a sus pantallas. Query params se
conservan en esa traducción, recarga y atrás/adelante; no se interpretan como
filtros aún. Navegación de enlaces conserva comportamiento nativo al abrir
otra pestaña. Cambiar pantalla conserva cuenta, snapshot y transacción pendiente;
no permite otra escritura concurrente. Los formularios locales se desmontan al
salir: esta fase no persiste borradores ni contenido descargado en cada vista.

Servir con `npm run dev`. Para comprobar el build: `npm run build` y
`npm run preview --workspace apps/web`; ambos servidores Vite entregan
`index.html` ante una ruta directa. Para otro servidor estático configurar
fallback SPA (por ejemplo Nginx: `try_files $uri $uri/ /index.html;`) conservando
404 de recursos estáticos inexistentes según su configuración. No publicar
este prototipo como parte de esta fase.

`npm run web:test` usa Anvil 18545, Vite 15173 y HTTPS 29443 propios, requiere
puertos libres y conserva/restaura los artefactos de raíz. Puede elegirse otro
puerto HTTPS libre con `DAFC_CONTENT_PORT=30443 npm run web:test`; la demo manual
conserva 19443 por defecto. No ejecutar runners concurrentes sobre los mismos
artefactos. [Evidencia nueva](evidencia/ui/fase-17/README.md).

### Resultados ejecutados UI-A/17

- `npm run typecheck`: salida 0 después de restaurar artefactos.
- `npm run build`: salida 0; conserva avisos de viem (`node:worker_threads`)
  y chunk superior a 500 kB. Sin cambios de dependencias ni lockfile.
- `npm run web:test`: salida 0, **24 tests Chromium correctos**: cinco respuestas,
  cinco fichas, seis Voting, compatibilidad de manifiestos 1 y 2, dos navegación
  y cuatro tesorería/campañas. Base de diez pasos regenerada en Anvil propio.
- Tras corregir la compresión del encabezado móvil detectada en inspección,
  `npm run web:test -- --navigation-only`: salida 0, **dos tests correctos** con
  foco al activar enlace actual, ancho útil de cuenta y capturas público/conectado,
  menú abierto/cerrado y 320/390 px. No se repiten como 26 casos distintos.
- `vite preview` en puerto propio 15174: nueve rutas directas devuelven HTML de
  la aplicación, incluidas query string, detalles y ruta desconocida; el router
  presenta su estado explícito/404. `fallback.txt` conserva la comprobación.
- Sintaxis de los cuatro scripts locales modificados correcta. Ambos runners
  restauraron los artefactos originales; sus procesos propios quedaron detenidos.
  El servidor previo de contenido en 19443 se conservó. No se reseteó el RPC 8545.

Archivos principales: `apps/web/src/App.tsx`, nuevos
`app/{AppProvider,AppLayout,router}.tsx`, `pages/RoutePage.tsx`, Membership y
`styles.css`; seis suites heredadas y helpers y nueva `navigation.spec.ts`;
`scripts/local/{test-dashboard,serve-content,prepare-proposals,responses-demo}.mjs`.
Documentación actualizada en README, índice de prompts y docs 02/04/05/06/10.
[Evidencia y capturas](evidencia/ui/fase-17/README.md).

La primera corrida se detuvo en el preflight porque 19443 tenía un certificado
local/servidor previo; se resolvió con puerto propio, sin detenerlo. La primera
captura de escritorio mostró carga; se sustituyó por captura con lectura
verificada. La inspección móvil adicional detectó compresión de la cuenta; se
corrigió con encabezado en grilla y se verificó de nuevo. No se atribuyen estos
intentos a corridas exitosas.

Límites: provider EIP-1193 de pruebas, sin certificar una wallet comercial.
Sin nueva medición de contraste integral/rendimiento ni suite Foundry/cobertura:
no cambian contratos. La lectura de eventos conserva su estrategia previa.
Los detalles por ID son reservas explícitas hasta 20; los formularios locales
no se persisten entre rutas. No se implementa el tablero completo de 18.
**Siguiente recomendado: prompt 18**, por invocación separada.

## Cierre UI-B/18 — Inicio y capacidades

Fecha: 2026-11-02. Prompt 18 ejecutado sobre UI-A/17 verificada, dentro de
ADR-015; no se inicia 19. Sin cambios Solidity, ABI, esquemas, dependencias,
autoridad, custodia, reglas de voto ni plazos.

Inicio muestra tesorería, campañas activas, consultas abiertas, operaciones
vigentes y últimos eventos del snapshot común. Cada resumen enlaza a su
pantalla. No hay contenido editorial inventado ni descargas adicionales.
Sin wallet se prioriza lectura pública; con cuenta se calculan aprobaciones
no emitidas, votos históricos pendientes, ejecuciones por umbral y reembolsos
reclamables. El cambio de cuenta/red invalida datos anteriores, y respuestas
tardías de sincronización wallet se descartan mediante una generación propia.

Capacidades centralizadas explican falta de cuenta, red incorrecta, lectura
no validada, transacción en curso, pausa, ausencia/vencimiento de permiso,
aprobación ya emitida y operación vencida/invalidada/ejecutada. El nombre del
cargo no concede facultades. Consejo propone/aprueba; cualquier cuenta ejecuta
una operación con umbral; el contrato y la simulación revalidan su efecto.
Voto histórico no depende de membresía actual. Reembolso de campaña fallida
no exige membresía ni se bloquea por pausa.

La tesorería comparte `FundsSummary` con Inicio: A=F+R con equivalente textual;
la barra usa base A positiva y aritmética BigInt. B=A+E y la custodia separada
Projects quedan en conciliación desplegable. En la base de Anvil se verificó
**800 contabilizados = 500 libres + 300 restantes mock**. Ninguna consulta ni
respuesta reserva fondos. Formularios existentes de depósito/pago,
autorización/aporte a campañas y creación de propuestas se abren bajo demanda;
los flujos guiados y revisión de pago pertenecen a 19.

Directorio: búsqueda por etiqueta genérica o dirección, filtros de membresía y
consejo, direcciones completas, copia con feedback `role=status`, resultado
vacío y generación en detalle. Conexión: RPC verificado/cargando/fallido,
wallet y red separados, bloque, reloj de bloque y última lectura exitosa
(hora del dispositivo). Ante fallo se retira el snapshot actual; queda solo
la referencia temporal anterior. No se implementa retención de snapshots
ni caché incremental en esta fase.

### Verificación ejecutada UI-B/18

- `npm run typecheck` y `npm run build`: salida 0; build final ejecutado tras
  restaurar los artefactos originales (RPC 8545). Conserva los avisos de viem
  (`node:worker_threads`) y bundle superior a 500 kB. Sin dependencias nuevas.
- `node --check scripts/local/test-dashboard.mjs`: salida 0.
- `npm run web:test`: salida 0, **27 tests Chromium correctos**: cinco respuestas,
  cinco fichas, seis Voting, compatibilidad de manifiestos 1 y 2, tres de
  Inicio/capacidades/directorio, dos de navegación y cuatro de dashboard.
- Capacidades: público, consejero, delegado vigente y vencido, socio sin
  permiso, externo, pausa, expiración exacta, red/cuenta/lectura y transacción
  en curso. Las cifras se contrastan con vistas reales al bloque del snapshot.
- Inicio real multicuenta: consulta abierta por umbral, baja posterior de un
  elegible, campaña parcialmente aportada por externo y fallida durante pausa;
  aprobación pendiente de una cuenta desaparece tras aprobar y no se atribuye
  a otra. Cambios rápidos de wallet no conservan pendientes ajenos.
- Lectura: falla RPC inducida retira cifras actuales y conserva referencia
  temporal anterior; recuperación restaura lectura. La regresión de instancia
  obsoleta conserva su rechazo y no muestra saldos anteriores.
- Revisión visual de Inicio público escritorio, Inicio personal a 390 px y
  directorio a 320 px. La primera captura detectó desborde en feedback de
  dirección copiada; se corrigió y se añadió verificación de ancho específica.
  La repetición acotada se conserva en `home-final.txt` junto a nuevas capturas.
- `npm run web:test -- --home-only`: salida 0, **3 tests correctos** tras el
  ajuste visual, incluidas comprobación de ancho de directorio y ausencia de
  pendientes al ejecutar la última operación. Son los mismos casos repetidos.
- Los runners conservan/restauran artefactos de raíz por bytes y detienen solo
  sus procesos. No se resetea ni se transacciona contra el RPC 8545 del usuario.
  El `SHA256SUMS` histórico de UI-A/17 se verificó correctamente (27 archivos).

Archivos principales: `pages/HomePage.tsx`, `lib/capabilities.ts`,
`components/summary/FundsSummary.tsx`, `components/wallet/ConnectionStatus.tsx`,
`features/membership/MemberDirectory.tsx`, integración en provider/layout,
RoutePage, Treasury, Membership, Projects, Voting y estilos. Pruebas nuevas
`home.spec.ts`, adaptación de helpers/disclosures y runner con `--home-only`.
[Evidencia y resultados finales](evidencia/ui/fase-18/README.md).

Límites: provider EIP-1193 de pruebas, sin certificar wallet comercial;
capacidades no sustituyen simulación/contratos ni prueban identidad/entrega.
Actividad reciente muestra nombres de eventos reales; traducción integral y
accesibilidad completa siguen en 21. Detalles por ID/filtros de listas siguen
en 20; optimización/recuperación de lecturas en 22. No se ejecutan nuevos tests
Foundry/cobertura porque no cambian contratos. Sin commits, PRs ni publicación.
**Siguiente recomendado: prompt 19**, por invocación separada.

## Cierre UI-C/19 — Flujos operativos

Fecha: 2026-11-02. Prompt 19 ejecutado sobre UI-A/B verificadas, dentro de
ADR-015. Sin cambios Solidity, ABI, manifiestos, autoridad, custodia, reglas
de voto/plazos o dependencias. No se inicia UI-D/20.

Depósito y aporte seleccionado comparten un único importe y revisión del
allowance real por token, owner y spender de la instancia validada. Si no
alcanza, el usuario autoriza el importe exacto; después confirma por separado
el depósito/aporte. Si alcanza, se omite approve. Cada paso comprueba saldo y
condiciones actuales al mismo bloque que allowance, y cada escritura pasa por
Send, validación wallet/instancia y simulación. Nunca se dispara automáticamente
una segunda firma. La revisión conserva los datos y bloque comprobados.

El importe y revisión se conservan al navegar. Se puede autorizar, cancelar el
depósito y reanudar tras releer allowance. Cambiar importe exige otra revisión;
cuenta/red/desconexión descartan la tarea anterior. Fallos de lectura retiran
la revisión sin borrar los campos corregibles. Una generación impide aplicar
respuestas async anteriores a otra identidad. No hay persistencia tras recarga.

Pago: categorías efectivamente delegadas, presupuesto restante, límite y
vencimiento, errores asociados y revisión del destinatario completo. Antes
de firmar vuelve a leer permiso/presupuesto y a simular. Las revisiones no
reservan fondos. El reembolso de campañas fallidas conserva su acceso sin
membresía/durante pausa y nunca pide approve; la UI distingue recaudación
histórica de saldo reclamable. El desembolso mantiene beneficiario fijo.

Transacciones: validación, firma, pendiente, confirmado, cancelado, revertido y
error con nombre de tarea/cuenta original. Hash solo tras envío, conservado
ante fallo posterior; cancelación 4001 anterior al envío no inventa hash.
Detalle técnico desplegable y traducción de errores conocidos. La operación
pendiente y la exclusión de firmas concurrentes sobreviven a navegación.
Importes BigInt, punto decimal estricto, sin comas/separadores de miles,
exponentes o redondeo; teclado decimal y unidad mock visibles.

### Archivos UI-C/19

- Nuevos `apps/web/src/components/forms/TokenFlow.tsx` y
  `apps/web/src/features/treasury/PaymentFlow.tsx`.
- Integración en `features/treasury/Treasury.tsx`, `features/projects/Projects.tsx`,
  `app/{AppProvider,AppLayout}.tsx`, `lib/{amounts,transactions}.ts` y `styles.css`.
  `lib/chain.ts` conserva su lector genérico; no se duplica transporte.
- Nuevos `apps/web/tests/flows.spec.ts`; adaptación de `dashboard.spec.ts`,
  `navigation.spec.ts`, `helpers.ts` y `scripts/local/test-dashboard.mjs`.
  El helper exige un recibo distinto del anterior y espera la nueva lectura.
- README, índice de prompts y docs 02/04/05/06/10; evidencia nueva separada en
  [fase-19](evidencia/ui/fase-19/README.md).

### Verificación ejecutada UI-C/19

- `npm run typecheck`: salida 0 con artefactos originales restaurados.
- `npm run build`: salida 0; bundle final contiene RPC 8545 de la configuración
  original. Persisten avisos de viem (`node:worker_threads`) y chunk >500 kB.
- `npm run web:test`: salida 0, **31 tests Chromium correctos**: cinco respuestas,
  cinco fichas, seis Voting, dos compatibilidad (1/2), tres Inicio, dos
  navegación, cuatro flujos nuevos y cuatro dashboard.
- Nuevos casos: allowance cero/insuficiente/suficiente, cambio del allowance
  después de revisar, importe aumentado tras approve, cancelación de approve y
  depósito, reanudación al navegar y cambio de cuenta/red entre pasos. El
  depósito real de **3.123456 mock** reduce wallet **500→496.876544**, consume
  allowance a cero y deja un único evento Transfer comprobado en el intervalo.
- Pago real de 10 mock: restante Cancha **100→90**, beneficiario **+10 mock**;
  presupuesto insuficiente, límite insuficiente, dirección inválida y permiso
  revocado bloqueados. Aporte real a meta exacta de 10 mock: custodia/obligación
  **10**, sin transferencia al autorizar; sobreaporte y saldo insuficiente
  bloqueados antes de autorización.
- Pendiente real con automine deshabilitado: hash y bloqueo conservados al
  navegar; reversión minada por gas insuficiente conserva hash y contabilidad.
  Reembolso durante pausa: obligaciones **3→0**, wallet aportante **+3 mock**,
  cero eventos Approval durante el reclamo. Se conserva despliegue obsoleto.
- Inspección visual de depósito escritorio/320 px y pago escritorio. No hay
  desborde horizontal a 320 px; destinatario y contratos completos accesibles.
  Las capturas completas conservan el panel sticky en su posición de scroll.
- Sintaxis del runner correcta; checksums de las 27 evidencias UI-A/17 y 32
  UI-B/18 correctos. Runners propios conservan/restauran artefactos por bytes
  y detienen sus procesos; no se resetea el Anvil 8545 del usuario.

Intentos anteriores no se cuentan como entregas exitosas: el diagnóstico
`--flows-only` se interrumpió por edición/HMR, espera del formulario tras red
y allowance sobrante del seed. La primera corrida completa posterior pasó
las regresiones previas, pero dos casos nuevos leían allowance antes del nuevo
recibo por confundir la confirmación anterior. Se corrigieron las esperas y
la inicialización del fixture; la corrida completa final pasó los 31 casos.
Un typecheck ejecutado durante seed observó el manifiesto temporal sin
categorías; el typecheck final con artefactos restaurados pasó. Logs separados
permiten distinguir esos intentos del resultado final.

Reproducción completa: `npm run web:test`. Solo nuevos casos:
`npm run web:test -- --flows-only` (mismos puertos propios 18545/15173/29443;
no ejecutar runners concurrentes sobre artefactos compartidos).

Límites: proveedor EIP-1193 de pruebas, sin certificar una wallet comercial.
Se intercepta únicamente el rechazo 4001 previo al envío y la reducción de gas
para inducir una reversión minada; lecturas, aprobaciones, transferencias,
estados, recibos y eventos son reales en Anvil aislado. La revisión no garantiza
condiciones futuras; contrato y simulación revalidan. No se ejecuta nueva suite
Foundry/cobertura porque no cambian contratos. Listas/detalles, accesibilidad
integral y optimización de lecturas siguen en 20/21/22. Sin commits, PRs ni
publicación. **Siguiente recomendado: prompt 20**, por invocación separada.

## Cierre UI-D/20 — listas y detalles

Fecha: 2026-11-02. Ejecución exclusiva del prompt 20, dentro de ADR-015 y sobre
UI-A/B/C verificadas. Sin cambios Solidity, ABI, manifiestos, dependencias,
custodia, autoridad, padrón o plazos. Sin commits, PRs ni publicación remota.

### Comportamiento y archivos UI-D/20

- `app/router.tsx` y `pages/RoutePage.tsx`: rutas canónicas
  `/consejo/operaciones/:id`, `/campanas/:id`, `/consultas/:id`; validación
  sintáctica sin pérdida numérica y resolución exacta en el snapshot validado.
  ID inválido/inexistente, lectura ausente/error y capacidades tienen estados
  propios. Nunca se elige otro registro ni un contrato/RPC indicado por URL.
- Nuevo `components/lists/ListControls.tsx`: filtros `estado`, página `pagina`,
  seis registros por página, enlaces conservan query y vuelta/atrás restauran
  contexto. Página fuera de rango se acota a las disponibles; sin registros
  muestra vacío explícito. Pagina presentación, no lecturas RPC.
- `features/membership/Membership.tsx`, `lib/capabilities.ts`: vigentes primero,
  historial separado por filtro, aprobación personal, ejecución pública y
  causas simultáneas de invalidez/vencimiento. Detalle con efecto, parámetros
  completos inmutables, versión, plazo y aprobadores desde eventos del snapshot.
  La aprobación/ejecución siguen usando las mismas capacidades y simulación.
  Formulario único agrupado por presupuestos, permisos, membresía/consejo,
  campañas y pausas; enlaces desde Tesorería/Socios/Campañas seleccionan acción.
- `features/projects/Projects.tsx`: activas/finalizadas, meta/recaudación/cierre,
  progreso y beneficiario completo. Detalle con custodia/restante, aporte propio
  conocido y reembolso. Sin cuenta no inventa un aporte personal cero. Aporte
  reutiliza el flujo de 19; desembolso fijo/reembolso conservan sus reglas.
- `features/voting/{Voting,Responses,ProposalSheet}.tsx`: lista abierta/cerrada,
  fecha, participación/voto personal y respuesta. Detalle separa ficha, resultado,
  respuesta y evidencia. Referencias verificadas enlazan solo a operaciones de
  esta instancia; se conserva `inspectReference`, historia y plazos por bloque.
  Elegir voto no firma: revisión con cuenta/consulta/elección y advertencia
  pública/inmutable, cancelable e invalidada por cambios de cuenta/red.
  Contenido inválido/ausente advierte sin bloquear voto contractual.
- Nuevo `components/forms/JsonCopyPreview.tsx`: validadores existentes, máximo
  16 KiB, tamaño/hash originales y vista previa local de apertura/respuesta.
  La estructura validada no certifica asociación; esta se revalida al proponer.
  Sin editor persistente, publicación ni normalización de bytes firmados.
- `AppProvider.tsx` conserva copias editoriales verificadas solo en memoria de
  sesión para contrastar predecesoras/colisiones. El contenido visible se monta
  por ID/cuenta; navegar a otro detalle exige verificar su contenido. Recarga
  pierde memoria editorial. No se certifica historia global ni disponibilidad.
- Enlaces contextuales en `HomePage.tsx`, Treasury, Membership, Projects y
  Responses; estilos locales de listas/progreso/parámetros completos.
- Nuevo `tests/details.spec.ts`; adaptación de helpers, navigation, proposals,
  responses, voting y dashboard, conservando negativos y aserciones económicas.
  Runner `scripts/local/test-dashboard.mjs`: fase-20, Anvil/Vite/HTTPS propios,
  diagnóstico `--details-only` y restauración de artefactos por bytes.

### Verificación ejecutada UI-D/20

- `npm run typecheck`: salida 0, con artefactos originales restaurados.
- `npm run build`: salida 0 después de los ajustes finales. Bundle con RPC
  original **8545**, sin RPC **18545**; comprobado sobre los JS generados.
  Permanecen avisos de `node:worker_threads` y chunk >500 kB (682,37 kB).
- `npm run web:test`: salida 0, **34 tests Chromium correctos**, cero omitidos:
  tres detalles, cinco respuestas, cinco fichas, seis Voting, dos compatibilidad
  (1/2), tres Inicio, dos navegación, cuatro flujos y cuatro dashboard.
- `npm run web:test -- --details-only`: salida 0, **tres casos repetidos** tras
  ajustar la presentación pública del aporte, separar parámetros inmutables del
  estado y compactar controles. Mismos casos de URLs/recarga/atrás/aislamiento,
  invalidación+vencimiento y revisión/cancelación/cambio de cuenta antes del voto.
- Se conservan recorrido multicuenta proponer→dos aprobaciones→ejecución externa,
  importes/saldos, campaña/meta exacta/desembolso y reembolso sin Approval durante
  pausa; voto histórico tras baja/reingreso, único e inmutable, cierre/quórum,
  fichas alteradas/contexto ajeno/colisión y referencias discrepantes/declaradas.
- Inspección visual de lista de consultas y detalles de campaña/consulta en
  escritorio y 320 px; sin desborde horizontal. Parámetros/direcciones completos
  accesibles. La accesibilidad integral no se declara evaluada en esta fase.
- `node --check scripts/local/test-dashboard.mjs`: correcto. Checksums históricos
  UI-A/B/C: **27/32/38** archivos correctos. Ambos runners detuvieron procesos
  propios y restauraron artefactos; no se reseteó el RPC 8545 del usuario.

El intento inicial pasó respuestas y cuatro casos de fichas; falló una expectativa
que suponía memoria editorial vacía al navegar. El caso ahora recarga antes de
comprobar predecesora ausente y luego verifica su copia explícita. El negativo y
las colisiones se conservan. No se cuenta ese intento como suite exitosa.

[Evidencia y organización de corridas](evidencia/ui/fase-20/README.md). Las capturas
finales de detalles corresponden a la repetición aislada, con contexto propio;
los manifiestos e informes de raíz de evidencia corresponden a la corrida completa.
No confundir instancias efímeras ni usar sus hashes como prueba de una cadena viva.

Límites: proveedor EIP-1193 de prueba, no certificación de wallet comercial;
paginación local y lectura completa sin caché nueva; historia editorial solo de
copias verificadas en sesión. Simulación/contrato revalidan condiciones actuales;
umbral no garantiza éxito y consulta/aceptación no reservan ni transfieren fondos.
No se ejecutó nueva suite Foundry/cobertura: Solidity no cambia. Actividad y
accesibilidad integral siguen en 21, optimización/evaluación integral en 22.
**Siguiente recomendado: prompt 21**, por invocación separada; no iniciado.

## Cierre UI-E/21 — actividad y accesibilidad

Fecha: 2026-11-02. Ejecutado exclusivamente prompt 21 dentro de ADR-015, sobre
17–20 verificadas. Sin nuevas dependencias, cambios Solidity, ABI, manifiestos,
autoridad, custodia, padrón ni plazos. Sin commits, PRs ni publicación.

### Comportamiento y archivos UI-E/21

- `features/activity/Activity.tsx` y nuevo `describeEvent.ts`: movimientos con
  descripción, actores explícitos, categoría e importes del evento formateados
  con decimales reales. Parámetros anidados se interpretan según la acción
  tipada; generaciones, IDs y duración nunca se convierten a dinero. Fallback
  técnico sin interpretación inventada. El texto no acredita entrega de bienes.
- Lista adaptable con módulo/tipo/búsqueda/página en URL, recarga/atrás, vacío
  recuperable y página acotada. Diez eventos por página sobre lectura completa.
  Enlaces solo a entidades presentes en el snapshot validado. Respuestas siguen
  siendo Governance, no un contrato nuevo. Evento/dirección contractual/bloque/
  logIndex/hash/payload exactos se conservan en evidencia desplegable; enteros
  originales sin pérdida. Inicio reutiliza las descripciones humanas.
- Nuevo `components/forms/TaskPanel.tsx`: disclosures operativos no modales,
  primer control habilitado al abrir explícitamente, Escape y retorno. Tab
  conserva acceso al resto de la página. Treasury/Membership/Voting/Responses
  reutilizan el panel; evidencia usa `details` nativo.
- `AppLayout.tsx`: cambiar filtros/query no roba foco al h1. Aviso local/mock
  breve ampliable, errores persistentes con recuperación y detalle técnico,
  estado transaccional con contexto/hash e icono/texto. `ConnectionStatus.tsx`
  anuncia transiciones RPC sin anunciar cada timestamp; dirección de wallet
  completa accesible mediante disclosure, además del encabezado abreviado.
- `lib/ui.tsx`: errores asociados al formulario y foco sobre el error; campos
  operativos conservan sus asociaciones individuales. Acciones de baja,
  revocación, reemplazo/pausa diferenciadas. Revisión de voto recibe foco y
  cancela por Escape con retorno, sin enviar una transacción por elegir/cancelar.
- `styles.css`: jerarquía verde/crema, texto secundario y bordes con mayor
  contraste, foco visible, cifras tabulares, botones/estados consistentes,
  secciones sin numeración heredada. Transacción deja de cubrir contenido como
  sticky. Permisos se apilan con etiquetas y dirección completa en móvil;
  `caption` ocupa todo el ancho, sin texto vertical accidental.
- Nuevos `tests/activity.spec.ts`; adaptación de `details.spec.ts` y
  `dashboard.spec.ts` conservando negativos/asserts económicos. Runner con
  evidencia en fase-21 y `--activity-only` para repetir diagnóstico propio.

### Verificación ejecutada UI-E/21

| Comando / revisión | Resultado |
| --- | --- |
| `npm run typecheck` | Correcto; también incluido en build final tras restauración |
| `npm run build` | Correcto, bundle 692,34 kB; contiene RPC original 8545 y no el aislado 18545 |
| `npm run web:test` | Salida 0; **38 tests Chromium**, cero fallos/omitidos |
| `npm run web:test -- --activity-only` | Salida 0; **4 casos repetidos** con ajustes finales y aserciones ampliadas |
| `node --check scripts/local/test-dashboard.mjs` | Correcto |
| Conservación SHA-256 | **387 archivos preexistentes idénticos**, incluidos contratos src, despliegues, evidencia histórica, índice Git y manifests npm |

Desglose de la corrida completa: 4 actividad/accesibilidad, 3 detalles,
5 respuestas, 5 fichas, 6 Voting, 2 compatibilidad (manifiestos 1/2), 3 Inicio,
2 navegación, 4 flujos y 4 dashboard. Esquema 3 es el recorrido principal.
Se mantienen umbral/ejecución externa, allowance exacto, saldos/eventos reales,
pausa/reembolso sin membresía, voto histórico/único y guardas de instancia.
No se ejecuta nueva suite Foundry ni cobertura/gas: Solidity no cambia; el
runner compila los contratos existentes para generar su demo aislada.

La prueba de actividad contrasta pago con logs reales (hash, bloque, índice y
cada parámetro), navega a consulta desde respuesta de Governance y conserva
URL/recarga/atrás. Pruebas del traductor incluyen BigInt mayor a Number seguro,
cero/seis decimales, payload anidado, duración no monetaria, fallback desconocido
y entidad inexistente sin enlace. La búsqueda enviada con Enter conserva foco.
Carga retardada, fallo RPC y recuperación retiran/restauran lectura actual.

Contraste medido sobre estilos computados en Chromium, luminancia relativa
sRGB y razón `(Lclaro+0,05)/(Loscuro+0,05)`: muestras de texto/fondo entre
**6,45:1 y 12,02:1**, borde de input blanco **3,90:1**, foco sobre superficie
**5,84:1**. Se contrastan 11 muestras de texto (encabezado, nota, aviso, acciones,
navegación activa, summary, etiqueta, conexión, input/select), borde y foco;
no es un barrido exhaustivo de combinaciones/estados ni certificación WCAG.
[Medidas exactas](evidencia/ui/fase-21/revision-final/accessibility-report.json).

Se inspeccionaron capturas público de Actividad, vacío/error/detalle largo,
consejero con error de formulario, operador con permiso real y tabla abierta,
390 px táctil y viewport de 640×450 CSS equivalente a escritorio 1280×900 al
200 %. Sin desborde horizontal en pruebas 320/390 y equivalente de zoom. El
primer título de tabla se apilaba letra por letra pese a no causar overflow;
la corrección final incluye aserciones de ancho/alto y captura revisada.

Teclado ejecutado por Playwright: Enter abre panel, foco inicial, Escape retorna,
Tab atraviesa menú, error recibe foco, copiar conserva foco con feedback,
revisión de voto cancela/retorna sin votar y skip-link llega a main. Contexto
Chromium con `isMobile/hasTouch` verifica tap para evidencia y navegación.
[Reporte de interacción](evidencia/ui/fase-21/revision-final/interaction-inspection.json).
No se realizó sesión manual con lector de pantalla, dispositivo físico ni zoom
real de la UI de un navegador comercial; la inspección interactiva de navegador
no pudo iniciarse (timeout). Se verifican teclas/tap automatizados y capturas,
sin atribuirles esa validación manual ni una certificación.

Los intentos iniciales quedan en `activity-test-inicial.txt`: dos selectores de
prueba ambiguos/no resueltos, corregidos para usar roles de búsqueda/combobox;
no se cuentan como suite pasada. Corrida completa conservada en raíz; repetición
con foco de búsqueda, propuestas anidadas, wallet completa, recuperación resumida
y caption corregido en `revision-final/`, con su propio manifiesto/contexto.
Los cuatro casos son los mismos, no cuatro casos nuevos adicionales a los 38.

[Evidencia y capturas finales](evidencia/ui/fase-21/README.md). Anvil 18545,
Vite 15173 y HTTPS 29443 propios; artefactos de raíz restaurados por bytes y
solo procesos propios detenidos. El RPC 8545 del usuario no se resetea ni recibe
transacciones de los tests. Persisten avisos de `node:worker_threads` y chunk
>500 kB. No se declara optimización RPC ni rendimiento de producción.

Límites restantes: Chromium/proveedor EIP-1193 de prueba, sin certificación de
wallet comercial, accesibilidad asistiva o multibrowser; paginación local y
lectura completa, sin caché incremental. Snapshot y contrato/simulación conservan
su autoridad. **Siguiente recomendado: prompt 22**, por invocación separada;
no iniciado.

## Cierre UI-F/22 — lecturas y verificación

Fecha: 2026-11-02. Prompt 22 ejecutado dentro de ADR-015. Cierre de la serie
17–22 con caché incremental de eventos, snapshot atómico, recuperación y
evaluación integral. Sin cambios Solidity, ABI, manifiestos, dependencias,
autoridad, custodia, votos o plazos. Sin commits, PRs ni publicación.

### Archivos y comportamiento

- `apps/web/src/lib/snapshotStore.ts`: historial en memoria, clave de instancia,
  checkpoint/hash, deduplicación bloque/transacción/logIndex, preparación y
  confirmación; cola de refrescos con un seguimiento para identidad/recibo.
- `lib/chain.ts`: bloque objetivo único también para validación de código y
  referencias, rangos nuevos ≤2.000 bloques, revisión final de headers y
  reconstrucción tras reorganización/retroceso. La caché temporal de viem se
  desactiva; cada refresco vuelve a comprobar la instancia.
- `app/AppProvider.tsx`: intervalo/listeners compartidos, snapshots serializados,
  generación de solicitudes y cuenta/red asociadas a datos visibles. Solicitudes
  anteriores no publican en la cuenta nueva. La solicitud activa termina antes
  del seguimiento; no se aborta su transporte al cambiar cuenta. El timeout
  HTTP por defecto de viem es 10 segundos por solicitud, sin retry interno.
- `components/wallet/ConnectionStatus.tsx`: ante falla transitoria conserva
  captura de la misma identidad con «desactualizada», bloque/fecha y escrituras
  bloqueadas. Error conocido de código/instancia/historia retira la captura.
  «Actualizar estado», intervalo y resultado de transacción usan la misma cola;
  cambio de cuenta/red oculta datos previos. Simulación/validación antes de
  firmar se conservan. Reconstrucción de rama invalida revisiones y copias
  editoriales recordadas.
- `tests/reads.spec.ts`, ajuste de recuperación en `home.spec.ts` y runner con
  `--reads-only`; evidencia exclusivamente en fase-22. Runners conservan y
  restauran artefactos de raíz por bytes y detienen solo procesos propios.

### Reproducción

```sh
FOUNDRY_FUZZ_SEED=0xdafc22 npm run check
npm run web:test
npm run web:test -- --reads-only
npm run demo:test-guards
```

No ejecutar runners concurrentes sobre artefactos compartidos. Anvil 18545,
Vite 15173 y HTTPS 29443 deben estar libres. El RPC 8545 del usuario no recibe
resets ni transacciones de estas pruebas. `--reads-only` repite los mismos diez
casos de la suite completa, no añade casos distintos. La línea base se tomó
antes de modificar lector/provider con el mismo escenario y test de medición;
`DAFC_READS_BASELINE=1` solo etiqueta/salta casos nuevos, no restaura el código
anterior ni permite recrear retrospectivamente esa línea base.

### Método de medición y límites

Se parte de la demo de respuestas (tres consultas/cuatro respuestas) en Anvil
propio, se minan 4.096 bloques vacíos adicionales y se mide cuenta pública al
bloque 4.252: carga de `/actividad` y dos refrescos manuales sin nuevas
transacciones. Playwright cuenta cada request JSON-RPC del navegador y conserva
métodos/rangos; el tiempo de carga inicial incluye navegación y UI. React
StrictMode está activo en desarrollo. Cada corrida usa una cadena efímera
distinta; no se comparan hashes como si fueran la misma cadena.

Solo se optimiza relectura de eventos. Todas las entidades siguen consultándose
al bloque común; miembros, operaciones, campañas, consultas, almacenamiento y
memoria de eventos pueden crecer. Sin backend/indexador, persistencia ni
promesa de escala. Tiempos de una muestra loopback sin control de carga del
host no acreditan mejora sostenida de latencia.

### Comparación observada

| Muestra | RPC antes → después | Logs antes → después | ms antes → después |
| --- | --- | --- | --- |
| Carga inicial | 256 → 247 | 36 → 18 | 3725 → 3222 |
| Refresco 1 | 129 → 115 | 18 → 0 | 1269 → 929 |
| Refresco 2 | 129 → 115 | 18 → 0 | 523 → 869 |

Cada refresco al mismo bloque elimina 18 consultas de logs y reduce llamadas
totales 129→115 (14 menos, 10,85 % en este escenario). Las validaciones
adicionales y la eliminación de caché temporal también cuestan RPC; las vistas
contractuales siguen releyéndose. Los tiempos son observaciones aisladas sin
control de carga del host; no acreditan mejora sostenida de latencia.
[Conteos, tiempos y rangos](evidencia/ui/fase-22/comparacion-metricas.json).

### Verificación ejecutada

| Comando/revisión | Resultado |
| --- | --- |
| `FOUNDRY_FUZZ_SEED=0xdafc22 npm run check` | 88 tests Foundry, doce suites, cero fallos/omitidos; typecheck/build correctos |
| `npm run web:test` (corrida completa final) | 48 tests Chromium, cero fallos/omitidos |
| `npm run web:test -- --proposals-only` | Diez casos de respuestas/fichas repetidos tras corregir el preflight; no se suman a los 48 |
| `npm run demo:test-guards` | RPC externo/path/HTTPS, red errónea e instancia reiniciada rechazados |
| Preview en puerto propio | Nueve URLs directas con fallback HTML, incluidas query, detalles y ruta inexistente |
| Conservación SHA-256 | 477 archivos preexistentes idénticos; contratos, evidencia, despliegues, índice Git y manifests npm |

Desglose web: 10 lecturas, 4 actividad/accesibilidad, 3 detalles, 5 respuestas,
5 fichas, 6 Voting, 2 compatibilidad (1/2), 3 Inicio, 2 navegación, 4 flujos y
4 dashboard. Esquema 3 es el recorrido principal. Se conservan allowance exacto,
umbral/ejecutor externo, saldos, pausa/reembolso, voto histórico/único, fichas y
respuestas verificables. El último caso reinicia realmente solo el Anvil propio.

La inspección visual final cubre lectura desactualizada en escritorio/320 px,
recuperación y retiro de datos inválidos; se mantienen las pruebas automatizadas
de contraste, teclado y toque de UI-E. [Revisión](evidencia/ui/fase-22/revision-visual.json).
Las compilaciones conservan avisos de node:worker_threads y chunk >500 kB;
no se mide escala ni se actualiza el porcentaje histórico de cobertura.

Los intentos fallidos quedan separados en evidencia: expectativas iniciales
de fixtures/tipos, carreras de preflight/fieldset corregidas y una corrida que
agotó tiempos durante la interrupción de la sesión. No se cuentan como éxitos.
El runner final detuvo sus procesos y restauró por bytes los artefactos de raíz.

[Evidencia y organización de corridas](evidencia/ui/fase-22/README.md).

### Límites del cierre

La matriz [UI-01–17](09-evaluacion.md#evaluación-ui-f22--cierre-de-ui-0117) distingue
logrado/parcial. Accesibilidad asistiva humana, zoom real de navegador comercial,
dispositivos físicos y multibrowser permanecen sin validar. Las pruebas usan
Chromium y un proveedor EIP-1193 de prueba. Contratos y RPC siguen siendo
fronteras de confianza; no hay seguridad de producción, identidad única, voto
secreto ni garantías de entrega, pagos bancarios o cumplimiento legal.

La navegación mantiene siete pantallas y detalles por ID, filtros/página en URL,
recarga/atrás y entradas por capacidad efectiva. Preview comprobó nueve URLs
directas con fallback a `index.html`; otro hosting debe configurarlo. No se
publicó el sitio. Una cuenta externa puede ejecutar por umbral y reembolsar
durante pausa según contrato; la consulta/respuesta no reserva ni paga fondos.

La serie termina aquí. **No hay siguiente prompt de implementación recomendado
en 17–22**; resolver la validación humana pendiente o especificar ampliaciones
sería trabajo separado, sin iniciarlo automáticamente.

## Cuotas mensuales por wallet — 2026-11-03

La nueva demo despliega manifiesto 4 y activa cuotas por acción 19, con dos
aprobaciones explícitas. Es un despliegue completo, no una actualización del
contrato anterior. Conservar las instancias existentes; iniciar un Anvil propio
nuevo en un puerto libre. Para el puerto estándar, cuando esté libre:

```sh
npm run anvil
```

En otra terminal:

```sh
npm run demo:local
npm run dev
```

Si se usa otro puerto local, establecer `DAFC_RPC_URL=http://127.0.0.1:PUERTO`
al generar la demo y configurar la wallet con ese mismo RPC y chainId 31337.
No ejecutar anvil_reset sobre una instancia ajena. La interfaz sigue leyendo
la versión canónica esquema 3 mientras no se redespliega.

En Socios, conectar una wallet externa con tokens mock, revisar la cuota,
autorizar 10 mock si hace falta y confirmar Pagar cuota mensual. La autorización
no ingresa al socio ni mueve fondos. El pago registra membresía y entrada a
Treasury en una sola transacción, sin aprobación individual del consejo.
Los fundadores tienen solo el mes de bootstrap; las cuentas de demo reciben
saldo mock para demostrar posteriores renovaciones.

La base ingresa tres cuotas (30 mock) además de los depósitos anteriores:
830 contabilizados = 530 libres + 300 reservados. Los fondos de campañas siguen
separados. En el primer día del mes siguiente empieza la gracia; desde el día
11 a las 00:00 UTC hay mora si no se renovó. Pagar el mes actual regulariza.
No hay débito automático, prepago ni acumulación de deuda.

Pruebas propias de reloj sin tocar una instancia abierta:

```sh
npm run web:test -- --membership-only
npm run voting:test
```

`npm run web:test` ejecuta además las regresiones; `--remaining` omite lecturas,
actividad y detalles ya verificados para reanudar desde cuotas/respuestas.
Los runners preservan los artefactos de raíz; el de navegador los restaura
byte por byte y todos detienen solo sus propios procesos. Evidencia nueva en docs/evidencia/cuotas/, separada de cierres previos.

## Cierre 25 — propuestas vinculantes en navegador

La pantalla **Propuestas vinculantes** está en `/propuestas`. El detalle
`/propuestas/<id>` conserva las revisiones anteriores y muestra por separado
el resultado y el pago. Las pantallas de consultas y respuestas siguen
disponibles. La nueva vía requiere el manifiesto 5 y un Anvil nuevo.

### Reproducir

Con Chromium de Playwright instalado, ejecutar desde la raíz:

```sh
npm run typecheck
npm run build
forge test --root contracts
DAFC_WEB_EVIDENCE=docs/evidencia/vinculantes/web/ npm run web:test -- --binding-only
npm run web:test
```

El runner levanta Anvil en 18545 y Vite en 15173. Las pruebas automatizadas
simulan las respuestas HTTP de subida y descarga de Pinata. El caso vinculante toma un snapshot, avanza el
reloj de bloque hasta cada cierre y restaura ese snapshot al terminar.
El runner también restaura los manifiestos que encontró al arrancar.

### Guion multicuenta

1. Como presidente, completá el Markdown y elegí Cancha, el beneficiario
   de la demo y 1 MOCK. Revisá el documento, SHA-256, cantidad de bytes,
   categoría y dirección completa. Congelá y conservá el archivo exacto.
   Repetí para una segunda propuesta.
2. En cada detalle, cargá la copia congelada y votá sí como presidente y
   secretario. Al cierre, consolidá el resultado. Como consejero vigente,
   cargá la copia, firmá la publicación en IPFS y abrí la votación de socios
   mediante una transacción separada.
3. En la primera propuesta, verificá el documento, votá sí con socio A y
   tesorero, y registrá una abstención con socio B. El test altera los bytes
   de una respuesta HTTP y comprueba que se retira la vista previa y se
   bloquea la confirmación. El reintento obtiene la copia válida del transporte de prueba.
4. En la segunda, votá sí con socio A y tesorero. Cerrá ambos escrutinios.
   Tres de seis votos alcanzan el quórum en la primera. Dos sí de seis
   producen «Sin quórum» en la segunda.
5. Con una wallet externa, ejecutá explícitamente la primera. Comprobá que
   el beneficiario recibe 1 MOCK y el presupuesto Cancha disminuye en la
   misma cantidad. La segunda queda sin una acción de ejecución.

Para operar manualmente, configurá `PINATA_JWT` con permiso de subida pública
en `apps/web/.env.local` y arrancá Anvil, `npm run demo:local` y `npm run dev`.
Opcionalmente, configurá `PINATA_GATEWAY` con el origen HTTPS de tu gateway.
El borrador vive en la pantalla y la copia descargada permite revisarlo con
otras wallets y publicarlo después. La disponibilidad depende de Pinata
y del pinning del documento. [Detalles del transporte](11-propuestas-vinculantes.md#publicación-vigente-con-pinata).

### Evidencia

El [informe histórico de Anvil, con Kubo offline](evidencia/vinculantes/web/binding-report.json) registra
los escrutinios, el hash del pago y los deltas de saldo y presupuesto en
unidades mínimas. Las capturas muestran el [pago ejecutado](evidencia/vinculantes/web/binding-executed.png),
el [resultado sin quórum](evidencia/vinculantes/web/binding-no-quorum.png) y
el [documento alterado rechazado](evidencia/vinculantes/web/binding-content-error.png).

Pasaron `npm run typecheck`, `npm run build` y las 110 pruebas de Foundry
en 16 suites. Los 51 casos web distintos pasaron por grupos. La corrida
general de `npm run web:test` se detuvo en una aserción de navegación que
contaba el contenedor de avisos como contenido de Inicio. Tras corregirla,
se repitieron el caso vinculante y navegación, y se completaron flujos
operativos y dashboard en un segundo Anvil propio. Ambos runners
restauraron los manifiestos originales byte por byte.


### Verificación del cambio a Pinata

Pasaron `npm run typecheck`, `npm run build`,
`node scripts/local/test-binding.mjs --ipfs` y
`npm run web:test -- --binding-only`. Los dos últimos usan Anvil propio
y simulan la subida y el gateway. Por separado, la subida y descarga con
Pinata real verificaron el CID y los bytes de dos fixtures públicos de 10
y 16.384 bytes. [Transporte y límites](11-propuestas-vinculantes.md#publicación-vigente-con-pinata).

## Interfaz contra Sepolia desplegada con Remix

Sepolia es la única red de ejecución de la interfaz (ver
[decisiones](06-decisiones.md#sepolia-como-única-red-de-ejecución--2026-12-01)).
No requiere Foundry, Anvil ni una nueva transacción de despliegue. Anvil se usa
solo dentro de las pruebas e2e (`npm run web:test`).

### Preparar Windows

Desde PowerShell en la raíz del repositorio, usando la instalación Node/npm que
ya tengas:

```powershell
npm ci --engine-strict=false
if (-not (Test-Path appsweb.env.local)) { Copy-Item appsweb.env.example appsweb.env.local }
notepad appsweb.env.local
npm run dev
```

El proyecto fija Node 24.19.0 y npm 11.17.0 para un entorno reproducible. Si
usás Node 26 u otra versión fuera de ese pin, `--engine-strict=false` permite
instalar dependencias, pero no cambia el requisito de compatibilidad. Conservá
el proceso de Vite abierto y visitá `http://127.0.0.1:5173`.

### Direcciones y bloque

Las direcciones ya no se cargan como variables: están versionadas en
`deployments/sepolia.json`. Para un despliegue nuevo, creá un archivo de
entorno (por ejemplo `apps/web/.env.sepolia.local`, ignorado por Git) con:

- `VITE_DAFC_GOVERNANCE`: contrato ClubGovernance de Remix.
- `VITE_DAFC_REGISTRY`, `VITE_DAFC_MEMBERSHIP` y
  `VITE_DAFC_ELIGIBILITY`: valores de `registry()`, `membership()` y
  `eligibility()` en los contratos correspondientes.
- `VITE_DAFC_TREASURY`, `VITE_DAFC_PROJECTS`, `VITE_DAFC_TOKEN` y
  `VITE_DAFC_VOTING`: direcciones de sus despliegues en Remix.
- `VITE_DAFC_BINDING_PROPOSALS`: valor de `bindingProposals()` en Treasury.
- `VITE_DAFC_DEPLOYMENT_BLOCK`: número del bloque que contiene la transacción
  de despliegue de Governance; no es el número de transacción.
- `VITE_DAFC_DEPLOYMENT_BLOCK_HASH`: hash de ese bloque.

Luego ejecutá `npm run sepolia:manifest -- <archivo>` (por defecto
`apps/web/.env.sepolia.local`), regenerá el subgraph con
`npm run indexer:build` y commiteá `deployments/sepolia.json`.

En `apps/web/.env.local`, `VITE_DAFC_RPC_URLS` admite varias RPC HTTPS
separadas por coma (se usan con fallback). La aplicación consulta logs
históricos en tramos de `VITE_DAFC_LOG_CHUNK` bloques (2.000 por defecto), así
que la RPC debe conservar esa historia. `1rpc.io` limita `eth_getLogs` a 50
bloques; publicnode puede responder «pruned history unavailable». Una URL con
API key se expone al navegador: usá claves restringidas por dominio y nunca
claves privadas en variables `VITE_`.

### Indexador (opcional, recomendado)

1. Creá un subgraph en [Subgraph Studio](https://thegraph.com/studio/) llamado
   `dafc-sepolia` y copiá su deploy key.
2. `npx graph auth <deploy-key>` dentro de `indexer/` y luego
   `npm run indexer:deploy`. Esperá a que sincronice.
3. En `apps/web/.env.local`: `SUBGRAPH_URL` con la URL de consulta (Studio para
   desarrollo; gateway de The Graph Network en producción) y, si corresponde,
   `GRAPH_API_KEY`. Mantené `VITE_DAFC_INDEXER_URL=/api/graphql`.

La cabecera muestra «Historial: indexador / RPC / caché local». Si el indexador
falla, está atrasado o no coincide con la cadena, la web lee por RPC.

En Remix, copiá las direcciones de los contratos desplegados y consultá los
getters indicados para los módulos que Governance/Treasury crearon internamente.
Para el bloque de Governance, abrí en Sepolia Etherscan la transacción de
despliegue, copiá el número del bloque y el hash del bloque, no el hash de la
transacción. La interfaz detiene las lecturas si faltan datos, si el RPC no es
Sepolia o si no hay bytecode/referencias válidas en las direcciones indicadas.
Si el RPC informa «pruned history unavailable», esa instancia no tiene los logs
necesarios para reconstruir la actividad; usá otro RPC con historial completo.
Se comprobó el rango de logs que falló contra Tenderly Sepolia antes de elegirlo
como opción predeterminada. No se muestran snapshots parciales como completos.
Si el RPC devuelve «header not found» durante una lectura, la web vuelve a
intentar la captura completa hasta dos veces (a los 500 ms y 1 s), tomando de
nuevo el bloque objetivo. Si el error persiste, se muestra explícitamente y las
escrituras siguen bloqueadas; no se reintentan transacciones ni cambia el modo
local de Anvil.
En Sepolia, cada rango de logs agrupa las direcciones de los contratos en una
sola solicitud, las lecturas de estado se agrupan con Multicall3 y viem
reintenta errores HTTP 429 hasta seis veces con espera exponencial (respetando
`Retry-After` cuando el RPC lo informa). No hay sondeo por RPC: con indexador,
la web le pregunta cada 30 s si hubo logs nuevos y solo entonces refresca. Si el límite continúa, el error queda
visible para no presentar datos como actuales. El refresco local de Anvil sigue
siendo cada 10 segundos.

La interfaz usa el ABI y metadatos de esquema 6 incluidos en el repositorio.
Los contratos de Remix deben corresponder al mismo código/API; si se recompiló
con cambios, hacé coincidir las versiones antes de probar. El despliegue debe
tener enlazados Voting, Treasury y CommunityProjects, y las cuotas mensuales
deben estar habilitadas en Registry para que la validación del dashboard pase.
Si aún no se hizo, habilitalas mediante Governance con el umbral de aprobación
requerido y el importe de prueba acordado (`10000000` unidades mínimas del token
mock, equivalente a 10 tokens de seis decimales).

Después conectá una wallet con Sepolia seleccionada. Cambiar a otra red desactiva
las operaciones; los tokens del faucet/MockToken y Sepolia ETH son únicamente
de prueba, no fondos reales. La escritura de contenido a IPFS es opcional y
requiere configurar `PINATA_JWT` como se describe en la sección de inicio local.
No uses mainnet ni introduzcas datos personales.

### Obtener MOCK

En la pantalla **Socios**, el carnet vigente aparece primero. Debajo, abrí
**¿No tenés suficientes MOCK? Obtener más** para desplegar el formulario. Conectá la
wallet destinataria, escribí la cantidad y pulsá **Obtener N MOCK**. La wallet
conectada aparece como destino; confirmá la transacción en MetaMask. Por ejemplo,
`10` equivale a diez MOCK; la wallet necesita ETH de Sepolia para el gas.
Obtener MOCK no da de alta como socio, no paga la cuota mensual y no concede
voto ni permisos.

### Mostrar MOCK en MetaMask

Esta opción es independiente de obtener tokens y solo agrega MOCK a la lista
visible de MetaMask. El botón **Agregar MOCK a MetaMask** usa `wallet_watchAsset`
(EIP-747); MetaMask puede pedir confirmación. Si la wallet no admite el método o
se cancela, abrí **Importar token manualmente** y, con Sepolia seleccionada,
importá la dirección mostrada en la app; el símbolo es `MOCK` y los decimales
son `6`. Agregar el token solo hace visible el saldo; no genera ni transfiere
tokens.

El contrato no limita `mint`: cualquier cuenta puede llamar la función para
asignar cualquier cantidad a cualquier dirección. La UI dirige la operación
solo a la wallet conectada, pero esa regla no es una garantía contractual.
MOCK solo sirve para esta demostración didáctica; no es dinero ni un token de
gobernanza.

# Carnets Soulbound y elegibilidad institucional

Extensión local sobre `94048f7`, autorizada el 2026-11-10. No se implementó
recuperación de wallets ni migración de contratos anteriores. El esquema 7 añade una [aprobación de Secretaría](06-decisiones.md#alta-de-socios-con-aprobación-de-secretaría) antes del pago de ingreso o reingreso.

## Modelo y seguridad

ClubMembership representa identidad y carnet; ClubEligibility consulta derechos;
ClubRegistry conserva cuotas, mora, generaciones e historia electoral. Governance
no añade acciones al enum ni autoridad individual. El despacho existente trata
19 y 18 antes de los rangos de Voting/Projects/Delegation/Treasury; permanece
sin cambios. Se midieron runtime e initcode, incluidos constructores anidados.

Cada identidad recibe un memberId secuencial sin significado personal; existe
un mapping separado a wallet y token. La primera alta hace safe mint, genera
Locked y MembershipIssued. Pago y emisión están dentro de la misma transacción;
si falla el callback, el cobro o una validación, se revierte todo. Los fundadores
tienen carnet en bootstrap, con la excepción de cobertura inicial ya existente.
Los receptores contractuales deben implementar ERC721Receiver para ingresar.

La mora no afecta la propiedad ni la validez institucional del carnet. Una baja
invalida la membresía, conserva token e historia y avanza la generación. Pagar
para reingresar revalida ese mismo token/memberId. Renovar no emite otro NFT.
No hay transferencia, aprobación, operador, burn ni desbloqueo temporal.

La metadata embebida es genérica; no incluye datos personales ni hashes de ellos.
El NFT **no demuestra unicidad de personas físicas**: varias wallets pueden
pertenecer a una persona. No hay KYC ni recuperación privilegiada incompleta.

## Cuotas y padrones

Mes calendario UTC, vencimiento al comienzo del siguiente, diez días de gracia
y mora desde el límite exacto se mantienen. Pagar el mes actual regulariza sin
acumular mensualidades atrasadas. Treasury recibe y contabiliza el importe exacto.
Ni donaciones ni emisión NFT cuentan como otra cuota o movimiento financiero.

Elegibilidad actual: registro institucional válido y estado al día/en gracia.
Elegibilidad histórica: revisión, timestamp de apertura y períodos de Registry.
Un pago tardío no incorpora al padrón, una baja o mora posterior no lo modifica.
Ambas consultas y contador provienen de Registry. Votos de socios por memberId;
las APIs por wallet se conservan. No hay balances ERC721/ERC20 como padrón.

Las delegaciones siguen atadas a generación/época/revisión; reingreso no las
revive. Los cargos del consejo no se deducen del NFT. La futura recuperación
requiere autorización institucional e historia de controladores; no basta con
cambiar el mapping de wallet, porque deben preservarse períodos y padrones.

## Interfaz e infraestructura

Socios presenta carnet, IDs, titular, estado institucional, cuota y nuevas
decisiones. El detalle conserva historial de altas, bajas y reingresos. Inicio
resume carnet y cuota. Actividad distingue mint/validez de movimientos mock.
Decisiones sigue usando elegibilidad histórica contractual, incluso en mora.
El estado pendiente se integra con la transacción existente; no hay firma de
emisión adicional. Rechazos y reversiones mantienen la lectura anterior marcada
por las guardas existentes y no muestran un carnet confirmado inexistente.

El esquema 6 valida explícitamente ABI/build/code hashes, enlaces, cadena e
instancia. AppProvider conserva su cola e invalidación; snapshotStore incluye
los módulos nuevos mediante su clave de contratos y eventos existente. No se
agrega otro estado económico, base de datos, servidor ni sincronización de mora.
Builds 4/5 permanecen fijados separadamente para leer instancias anteriores.

## Despliegue reproducible

Solo Anvil nuevo propio y ERC20 mock. No reiniciar otra instancia.

```sh
npm run check
npm run anvil
# En otra terminal, con el Anvil nuevo:
npm run demo:local
npm run dev
```

`deploy.mjs` descubre Membership/Eligibility construidos por Registry y exporta
ABI, direcciones, hashes y recibo del constructor. `seed.mjs` comprueba identidad
y carnet de cada socio incorporado. `export.mjs` conserva los recibos y agrega
un snapshot de carnets al reporte público. No migra votos ni evidencia anterior.

La prueba de navegador usa Anvil/Vite propios y restaura byte por byte los
manifiestos de raíz; evidencia nueva bajo `docs/evidencia/carnets/`.

## Verificación

Foundry: **121 tests correctos, 0 fallos, 0 omitidos, 21 suites**.
Incluye unitarios, fuzz y todas las invariantes existentes, más
ClubMembership, ClubMembershipIntegration, ClubMembershipInvariant,
ClubEligibility y ClubIdentityVoting. Configuración de invariantes conservada:
128 secuencias, profundidad 64, fail_on_revert=true. TypeScript/build web y
las guardas de RPC/cadena/instancia pasaron. Navegador: **70 casos distintos correctos** entre las 15 suites. La regresión
amplia pasó 68 casos y detectó al final un selector obsoleto de dashboard. Se
corrigió la comprobación del test y se repitió dashboard completo (4/4), junto
con los dos casos Soulbound (2/2), incluido el nuevo caso de confirmación.
No queda ninguna suite con un fallo sin resolver. Las repeticiones no se
cuentan como casos distintos adicionales. Logs y matriz en
[verificación](evidencia/carnets/verificacion.json).

| Contrato | Runtime (bytes) | Initcode (bytes) |
| --- | ---: | ---: |
| ClubGovernance | 23.325 | 40.565 |
| ClubRegistry | 5.376 | 16.499 |
| ClubMembership | 4.794 | 5.334 |
| ClubEligibility | 3.015 | 3.203 |
| ClubTreasury | 9.027 | 18.258 |
| ClubVoting | 5.054 | 5.718 |
| ClubBindingProposals | 8.149 | 8.690 |
| CommunityProjects | 4.971 | 5.302 |

Todos por debajo de 24.576 bytes runtime y 49.152 bytes initcode. Governance
conserva un margen de runtime de 1.251 bytes. El build falla si cualquier
contrato de la aplicación supera esos límites.

No se ejecutaron despliegues públicos, auditoría externa nueva, certificación
de accesibilidad ni recuperación de wallets. No se recalculó cobertura global.
La evidencia histórica permanece separada.

## Referencias técnicas

[ERC-5192](https://eips.ethereum.org/EIPS/eip-5192) define la consulta de bloqueo
y su detección mediante ERC165. La implementación usa el hook `_update` de
[OpenZeppelin ERC721 5.0.2](https://github.com/OpenZeppelin/openzeppelin-contracts/blob/v5.0.2/contracts/token/ERC721/ERC721.sol), fijado en el submódulo del proyecto.


## Archivos principales

Nuevos: `contracts/src/ClubMembership.sol`, `ClubEligibility.sol` e interfaces
`IClubMembership`, `IClubEligibility`, `IERC5192`; cinco suites de pruebas;
`MembershipCard.tsx` y `legacyMembershipBuild.ts`.

Modificados: Registry, Voting, Binding y el receptor del harness de Treasury;
`scripts/local/{common,deploy,seed,export,export-response-build,test-dashboard}.mjs`;
`apps/web/src/lib/{chain,membershipBuild,responseBuild,transactions,capabilities}.ts`;
Socios, directorio, presentación, DashboardParts, actividad y estilos; pruebas
de membresía/actividad/dashboard y guarda del adaptador IPFS existente en `server/pinata.ts`.
README, deployments/README y documentos 01–06/08 incluyen el nuevo modelo.

AppProvider, snapshotStore, Treasury y Governance conservan su implementación:
la integración utiliza sus mecanismos existentes, sin introducir firmas, enum
o permisos adicionales.

Los runners independientes `voting:test`, `responses:test`, `test-binding.mjs`
y `test-binding-ipfs.mjs` no se ejecutaron en esta entrega. Los circuitos
contractuales están cubiertos por Foundry completo; el runner de navegador
incluye sus recorridos de consultas, respuestas y propuestas vinculantes.
No se regeneraron sus directorios históricos de evidencia.

Las proyecciones ABI locales de lectura de Eligibility evitan importar los
constructores de Registry/Governance y de los módulos electorales en el módulo
que construye Registry. Exponen solo las vistas utilizadas; no son registros
adicionales ni agregan permisos. El crecimiento de la lectura del directorio y
su historial sigue limitado al prototipo local, sin promesa de escala ilimitada.

El caso focalizado de carnet también verifica una reversión minada por gas
insuficiente: no aparece identidad ni NFT después del fallo. Reintenta con
minado detenido, muestra emisión pendiente solo a la wallet que paga, cambia
a otra wallet y confirma el bloque; la otra cuenta nunca recibe ese carnet.

El build final incluye TypeScript y Vite y pasó después de las últimas modificaciones. Vite mantiene el aviso de chunk mayor a 500 kB; no bloquea el build.

# Evidencia de carnets Soulbound — 2026-11-10

Base: `94048f7`, sin cambios locales al comenzar. Solo Anvil y ERC20 mock.

- `contratos.txt`: Foundry completo, 121 tests correctos, cero fallos/omitidos.
- `base-tamanos.txt`, `tamanos-forge.txt`, `tamanos.json`: tamaños reales antes/después.
- `build.txt`, `typecheck.txt`, `formato.txt`: build web, TypeScript y formato Solidity.
- `guardas.txt`: rechazo de RPC externo/ruta/HTTPS, chainId incorrecto e instancia reiniciada.
- `web/`: capturas y reportes del runner de navegador con esquema 6.

Comandos utilizados:

```sh
forge test --root contracts
forge fmt --root contracts --check
npm run contracts:build
npm run typecheck
npm run build
node scripts/local/verify-guards.mjs
DAFC_WEB_EVIDENCE=docs/evidencia/carnets/web/ node scripts/local/test-dashboard.mjs
forge build --root contracts --sizes
```

El runner de navegador crea y detiene sus propios procesos, puerto RPC 18545,
Vite 15173 y contenido TLS 29443. Conserva y restaura los manifiestos de raíz.
La instancia existente en 8545 no se reinició ni se actualizó. Los JSON de
`web/` describen la instancia aislada de prueba, no un servicio permanente.
Los hashes y capturas históricos anteriores permanecen separados.

La primera regresión encontró un receptor ERC721 faltante en TreasuryHandler;
se adaptó ese harness y Foundry completo pasó después. El primer recorrido web
se interrumpió al encontrar que el adaptador IPFS rechazaba esquema 6; se
corrigió la guarda existente y se reinició el runner desde un Anvil nuevo propio.
No se redujeron plazos ni quórums ni se desactivaron aserciones para resolverlo.

Revisión visual de `membership-mobile.png` y `soulbound-mobile.png`: carnet,
wallet completa y estados legibles a 320 px, sin desbordamiento horizontal.
No es certificación de accesibilidad ni auditoría de producción.


La regresión amplia verificó 68 casos y falló al final por un selector obsoleto
(`ClubTreasury`) del test dashboard, que no correspondía al filtro vigente.
Se actualizó el test para abrir el filtro por URL y contrastar el evento técnico
PaymentExecuted en el detalle. Su log completo está en `web-regresion.txt`.
La repetición focalizada ejecuta la suite dashboard completa y los dos casos
Soulbound (incluye reversión minada, espera de confirmación y cambio de wallet):

```sh
DAFC_WEB_EVIDENCE=docs/evidencia/carnets/confirmacion/ node scripts/local/test-dashboard.mjs --soulbound-only --dashboard-only
```

Cierre: **70 casos distintos de navegador correctos**, Foundry 121/121 y build final correcto. `web-confirmacion.txt` conserva las repeticiones 2/2 y 4/4; `verificacion.json` lista las 15 suites y los hashes de fuentes. Los archivos públicos nuevos de los ensayos están archivados en `content/`; los despliegues originales de raíz fueron restaurados exactamente.

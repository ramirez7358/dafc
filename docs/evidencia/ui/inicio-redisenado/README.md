# Inicio rediseñado — 2026-11-09

Dashboard personal sobre el snapshot compartido existente. Referencia visual
aportada por el usuario; cancha SVG local sin descargas ni dependencias nuevas.
Decisiones y alcance en [docs/06](../../../06-decisiones.md#inicio-como-centro-de-operaciones-personal--2026-11-09).

## Validación ejecutada

- `npm run check`: correcto. Formato/build Solidity, **110 tests Foundry**, TypeScript y build web. Registro en `check.txt`.
- `DAFC_WEB_EVIDENCE=docs/evidencia/ui/inicio-redisenado/ node scripts/local/test-dashboard.mjs --home-only`: **5 casos de membresías + 7 de Inicio**, correctos. Registro en `inicio-membresias.txt`.
- `DAFC_WEB_EVIDENCE=docs/evidencia/ui/inicio-redisenado/regresion/ node scripts/local/test-dashboard.mjs --decisions-only`: **7 casos de Decisiones + 3 de navegación**, correctos; los **7 de Inicio repetidos**, correctos. Registro en `navegacion-decisiones.txt`.
- `DAFC_WEB_EVIDENCE=docs/evidencia/ui/inicio-redisenado/vinculantes/ node scripts/local/test-dashboard.mjs --binding-only`: **1 recorrido vinculante completo**, correcto. Registro en `vinculantes/verificacion.txt`.
- `npm run build`: repetido después de los ajustes de presentación; registro en `build-final.txt`.
- `git diff --check`: correcto.

Total: **23 casos distintos de navegador**, con siete repeticiones. El runner
usa Anvil 18545 y Vite 15173 propios; restauró los artefactos originales byte a
byte al terminar cada corrida. No se reinició Anvil 8545 ni se modificó Solidity.
Se retiraron las copias de contenido generadas exclusivamente por esta validación;
la evidencia previa y los cambios existentes del usuario se conservan.

## Comportamientos comprobados

- Cifras reales y separación entre contabilizado, libre y reservado; sin fórmulas en Inicio.
- Aprobaciones personales, cuenta que ya aprobó, ejecución pública, voto histórico de exsocio y reembolso externo durante pausa.
- Cuota cubierta sin obligación de pagar; paso real por gracia y mora; incorporación voluntaria; conteo de activos excluyendo mora.
- Fallo inicial con skeleton/error y recuperación; captura desactualizada marcada, sin acciones operativas disponibles.
- Métricas y accesos rápidos navegan sin firmar; cambio rápido de cuenta y red retira pendientes ajenos.
- Voto vinculante aparece antes de participar y desaparece después, tanto para consejo como para socios. La actividad enlaza la propuesta real.
- El pendiente de pago vinculante conduce al detalle sin transferir; solo la acción explícita paga 1 MOCK, reduciendo el presupuesto en ese importe. El pendiente desaparece al ejecutar.
- Sin desbordamiento a 320, 390, 768 y 1280 px; orden móvil con pendientes antes de métricas y membresía. Regresión de teclado, foco, historial y rutas existentes.

Capturas revisadas visualmente: `home-council.png`, `home-mobile.png` y
`vinculantes/home-binding-council.png`. Otras capturas muestran lectura pública,
usuario sin membresía, mora y los recorridos existentes. Los vencimientos se
presentan finalmente como tiempo restante del bloque, con fecha exacta en
`datetime`, etiqueta accesible y tooltip; la captura vinculante muestra ese ajuste.

## Límites

Los eventos existentes no incluyen fecha individual en el snapshot: Inicio
muestra su bloque real en vez de inventar horarios o añadir lecturas RPC.
La lectura general sigue siendo atómica; no se publica como válida una captura
parcial cuando falla un módulo. La última captura íntegra permanece marcada
como desactualizada cuando corresponde.

No hay script ESLint configurado. Build y Foundry conservan avisos por tamaño
del bundle, imports de configuración Vite y lints Solidity; no hubo errores.
Las pruebas usan Chromium y proveedor EIP-1193 de prueba, con transacciones
reales únicamente en Anvil. No se realizó una sesión humana con lector de
pantalla, navegador con zoom nativo ni wallet comercial. No se ejecutó la suite
web completa; se verificaron Inicio y los módulos directamente relacionados.

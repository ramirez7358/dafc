# Evidencia de fase 5

Fecha de evaluación: 2026-10-31. Archivos públicos de pruebas locales, sin
secretos reales. La interpretación, alcance y límites están en
[evaluación](../../09-evaluacion.md). Todos los comandos de cierre terminaron
con salida 0. Se conserva el repositorio previo sin commits ni cambios del
índice; `SHA256SUMS` identifica el contenido evaluado y los informes.

| Archivo | Origen |
| --- | --- |
| `base.txt` | `npm run check` antes de agregar tests: 62 correctos |
| `check.txt` | `FOUNDRY_FUZZ_SEED=0xdafc10 npm run check`: 64 correctos y build/typecheck |
| `brechas.txt` | Dos tests correctos de pérdida de clave y colusión; comando exacto en la sección de reproducción de la evaluación |
| `gas.txt` | `forge test --root contracts --gas-report --no-match-path 'test/*.invariant.t.sol' --fuzz-seed 0xdafc10` |
| `invariantes.txt` | `FOUNDRY_INVARIANT_RUNS=256 FOUNDRY_INVARIANT_DEPTH=128 forge test --root contracts --match-path 'test/*.invariant.t.sol' --fuzz-seed 0xdafc10` |
| `cobertura.txt`, `lcov.info` | `forge coverage --root contracts --exclude-tests --report summary --report lcov --fuzz-seed 0xdafc10`; LCOV copiado desde `contracts/lcov.info`, rutas relativas a `contracts/` |
| `dashboard.txt` | `npm run web:test`; Anvil propio 18545, Vite propio 15173, cuatro tests; artefactos previos restaurados |
| `demo-report.json` | Copia del informe exportado por esa demo aislada, antes de las operaciones UI y del reset final deliberado |
| `gas-recibos.json`, `recibos.txt` | `DAFC_RPC_URL=http://127.0.0.1:18545 node scripts/local/evaluate-receipts.mjs` durante la demo aislada; 99 recibos validados, sin envíos |
| `guardas.txt` | `npm run demo:test-guards`, instancias auxiliares propias |
| `tamanos.txt` | `forge build --root contracts --sizes` tras restaurar build optimizado |
| `configuracion.json` | `forge config --root contracts --json`: base sin overrides de la campaña ampliada ni semilla; comandos anteriores indican overrides |
| `dependencias.json` | Versión Node observada, packageManager y manifest web fijado; lockfile identificado por SHA-256 |

Los hashes de transacción y bloque son evidencia de una instancia histórica
efímera. No se pueden consultar contra otra instancia reiniciada. Para
regenerarlos ejecutar la demo en Anvil nuevo y medir recibos antes de detenerlo;
timestamps y hashes pueden variar. Los logs incluyen duración y avisos reales,
no una promesa de tiempos ni costos para otra red.

Para verificar las huellas, desde la raíz:

```sh
shasum -a 256 -c docs/evidencia/fase-5/SHA256SUMS
```

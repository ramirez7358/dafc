# Evidencia E/15 — fichas estructuradas

Solo Anvil propio/31337 y ERC-20 mock. Fecha de sesión: 2026-11-01.
No equivale a auditoría de seguridad ni publicación o servicio persistente.

- `dashboard.txt`: corrida completa de fichas, votación y compatibilidad más
  regresión original de tesorería/campañas; comandos y resultados reales.
- `fichas-final.txt`: repetición de los cinco casos de fichas tras el ajuste
  final del lector de copias históricas (hash antes de parsear).
- `check.txt`: verificación completa, incluidos Foundry, typecheck y build.
- `guardas.txt`: guardas RPC/red/instancia en procesos efímeros propios.
- `ui-report.json`, `localhost.json`, `demo-report.json`, `demo-index.json`:
  última ejecución de fichas; contexto/captura reales, consultas v1/v2/sin gasto,
  logs/recibos de aperturas/aprobaciones/voto y liberación presupuestaria por
  cauce independiente. Los archivos de `regresion/` corresponden a la corrida
  completa anterior, identificada por su propio manifiesto e informe base.
- `proposal-{desktop,mobile}.png`: inspección visual de ficha verificada. En las
  capturas se oculta solo el aviso transitorio de transacción para leer toda la
  ficha; no se cambia su contenido ni el layout. Viewport móvil de 390 px,
  verificado sin scroll horizontal.
- `regresion/`: informe UI de Voting y capturas, junto con la instancia empleada;
  no modifica la evidencia C/13. Los artefactos describen cadenas ya detenidas.
- `conservacion.txt`: SHA-256 comparado antes/después de evidencia histórica,
  contratos/tests Solidity, índice Git y los dos artefactos originales de raíz.
- `verificaciones.txt`: sintaxis de scripts, enlaces locales y metadatos/copias.
- `SHA256SUMS`: integridad de archivos de esta carpeta, excluido el propio índice.

Las copias exactas de fichas se conservan en `deployments/content/proposals/`;
`demo-index.json` indica las rutas relativas a `deployments/content/` y sus hashes.
No certifica autoría ni publicación institucional. La asociación depende de la
consulta real, contexto de despliegue, título y bytes comprometidos. El contrato
no valida JSON; los casos inválidos se abren deliberadamente mediante llamadas
directas para comprobar la degradación del lector. Interceptación de contenido,
RPC sin historia y timeout solo reproducen fallos de disponibilidad; no simulan
aprobaciones, consultas, votos ni operaciones de Anvil.

Las corridas fallidas intermedias se corrigieron: import de JSON requerido por
Node, URI máxima del fixture con un byte de más y check concurrente con seed
que leyó el manifiesto transitorio sin categorías. No se cuentan como éxitos.
Ejecutar check cuando el runner haya restaurado los artefactos. Los resultados
finales y límites se documentan en [guía local](../../../10-desarrollo-local.md#cierre-e15--fichas-estructuradas).

Reproducción desde raíz, en orden:

```sh
npm run web:test
npm run web:test -- --proposals-only
FOUNDRY_FUZZ_SEED=0xdafc15 npm run check
npm run demo:test-guards
```

Requiere Node/npm/Foundry fijados, OpenSSL y Chromium de Playwright. Los runners
usan puertos 18545/15173/19443, restauran manifiesto/informe/catálogo previos y
conservan copias editoriales inmutables. No ejecutar a la vez. No se iniciaron
respuestas institucionales, seguimiento de entregas ni financiación por hitos.

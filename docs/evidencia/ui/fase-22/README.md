# UI-F / prompt 22

Evidencia nueva y separada de las fases anteriores. Solo Anvil 31337, tokens
mock y procesos propios; los artefactos de raíz se restauran por bytes.

- `baseline.txt`, `baseline-metrics.json`, `baseline-context/`: medición tomada
  antes de modificar lector/provider. Demo de respuestas + 4.096 bloques vacíos,
  bloque 4.252, cuenta pública, carga y dos refrescos sin mutaciones. El flag
  `DAFC_READS_BASELINE=1` etiqueta la corrida; no restaura el código anterior.
- `incremental-metrics.json`: mismo método/escenario con la implementación final;
  requests JSON-RPC, métodos, rangos y duraciones. Cadenas efímeras distintas,
  no una sola historia. Las condiciones de carga del host no están controladas;
  una muestra no acredita mejora sostenida de latencia.
- `snapshot-report.json`: comparación integral incremental/reconstrucción,
  bloque común, rangos nuevos y reintento de fallo parcial. Los tests revierten
  sus escenarios; no interpretar ese tip como el de los demás reportes.
- `base-conservacion.json`, `conservacion.json`: hashes iniciales y comprobación
  de 477 archivos preexistentes. `fuentes.json` identifica el código/documentación
  entregados; `verificacion-final.json` resume resultados y RPC del build.
- `regresion/proposals-ui-report.json` y `regresion/voting-ui-report.json`
  conservan informes separados; `regresion/ui-report.json` es el último informe
  común de Voting.
- `check.txt`, `web-test.txt`, `typecheck.txt`, `guardas.txt`, `fallback.txt`:
  verificaciones de la entrega. `configuracion.json` fija entorno/método.
- `localhost.json`, `demo-report.json`, `responses-report.json`, `demo-index.json`
  y `regresion/`: contextos y reportes de la corrida completa. Hashes describen
  instancias efímeras detenidas; no acreditan una red actualmente disponible.
- `stale-desktop.png`, `stale-mobile.png`, `recovered-mobile.png`,
  `reset-invalid.png`: lectura desactualizada marcada, controles bloqueados,
  recuperación y retiro de estado de un reinicio simulado. El último caso de
  dashboard efectúa además un reinicio real del Anvil propio.
- Capturas de actividad, detalles, respuestas, Inicio, navegación, depósitos,
  pagos y `regresion/`: recorridos del resto de la suite, con su propio estado.
  Inspección de capturas y teclado/toque automatizados; sin prueba humana con
  lector de pantalla, dispositivo físico ni certificación WCAG.

Intentos conservados, no contados como suites exitosas: `typecheck-inicial.txt`
(tipado de resultados), `check-inicial.txt` (ref sin valor inicial),
`reads-inicial.txt` (expectativa de 500 libres en una demo que deja 380),
`web-test-inicial.txt` (panel cerrado tras cambio de red) y
`web-test-carrera.txt` (refresco durante preflight descartaba una acción).
También se conservan `web-test-fichas.txt` y `web-test-voto.txt`, que revelaron
las variantes de habilitación capturada y fieldsets deshabilitados por polling.
`preflight-regresion.txt` contiene diez casos repetidos de respuestas/fichas
correctos; no se suman a los casos únicos de la suite final.
La carrera se corrige esperando lectura vigente y revalidando identidad/red;
una prueba fuerza el cruce con allowance, exige approve exacto y cero Transfer.

[Comportamiento, comandos y límites](../../../10-desarrollo-local.md#cierre-ui-f22--lecturas-y-verificación).
[Matriz UI-01–17](../../../09-evaluacion.md#evaluación-ui-f22--cierre-de-ui-0117).

La corrida completa final usó `caffeinate -i npm run web:test` para inhibir
reposo de macOS temporalmente; no cambia las aserciones ni el comando npm.
Contiene **48 tests Chromium correctos**, cero
fallos/omitidos; `check` contiene 88 Foundry correctos más typecheck/build.
`web-test-interrumpido.txt` conserva la corrida que agotó tiempos durante la
interrupción, sin atribuir esos resultados a una suite exitosa.

La serie 17–22 termina aquí. Nuevas facultades, editor persistente, hitos e
indexación a escala requieren especificación separada.

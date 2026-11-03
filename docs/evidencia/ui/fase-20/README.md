# Evidencia UI-D/20 — listas y detalles

Ejecución local del 2026-11-02. Solo Anvil 31337 y ERC-20 mock.
[Archivos, comportamiento y resultados](../../../10-desarrollo-local.md#cierre-ui-d20--listas-y-detalles).

- `web-test.txt` / `web-test-segundo.txt`: corrida completa correcta, 34 tests
  Chromium; restauración exacta de artefactos. `web-test-inicial.txt` conserva el
  intento fallido de expectativa editorial, sin contarlo como éxito.
- `details-final.txt`: tres casos de detalle repetidos correctamente tras los
  ajustes finales de presentación. Procesos propios y artefactos restaurados.
- `detalles-finales/`: capturas finales de campaña, lista/consulta móvil y operación
  invalidada/vencida. `demo-index.json` y `contexto.json` identifican las copias y
  contexto de esa repetición; contexto no es un manifiesto completo ni cadena viva.
- `localhost.json`, `demo-report.json`, `responses-report.json`, `demo-index.json`
  en esta raíz corresponden a la corrida completa, una instancia efímera distinta.
  Capturas de respuestas, Inicio, navegación, depósito/pago y `regresion/`
  corresponden a esa corrida. No mezclar hashes/contextos entre corridas.
- `typecheck.txt`, `build.txt`: verificaciones finales correctas con artefactos
  originales. Build usa RPC 8545, no 18545. Avisos de dependencia/chunk conocidos.
- `conservacion.txt`: 27/32/38 checksums de fases 17/18/19 correctos.
- `SHA256SUMS`: integridad de esta evidencia; no certifica seguridad de producción.

Repetir todo: `npm run web:test`. Solo detalles:
`npm run web:test -- --details-only` (salidas futuras en `detalles-finales/`, con
su propio manifiesto/informes). Puertos 18545/15173/29443 libres; no correr
runners simultáneamente. No se modifica/reseteará una instancia ajena.

Sin nuevos contratos, autoridad, custodia, reglas de voto ni publicación remota.
Los tests conservan negativos financieros, de identidad/instancia e integridad.
Paginación local; accesibilidad integral/actividad y optimización siguen en 21/22.

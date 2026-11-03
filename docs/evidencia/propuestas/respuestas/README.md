# Evidencia F/16 — respuesta y trazabilidad

Fecha de sesión: 2026-11-01. Evidencia nueva separada de fase 5/B12/C13/E15.
Solo Anvil/31337 y ERC-20 mock. Las cadenas son efímeras y se detuvieron al
terminar los runners; los hashes no confirman un RPC actualmente vivo.

- `localhost.json` identifica seis contratos/capacidad/ABI/build/código e instancia.
- `demo-report.json` conserva los diez pasos base y una captura separada de
  respuestas (`councilResponses`), con bloque/hash/fecha; no mezcla sus rangos.
- `responses-report.json` contiene tres consultas, fichas y cuatro respuestas
  institucionales, operación presupuestaria real, recibos/gas y contraste de
  custodias/votos/permisos durante cada registro. Sus copias se conservan bajo
  `deployments/content/{proposals,responses}/published/`.
- `ui-report.json` registra la sustitución adicional por rechazo desde navegador
  con dos consejeros y ejecutor externo, y conservación de custodias. Usa
  snapshots/reversiones; esa respuesta adicional no pertenece a la captura
  persistida de cuatro respuestas de la demo.
- `responses-{desktop,mobile,deferred}.png`: capturas reales, lectura pública.
- `regresion/`: evidencia nueva de fichas y consultas, sin sobrescribir E/C.
- `contrato/`: demo y guardas de exportación del runner `responses:test`, con otra
  instancia aislada. No combinar sus hashes con los de UI.

Reproducir con `npm run check`, `npm run web:test`, `npm run responses:test`,
`npm run demo:test-guards` y `forge build --root contracts --sizes`.
Comandos/resultados finales en la [guía](../../../10-desarrollo-local.md#cierre-f16--respuesta-y-trazabilidad).
Los logs de esta carpeta describen ejecuciones reales; no son una auditoría ni
nueva medición de cobertura. `SHA256SUMS` fija fuentes y evidencia del cierre.

Límites: colusión/censura/demora y pérdida de claves; hash no prueba verdad,
autoría, disponibilidad, entrega ni ausencia de conflictos. Aceptar no autoriza
fondos. Una referencia ejecutada no prueba causalidad ni cumplimiento. La UI
puede marcar ancla auténtica con contenido/versión no verificables.

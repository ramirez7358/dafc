# Evidencia UI-C/19 — Flujos operativos

Fecha: 2026-11-02. Implementación del prompt 19, dentro de ADR-015.
[Guía, archivos, resultados y límites](../../../10-desarrollo-local.md#cierre-ui-c19--flujos-operativos).

## Resultado final

- `typecheck.txt`: `npm run typecheck`, salida 0 con artefactos restaurados.
- `build.txt`: `npm run build`, salida 0; avisos existentes de viem/bundle.
- `web-test.txt`: corrida completa final, salida 0 y **31 tests correctos**.
- `flows-report.json`: depósito real de 3123456 unidades mínimas mock,
  wallet 500000000→496876544, allowance final 0 y hash real del Transfer.
- `conservacion.txt`: checksums históricos de fases 17/18, todos correctos.
- `SHA256SUMS`: integridad de esta entrega; no reemplaza evidencia histórica.

La corrida incluye 5 respuestas, 5 fichas, 6 Voting, compatibilidad de
manifiestos 1 y 2, 3 Inicio, 2 navegación, 4 nuevos flujos y 4 dashboard.
Los campos/revisiones se conservan entre rutas e invalidan por cuenta/red;
no se firma automáticamente ni se concede autoridad desde la UI.

## Capturas revisadas

- [Depósito escritorio](deposit-review.png): reanudación después de approve y
  depósito cancelado, importe único y allowance suficiente para continuar.
- [Depósito 320 px](deposit-mobile.png): revisión, direcciones completas,
  confirmación explícita y ausencia de desborde horizontal.
- [Pago](payment-review.png): categoría, restante, límite, vencimiento,
  destinatario completo y efecto antes de firma.
- Capturas de respuestas, navegación, Inicio y `regresion/` conservan los
  recorridos anteriores durante la misma corrida. El panel sticky puede
  aparecer en la posición del scroll al capturar la página completa.

## Intentos de diagnóstico

`flows-test-inicial.txt` registra 1 caso correcto y 3 fallidos: edición/HMR,
espera de formulario tras cambiar de red y fixture con allowance del seed.
`web-test-inicial.txt` registra regresiones previas correctas y 2 fallos nuevos
por comprobar allowance mientras aún figuraba confirmada la operación anterior;
no se ejecutó dashboard después de ese corte. Se corrigieron fixture/esperas;
`web-test.txt` es la ejecución completa final correcta, no una suma de intentos.
`typecheck-durante-seed.txt` registra el manifiesto temporal sin categorías;
`typecheck.txt` verifica la configuración restaurada.

## Alcance de la prueba

Anvil propio 18545, Vite propio 15173 y contenido genérico HTTPS 29443; solo
mock. El runner restaura JSON/índices originales por bytes al salir. No se
reseteó RPC 8545 ni se publicó nada. Rechazos 4001 y gas insuficiente se inducen
en el proveedor de pruebas; transferencias, recibos, eventos y estados son
reales. No se certifica una wallet comercial ni hay nueva cobertura Solidity.
La revisión no reserva fondos y se revalida antes de firma. Sin iniciar 20.

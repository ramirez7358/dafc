# Evidencia UI-E/21

Fecha: 2026-11-02. Actividad comprensible, sistema visual y accesibilidad sobre
17–20, dentro de ADR-015. Solo Anvil propio 31337/ERC-20 mock. Sin cambios de
contratos, ABI, manifiestos, autoridad o custodia. No es auditoría ni certificación.

## Corridas

| Archivo | Resultado y contexto |
| --- | --- |
| `web-test.txt` | `npm run web:test`: 38 tests correctos, cero fallos/omitidos; 4 actividad, 3 detalles, 5 respuestas, 5 fichas, 6 Voting, 2 compatibilidad, 3 Inicio, 2 navegación, 4 flujos y 4 dashboard |
| `activity-final.txt` | `npm run web:test -- --activity-only`: cuatro casos repetidos, correctos con aserciones ampliadas y capturas finales en `revision-final/` |
| `activity-test-inicial.txt` | Diagnóstico inicial: dos selectores de tests no resueltos/ambiguos; no es una suite pasada |
| `typecheck.txt`, `build.txt` | Salida 0; build final incluye typecheck tras restaurar artefactos |
| `bundle-rpc.txt` | Bundle final con RPC original 8545 y sin el aislado 18545 |
| `conservacion.json` | 387 archivos protegidos preexistentes idénticos por SHA-256 |

La corrida completa y la repetición usan instancias efímeras distintas. Los JSON
de raíz corresponden a la corrida completa y `revision-final/{localhost,
demo-report,responses-report}.json` a la repetición. No intercambiar sus hashes.
`regresion/` conserva capturas/contexto de fichas/Voting de la corrida completa.
Las copias públicas/índices no son datos sensibles y no acreditan una cadena viva.

Las capturas de raíz son previas a los últimos ajustes de presentación. En
particular `operator-320.png` y `zoom-200.png` de raíz documentan el caption
vertical detectado en inspección. **Las siguientes capturas de `revision-final/`
representan la entrega corregida**, incluyendo una prueba de ancho/alto del título.

## Capturas finales e interacción

- [Actividad pública escritorio](revision-final/activity-desktop.png),
  [390 px con evidencia completa](revision-final/activity-mobile.png).
- [Vacío recuperable](revision-final/activity-empty.png),
  [error RPC persistente](revision-final/activity-error.png).
- [Consejero con error asociado](revision-final/council-keyboard.png),
  [operador/permiso real a 320 px](revision-final/operator-320.png).
- [Viewport equivalente a zoom 200 %](revision-final/zoom-200.png),
  [toque y navegación a 390 px](revision-final/touch-390.png).
- [Medidas de contraste](revision-final/accessibility-report.json),
  [reporte de teclado/toque](revision-final/interaction-inspection.json).

La revisión visual comprueba legibilidad, wrapping, jerarquía, errores y permiso
móvil; detectó un defecto de caption que la ausencia de scroll no detectaba.
La repetición conserva foco de búsqueda con Enter, payload anidado monetario,
duración no monetaria, dirección completa de wallet y recuperación resumida con
detalle técnico. Un pago real se contrasta con cada campo de sus logs Anvil.

Teclas ejecutadas en Chromium mediante Playwright: Enter, Tab y Escape para
panel/menu/retorno; error asociado recibe foco; copiar tiene feedback accesible;
skip-link enfoca main; revisión de voto cancela sin transacción. Toque mediante
contexto `isMobile/hasTouch`, con tap sobre evidencia y navegación. El intento
de inspección interactiva del navegador agotó su tiempo de inicio; no se afirma
una sesión manual con dispositivo físico o tecnología asistiva.

## Contraste y límites

Muestras computadas con luminancia relativa sRGB: texto/fondo **6,45–12,02:1**,
borde de input **3,90:1**, foco **5,84:1**. Se toman 11 pares de texto y dos de
control/foco; valores exactos en el JSON. No es un análisis exhaustivo ni
certificación WCAG. No se usó un score automático para declarar accesibilidad.

Zoom se verifica con viewport CSS de 640×450, equivalente a 1280×900 al 200 %;
no es una prueba del zoom real de la UI de un navegador comercial. Reflujo real
de CSS a 320/390 px, sin desborde global. Sin lectores de pantalla, dispositivos
físicos, otras engines ni certificación de wallet comercial. El contexto de
prueba EIP-1193 usa cuentas públicas del Anvil aislado. Simulación y contrato
conservan autoridad; la interfaz no demuestra persona única, veracidad o entrega.

Persisten los avisos de `node:worker_threads` y chunk >500 kB (692,34 kB).
No hay nueva cobertura/gas/suite Foundry; la demo compila contratos existentes.
Paginación local y lectura completa; optimización incremental queda para 22.

## Reproducción

Desde raíz, con Node/npm/Foundry fijados y Chromium Playwright instalado:

```sh
npm run typecheck
npm run build
npm run web:test
npm run web:test -- --activity-only
```

Los runners rechazan puertos propios ocupados: Anvil 18545, Vite 15173 y HTTPS
29443. No ejecutarlos concurrentemente porque comparten artefactos temporales.
Conservan/restauran JSON/índices por bytes y detienen solo sus procesos; no
resetean ni transaccionan contra el RPC 8545 del usuario. `SHA256SUMS` fija esta
evidencia; verificar desde esta carpeta con `shasum -a 256 -c SHA256SUMS`.

[Cierre, archivos y método](../../../10-desarrollo-local.md#cierre-ui-e21--actividad-y-accesibilidad).
Siguiente recomendado: prompt 22 mediante invocación separada, no iniciado.

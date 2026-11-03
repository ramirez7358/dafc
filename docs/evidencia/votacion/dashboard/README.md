# Evidencia C/13 — dashboard de consultas

Fecha de sesión: 2026-11-01. Solo Anvil efímero, chainId 31337 y ERC-20 mock.
[Reproducción y demo](../../../10-desarrollo-local.md#cierre-c13--dashboard-de-consultas),
[matriz de aceptación](../../../09-evaluacion.md#evaluación-c13--interfaz-consultiva),
[decisiones técnicas](../../../06-decisiones.md#ejecución-del-prompt-13--c13).
No reemplaza evidencia de fase 5 ni B/12, no certifica producción ni una wallet
comercial. Los JSON identifican cadenas efímeras detenidas, no configuración viva.

| Archivo | Origen |
| --- | --- |
| check.txt | `FOUNDRY_FUZZ_SEED=0xdafc13 npm run check`: formato/build, suite completa, typecheck y build web |
| dashboard.txt | `npm run web:test`: demo base, seis tests Voting, un test de manifiesto esquema 1 y cuatro tests originales |
| guardas.txt | `npm run demo:test-guards`: RPC local, red y despliegue obsoleto |
| build.txt | `npm run build` después de restaurar los artefactos originales; incluye typecheck de fuentes/tests |
| localhost.json, demo-report.json | Base nueva del runner: diez pasos, 104 recibos y 125 eventos; mismo punto inicial del escenario Voting |
| ui-report.json | Consulta final, bloque/hash, logs y recibos Voting reales; captura de custodias/permisos antes/después del recorrido multicuenta |
| voting-open.png, voting-mobile.png, voting-closed.png | Capturas Chromium reales de consulta abierta, móvil de 390 px y cierre; inspección visual |
| conservacion.txt | 47 archivos históricos y contratos cotejados con SHA256SUMS de fase 5/B12 |
| verificaciones.txt | Sintaxis de scripts, enlaces locales/documentación y comprobación final de hashes |
| SHA256SUMS | Huellas de fuentes/documentación afectadas y evidencia de esta entrega; comprobar desde raíz |

Escenario UI: abre por dos consejeros y ejecutor externo, N=6; rechaza en UI
externo/alta posterior/doble voto, conserva elegibilidad tras baja y evita doble
peso tras reingreso. Presidente Sí, tesorero No, socioA Abstención y socioB Sí:
P=4, Q=3, conteos parciales hasta cierre, orientación final favorable. Pago del
tesorero continúa deshabilitado y las capturas de fondos/permisos son iguales.
Firma rechazada, pendiente con minería manual y revert minado con gas insuficiente
se distinguen; las pruebas contractuales B/12 conservan los reverts de acceso,
duplicado y voto tardío. La operación de apertura vencida queda deshabilitada.

Las descargas correctas usan un servidor HTTPS real de bytes públicos en
127.0.0.1:19443, con certificado autofirmado temporal aceptado exclusivamente
por el contexto de pruebas. Los casos HTTP 404, contenido alterado, descarga
excesiva y HTML inerte usan interceptación de respuestas en Playwright. La prueba
de stream acumulado no confía en Content-Length. Los tests también comprueban
UTF-8, título/esquema, protocolos, bytes con salto agregado y copia JSON local.
No se afirma disponibilidad en Internet ni persistencia del gateway IPFS.

Cada test Voting revierte su snapshot. El runner comprueba un manifiesto de
formato antiguo sobre los módulos locales, restaura el esquema 2 para el
recorrido del MVP y al terminar devuelve los dos artefactos originales de raíz
byte por byte. No resetea cadenas ajenas ni modifica evidencias anteriores.
No ejecutar evaluaciones simultáneas que compartan puertos/salidas.

Corridas intermedias detectaron la habilitación prematura tras rechazar una firma
(corregida manteniendo el bloqueo durante el refresco), un paso de test que no
reabría/rellenaba el formulario después de cambiar cuenta y un envío por clic
que no llegó al submit. La suite usa también envío de apertura por teclado,
verificando validez nativa del formulario. Solo se atribuye éxito a la corrida
completa final registrada. No se midió cobertura adicional ni rendimiento a escala.

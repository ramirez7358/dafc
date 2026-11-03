# Evidencia UI-A / prompt 17

Fecha: 2026-11-02. Solo Anvil y tokens mock. [Mapa, reproducción y límites](../../../10-desarrollo-local.md#cierre-ui-a17--rutas-y-navegación).

| Archivo | Evidencia |
| --- | --- |
| `typecheck.txt`, `build.txt` | Corridas finales, salida 0 |
| `web-test.txt` | Suite completa: 24 tests Chromium correctos; restauración de artefactos |
| `navigation-final.txt` | Dos tests de navegación repetidos tras corrección visual; salida 0 |
| `fallback.txt` | Build servido por Vite preview propio: nueve rutas directas entregan index.html |
| `navigation-*.png` | Capturas finales de escritorio, público móvil, cuenta conectada 390/320 y menú abierto |
| `responses-*.png` | Regresión de respuestas, desktop/móvil/diferimiento |
| `ui-report.json`, `responses-report.json`, `localhost.json`, `demo-report.json`, `demo-index.json` | Evidencia de respuestas y despliegue aislado de la corrida completa |
| `regresion/` | Fichas, votos, custodias y capturas conservadas de la suite completa |
| `SHA256SUMS` | Huellas de los archivos de esta entrega |

`npm run web:test` regenera esta carpeta; `--navigation-only` actualiza las
capturas de navegación sin reemplazar los informes de la corrida completa.
Puertos propios: Anvil 18545, Vite 15173, HTTPS 29443 (configurable con
`DAFC_CONTENT_PORT`). Preview de fallback usó 15174 y terminó. No ejecutar
runners concurrentes. Evidencia histórica anterior conservada.

Se revisaron las capturas. La compresión de cuenta móvil se corrigió y se
repitió navegación; la suite completa previa había pasado los recorridos
financieros y de autoridad. No se suman las dos repeticiones al número de casos.
Build conserva avisos de bundle y una dependencia de viem. Detalles por ID
pendientes de 20, tablero completo pendiente de 18. No se ejecutaron fases 18–22.

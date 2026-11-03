# Evidencia UI-B/18 — Inicio y capacidades

Fecha: 2026-11-02. Evidencia separada de UI-A/17 y de las extensiones anteriores.
Solo Anvil propio 31337, mock y provider EIP-1193 de pruebas.

Typecheck y build finales: salida 0, sobre artefactos originales restaurados.
Build conserva avisos de viem y bundle mayor a 500 kB.
Suite completa: **27 tests correctos**, salida 0. Repetición tras el ajuste
visual: **3 tests correctos**, salida 0; son los mismos tres casos de fase,
no tres escenarios nuevos. Ambos runners restauraron artefactos por bytes.

Reproducir desde la raíz:

```sh
npm run typecheck
npm run build
npm run web:test
# Repetición acotada de Inicio/capacidades/directorio:
npm run web:test -- --home-only
```

El runner requiere libres 18545 (Anvil), 15173 (Vite) y 29443 (contenido HTTPS).
Usar `DAFC_CONTENT_PORT=30443` si hace falta otro puerto de contenido. No se
resetea 8545 ni se usan procesos ajenos. Los manifiestos/reportes e índices de
raíz se conservan y restauran por bytes al salir. Las copias públicas nuevas
se agregan bajo su contexto/hash; no se sustituyen copias históricas.

- `web-test.txt`: suite completa y restauración de artefactos.
- `home-final.txt`: repetición de los tres casos tras corregir el desborde del
  feedback de copia y añadir la comprobación de ancho del directorio a 320 px.
- `typecheck.txt`, `build.txt`, `runner-check.txt`: verificaciones de código.
- `home-public.png`, `home-personal.png`, `home-mobile.png`: Inicio sin wallet
  y cuenta externa con reembolso durante pausa y operación lista por umbral.
- `directory-mobile.png`: directorio compacto, filtros y confirmación de copia.
- `home-snapshot.json`: snapshot de la cuenta aportante de la captura personal,
  con bloque/hash, contexto de despliegue, contratos, custodias, consulta,
  campaña fallida y operación pendiente real.
  No es el manifiesto base ni la captura final del recorrido de tesorería.
- `localhost.json`, `demo-report.json`, `responses-report.json`, `ui-report.json`
  y capturas de respuestas: escenario institucional de la regresión.
- `regresion/`: fichas/consultas y capturas de las suites previas sobre Anvil
  propio; `ui-report.json` corresponde al recorrido Voting.
- `navigation-*.png`: navegación y cuenta/red conservadas con el nuevo Inicio.

Se revisan visualmente Inicio público de escritorio, Inicio personal móvil y
directorio móvil. Las cifras se contrastan con el snapshot de Anvil:
800 contabilizados = 500 libres + 300 restantes; no se agrega custodia Projects.
El caso personal crea una consulta real, da de baja un elegible conservando
su voto, financia parcialmente una campaña, la pausa, deja vencerla y verifica
el reembolso de una cuenta externa. Cambiar wallet elimina pendientes ajenos.
La ejecución pública por umbral sigue sujeta a simulación/contrato.

La primera captura de directorio reveló desborde del mensaje de copia; fue
corregido y reemplazado tras repetir los casos de fase. No hay nueva medición
de cobertura Solidity, auditoría de producción, retención de snapshot inválido
ni caché incremental. La evaluación completa de accesibilidad y las mejoras
de lecturas continúan en sus fases aprobadas. Sin commits, PRs ni publicación.

Resultados consolidados en [desarrollo local](../../../10-desarrollo-local.md#cierre-ui-b18--inicio-y-capacidades).
`SHA256SUMS` permite comprobar los archivos de esta carpeta.

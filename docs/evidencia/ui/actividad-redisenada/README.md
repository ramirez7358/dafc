# Actividad — explorador público

Rediseño del 2026-11-09. Filas compactas con módulo, resumen, confirmación,
bloque/log y fecha UTC; filtros por módulo/tipo/período/búsqueda en URL y
paginación de diez eventos. Panel de evidencia con valores completos copiables,
parámetros, recursos verificados y navegación entre logs de una transacción.

## Reproducción

```sh
npm run typecheck
npm run build
npm run contracts:test
DAFC_WEB_EVIDENCE=docs/evidencia/ui/actividad-redisenada/ node scripts/local/test-dashboard.mjs --activity-only
```

Para repetir únicamente Actividad después de verificar membresía, se puede usar
`--activity-ui-only`. Ambos modos crean procesos propios de Anvil/Vite/contenido,
rechazan puertos ocupados y restauran los manifiestos de despliegue byte a byte.
No operan contra Anvil del usuario.

## Verificación

- TypeScript y build correctos. No existe script de lint en el proyecto.
- Foundry: **110 tests, 0 fallos, 0 omitidos**, incluidas invariantes.
- Regresión de membresía: **5 tests correctos** en el primer recorrido aislado.
- Suite final de Actividad: **6 tests correctos, 0 fallos**. Evidencia comparada contra logs reales, copia completa de
  hash/contrato, detalle/enlaces/foco/Escape, URL y paginación, decimales/BigInt,
  enteros no monetarios, fallback, vínculos ausentes, contraste y teclado/toque,
  carga/error/recuperación. Casos nuevos verifican métricas contra el snapshot,
  filtros combinados, límite inclusivo de siete días por timestamp de bloque,
  treinta días, limpieza, orden e identidad de logs y recuperación del período.
- Dos casos nuevos se detuvieron inicialmente en un selector de prueba de etiqueta
  exacta; se corrigió para usar el nombre accesible del combobox. Los cuatro casos
  previos y los cinco de membresía habían pasado en esa ejecución.
- Reflujo adicional: anchos 320/390/768/1024/1280 sin desbordamiento horizontal.
  Detalle móvil medido en (0,0), 320×844: ocupa todo el viewport.

`responsive-report.json` conserva medidas; `contracts-test.txt`, `typecheck.txt`
y `build.txt` conservan las salidas. Capturas de lista, vacío, detalle, móvil,
tablet y controles de accesibilidad acompañan esta entrega.

## Límites

La fuente sigue cargando el historial completo mediante la caché incremental
existente y pagina localmente. Las métricas cuentan logs desde el despliegue,
no entidades únicas ni importes sumables. Transferencias cuenta solo Transfer,
incluida emisión; depósitos/pagos/reembolsos conservan eventos independientes.

Períodos anclados al reloj del snapshot; sin rango personalizado. Fechas bajo
demanda con caché acotada, validación de hash, estado indisponible y reintento.
Anvil no tiene explorador externo configurado; la evidencia se consulta en DAFC.
El detalle es local al snapshot, sin un endpoint adicional que cargar.

Chromium headless y wallet EIP-1193 de prueba. La revisión visual y las medidas de
contraste/reflujo no certifican WCAG, lector de pantalla humano ni wallet comercial.
Los avisos existentes de Vite sobre extensiones/imports, externalización de
worker_threads y tamaño del bundle siguen visibles en build.txt.

No se modificaron contratos, dependencias, ABI ni reglas de autoridad.

# Socios y membresías — rediseño UX/UI

Entrega del 2026-11-09. Estado personal y acciones bajo demanda, métricas reales,
directorio compacto con filtros/búsqueda/paginación en URL y detalles desplegables.
Se conservan capacidades, snapshot común, autorización exacta y pago separado.

## Reproducción

Desde la raíz, con dependencias y Foundry disponibles:

```sh
node scripts/local/test-dashboard.mjs --members-redesign-only
npm run build --workspace apps/web
```

El runner usa Anvil propio en 18545 y Vite propio en 15173; rechaza puertos
ocupados y restaura los artefactos de despliegue de entrada byte por byte.
Por defecto escribe evidencia en este directorio. `--members-ui-only` repite
solo membresías para validar ajustes visuales y estados de carga.

## Resultados ejecutados

- Primera corrida: 4 casos de membresías, 3 de navegación y 4 de Inicio correctos.
- Corrida final: los 4 casos de membresías repetidos y 1 nuevo de carga/error/
  recuperación correctos. Total: **12 casos distintos correctos**.
- TypeScript y build de producción verificados; resultado en `build.txt`.
- Los dos runners confirmaron restauración de los artefactos originales.

Los registros `navegacion-inicio.txt` y `membresias.txt` conservan las salidas de
resultados de Playwright y restauración. Se verifican saldo/allowance/contabilidad
reales al ingresar, autorización sin transferencia automática, regularización,
padrón histórico, mora, baja, firma cancelada, lectura desactualizada, búsqueda
por etiqueta/dirección, copia con teclado, filtros/recarga en URL y página 2
tras ingresar el séptimo socio. La carga inicial con skeleton, el error sin
snapshot y la recuperación explícita tienen un caso separado.

## Revisión visual

- `members-directory-desktop.png`: cuota cubierta y directorio completo.
- `members-directory-mobile.png`: versión final a 320 px con acciones apiladas.
- `members-overdue.png`: mora y acción de regularización.
- `membership-desktop.png`, `membership-mobile.png`: ingreso confirmado.

Capturas finales revisadas visualmente. Reflujo comprobado a 320, 390, 640 y
768 px, además de escritorio. Navegación verifica foco y teclado a 320/390 px.
No se acredita certificación WCAG ni prueba humana con lector de pantalla.

## Límites funcionales

La modalidad mensual ofrece alta propia por pago; no existe alta administrativa
individual. La membresía anterior conserva su enlace al consejo según permisos.
Las etiquetas son locales y la wallet identifica el registro, sin prueba de
persona única. Los permisos de gasto se consultan aparte; el cargo no los concede.
El historial de cuotas muestra eventos de esta instancia y puede estar vacío
para la cobertura inicial. La búsqueda y paginación siguen siendo locales sobre
la lectura completa existente. No se modificaron contratos, ABI o reglas de negocio.

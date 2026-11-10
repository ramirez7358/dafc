# Decisiones — rediseño centrado en participación

Reproducción desde la raíz:

```sh
npm run typecheck
npm run build
DAFC_WEB_EVIDENCE=docs/evidencia/ui/decisiones-redisenadas/ node scripts/local/test-dashboard.mjs --decisions-only
```

El runner utiliza Anvil 18545 y Vite 15173 propios; restaura los artefactos de
entrada byte por byte. No opera sobre el Anvil de desarrollo. La interfaz usa
Snapshot real; los escenarios de transformación se verifican además con fixtures
acotados en pruebas, sin agregar datos ficticios a la aplicación.

Pruebas: listado público, búsqueda/páginas/recarga, selección sin firma,
permisos por wallet/red, creación específica sin historial duplicado, móvil
320 px, guía sin RPC, etapas consejo/socios/pago, carga/error/recuperación,
aprobación real con actualización de pendientes y regresiones de navegación
e Inicio (mora, padrón histórico y reembolsos).

Las capturas de escritorio, móvil y modal se revisan visualmente. Teclado,
Escape y retorno del foco se comprueban en Chromium. Esto no acredita
certificación WCAG ni una evaluación humana con lector de pantalla.

No hay datos disponibles de título Markdown vinculante en el snapshot:
se presenta el identificador, importe y categoría; el contenido comprometido
se verifica desde su detalle. No hay inicios programados en los contratos.

Regresión vinculante y repetición del conjunto de decisiones:

```sh
DAFC_WEB_EVIDENCE=docs/evidencia/ui/decisiones-redisenadas/ node scripts/local/test-dashboard.mjs --binding-only --decisions-regression
```

El transporte Pinata de esta prueba es un fixture del runner. Los contratos,
aprobaciones, votos y cambios de saldo son reales en el Anvil aislado. El caso
vinculante verifica bytes alterados, aprobación por etapas, ausencia de quórum
y pago final único, con incremento de 1 MOCK al destinatario y reducción de
1 MOCK en el presupuesto. El estado de la cadena se restaura entre casos.

Resultado: 15 casos distintos correctos (7 de decisiones, 3 de navegación,
4 de Inicio y 1 vinculante). Los 7 de decisiones se repitieron junto con
la regresión vinculante y resultaron correctos. TypeScript, build y
`git diff --check` correctos. Ambos runners restauraron los artefactos
originales byte por byte. Se conservan las advertencias de build de Vite
(configuración futura, módulo externalizado y tamaño de bundle), sin errores.

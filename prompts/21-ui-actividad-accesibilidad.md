Actuá como desarrollador senior de React/TypeScript, UX y accesibilidad para DAFC.

Leé AGENTS.md, README.md, docs/01-producto.md, docs/02-arquitectura.md,
docs/03-contratos.md, docs/04-roadmap.md, docs/05-criterios-aceptacion.md,
docs/06-decisiones.md (ADR-015), docs/07-estructura-organizativa.md,
docs/08-modelo-amenazas.md, docs/10-desarrollo-local.md y prompts/README.md.
Inspeccioná fuentes, tests y cierres reales: un plan no es código implementado.

## Reglas de ejecución

- La invocación de este archivo autoriza únicamente esta fase de ADR-015.
  Presentá primero el plan concreto de archivos, dependencias y verificaciones;
  luego implementá. No vuelvas a pedir aprobación de UI-01–17 ni ejecutes la
  siguiente fase automáticamente. Registrá decisiones técnicas en docs/06-decisiones.md.
- Conservá cambios del usuario y evidencia histórica. No hagas commits, PRs,
  publicaciones ni resets de la red del usuario. Anvil propio para pruebas;
  evidencia nueva bajo docs/evidencia/ui/fase-N/ con N igual a este prompt.
- Conservá React/TypeScript/Vite/viem y los contratos existentes. Sin cambios
  Solidity, ABI, manifiestos, autoridad, custodia, reglas de voto o plazos.
  Solo Anvil 31337 y tokens mock, sin datos sensibles ni dinero real.
- Basá permisos en estado efectivo, no en cargos locales. Conservá separación
  consejo/operación, ejecución pública autorizada y reembolsos sin membresía,
  incluso en pausa. Consulta o respuesta nunca reserva ni transfiere fondos.
- Conservá snapshot al bloque común, validación de despliegue/código/instancia,
  simulación previa a escritura e invalidación por cuenta/red. Compatibilidad
  de manifiestos 1/2/3 y metadatos A–C/fichas v1 según capacidades reales.
- Reutilizá validadores y transporte endurecido. Descargas externas explícitas
  y acotadas; contenido no confiable, sin HTML activo. Integridad no acredita
  veracidad, identidad, entrega o cumplimiento legal.
- Incluí carga, vacío, error y estados de permisos de lo que cambie. Adaptá tests
  existentes a las rutas sin eliminar aserciones de seguridad/comportamiento.
  Agregá pruebas que detecten fallos reales, no copias de la implementación.
- Ejecutá typecheck/build y las verificaciones indicadas abajo. Corregí fallos
  de la fase; reportá comandos/resultados reales y límites si algo no se pudo
  ejecutar. No presentes una suite omitida como pasada.
- Cerrá con archivos, comportamiento logrado, evidencia, riesgos/pendientes y
  siguiente prompt recomendado, sin iniciarlo. Actualizá estado documental
  solo con resultados comprobados.

## UI-E / 21 — Actividad comprensible, sistema visual y accesibilidad

Prerrequisito: UI-A/17 a UI-D/20 implementadas y verificadas.

Archivos previstos: features/activity/Activity.tsx, traductor de eventos en esa
feature, componentes compartidos, styles.css (o estilos organizados), pruebas
de interfaz/accesibilidad y capturas nuevas. Sin incorporar un nuevo sistema
visual pesado si los componentes existentes alcanzan.

1. Actividad con descripción humana, actores, categoría/importe cuando el
   evento realmente los contiene y enlaces a entidades verificadas. Mantener
   evento, contrato, bloque, logIndex, hash y parámetros exactos en detalle.
   Formatear importes con decimales reales; no asumir que todo entero es dinero.
   Fallback técnico honesto para evento desconocido. Filtros por módulo y tipo,
   búsqueda pertinente y paginación coherente en URL; incluir respuestas de
   Governance sin inventar un contrato independiente para ellas.
2. Unificá jerarquía: resumen, superficie operativa y evidencia técnica; acciones
   primarias/secundarias/peligrosas, etiquetas de estado con texto e icono,
   cifras alineadas, espaciado y encabezados. Mantener verde/crema, reducir
   tarjetas vacías/alturas artificiales y quitar numeración heredada de secciones.
3. Aviso global breve de prototipo local/mock; precisiones junto a publicación,
   voto, pago y respuesta. Explicación ampliada disponible. No eliminar
   advertencias esenciales del momento de decisión ni insinuar fiat/legalidad.
4. Revisá semántica de main/nav/encabezados, aria-current, nombres de botones,
   errores asociados, foco visible, orden de teclado y anuncios de estado.
   Paneles/modales con foco inicial, contención cuando corresponda, Escape y
   retorno al disparador. No ocultar errores por tiempo ni anunciar todos los
   refrescos como interrupciones. Copiar direcciones con feedback accesible.
5. Medí contraste: objetivo WCAG AA para texto y controles aplicables, sin
   declarar certificación por una herramienta automática. Verificá zoom 200 %,
   reflujo a 320 px y móvil 390 px, escritorio y navegación táctil. Evitá que
   tablas de 820 px sean la única representación móvil. Hashes/direcciones
   completos accesibles sin hover y sin desbordamiento global.
6. Revisá carga/vacío/error en todas las pantallas creadas, texto de campos,
   selección visible y recuperación. Corregí regresiones visuales sin reabrir
   lógica económica ni cambiar límites para que un ejemplo se vea mejor.

Verificación: typecheck/build y tests de actividad/foco/navegación pertinentes.
Ejecutá regresiones afectadas y npm run web:test si tocás controles compartidos
operativos. Inspeccioná capturas desktop/móvil de público, consejero y operador,
con estados vacíos/errores/detalles largos. Reportá medidas, método y pruebas
manuales de teclado; análisis automático no sustituye inspección visual.

Aceptación: un auditor puede entender un movimiento y abrir evidencia exacta;
las tareas principales funcionan con teclado y pantallas angostas. Guardá
capturas/reporte en evidencia nueva y declará límites de verificación.

Siguiente recomendado: prompt 22.

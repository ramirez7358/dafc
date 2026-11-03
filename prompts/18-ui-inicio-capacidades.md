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

## UI-B / 18 — Tablero público, capacidades y resumen financiero

Prerrequisito: UI-A/17 implementada y verificada. Confirmá su cierre y rutas.
Si falta, informá el bloqueo sin ejecutarla automáticamente.

Archivos previstos: pages/HomePage.tsx, lib/capabilities.ts,
components/{summary,wallet}/, features/treasury/Treasury.tsx,
features/membership/ para directorio, styles.css y pruebas pertinentes.

1. Construí Inicio con composición de tesorería, campañas activas, consultas
   abiertas, operaciones pendientes y actividad reciente. Cada resumen enlaza
   a su pantalla. No inventes títulos, tendencias, movimientos ni cifras.
2. Agregá pendientes personales derivados de cuenta y datos reales: operaciones
   todavía aprobables por esa cuenta, consultas abiertas con elegibilidad
   histórica y voto no emitido, reembolsos reclamables. Si no hay pendientes,
   decilo; sin wallet, priorizá lectura pública y acceso a conectar.
3. Centralizá capacidades para explicar acciones: cuenta ausente, red incorrecta,
   despliegue no validado, pausa, permiso ausente/vencido, cuenta sin aprobación
   disponible, operación expirada/inválida. No confundas incapacidad de proponer
   con incapacidad de ejecutar una operación ya autorizada. Reembolso no exige
   membresía; baja posterior no elimina voto de un padrón histórico existente.
4. Mostrá información pública y entradas contextuales para operar; formularios
   bajo demanda en vez de grillas enteras deshabilitadas. Explicá los bloqueos
   cerca de cada acción, sin depender de tooltips en botones disabled.
5. Tesorería: contabilizado = libre + reservado/restante. Composición visual con
   equivalente textual; conciliación de custodia/excedente y fórmulas aparte.
   Campañas mantienen custodia separada. No sumes libre/restante/contabilizado
   como saldos independientes ni calcules porcentajes con una base inexistente.
6. Directorio compacto con búsqueda por etiqueta genérica/dirección, filtros,
   copia con feedback accesible y detalle de generación. No introducir nombres
   personales ni inferir identidad o permiso por el nombre tesorero/presidente.
7. Corregí estado fijo de conexión: punto/etiqueta según lectura real, cuenta
   y red por separado. Mostrá bloque/última lectura exitosa y reloj de bloque
   sin confundirlo con tiempo civil. No implementes caché incremental aquí.

Verificación: typecheck/build y pruebas significativas de capacidades/tablero.
Cubrir público, consejero, delegado vigente/vencido, socio sin permiso y cuenta
externa, pausa y elegibilidad histórica. Si cambia integración compartida,
ejecutá npm run web:test. Verificá cifras contra el snapshot de Anvil y que
los pendientes no aparezcan con cuenta equivocada tras cambiar wallet.

Aceptación: Inicio permite entender estado y pendientes sin recorrer formularios;
ningún cargo concede autoridad implícita y las custodias no se suman dos veces.

Siguiente recomendado: prompt 19.

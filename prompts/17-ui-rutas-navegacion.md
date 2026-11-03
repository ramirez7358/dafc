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

## UI-A / 17 — Rutas, navegación y estructura

Prerrequisito: ADR-015 aprobado y base F/16 existente. No ejecutar fases 18–22.

Archivos previstos: apps/web/src/App.tsx, nuevos app/{AppLayout,router,AppProvider}.tsx,
pages/ y components/layout/, styles.css; apps/web/package.json y package-lock.json
solo si incorporás un router; apps/web/tests/ existentes y tests de navegación.
Adaptá nombres a la estructura real, evitando duplicar lógica de wallet/datos.

1. Separá el layout global de las vistas. Un único proveedor debe mantener
   wallet, snapshot y transacción a través de la navegación; no montar un
   refresco o listeners de wallet por pantalla. Mové lógica con sus guardas,
   sin reescribir la estrategia de lectura todavía.
2. Implementá rutas `/`, `/tesoreria`, `/consejo`, `/socios`, `/campanas`,
   `/consultas`, `/actividad`. Inicio puede comenzar con un resumen mínimo
   de estado verificado; el tablero completo corresponde a 18. Montá solo la
   vista seleccionada. No copies la página larga dentro de cada ruta.
3. Prepará puntos de integración para `/campanas/:id`, `/consultas/:id` y
   `/consejo/operaciones/:id`; en esta fase no deben mostrar otro registro ni
   afirmar una implementación de detalle completa. Si todavía no se enlazan,
   tratá esos destinos de forma explícita hasta 20. Parámetros inválidos y
   rutas desconocidas deben tener salida clara.
4. Elegí y registrá un router acorde a Vite, con fallback real para rutas
   directas. Conservá navegación del navegador, recarga, enlaces y query params.
   Mapeá anclas antiguas conocidas a sus pantallas cuando sea viable.
5. Navegación lateral compacta en escritorio, menú móvil accesible, estado
   activo con aria-current y título único por pantalla. Encabezado con cuenta
   y red; reducí el hero y preservá aviso académico breve. Socios puede usar
   una vista dedicada o pestaña enlazable dentro de Consejo.
6. En cambios de ruta, gestioná foco/título y cierre del menú. Si cambia cuenta
   o red, preservá las invalidaciones existentes. Una transacción pendiente
   no se pierde al navegar ni habilita una segunda escritura concurrente.

Verificación: npm run typecheck, npm run build y npm run web:test. Adaptá
navegadores/tests heredados para visitar las nuevas rutas y conservar recorridos
financieros/consulta/respuesta. Comprobá entrada directa, recarga, atrás/adelante,
404, lectura sin wallet, menú por teclado y cambio de cuenta/red. Inspección
visual de escritorio y móvil; guardá evidencia nueva sin sustituir cierres previos.

Aceptación: no existe scroll que encadene todos los módulos; cada entrada abre
su pantalla y se distingue la ubicación actual. Sin regresión de autoridad ni
lectura pública. Documentá el mapa real de rutas y cómo servirlas.

Siguiente recomendado: prompt 18.

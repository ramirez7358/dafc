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

## UI-D / 20 — Consejo, campañas y consultas con listas y detalles

Prerrequisito: UI-A/17, UI-B/18 y UI-C/19 implementadas y verificadas.

Archivos previstos: pages/ y features/{membership,projects,voting}/, componentes
de listado/filtros/estados, enlaces contextuales y tests existentes de
proposals/responses/voting/dashboard/compatibilidad. Reutilizá validadores y
operationEffect/inspectReference; no rehagas sus reglas desde textos de UI.

1. Operaciones: priorizá por aprobar y umbral alcanzado, con historial separado.
   Estados inequívocos de ejecutada, vencida e invalidada por consejo; umbral
   alcanzado no implica que ejecutar vaya a tener éxito. Si hay causas concurrentes,
   exponelas sin presentar la operación como pendiente válida. Identificá la
   aprobación personal y preservá ejecución pública sin alterar parámetros.
2. Detalle `/consejo/operaciones/:id`: efecto legible, parámetros completos,
   aprobaciones, versión, plazo, estado y acciones. Creación por grupos
   (presupuestos/permisos/membresía/campañas/pausas) y entradas desde su contexto.
   Compartir formulario/lógica, no duplicar autoridad o tipos de acción.
3. Campañas: lista con activas/finalizadas, progreso textual/visual, meta,
   recaudación y cierre; `/campanas/:id` con beneficiario completo, custodia,
   aporte propio/reembolsable y flujo de 19. Usá identificadores/etiquetas reales;
   no inventes metadatos que el contrato no almacena. Sin aportes, CTA explicado.
4. Consultas: lista con filtros abierta/cerrada, fecha, participación, voto
   personal si conocido y respuesta; `/consultas/:id` con resumen/ficha,
   participación/voto, resultado, respuesta institucional y evidencia separados.
   Revisión del voto elegido con advertencia de publicidad e inmutabilidad antes
   de firma. No bloquear contractualmente el voto por metadatos inválidos:
   advertir y conservar el recorrido directo expresamente permitido.
5. No mezcles orientación consultiva, aceptación institucional, operación
   autorizada y ejecución. Podés usar una línea de tiempo de hechos verificados,
   sin afirmar causalidad, reserva de fondos ni entrega. Diferenciá ancla
   institucional de justificación verificada, contenido ausente y referencias
   declaradas/discrepantes. Mantené historial de sustituciones/plazos por bloque.
6. Mejorá instrucciones, validación y vista previa de JSON existentes. No editor
   persistente ni publicación nueva. Descargas explícitas, bytes/hash/contexto
   originales y metadatos A–C intactos. No convertir copias vistas en esta sesión
   en historia global certificada. Contenido de otra consulta no debe filtrarse
   al navegar entre detalles.
7. Filtros/paginación en URL, atrás restaura contexto, enlaces directos y estados
   de ID inválido/inexistente. Comprobá cada ID contra instancia validada; no
   resolver automáticamente contra un contrato externo indicado por la URL.

Verificación: typecheck/build y npm run web:test, con recorridos multicuenta de
proponer → aprobar por umbral → ejecutar; expiración/invalidez, campaña y
reembolso, voto único/padrón histórico, fichas alteradas y respuestas con
referencias discrepantes. Probar URLs/recarga/atrás y manifiestos 1/2/3.

Aceptación: cada entidad tiene contexto propio enlazable; el diseño conserva
la distinción entre contenido, autorización y ejecución sin perder negativos.

Siguiente recomendado: prompt 21.

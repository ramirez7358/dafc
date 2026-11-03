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

## UI-F / 22 — Lecturas eficientes y cierre verificable del rediseño

Prerrequisito: UI-A/17 a UI-E/21 implementadas y verificadas.

Archivos previstos: lib/chain.ts, nuevo lib/snapshotStore.ts o equivalente,
provider de aplicación, pruebas de snapshot/lecturas y runner local si hace
falta. Actualizá docs/02-arquitectura.md, docs/04-roadmap.md,
docs/05-criterios-aceptacion.md, docs/06-decisiones.md,
docs/09-evaluacion.md, docs/10-desarrollo-local.md, README e índice de prompts
según el comportamiento final comprobado. Sin cambios Solidity/manifiestos.

1. Medí primero llamadas RPC, rangos de logs, duración de refresco y carga
   inicial en un escenario local reproducible. Dividir rutas no cuenta como
   optimizar lecturas. No fijes umbrales arbitrarios ni prometas escala ilimitada.
2. Evitá releer todos los eventos desde despliegue en cada refresco: caché
   incremental derivada por instancia validada, rangos acotados, deduplicación
   estable por bloque/transacción/logIndex y publicación atómica de snapshot.
   Preferí memoria por sesión; no persistir datos sin necesidad. Los contratos
   son autoridad; no agregar backend ni indexador.
3. Elegí un bloque objetivo por refresco y usalo para todas las lecturas de
   estado. No mezclar contadores/resultados/permisos de bloques distintos.
   Conservar comparaciones históricas aparte e identificadas. Un resultado de
   una solicitud anterior no puede sobrescribir el de la cuenta/red nueva.
4. Considerá reinicio de Anvil con mismo chainId, cambio de hash/código de
   despliegue, bloques que retroceden o cambian y lecturas parciales fallidas.
   Invalidá caché de esa instancia y reconstruí desde origen validado cuando
   corresponda. La clave no puede ser solo chainId o dirección. Nunca sumar
   eventos de dos cadenas efímeras como si fueran una historia continua.
5. Conservar última lectura exitosa ante falla transitoria solo con marca de
   desactualizada, bloque/fecha y escrituras bloqueadas. Al cambiar cuenta,
   ocultar o invalidar datos personales previos; al cambiar instancia no mostrar
   datos previos como estado actual. Recuperación explícita y actualización tras
   transacción. No reemplazar error de despliegue inválido por una caché válida.
6. Mantener una sola programación de refresco y listeners compartidos. Evitar
   solicitudes superpuestas inútiles, reintentos sin límite y polling por ruta.
   Una optimización no elimina validación/simulación antes de firmar.
7. Prepará matriz final UI-01–17 con logrado/parcial/pendiente, evidencia y
   limitaciones. Documentá rutas/fallback, recorridos por capacidad, recuperación
   de red y funcionamiento de caché. No atribuyas seguridad de producción,
   identidad única, secreto del voto ni cumplimiento físico/legal al rediseño.

Verificación: tests significativos de incremental vs reconstrucción completa,
eventos sin duplicados, bloques comunes, cambio de cuenta/red/instancia, reinicio,
reorganización simulada/controlada, caída RPC y recuperación. Compará métricas
antes/después con escenario/método idénticos y declará si cambian condiciones.
Ejecutá npm run check y npm run web:test completos. Verificá guardas de despliegue
pertinentes, compatibilidad 1/2/3 y recorridos de fondos, voto, fichas y respuestas.
Usá Anvil propio y preservá/restaurá artefactos raíz según runners existentes.

Aceptación: refrescos incrementales equivalentes a reconstrucción al mismo
bloque, sin fuga de datos entre cuentas/instancias ni escrituras sobre estado
obsoleto. Inspección visual final desktop/móvil y evidencia fase-22 separada.

Cerrá la serie 17–22 con resultados reales y pendientes explícitos. No iniciar
editor de fichas, hitos, publicación, nuevas facultades u otra fase automáticamente.

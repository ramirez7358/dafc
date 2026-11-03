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

## UI-C / 19 — Depósitos, aportes, pagos y transacciones contextuales

Prerrequisito: UI-A/17 y UI-B/18 implementadas y verificadas.

Archivos previstos: features/treasury/, features/projects/, lib/ui.tsx,
lib/amounts.ts, lib/transactions.ts, lecturas puntuales en lib/chain.ts si falta
allowance, componentes de formularios/revisión y tests de navegador. Reutilizá
Send, guardas y serialización existentes; no agregues una segunda vía de firma.

1. Depósito con importe único: revisión → allowance real de token/owner/spender
   de esta instancia → autorización exacta si insuficiente → depósito → resultado.
   Si allowance alcanza, omití aprobación. Revalidá después de confirmar cada
   transacción. No uses autorización ilimitada ni envío automático del segundo
   paso. Explicá cuántas confirmaciones de wallet requiere la tarea.
2. Aplicá el patrón al aporte dentro de una campaña seleccionada. La pantalla
   provisional existente puede alojarlo hasta lista/detalle de 20. Verificá
   meta exacta, faltante actual, plazo, pausa y saldo; conservá desembolso al
   beneficiario fijo y reembolso durante pausa. No solicites aprobar tokens
   para reclamar un reembolso ni confundas reembolsable con aporte histórico.
3. Pago: mostrar categoría habilitada, presupuesto restante, límite por pago
   y vencimiento. Revisar importe, dirección completa y efecto antes de firma.
   La simulación y el contrato siguen revalidando condiciones cambiantes.
4. Errores de campo asociados y visibles. Teclado decimal, unidad mock y formato
   claro. Si aceptás coma decimal, normalizá solo sintaxis inequívoca y rechazá
   separadores de miles/mezclas ambiguas. Nunca parseFloat/Number para importes;
   conservar BigInt, precisión, límites positivos y decimales reales del token.
5. Transacciones con nombre y contexto de tarea: validando, esperando firma,
   enviada/pendiente, confirmada, cancelada, revertida y error. Diferenciá
   cancelación previa al envío de fallo con hash; no inventes hashes. Traducí
   errores conocidos preservando detalle técnico. Éxito visible y errores
   recuperables sin borrar el importe; no reiniciar transacción por navegar.
6. Permití reanudar depósito tras approve confirmado y depósito cancelado,
   comprobando allowance otra vez. Cambio de cuenta/red/instancia invalida
   revisiones y evita reutilizar autorización o destinatarios como confirmados
   para otra cuenta. Conservá exclusión de envíos concurrentes.

Verificación: npm run typecheck, npm run build, npm run web:test. Casos reales
Anvil: allowance cero/insuficiente/suficiente, importe modificado después de
aprobar, rechazo de approve/depósito, pago válido, permiso/presupuesto insuficiente,
sobreaporte, reembolso en pausa y cambio de cuenta/red entre pasos. Verificá
saldos/eventos; interceptá solo fallos de proveedor cuando corresponda y declaralo.

Aceptación: no se ingresa dos veces el importe, el paso actual es evidente y
cada confirmación representa una sola operación autorizada por el usuario.

Siguiente recomendado: prompt 20.

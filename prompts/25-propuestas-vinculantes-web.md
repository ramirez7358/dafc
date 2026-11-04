# Prompt 25 — Interfaz y demo multicuenta

Lee AGENTS.md, la documentación obligatoria y
[la especificación](../docs/11-propuestas-vinculantes.md). Parte de los
cierres verificados de 23 y 24. Presenta primero el plan de archivos concretos.

Implementa lista y detalle de propuestas, edición del borrador, revisión de
los bytes y del pago al congelar, voto del consejo, publicación, apertura
y voto de socios, cierre y ejecución explícita. Muestra revisión, padrón,
participación, quórum, votos, plazos y estado del pago. Explica fallos de
contenido y tesorería con acciones de reintento donde correspondan.
Reutiliza el proveedor de lecturas, validación de instancia, simulación y
flujo de transacciones. Distingue la nueva vía de las consultas y conserva
lectura y recorridos existentes en manifiestos anteriores.

Ejecuta typecheck, build, `forge test` y `npm run web:test` con Anvil propio.
Añade cobertura multicuenta para aprobación y pago, mayoría sin quórum y
documento que falla la verificación. Registra el guion reproducible y la
evidencia en desarrollo local. Reporta los resultados observados y cualquier
limitación de la demo.

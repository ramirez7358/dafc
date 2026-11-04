# Prompt 23 — Contratos y despliegue local

Lee AGENTS.md, la documentación obligatoria y
[la especificación](../docs/11-propuestas-vinculantes.md). Presenta primero
el plan de archivos concretos y ejecuta esta fase.

Implementa un módulo pequeño de propuestas vinculantes con transiciones,
revisión inmutable, eventos y errores custom. Reutiliza el padrón histórico
de Registry y la elegibilidad de Governance. Inspecciona las revisiones y
timestamps de cuotas antes de diseñar los snapshots. Mantén acotada la
captura del consejo y evita iterar el padrón de socios en una escritura.
Implementa el cálculo del resultado y las ventanas de la especificación.

Integra el pago mock con Treasury mediante una entrada dedicada autenticada
al módulo y reutiliza la contabilidad existente. Restringe esa entrada al
pago inmutable de la propuesta aprobada. Comprueba que una llamada directa,
reentrada o replay no permita gastar. Preserva los caminos de autorización
existentes y el límite de tamaño de bytecode.

Actualiza despliegue Anvil, exportación y esquema del manifiesto. Prueba en
una instancia propia sin tocar otra instancia o sus artefactos. Ejecuta
`forge test`, incluidos los casos negativos e invariantes de la especificación,
y verifica un despliegue real aislado con un fixture de digest. Registra
archivos, comandos, resultados y decisiones en documentación. Detén la fase
tras la verificación contractual.

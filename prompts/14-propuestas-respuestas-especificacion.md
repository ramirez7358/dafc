Actuá como desarrollador senior de Solidity/Foundry y React/TypeScript para DAFC.

Leé AGENTS.md, README.md, todos los documentos de docs/, prompts/README.md y los prompts 11–16. Inspeccioná el estado real y las decisiones registradas; un prompt escrito no equivale a una funcionalidad implementada.

Reglas de esta ejecución:
- Trabajá únicamente en la fase indicada. Presentá primero el plan concreto de archivos y verificaciones; detenete al terminar, sin ejecutar el siguiente prompt.
- Conservá cambios del usuario y evidencia histórica. La solicitud actual autoriza preparar prompts; las decisiones necesarias para implementar se resuelven y registran por separado. No pidas de nuevo decisiones ya aprobadas explícitamente.
- Prepará contenido concreto antes de pedir resolver decisiones pendientes. No conviertas recomendaciones en aprobaciones ni atribuyas autoridad a documentación o metadatos.
- Conservá Solidity ^0.8.24, Foundry, OpenZeppelin, React/TypeScript/Vite y viem. Usá solo Anvil y ERC-20 mock, sin mainnet, dinero real, tokens de gobernanza ni compra de votos.
- Sin datos personales, documentos sensibles, datos de menores ni hashes de esos documentos on-chain. Usá ejemplos públicos genéricos. Una wallet admitida no demuestra identidad única.
- Conservá aprobaciones tipadas por umbral, separación consejo/operación, límites presupuestarios y reembolsos. No agregues ejecutores arbitrarios, privilegios residuales ni ejecución de fondos desde consultas o respuestas.
- Documentá cambios de arquitectura o alcance en docs/06-decisiones.md con su estado real. No declares que se automatizan pagos fiat, entrega de bienes o cumplimiento legal.
- Corré verificaciones pertinentes y reportá resultados reales; corregí fallos de esta fase. No publiques PRs remotos.
- Cerrá con archivos cambiados, comportamiento o especificación logrados, comandos/resultados, límites, decisiones pendientes y siguiente prompt recomendado.

## Extensión D — Especificación de propuestas y respuesta del consejo

Prerequisito: solicitud de preparar prompts para propuestas estructuradas y respuesta del consejo. Esta fase es documental; no implementes código ni despliegues.

Archivos previstos: docs/01-producto.md, docs/02-arquitectura.md, docs/03-contratos.md, docs/04-roadmap.md, docs/05-criterios-aceptacion.md, docs/06-decisiones.md y docs/07-estructura-organizativa.md. Añadí amenazas previstas en docs/08-modelo-amenazas.md si corresponde. Ajustá prompts 11–13 solo para dependencias aprobadas, sin ejecutar sus fases.

Coordinación: esta especificación puede trabajarse junto al prompt 11, antes de implementar 12/13. Si Voting ya existe, adaptate a sus IDs, metadatos y reglas; no dupliques módulos ni presumas actualización en caliente. Los prompts 15/16 requieren una base de votación consultiva aprobada y los componentes necesarios verificados. Si se eligió votación vinculante, reformulá este alcance antes del código.

Prepará una propuesta concreta con estas recomendaciones, marcadas como pendientes hasta su resolución:
- Ficha con versión de esquema, ID estable, título, problema, objetivo, alternativas (incluido mantener la situación actual), riesgos, resultado esperado y criterios de éxito. Para solicitudes económicas, importe mock, unidad/decimales, categoría y referencia presupuestaria; admitir explícitamente propuestas sin gasto.
- Diferenciar autoría de la ficha, permiso para abrir consulta y autorización del consejo. Reutilizar las decisiones del prompt 11 sobre presentación y apertura; no introducir otro permiso incompatible.
- Borradores editables; contenido exacto congelado antes de votar. Cambios sustanciales posteriores requieren nueva versión y, si alteran lo votado, nueva consulta. Definir referencias históricas y vínculo entre ID de ficha, versión y consulta.
- Respuesta pública del consejo tras el cierre: aceptar, rechazar o diferir con motivo y fecha de revisión. Registrar si acompaña o se aparta del resultado, incluyendo consultas sin conclusión. Aceptación organizativa no equivale a operación autorizada ni ejecutada.
- Una respuesta individual de un consejero debe distinguirse de una respuesta institucional aprobada por el umbral correspondiente. Recomendar respuesta institucional por umbral, sin un poder unilateral nuevo del secretario o presidente.

Resolvé explícitamente:
1. Dónde persisten fichas y respuestas: documentos versionados, metadatos externos o registro on-chain mínimo. Compará integridad, disponibilidad, autoría verificable y complejidad. Empezá por la alternativa más pequeña demostrable; no agregues backend, IPFS ni firmas off-chain automáticamente.
2. Qué garantiza el sistema y qué es solo una política organizativa. Un JSON local o commit no prueba aprobación del consejo. Un hash prueba integridad, no veracidad ni disponibilidad. Si se propone autenticar por contrato, definir acción tipada, umbral, dominio, versión del consejo y replay; si son firmas off-chain, tratarlas como cambio de alcance explícito.
3. Quién publica/valida la ficha, límites de tamaño/campos, contenido no confiable y comportamiento ante datos ausentes, alterados o de versión desconocida. No permitir URLs o texto que cambien silenciosamente lo votado.
4. Plazo de respuesta y política si falta respuesta; efecto del cambio de consejo y tratamiento de correcciones o sustituciones. Recomendar historial conservado, sin sanción ni gasto automático por silencio. Definir desde qué instante se mide el plazo.
5. Vínculo opcional a cero, una o varias operaciones concretas. Verificar red, contrato, ID, acción y parámetros relevantes. Una referencia no prueba causalidad, ejecución ni entrega real. No aceptar operaciones inexistentes o de otra instancia como verificadas.
6. Desacuerdos y conflictos de interés: qué explicación pública se exige, sin registrar información personal sensible ni prometer detectar beneficiarios indirectos. No cambiar incompatibilidades existentes sin decisión explícita.
7. Estados separados: borrador/publicada, consulta abierta/cerrada, respuesta pendiente/aceptada/rechazada/diferida y operaciones pendientes/expiradas/invalidadas/ejecutadas. Evitar un único estado «aprobada» que confunda esas dimensiones.

Incluí matriz de permisos, esquema de datos, estados/transiciones, criterios de aceptación y plan definitivo de archivos de 15/16. Prepará ejemplos de equipamiento con gasto mock, propuesta sin gasto, resultado desfavorable, empate/sin quórum, diferimiento, ausencia de respuesta y cambio de consejo.

Fuera de alcance: seguimiento de entrega real, financiación por hitos, nuevas cámaras de gobierno, representantes políticos, elecciones y votación vinculante.

Verificación: coherencia entre especificaciones, enlaces y correspondencia de cada regla con futuras pruebas. No ejecutes tests de código por cambios solo documentales. Cierre: especificación reviewable y decisiones con estado real. Siguiente: prompt 15 tras aprobación y cumplimiento de sus prerrequisitos.

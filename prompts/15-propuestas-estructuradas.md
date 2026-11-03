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

## Extensión E — Fichas estructuradas vinculadas a consultas

Prerequisitos: especificaciones de 11 y 14 aprobadas; contrato e integración de Voting necesarios implementados y verificados mediante 12/13. Si esas fases siguen pendientes, no simules su existencia ni las ejecutes automáticamente. Revisá sus contratos de integración antes de avanzar.

Archivos previstos, según el diseño aprobado: documentación/plantillas públicas versionadas, esquemas y validadores TypeScript en la estructura existente, apps/web/src/features/voting/ o equivalente, scripts/local/ y tests pertinentes. Solo modificar contratos e interfaces si 14 aprobó expresamente un registro mínimo; en ese caso incluir tests Foundry e integración. Actualizar docs/03-contratos.md, docs/05-criterios-aceptacion.md, docs/06-decisiones.md y guía local según corresponda.

Implementá la ficha aprobada con validación estricta y límites de tamaño. Para importes usá unidades enteras y decimales del mock, sin números de coma flotante ni asumir moneda fiat. Las propuestas sin gasto no requieren un importe ficticio.

Vinculá inequívocamente ID y versión de ficha con la consulta correspondiente y su contenido congelado. Reutilizá IDs, metadatos y autoridad de apertura existentes; no crees una segunda consulta para representar el mismo acto por comodidad. Conservá borradores y revisiones según la política aprobada. No permitas sustituir silenciosamente el texto de una consulta abierta.

Mostrá objetivo, alternativas, riesgos, costo mock si corresponde y criterios de éxito antes de votar. Diferenciá contenido declarado por el autor de estado verificado en contratos. Si los campos presupuestarios no coinciden con el estado actual, mostrá la diferencia; no los presentes como reservas autorizadas. Una ficha no asigna fondos ni ejecuta operaciones.

Aplicá exactamente el modelo de persistencia/integridad elegido en 14. Si solo son documentos versionados, ofrecé plantilla y lectura según ese alcance, sin fingir que un formulario guarda o publica. Si hay autoría o integridad no verificadas, indicarlo. Renderizá texto como contenido no confiable, sin HTML ejecutable ni carga automática indiscriminada de URLs externas. Tratá contenido ausente, inválido, alterado o de versión desconocida de forma explícita.

Probá comportamientos relevantes: datos incompletos o excesivos, importes inválidos, propuesta sin gasto, IDs/versión incorrectos, consultas inexistentes o de otra instancia, intento de reemplazo del contenido congelado, preservación de historial y lectura sin wallet. Verificá permisos de publicación/apertura y regresiones de voto.

Ejecutá typecheck/build y tests pertinentes de esquema e interfaz. Si cambia código Solidity, ejecutá formato/build, suite Foundry e invariantes afectadas. Si cambia integración de wallet o apertura, probá el recorrido multicuenta. No agregues tests que solo repitan asignaciones de campos.

Cierre: fichas vinculadas a consultas reales locales, evidencia y límites de integridad/autoría. Siguiente: prompt 16, sin ejecutarlo.

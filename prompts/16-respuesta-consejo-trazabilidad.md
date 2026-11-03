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

## Extensión F — Respuesta del consejo y trazabilidad de decisiones

Prerequisitos: prompt 14 aprobado y prompt 15 implementado/verificado, con Voting consultivo y dashboard reales. Aplicá el mecanismo de autenticación institucional elegido; no lo sustituyas por una marca editable del frontend.

Archivos previstos según el plan aprobado: módulo de respuestas integrado con voting en apps/web, esquemas/validadores y persistencia ya elegida, scripts de demo y tests; ClubGovernance.sol/interfaces o registro mínimo únicamente si fue aprobado en 14. Documentación de contratos, aceptación, amenazas, evaluación y guía local; evidencia nueva separada de fase 5.

Implementá respuestas de aceptar, rechazar o diferir, con justificación, referencia exacta a ficha/versión/consulta y fecha de revisión cuando corresponda. Diferenciá opinión individual y respuesta institucional. Si la autenticación no es verificable en el mecanismo aprobado, no muestres la respuesta como aprobada por el consejo.

Mostrá resultado de la consulta y posición del consejo como dimensiones independientes, incluyendo apartamiento del resultado y consultas sin conclusión. Aplicá las reglas aprobadas de plazo, cambio de consejo y revisiones con historial conservado. Si no hay respuesta, mostralo; al vencer el plazo no se crean autorizaciones, sanciones ni transferencias. La etiqueta de plazo vencido debe basarse en el reloj y estado definidos en la especificación.

Permití referencias a operaciones concretas conforme a 14. Contrastá red, instancia, contrato, ID, acción y parámetros relevantes con el estado real. Distinguí referencia declarada, verificada y con discrepancias. Mostrá estados efectivos de operación, incluidas expiración e invalidación por versión del consejo. No equipares aceptación de la propuesta, aprobación por umbral, ejecución y cumplimiento del objetivo.

Conservá el permiso de ejecución pública de una operación ya autorizada, si corresponde, sin agregar otra vía para modificar sus parámetros. Una respuesta no aumenta presupuestos ni concede permisos operativos. No automatices pagos al aceptar, al vencer el plazo ni al cerrar la consulta.

Verificá: publicación no autorizada; aprobación insuficiente; replay/versiones si hay registro on-chain; asociación a otra propuesta o versión; operaciones inexistentes, distintas o de otra instancia; respuesta previa al cierre según la política aprobada; revisiones históricas; falta de respuesta; diferimiento; cambio de consejo; y coherencia entre resultado consultivo y respuesta mostrada. Probá lectura pública, cambios de cuenta/red y fallos de persistencia/integridad.

Prepará demo reproducible: ficha de equipamiento, consulta, respuesta institucional y referencia a operación presupuestaria ejecutada por el cauce habitual; otro caso de rechazo o apartamiento justificado; un caso sin respuesta o diferido. No uses datos ficticios como si fueran aprobaciones o transacciones reales.

Ejecutá npm run check, npm run web:test y pruebas pertinentes del mecanismo elegido; si hay Solidity nuevo o modificado, incluir negativos e invariantes de autoridad e historial. Inspeccioná visualmente si hay capacidad e informá límites. Actualizá matriz de aceptación y amenazas con evidencia real, especialmente colusión, censura o demora del consejo y disponibilidad de metadatos.

Cierre: trazabilidad propuesta → consulta → respuesta → operaciones, con sus garantías y límites explícitos. Detenete sin implementar seguimiento de entrega, hitos ni nuevas fases.

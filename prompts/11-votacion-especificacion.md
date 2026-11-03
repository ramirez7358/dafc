Actuá como desarrollador senior de Solidity/Foundry y React/TypeScript para DAFC.

Leé AGENTS.md, README.md, todos los documentos de docs/, prompts/README.md y los prompts 11–13. Inspeccioná el estado real del repositorio y la evidencia de la fase anterior; documentación no equivale a implementación.

Reglas de esta ejecución:
- Trabajá únicamente en la fase indicada. Presentá primero el plan concreto de archivos y verificaciones. No ejecutes automáticamente el siguiente prompt.
- Conservá cambios existentes del usuario. Crear estos prompts no aprueba decisiones ni autoriza implementar la extensión. No pidas nuevamente decisiones ya aprobadas explícitamente.
- Si falta una decisión necesaria de producto, autoridad o custodia, presentá alternativas con recomendación y resolvela antes de implementar la parte dependiente. No conviertas recomendaciones en aprobaciones.
- Usá Solidity ^0.8.24, Foundry, OpenZeppelin, React/TypeScript/Vite y viem existentes. Exclusivamente Anvil y ERC-20 mock; sin mainnet, dinero real, tokens de gobernanza transferibles ni compra de votos.
- Una membresía representa una wallet admitida fuera de cadena, no una prueba de persona única. No registres datos personales, documentos sensibles, datos de menores ni hashes de esos documentos on-chain.
- Conservá la separación consejo/operación, los controles de tesorería y los derechos de reembolso. No atribuyas automatización de pagos fiat ni cumplimiento legal.
- Documentá cambios de alcance o arquitectura en docs/06-decisiones.md con su estado real. Conservá la evidencia histórica del MVP cerrado y distinguí la evidencia nueva.
- Ejecutá las verificaciones pertinentes, corregí fallos de esta fase y reportá resultados reales. No crees ni publiques PRs remotos.
- Cerrá con archivos cambiados, comportamiento o especificación logrados, comandos/resultados, decisiones pendientes y siguiente prompt recomendado. Detenete al terminar esta fase.

## Extensión A — Especificación de participación de socios

Prerequisito: MVP de fases 0–5 cerrado; solicitud del usuario de preparar una extensión para que todos los socios puedan votar. La modalidad consultiva fue recomendada, pero todavía no confirmada.

Esta fase es documental: no modifiques contratos, interfaz ni despliegues. Elaborá una propuesta concreta y reviewable; pedí resolver juntas las decisiones pendientes después de preparar el contenido. Registrá claramente qué queda propuesto y qué fue aprobado.

Archivos previstos: docs/01-producto.md, docs/02-arquitectura.md, docs/03-contratos.md, docs/04-roadmap.md, docs/05-criterios-aceptacion.md, docs/06-decisiones.md y docs/07-estructura-organizativa.md. Añadí amenazas previstas en docs/08-modelo-amenazas.md si corresponde, sin presentarlas como mitigadas o evaluadas. Sin reescribir las conclusiones históricas del MVP.

Base recomendada para discutir:
- Votación consultiva, un voto por socio elegible, con sí/no/abstención; sin ponderación por tokens, aportes o cargo. Consejo y tesorero también votan como socios, sin peso adicional.
- Padrón de socios activos fijado al abrir la propuesta. Las altas posteriores no participan. Definir la referencia temporal exacta y evitar ambigüedad entre transacciones del mismo bloque.
- Plazo definido y resultado público. El resultado no ejecuta pagos, no asigna presupuestos ni cambia permisos o autoridades. El consejo conserva sus aprobaciones tipadas por umbral.
- Justificación pública cuando el consejo se aparte del resultado, distinguiendo obligación organizativa de garantía exigible por contrato.

Resolvé explícitamente:
1. Modalidad consultiva o vinculante. Recomendar consultiva. Si se elige vinculante, replantear alcance y autoridad antes de habilitar los prompts 12/13.
2. Quién presenta/abre propuestas: todos los socios o consejo; mecanismo antispam sin compra de derechos, y quién fija el plazo. Poder votar no implica automáticamente poder abrir propuestas.
3. Duración y límites, apertura/cierre, cancelación si se admite, edición prohibida tras apertura y posibilidad o no de cambiar el voto. Recomendar voto único inmutable para esta primera versión.
4. Bajas y reingresos durante la votación: elegibilidad, tratamiento de votos ya emitidos y denominador del padrón. Evitar doble voto al cambiar la generación de membresía. Explicar riesgo de exclusión por el consejo.
5. Quórum, abstenciones, empate y ausencia de votos. Definir fórmulas y redondeos; si no hay quórum, mostrarlo explícitamente. Distinguir orientación favorable, desfavorable y resultado sin conclusión. Ningún resultado consultivo equivale a autorización de gasto.
6. Referencias públicas de título, motivación y resultado esperado; integridad, disponibilidad y límites de metadatos. No introducir documentos sensibles ni afirmar que un hash prueba veracidad.
7. Enlace de ClubVoting con Registry/Governance, autoridad de apertura y despliegue sin privilegio residual. Registry hoy solo consulta membresía actual y generación: no permite por sí solo probar membresía histórica. Proponer snapshots verificables y acotados; no confiar en un padrón arbitrario del frontend ni loops no acotados. Elegir la alternativa más pequeña que satisfaga las reglas.
8. Publicidad de votos y límites de privacidad; sin prometer voto secreto. Tratar delegación política, elecciones, recuperación de claves e hitos como fuera de esta extensión.

Incluí ejemplos numéricos de resultados y escenarios de baja/reingreso, matriz de permisos, máquina de estados, invariantes y criterios negativos. Proponé plan de archivos definitivo para las siguientes fases, estrategia de despliegue local y compatibilidad con la demo anterior. No agregues un executor arbitrario ni caminos desde Voting hacia fondos.

Verificación: coherencia documental, enlaces locales y trazabilidad de cada decisión con criterios y futuras pruebas. No corresponde ejecutar suite de código si solo cambia documentación.

Cierre: especificación con estado real de aprobación y decisiones pendientes. Siguiente: prompt 12, únicamente tras aprobar la especificación; no ejecutarlo en esta fase.

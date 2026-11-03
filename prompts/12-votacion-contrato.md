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

## Extensión B — Contrato de votación consultiva

Prerequisitos: prompt 11 completado y reglas, fórmulas de cómputo, padrón y plan aprobados explícitamente. Si se eligió votación vinculante, este prompt requiere reformulación antes de implementar. Su invocación no resuelve decisiones pendientes.

Archivos previstos, sujetos al diseño aprobado: contracts/src/ClubVoting.sol, ClubRegistry.sol e interfaces solo si el snapshot lo requiere; ClubGovernance.sol solo para integración tipada necesaria; contracts/test/ con unitarios, integración y handlers de invariantes; scripts/local/ para despliegue/exportación; docs/03-contratos.md, docs/06-decisiones.md y docs/10-desarrollo-local.md. Inspeccioná scripts y artefactos existentes antes de cambiar su esquema. No implementes todavía el dashboard.

Implementá el contrato pequeño de consultas, padrón verificable según la especificación, voto sí/no/abstención y resultado consultable al vencer. Usá eventos claros, errores custom, parámetros inmutables y lecturas de conteos sin recorrer todos los votantes. No copies el padrón desde una lista elegida por el cliente sin prueba verificable. Evitá loops no acotados y dependencia de un indexador como autoridad.

No aceptes ni transfieras fondos desde Voting; no implementes llamadas arbitrarias ni ejecución de presupuestos, pagos, permisos o cambios de consejo a partir de resultados. No agregues delegación política. Las reglas aprobadas sobre bajas, reingresos y cambios de voto son obligatorias.

Probá:
- Todos los socios elegibles tienen el mismo peso, incluidos consejeros y tesorero; balances o aportes no añaden votos.
- No socios, altas posteriores, doble voto, bajas/reingresos y generaciones conforme al padrón aprobado; ninguna cuenta puede duplicar su peso.
- Apertura autorizada, propuestas independientes, identificadores inexistentes y parámetros inválidos.
- Límites temporales exactos, consultas antes/después del cierre, empate, cero votos, abstenciones, quórum y redondeos conforme a las fórmulas aprobadas.
- Inmutabilidad y cierre; cancelación/cambio de voto solo si fueron aprobados y con sus límites.
- Invariantes: conteos coherentes, votos totales no mayores que padrón, aislamiento entre propuestas, resultado estable tras cierre y ausencia de autoridad sobre fondos.
- Integración del snapshot con Registry y regresiones de membresía, gobernanza, presupuestos, permisos y campañas.

Integrá despliegue y ABI locales sin afirmar actualización en caliente de contratos inmutables. Regenerá artefactos únicamente en una instancia Anvil apropiada, sin resetear procesos ajenos ni sobrescribir evidencia histórica. Conservá las validaciones de red e instancia.

Verificá formato, build, suite Foundry completa e invariantes pertinentes. Si cambia el exportador o artefactos usados por web, ejecutá typecheck/build y los checks afectados. Registrá configuración y resultados nuevos separados de fase 5. No declares verificaciones no ejecutadas.

Cierre: contrato y exportación verificables, límites y evidencia. Siguiente: prompt 13; no ejecutarlo automáticamente.

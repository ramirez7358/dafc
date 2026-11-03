Actuá como desarrollador senior de Solidity/Foundry y React/TypeScript para DAFC.

Leé AGENTS.md, README.md, todos los documentos de docs/ y prompts/README.md. Inspeccioná el estado real del repositorio y los resultados de la fase anterior; no supongas que está implementada por existir documentación.

Reglas de esta ejecución:
- Trabajá únicamente en la fase indicada. Presentá primero el plan concreto de archivos y verificaciones; después implementá esta fase si sus decisiones necesarias ya están aprobadas. No pidas nuevamente una aprobación ya registrada.
- Si falta una decisión de producto, autoridad o custodia necesaria para esta fase, presentá alternativas y una recomendación y pedí resolverla antes de implementar la parte dependiente. No conviertas propuestas del historial en decisiones aprobadas.
- El núcleo es tesorería, presupuesto y delegación. Consejo inicial: presidente, secretario y vocal, con dos de tres aprobaciones; tesorero inicial separado. Sin superadministrador, voto privilegiado del presidente ni permisos de gasto implícitos por cargo.
- Usá exclusivamente ERC-20 mock y Anvil. Sin mainnet, dinero real, datos personales on-chain, tokens de gobernanza ni votación genérica.
- Conservá cambios existentes del usuario. Documentá cambios arquitectónicos o de alcance en docs/06-decisiones.md con su estado real.
- Ejecutá las pruebas pertinentes y corregí fallos de esta fase. No declares verificaciones que no corriste. No crees ni publiques PRs remotos como parte de este prompt.
- Cerrá con archivos cambiados, comportamiento logrado, comandos y resultados, decisiones pendientes y siguiente prompt recomendado. Detenete al terminar esta fase.

## Fase 4A — Despliegue y escenario reproducible

Prerequisito: fases de contratos verificadas.

Archivos previstos: contracts/script/DeployLocal.s.sol, SeedDemo.s.sol o equivalente, scripts/ de exportación ABI, deployments/ con metadatos públicos y guía local en docs/.

Prepará despliegue exclusivamente en Anvil (chainId 31337 y RPC localhost), bootstrap seguro, token mock y cuentas distintas para presidente, secretario, vocal, tesorero, aportantes y beneficiario. Usá solo claves públicas de desarrollo de Anvil; no leas ni incluyas secretos reales. Verificá que no queda autoridad especial del desplegador.

Exportá ABI, direcciones, chainId y bloque inicial para el frontend de forma reproducible. Documentá el reinicio de Anvil y la regeneración de artefactos, evitando direcciones obsoletas.

Automatizá los diez pasos de docs/05-criterios-aceptacion.md: depósitos, aprobación de categorías, delegación, pago, intentos inválidos, revocación, campaña exitosa y campaña fallida con reembolsos. Los reverts esperados deben validarse como tales; no ocultes errores inesperados. Usá avance temporal solamente en el entorno local.

Verificá el escenario desde una instancia limpia de Anvil y registrá resultados reales. Detené únicamente procesos que hayas iniciado para esta verificación.

Cierre: una secuencia de comandos que reproduce la demo y artefactos consumibles por web. Siguiente: prompt 09.

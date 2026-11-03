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

## Fase 0 — Base local reproducible

Prerequisito: plan de base aprobado tras el prompt 02. Esta invocación autoriza implementar solamente la fase 0.

Archivos previstos: package.json y lockfile en raíz, .gitignore, contracts/foundry.toml, dependencias Foundry, apps/web/ con React/TypeScript/Vite, README.md y documentación de configuración. Inicializá Git solo si no existe un repositorio; no reemplaces una configuración existente.

Prepará el monorepo, fijá versiones compatibles de Solidity ^0.8.24, OpenZeppelin y herramientas, y documentá cómo restaurar dependencias. Eliminá ejemplos genéricos del scaffolding. La web inicial debe indicar que es un prototipo local con tokens de prueba. No implementes contratos de negocio, campañas ni conexiones simuladas que parezcan operativas.

Verificá formato y compilación Solidity, typecheck y build web; comprobá que Anvil arranca en localhost con chainId 31337 y responde al RPC. Una suite vacía no demuestra pruebas de negocio: indicá expresamente que todavía no existen. No agregues tests triviales para inflar resultados.

Cierre: configuración reproducible y comandos exactos para instalar, verificar y levantar el entorno. Siguiente: prompt 04.

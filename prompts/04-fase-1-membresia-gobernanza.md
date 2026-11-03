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

## Fase 1 — Membresía y gobernanza acotada

Prerequisitos: fase 0 verificada y decisiones aprobadas sobre ciclo de aprobaciones, reemplazo del consejo y baja de consejeros.

Archivos previstos: contracts/src/ClubRegistry.sol, contracts/src/ClubGovernance.sol, interfaces necesarias, tests unitarios, de integración e invariantes de estos módulos; docs/03-contratos.md y docs/06-decisiones.md si corresponde.

Implementá altas/bajas de socios y consejo inicial de tres socios distintos con umbral de dos. Usá operaciones estructurales acotadas; no agregues un executor arbitrario de target/calldata. Respetá el modelo de aprobación aprobado, ejecución única y tratamiento de operaciones pendientes ante cambios del consejo. Resolvé el enlace inicial entre contratos sin dejar una ventana para apropiación ni privilegios residuales del desplegador. No anticipes implementaciones completas de tesorería o campañas.

Probá: direcciones cero, duplicados, alta/baja inconsistente, llamadas no autorizadas, una aprobación insuficiente, dos distintas suficientes, aprobación repetida, replay, expiración si aplica, reemplazo/baja de consejeros y estados que podrían dejar el consejo inoperable. Verificá que ningún cargo ni el desplegador eluden controles. Agregá invariantes del umbral y composición conforme a las reglas aprobadas.

Cierre: suite Foundry pertinente y formato/compilación correctos; descripción de autoridad y bootstrap. Siguiente: prompt 05.

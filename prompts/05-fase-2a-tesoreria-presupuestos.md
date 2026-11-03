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

## Fase 2A — Custodia y reservas presupuestarias

Prerequisitos: fase 1 verificada; decisiones aprobadas de decimales, contabilidad, transferencias directas y reasignación de presupuesto.

Archivos previstos: contracts/src/mocks/MockToken.sol, contracts/src/ClubTreasury.sol, acciones estructurales específicas en gobernanza, tests unitarios e invariantes con handlers y mocks de token cuando sean necesarios.

Implementá approve/deposit, saldo libre, categorías y asignación de presupuesto por gobernanza. Implementá liberación/reasignación solamente si fue aprobada. Usá SafeERC20. Definí las ecuaciones contables y cómo se relacionan con balanceOf ante transferencias directas. No implementes todavía pagos delegados ni campañas.

Probá depósitos, allowance insuficiente, saldo insuficiente, token que devuelve false o revierte, asignación sin autoridad, sobreasignación, importes y categorías inválidas, múltiples categorías y transferencias directas. Los fallos deben revertir la contabilidad. Si hay reasignación, probá que no crea fondos ni reutiliza cantidades ya gastadas en las fases posteriores.

Agregá fuzzing e invariantes de conservación y ausencia de doble reserva, con un modelo independiente que distinga saldos contabilizados y excedentes externos. Corré también la regresión de gobernanza.

Cierre: fondos mock reservables por categoría y ecuaciones verificadas. Siguiente: prompt 06.

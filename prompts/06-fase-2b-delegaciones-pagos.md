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

## Fase 2B — Autoridad delegada y pagos

Prerequisitos: fase 2A verificada; reglas aprobadas de conflictos de interés, baja/reingreso, vigencia, revocación y emergencia.

Archivos previstos: ClubTreasury.sol, integración con Registry y Governance, tests unitarios/integración/invariantes y mocks adversariales necesarios.

Implementá delegaciones por cuenta y categoría con límite por operación y vencimiento; pagos sujetos a membresía activa, autorización, saldo y presupuesto. Tesorero y responsable deportivo usan el mismo mecanismo. Aplicá la política aprobada de pausa/reanudación sin retiro unilateral. Evitá que la reincorporación de un socio reactive permisos antiguos si esa es la regla aprobada. No implementes cupos periódicos ni roles nominales con autoridad implícita.

Probá pago válido, límite exacto y exceso, presupuesto agotado, categoría equivocada, destinatarios/importes inválidos según especificación, vencimiento exacto, revocación, baja y reingreso, reemplazo de delegación, ampliación propia de autoridad y reglas de conflictos de interés. Cubrí reentrancia y transferencias fallidas, comprobando atomicidad. Probá pausa y reanudación según la política aprobada.

Extendé invariantes con secuencias de depósitos, asignaciones, pagos y revocaciones. Demostrá que varios pagos pueden consumir el presupuesto, pero nunca excederlo. Corré la regresión completa de contratos existentes.

Cierre: demo por tests de Cancha y Equipamiento, con pagos válidos y reverts esperados. Siguiente: prompt 07.

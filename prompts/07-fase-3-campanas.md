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

## Fase 3 — Campañas comunitarias

Prerequisitos: fase 2B verificada; reglas aprobadas de custodia, creación, meta, vencimiento, sobreaporte, cierre, beneficiario, desembolso y pausa.

Archivos previstos: contracts/src/CommunityProjects.sol, acciones específicas de gobernanza si corresponden, tests unitarios/integración/invariantes y documentación de estados.

Implementá campañas con fondos restringidos, aportes de cuentas externas sin membresía obligatoria, desembolso según autorización aprobada y reembolsos individuales cuando fallen. No agregues hitos, oráculos, entrega de bienes garantizada ni loops sobre todos los aportantes. Definí la máquina de estados y las condiciones exactas en el instante de vencimiento.

Probá meta alcanzada, campaña fallida, límites temporales, sobreaporte según regla, múltiples aportes de una cuenta, doble reembolso, doble desembolso, destinatario o ejecutor no autorizado, token fallido y reentrancia. Verificá que la baja de un socio no confisque su derecho económico a reembolso. Probá al menos dos campañas simultáneas y que ninguna usa fondos de otra ni de tesorería general; verificá también el aislamiento en sentido inverso.

Agregá invariantes de obligaciones pendientes y conservación por campaña y global. Corré la suite completa de contratos.

Cierre: pruebas reproducibles de éxito y fracaso con ausencia de doble cobro. Siguiente: prompt 08.

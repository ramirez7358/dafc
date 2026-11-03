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

## Fase 5 — Evaluación académica y cierre

Prerequisito: demo y dashboard verificados.

Archivos previstos: docs/08-modelo-amenazas.md, docs/09-evaluacion.md, guía de demo, README.md y tests adicionales únicamente para brechas identificadas.

Revisá la implementación contra docs/05-criterios-aceptacion.md y vinculá cada criterio con tests o evidencia reproducible. Evaluá acceso, replay, pérdida de claves, colusión, revocación, fraccionamiento de pagos, reentrancia, gas y aislamiento contable. Distinguí riesgos mitigados, límites aceptados y fallos pendientes.

Ejecutá suite completa, cobertura, gas report e invariantes con secuencias suficientes; registrá comandos, versiones, configuración, semillas relevantes y resultados reales. No equipares cobertura con seguridad ni inventes métricas. Compará cualitativamente la tesorería delegada con un administrador centralizado, incluyendo costos y complejidad.

Prepará un guion reproducible de presentación con presidente, secretario, vocal y tesorero separado. Señalá que los contratos verifican transferencias mock y permisos, no entrega real de bienes, identidad única ni cumplimiento legal.

Si encontrás un defecto, documentá severidad, reproducción y corrección necesaria; no declares el MVP completo con criterios incumplidos. Corregí defectos acotados dentro del alcance y repetí los checks afectados; cambios arquitectónicos requieren una propuesta explícita.

Cierre: matriz de aceptación, resultados, limitaciones y estado final del MVP. No despliegues fuera de Anvil.

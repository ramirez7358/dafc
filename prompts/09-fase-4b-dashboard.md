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

## Fase 4B — Interfaz del club

Prerequisito: demo local y artefactos de contratos verificados.

Archivos previstos: apps/web/src/features/{membership,treasury,projects,activity}, integración viem, artefactos generados y tests de interfaz/end-to-end pertinentes.

Implementá conexión de wallet local, visualización de socios y cargos, estado del consejo, presupuestos de Cancha y Equipamiento, delegaciones, pagos, campañas e historial. Priorizá tesorería y autoridad disponible. Las aprobaciones del consejo deben mostrar acciones concretas del club y su efecto, no una plataforma genérica de votación.

Mostrá saldo libre, presupuesto restante y fondos de campañas sin sumarlos dos veces. Usá unidades enteras para montos y parseo/formato conforme a los decimales del token. Leé eventos por rangos acotados desde el bloque de despliegue. Los permisos mostrados ayudan al usuario; la autorización real permanece en contratos.

Incluí estados de red incorrecta, cuenta sin permisos, transacción pendiente, confirmada, rechazada y revertida. Actualizá estado al cambiar cuenta/red y tras confirmar una operación. Mostrá claramente Anvil y tokens mock. No uses datos ficticios como si fueran resultados on-chain ni expongas claves en la aplicación.

Verificá typecheck, build y tests de los flujos relevantes; probá end-to-end con varias cuentas Anvil el recorrido de depósito, aprobación, pago y revocación, además de desembolso/reembolso. Verificá lectura pública sin wallet. Si falta capacidad para inspeccionar la interfaz, informá exactamente la limitación y no declares validación visual.

Cierre: dashboard conectado a contratos reales locales y evidencia de los recorridos verificados. Siguiente: prompt 10.

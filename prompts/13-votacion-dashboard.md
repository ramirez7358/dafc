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

## Extensión C — Dashboard y demo de votación consultiva

Prerequisitos: especificación del prompt 11 aprobada y contrato/exportación del prompt 12 implementados y verificados. No simules resultados para suplir contratos faltantes.

Archivos previstos: apps/web/src/features/voting/ (o estructura equivalente existente), integración viem y navegación; scripts/local/ para escenario y exportación; tests de navegador; docs/05-criterios-aceptacion.md, docs/08-modelo-amenazas.md, docs/09-evaluacion.md, docs/10-desarrollo-local.md, README.md y docs/06-decisiones.md si corresponde. Conservá resultados históricos y añadí evaluación de la extensión por separado.

Implementá lista, detalle y participación en consultas con datos reales de Anvil: propósito, referencia pública si existe, padrón de referencia, elegibilidad efectiva, plazo, votos sí/no/abstención, participación, quórum si aplica y resultado según las fórmulas aprobadas. Mostrá explícitamente «Consulta no vinculante: no autoriza gastos ni modifica permisos».

Habilitá apertura solo para la autoridad definida en prompt 11. Cada socio elegible puede votar con el mismo peso; no confundas delegación operativa con representación política. Diferenciá no votó de abstención y no presentes propuestas sin quórum o empatadas como aprobadas. No muestres un conteo de socios actuales como padrón histórico.

Conservá lectura pública sin wallet, snapshots coherentes al mismo bloque, lectura de eventos por rangos acotados y validación de red/instancia. Invalidá datos al cambiar cuenta/red y refrescá después de confirmar transacciones. Simulá las escrituras; el contrato sigue siendo autoridad. Tratá estados pendientes, rechazados, revertidos, vencidos y cuenta inelegible. No expongas claves ni datos personales. Si hay metadatos, tratarlos como contenido no confiable y reportar fallos de integridad/disponibilidad sin inventar contenido.

Prepará una demo reproducible con varios socios, una cuenta externa y un alta posterior: apertura, lectura pública, votos distintos, rechazo de duplicado y cuenta no elegible, vencimiento y resultado. Cubrí en pruebas de navegador las reglas aprobadas que afectan interacción, cambios de cuenta y cierre; verificá también que el resultado no habilita pagos. Conservá los recorridos existentes de tesorería y campañas.

Ejecutá npm run check y npm run web:test (adaptando el runner existente solo si hace falta), más verificaciones pertinentes de scripts y demo. Inspeccioná visualmente la interfaz si hay capacidad; si no, declaralo. Actualizá matriz de aceptación y amenazas con evidencia real: votos públicos, identidad fuera de cadena, manipulación de admisiones, participación baja y colusión siguen siendo límites relevantes.

Cierre: interfaz conectada, demo, evidencia y estado de aceptación de la extensión. Detenete; no agregues votación vinculante, elecciones ni otras fases.

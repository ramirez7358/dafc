# Instrucciones para Codex — DAFC

- Leer `README.md`, `docs/01-producto.md`, `docs/02-arquitectura.md`, `docs/03-contratos.md`, `docs/04-roadmap.md` y `docs/05-criterios-aceptacion.md` antes de modificar código.
- Priorizar un MVP académico seguro y demostrable. No implementar características fuera de alcance sin proponerlas primero.
- Stack objetivo: Solidity ^0.8.24, Foundry, Anvil, OpenZeppelin, React + TypeScript + Vite, viem. Rust no es obligatorio para el MVP.
- Evitar tokens de gobernanza transferibles y compra de votos. Una membresía equivale a una identidad autorizada en el prototipo.
- No registrar datos personales, documentos sensibles ni datos de menores on-chain.
- No declarar que fondos fiat, pagos bancarios o cumplimiento legal quedan automatizados.
- Usar un ERC-20 mock para pruebas, no dinero real. No desplegar en mainnet.
- Mantener contratos pequeños, eventos claros, errores custom, tests unitarios, invariantes y pruebas negativas.
- Separar permisos operativos de cambios de gobernanza; ningún tesorero puede elevar su propio presupuesto.
- Proponer primero el plan de archivos y fases; luego implementar una fase por vez y ejecutar tests.
- Documentar cualquier cambio arquitectónico o de alcance en `docs/06-decisiones.md`.

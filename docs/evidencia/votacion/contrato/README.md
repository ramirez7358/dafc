# Evidencia B/12 — contrato de consultas

Fecha: 2026-11-01. Exclusivamente Anvil efímero/31337 y ERC-20 mock.
[API](../../../03-contratos.md#implementación-b12--consultas-no-vinculantes),
[comandos/resultados/límites](../../../10-desarrollo-local.md#cierre-b12--contrato-de-consultas).
No acredita frontend Voting, hosting de metadatos ni seguridad de producción.
Todos los comandos de la siguiente tabla finalizaron con salida 0.

| Archivo | Origen / resultado |
| --- | --- |
| check.txt | `FOUNDRY_FUZZ_SEED=0xdafc12 npm run check`: 76 tests, diez suites, formato/build/typecheck/Vite |
| gas.txt | `forge test --root contracts --gas-report --no-match-path 'test/*.invariant.t.sol' --fuzz-seed 0xdafc12`: 71 tests |
| tamanos.txt | `forge build --root contracts --sizes`: todos bajo EIP-170 |
| configuracion.json | `forge config --root contracts --json`; invariantes base 128 × 64, fail_on_revert=true; semilla explícita en comando de check |
| dashboard.txt | `npm run web:test`: cuatro tests existentes sobre esquema 2, Anvil/Vite propios y restauración de artefactos |
| guardas.txt | `npm run demo:test-guards`: loopback, cadena e instancia |
| demo.txt | `npm run voting:test`: despliegue/seed/export/base, consultas, export nuevamente y guardas nuevas |
| localhost.json | Nuevo manifiesto de seis módulos, esquema 2; ABI/direcciones/hashes de una instancia propia ya detenida, sin claves |
| demo-report.json | Base nueva: diez pasos, 104 recibos, 125 eventos; 17 reverts esperados |
| voting-report.json | 27 recibos con gasUsed, cinco eventos, estado final y comprobación de fondos/permisos; siete reverts esperados (incluido umbral/duplicado de aprobación) |
| conservacion.txt | 30 archivos protegidos cotejados contra hashes de fase 5 |
| SHA256SUMS | Fuentes de esta fase e informes finales; verificar desde raíz con `shasum -a 256 -c docs/evidencia/votacion/contrato/SHA256SUMS` |

La semilla fija los tests, no timestamps/hashes de instancias nuevas. Los cuatro
handlers de check sumaron 32.768 llamadas. El handler Voting modela ocho wallets
más un externo y coteja revisiones históricas muestreadas y consultas completas.
No se midió cobertura nueva ni rendimiento a escala. Los errores esperados se
capturan dentro del handler: cero reverts no capturados no significa cero intentos
rechazados. El mock y claves públicas de Anvil no representan dinero real.

Estos JSON son evidencia, no configuración viva del dashboard. Los archivos de
raíz `deployments/localhost.json` y `demo-report.json` y la evidencia de fase 5 se
conservaron. La URI de metadatos es ilustrativa; los bytes genéricos comprometidos
están en `deployments/content/consultation.json`. Hosting/descarga y validación de
contenido en UI quedan para el prompt 13.

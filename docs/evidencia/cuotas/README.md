# Verificación de cuotas mensuales — 2026-11-03

Membresía por wallet, cuota de mes calendario UTC, 10 días de gracia y mora.
Fondos exclusivamente mock; pruebas de reloj en Anvil propio aislado.

- `npm run check`: correcto; 102 tests Foundry en 14 suites, cero fallos.
  Incluye 13 unitarios/fuzz nuevos y una invariante de cuotas con 128 secuencias,
  8.192 llamadas y cero reverts inesperados. Typecheck/build correctos.
- `npm run voting:test`: correcto; alta y reingreso por cuota, padrón de seis,
  voto único, cierre favorable y guardas de esquema/ABI/build/código. Solo dos
  cuotas explícitas aumentan tesorería en 20 mock; votar no mueve fondos.
- Navegador: 50 casos distintos correctos, verificados por grupos según tabla.
  El primer recorrido detectó una expectativa obsoleta: buscaba un alta manual
  del consejo en una demo que ya no las genera. Se adaptó a una baja real,
  conservando validación del formato histórico de alta. El comando
  `npm run web:test -- --remaining` verificó las 33 pruebas de cuotas y grupos
  posteriores sin repetir las 17 lecturas/actividad/detalles ya correctas.
- Revisión visual de escritorio y móvil 320 px: sin desborde. Se corrigió
  presentación de medianoche UTC a formato de 24 horas y se verificó el texto.
- Governance runtime: 23.325 bytes, límite 24.576; compilador/optimizador originales.
  `tamanos.json` conserva tamaños. El build rechaza runtime/initcode excesivos.
- Artefactos de raíz conservados byte por byte; hashes en originales.json.
  Cada ejecución tiene su propia instancia; dashboard/ y dashboard/restantes/
  conservan sus capturas y referencias. No son una sola historia de cadena.

| Grupo | Casos correctos |
| --- | ---: |
| Lecturas y recuperación | 10 |
| Actividad y accesibilidad | 4 |
| Detalles | 3 |
| Cuotas | 2 |
| Respuestas institucionales | 5 |
| Fichas | 5 |
| Consultas/votación | 6 |
| Compatibilidad manifiestos 1/2 | 2 |
| Inicio y directorio | 3 |
| Navegación | 2 |
| Flujos operativos | 4 |
| Dashboard y reinicio | 4 |
| Total distinto | 50 |

La mora se deriva del bloque, sin cron. Los padrones abiertos conservan revisión
+ timestamp; renovar o entrar en mora después no modifica sus votos/quórum.
El reingreso tras baja no restaura delegaciones de generaciones anteriores.
La mora temporal sí permite volver a ejercer permisos aún vigentes al pagar.
Las cuotas siguen admitidas en pausa para que el consejo pueda regularizarse.

La prueba no verifica persona única, entrega de bienes, dinero real ni seguridad
de producción. La única identidad es la wallet y no se incorpora KYC.

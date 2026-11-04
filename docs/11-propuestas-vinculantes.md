# Propuestas vinculantes en dos instancias

Especificación para desarrollo por fases, 2026-11-03. El usuario confirmó
quórum para la votación de socios. El porcentaje mínimo del padrón es el
quórum. La segunda condición al cierre es la mayoría afirmativa.
Las reglas adicionales de esta ficha son decisiones de diseño propuestas
para el MVP.

## Flujo y autoridad

1. **Borrador.** Un consejero habilitado (al día o en gracia) prepara un Markdown
   con título, motivación, destino de los fondos y resultado esperado. Incluye
   un único pago en ERC-20 mock desde una categoría existente, con destinatario
   distinto de cero e importe positivo en unidades mínimas. El borrador se
   edita fuera de cadena y se puede compartir para revisión. Usar contenido
   publicable y excluir datos personales, sensibles o de menores.
2. **Consejo.** Un consejero habilitado registra una revisión congelada con el
   hash del Markdown y el pago tipado (categoría, destinatario e importe).
   Se fija el conjunto de consejeros habilitados al abrir. Cada integrante del
   conjunto puede votar sí o no una sola vez. Al cierre se exige
   `sí >= floor(consejerosHabilitados / 2) + 1`. Con tres habilitados hacen
   falta dos sí. Si hay menos de dos habilitados, se impide abrir. Una edición
   requiere una nueva revisión y una votación completa. El autor habilitado
   puede cancelar la revisión antes del cierre del consejo. Una revisión
   rechazada o cancelada queda en el historial.
3. **Publicación.** Una vez aprobado el consejo, se publica el Markdown exacto
   en IPFS. El CID se registra al abrir la votación de socios. Cualquier
   consejero habilitado puede abrirla con el identificador correspondiente.
   Un fallo de publicación se puede reintentar con los mismos bytes. Vencida
   la ventana de publicación, la revisión caduca y hace falta una nueva
   votación del consejo.
4. **Socios.** Se fijan el padrón histórico, el timestamp, el tamaño y el
   quórum al abrir. Son elegibles las wallets al día o en gracia entonces,
   incluidos consejeros y tesorero en calidad de socios. Cada wallet elegible
   emite un voto público e inmutable de sí, no o abstención. Alta, baja,
   renovación, mora y cambios de consejo posteriores a cada apertura
   conservan la elegibilidad histórica de esa etapa. Se impide abrir con
   padrón vacío. Al cierre cualquiera puede consolidar el resultado.
5. **Ejecución.** Una revisión aprobada habilita una ejecución explícita del
   pago exacto. Cualquier wallet puede dispararla dentro de su ventana.
   Treasury debe comprobar pausa, categoría, presupuesto restante y fondos
   contabilizados con las mismas garantías del gasto existente. El presupuesto
   se consume y se registra el pago una sola vez. No se reserva saldo durante
   la votación. Si el pago revierte, queda aprobado y se puede reintentar
   dentro de su ventana. Aprobación y ejecución se muestran por separado.

Los votos y la ejecución identifican la revisión en la instancia contractual.
Solo puede haber una revisión activa por propuesta. Una revisión que llega a
socios queda congelada hasta su resultado y, si se aprueba, hasta su ejecución
o vencimiento. Las consultas, respuestas institucionales y delegaciones
existentes mantienen su semántica. Esta vía es vinculante para el pago
registrado y coexiste con los gastos operativos ya autorizados. No amplía
presupuestos, otorga permisos ni permite transferencias de campañas.

## Cierre de socios

Propuesta inicial para la demo: quórum fijo del **50 %**, siguiendo el valor
de las consultas existentes. `quórum = ceil(padrón × 50 / 100)`.
Participación = sí + no + abstención. El contrato evalúa en este orden:

- Participación inferior al quórum → **Sin quórum**.
- Quórum alcanzado y sí > no → **Aprobada**.
- Quórum alcanzado y sí ≤ no → **Rechazada**, incluido empate o solo abstenciones.

Ejemplo con 101 wallets: hacen falta 51 votos emitidos. Con 26 sí y 25 no
se aprueba. Con 50 sí y ningún otro voto falta quórum. Con 25 sí, 25 no y
una abstención se alcanza el quórum y la propuesta se rechaza. La abstención
cuenta para participación y queda fuera de la comparación afirmativa.

Para el MVP se proponen 7 días para cada votación, 7 días para publicar
desde el cierre programado del consejo y 7 días para ejecutar desde el cierre
programado de socios. Usar timestamp de bloque y ventanas semiabiertas.
Al instante de cierre ya se puede finalizar y ya no se puede votar.
Finalizar tarde conserva el resultado y los vencimientos originales.

## Compromiso IPFS verificable

Usar los bytes exactos UTF-8 de un Markdown de hasta 16 KiB, sin normalizar
saltos de línea ni reserializar después de congelar. El consejo compromete
`sha256(bytes)`. Para el MVP elegir CIDv1 con codec `raw` y multihash
SHA-256 de 32 bytes, un único bloque. En cadena el CID binario canónico es
`0x01551220 || digest`. Guardar el digest y derivar ese CID al publicar la
referencia evita aceptar un CID arbitrario. La UI forma el URI Base32
canónico y verifica el SHA-256 al descargar, antes de ofrecer la revisión
del voto. La prueba contractual vincula referencia y digest. La disponibilidad
se comprueba al recuperar los bytes y depende del pinning. Si falla, mostrar
el motivo y permitir reintentar. El contrato admite voto directo por wallet
sobre la revisión comprometida.

El transporte vigente usa [Pinata](#publicación-vigente-con-pinata).
La subida debe devolver exactamente el CID raw previsto y la descarga
debe corresponder al SHA-256 comprometido.
Mantener credenciales en servidor y reutilizar límites, validación de firma
y control de replay de la publicación existente donde sean compatibles.
La firma de publicación se vincula a instancia, revisión, digest y
vencimiento. Renderizar Markdown con HTML crudo deshabilitado.

## Criterios para verificar la entrega

- Autoría y apertura restringidas, mayoría absoluta del consejo y voto único.
  Cubrir cambios de consejo, mora, cancelación y votos de una versión previa.
- Padrón congelado con cuotas, altas, bajas y renovaciones. Probar padrón
  impar, quórum exacto, un voto por debajo, empate y abstenciones.
- Comprobar timestamps en los límites de cada ventana y cierre tardío.
- Comprobar CID esperado con un fixture y rechazo de bytes alterados,
  normalizados o publicados con otro codec. Probar fallo y reintento.
- Probar ejecución anticipada, vencida, repetida, pausada y con presupuesto
  insuficiente. Verificar retry tras revert y conciliación del pago exitoso.
  Añadir invariantes de ejecución única, payload inmutable y autoridad.
- Reproducir en Anvil propio un recorrido multicuenta aprobado y ejecutado
  y otro con mayoría afirmativa sin quórum. Ejecutar regresiones de consultas,
  respuestas, membresía, tesorería y campañas. Usar únicamente tokens mock.

## Plan de archivos y fases

| Prompt | Archivos y responsabilidad | Verificación |
| --- | --- | --- |
| [23](../prompts/23-propuestas-vinculantes-contratos.md) | Solidity, tests Foundry, scripts Anvil y manifiesto local. Estados, padrones y ejecución. | Suite Foundry y despliegue aislado. |
| [24](../prompts/24-propuestas-vinculantes-ipfs.md) | Publicación local Vite, helpers de contenido y fixtures. | Prueba del CID real y fallos de transporte. |
| [25](../prompts/25-propuestas-vinculantes-web.md) | Rutas, lectores, formularios React, tests web y guía de demo. | Typecheck, build y demo multicuenta con regresiones. |

Invocar una fase por vez y verificar su entrega antes de avanzar. Planificar
un redespliegue local completo por el cambio contractual, con esquema de
manifiesto versionado y compatibilidad de lectura para despliegues anteriores.

## Verificación contractual del prompt 23

- `contracts/src/ClubBindingProposals.sol` implementa las revisiones y las dos
  votaciones. `ClubTreasury.sol` vincula el módulo y comparte la ejecución
  contable con el gasto delegado. `contracts/test/ClubBindingProposals.t.sol`
  verifica transiciones, snapshots, CID, reintentos, reentrada y ejecución única.
- `scripts/local/{deploy,common,export}.mjs` generan y verifican el esquema 5.
  `export-response-build.mjs` incorpora la huella y los límites del módulo.
  `apps/web/src/lib/chain.ts` valida el esquema nuevo y las huellas anteriores.
  El servidor de publicación consultiva conserva la comprobación de cuota
  vigente con el esquema nuevo.
- `node scripts/local/test-binding.mjs` arranca su propio Anvil, ejecuta los
  diez pasos base y prueba dos votaciones multicuenta. La primera alcanza
  quórum y ejecuta un pago de 1 mock. La segunda queda sin quórum con dos
  votos afirmativos de tres requeridos. El exportador confirma los estados
  y la referencia `0x01551220f449646e49976ed7f73ffd49152c7f720223163149013c1941112ea4a9569784`
  para los bytes de `# Cancha` con terminador CRLF. Un CID con otro codec y
  los intentos de ejecutar sin quórum o repetir el pago revierten.
- Runtime e initcode en bytes, respectivamente. Governance 23.325 y 31.273,
  Treasury 9.027 y 17.499, módulo vinculante 7.529 y 7.931. Todos dentro de los
  límites de despliegue comprobados por el build.

La prueba del prompt 23 verifica el compromiso binario del contenido. La
publicación y recuperación de un bloque IPFS corresponden al prompt 24.

`forge test --root contracts` pasó 110 pruebas en 16 suites, incluidas las
regresiones de consultas, respuestas, membresía, tesorería y campañas. La
nueva invariante completó 128 corridas y 8.192 llamadas. También pasaron
`forge fmt --root contracts --check`, `npm run contracts:build`,
`npm run typecheck` y `npm run build`. La segunda corrida en Anvil confirmó
por SHA-256 que los dos JSON de `deployments/` quedaron intactos.

## Transporte local del prompt 24

Registro histórico. Para ejecutar la versión actual, usá la
[configuración de Pinata](#publicación-vigente-con-pinata).

El prompt 24 utilizó Kubo en loopback para probar la importación y el
pinning de un bloque raw con la raíz esperada. Se ejecutó con Anvil,
exportaciones temporales y un repositorio Kubo propio.

Kubo 0.34.1 devolvió y fijó el CID
`bafkreihujfsg4smxn3l7op75jeksy73sairrmmkjae6bsqirf2sksvuxqq`.
La lectura HTTP recuperó los 10 bytes exactos de `# Cancha\r\n`. La prueba
verificó codec incorrecto, CRLF alterado, límite de tamaño, origen, rol,
instancia, vencimiento de firma y de ventana, revisión sin aprobar, replay,
indisponibilidad y reintento con el mismo CID. La ruta consultiva se comprobó
con una respuesta de Pinata simulada y el Markdown exacto en el multipart.
La referencia binaria del
bloque coincide con la que se usó después en la votación de socios.

Pasaron el chequeo de tipos, el build y las regresiones de membresía (2),
lecturas (10), actividad (4), detalles (3), respuestas (5), fichas (5),
votación consultiva (6) y compatibilidad (2). La corrida general se detuvo
en `home.spec.ts` porque el caso de Inicio no encontró el botón «Depositar
tokens» al navegar a Tesorería. El runner restauró las exportaciones de
despliegue byte por byte.


## Publicación vigente con Pinata

DAFC usa el JWT existente para subir el Markdown con `network=public` y
`cid_version=v1`. El documento se limita a 16 KiB y el servidor exige el
CID raw derivado del SHA-256 congelado. Antes de confirmar la publicación,
descarga el archivo por el gateway de Pinata y verifica el tamaño, UTF-8 y
SHA-256. El navegador verifica nuevamente los bytes antes de habilitar el voto.
El gateway recibe solo el CID y el JWT se usa exclusivamente para la subida.

- `POST /api/binding/publish` recibe `markdown`, `revision` como string
  decimal, `issuedAt` en milisegundos, `nonce` y `signature`. La firma vincula
  origen, red, despliegue, módulo, revisión, digest y vencimiento. Tras
  verificar la descarga, responde `201` con `digest`, `cid` y `reference`.
- `GET /api/binding/content/<digest>` deriva el CID canónico, verifica el
  bloque descargado y devuelve los bytes UTF-8.
- Cada intento que llega al proveedor consume el nonce en ese proceso Vite.
  Para reintentar, firmá de nuevo con los mismos bytes mientras la ventana
  de publicación esté abierta.


El gateway predeterminado es `https://gateway.pinata.cloud`.
Configuración en [desarrollo local](10-desarrollo-local.md#cierre-25--propuestas-vinculantes-en-navegador).
[API de subida](https://docs.pinata.cloud/api-reference/endpoint/upload-a-file) ·
[Gateways de Pinata](https://docs.pinata.cloud/gateways/retrieving-files).

La API rechazó CAR con HTTP 403 por el plan gratuito. La subida estándar
con el perfil v1 y la descarga por el gateway se verificaron con Pinata real
para dos fixtures públicos de 10 y 16.384 bytes. El primero incluye un salto
CRLF. Los dos devolvieron el CID raw esperado y los mismos bytes. Si una subida
futura devuelve un CID diferente o la descarga falla, DAFC muestra el fallo y
permite reintentar con la copia aprobada. El servidor aplica la misma firma,
ventana y protección de repetición que en el prompt 24.

`node scripts/local/test-binding.mjs --ipfs` prueba las rutas del servidor
con Anvil propio y respuestas de Pinata simuladas, incluidas la indisponibilidad,
el CID incorrecto, la alteración de bytes y el reintento.

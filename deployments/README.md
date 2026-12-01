# Artefactos públicos de Anvil

Generados con `npm run demo:local` desde Anvil nuevo (bloque 0, chainId 31337).
No contienen claves. Son una captura de una cadena efímera: regenerar después de
cada reinicio, incluso si las direcciones deterministas parecen coincidir.

- `localhost.json`: ABI de los cinco contratos, direcciones, chainId, RPC,
  bloque/hash inicial, hashes de código/build, cuentas con etiquetas genéricas,
  categorías, IDs de campañas y recibos. `status: ready` indica seed completo.
- `demo-report.json`: diez pasos comprobados, reverts esperados, transacciones,
  eventos decodificados ordenados y saldos finales. Es evidencia histórica;
  la cadena en ejecución sigue siendo la fuente de verdad.

Los enteros grandes se serializan como strings decimales; convertir con `BigInt`.
Un token mock equivale a 1.000.000 unidades. La web de fase 4B importa
`localhost.json` desde TypeScript con `resolveJsonModule`. Lee estado vivo,
valida Anvil, chainId, bloque/hash inicial y hashes de código. Reiniciar Vite y
recargar la página tras regenerar; un build estático requiere reconstrucción.
Antes de usar los artefactos en la siguiente fase ejecutar `npm run demo:export`:
comprueba cadena, bloque/hash, código desplegado y coincidencia del build/ABI,
además de recibos y eventos. La interfaz comprueba cadena/código y lee
estado vivo; nunca presenta `final` como balance actual.

No editar estos JSON a mano. Tras fallo parcial, detener la instancia propia,
reiniciar Anvil y regenerar toda la demo. El despliegue se niega a operar si el
bloque no es cero; seed se ejecuta una sola vez. No hay reset automático de una
instancia ajena. La exportación no realiza transacciones.

## Exportación B/12

Los scripts nuevos generan **schemaVersion 2**: agregan `ClubVoting` (ABI,
dirección y hashes de código/build) y su enlace por umbral. `load` exige esquema
2, seis contratos y referencias Governance/Voting/Registry coherentes. Un export
1 sigue describiendo el MVP histórico y la web anterior puede leer sus cinco
contratos; no acredita Voting ni se puede convertir a esquema 2 a mano. Para
usar los scripts nuevos, redesplegar todo en Anvil propio nuevo.

`DAFC_OUTPUT_DIR=/ruta/absoluta` dirige manifiesto e informes a otra carpeta.
`npm run voting:test` construye contratos, usa carpeta temporal y Anvil propio,
verifica la demo base, consultas y guardas de exportación y conserva las copias
en `docs/evidencia/votacion/contrato/`. No modifica estos JSON de raíz ni evidencia
de fase 5. Los hashes nuevos identifican otra instancia efímera.

`content/consultation.json` conserva los bytes UTF-8 genéricos usados en la demo.
El hash se calcula sobre esos bytes incluyendo el salto final. La URI example.org
es ilustrativa y no asegura hosting externo. Descargar/verificar/renderizar
metadatos y operar consultas desde la web corresponde al prompt 13.

## Fichas E/15

`npm run demo:proposals` crea copias editoriales inmutables de calendario y
equipamiento v1/v2 sobre el manifiesto ready, con contexto/captura reales, sin
transacciones. [Plantillas, publicación e integridad](content/proposals/README.md).
Voting conserva su ABI; no cambia el esquema de despliegue 1/2 ni exige
redespliegue de B/12. `demo:content` sirve las copias públicas versionadas.

## Esquema 3 — F/16

`demo:local` ahora genera Governance con respuestas y esquema 3. Conserva seis
contratos y añade `capabilities.councilResponses={action:18,abiHash,buildHash}`.
ABI/build se contrastan con artefactos compilados locales, código y bloque/hash
contra Anvil y referencias entre Governance/Registry/Voting/Treasury/Projects/token.
No se aplica ABI de respuestas a manifiestos 1/2. Requiere redesplegar todo en
Anvil nuevo, sin migración ni actualización de contratos anteriores.

`responses:test` usa puerto libre y carpeta temporal, crea fichas/consultas/votos/
respuestas reales, comprueba conservación y guards; conserva raíz e índices.
`web:test` usa 18545/15173/19443 y restaura también el informe adicional. Evidencia
nueva y regresiones en `docs/evidencia/propuestas/respuestas/`, sin reemplazar la
histórica. `responses-report.json` registra anclas, copias, operación real y recibos
con gas. [Copias y borrador](content/responses/README.md).

## Esquema 4 — cuotas mensuales

Nueva demo con activación única por acción 19, cuota mock de 10 y gracia de
10 días. Capacidad `monthlyMembership` declara fee en unidades mínimas,
graceDays y registryBuildHash. La validación contrasta configuración y builds.
Requiere Anvil propio nuevo y redespliegue completo; no migra artefactos 1–3.
La base recauda tres cuotas (30 mock): saldo final 830, libres 530, reservas 300.

## Esquema 5 — propuestas vinculantes

El despliegue nuevo agrega `contracts.ClubBindingProposals` con dirección,
ABI, hashes de código/build y hash de la transacción que crea Treasury y su
módulo hijo. `capabilities.bindingProposals.buildHash` identifica el build.
El exportador valida las referencias mutuas y agrega al informe una captura
`bindingProposals` al bloque indicado, con las revisiones y el CID de cada
votación de socios abierta. El informe de los diez pasos base conserva su
propio rango. La validación web admite los esquemas 1 a 5.

Para reproducir los recorridos en una instancia y directorio temporales:

```sh
npm run contracts:build
node scripts/local/test-binding.mjs
```

Esquema 6 agrega ClubMembership/ClubEligibility, capacidad soulboundMembership,
ABIs y hashes de build/código. Los construye Registry durante el despliegue de
Governance; comparten recibo de ese constructor. Export incluye snapshot público
de carnets. Los artefactos históricos no se migran: generar una demo nueva en
Anvil propio limpio. Ver docs/13-carnets.md.

## Esquema 7 — admisión por Secretaría

`demo:local` genera el esquema 7 desde Anvil nuevo. El ABI de Registry
incorpora `approveAdmission`, `admissionApproved` y `secretary`. Durante
el seed, la cuenta de Secretaría aprueba las wallets ficticias antes de que
éstas paguen su primera cuota. Los perfiles de la bandeja local quedan
fuera de las exportaciones de Anvil.

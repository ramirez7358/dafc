# DAFC — Documento funcional para la presentación académica

**Decentralized Autonomous Football Club**

**Versión presentada** · Prototipo local, esquema 5

## 1. Problema y objetivo

Un club deportivo comunitario necesita recaudar cuotas, asignar dinero a actividades y delegar gastos. Los socios necesitan poder reconstruir quién autorizó un gasto, de qué presupuesto salió y si llegó a ejecutarse. DAFC lleva esas reglas a un prototipo con contratos inteligentes y una interfaz web.

La hipótesis del proyecto es que separar la aprobación de presupuestos de la ejecución de pagos permite limitar la autoridad individual y comprobar el cumplimiento de las reglas con registros públicos. La demostración usa una red local de Ethereum y **MOCK**, un token de prueba sin valor monetario.

## 2. Personas y permisos

| Participante | Qué puede hacer |
| --- | --- |
| Socio | Pagar su cuota y votar en las consultas y propuestas para las que figure en el padrón. |
| Consejo | Presidente, secretario y vocal. Las operaciones ordinarias de gobierno, como asignar presupuesto o conceder una delegación, requieren dos aprobaciones válidas. |
| Secretaría | Revisar en privado las solicitudes de ingreso y decidir si habilitar el primer pago de la wallet. |
| Tesorero | Ejecutar pagos con una delegación vigente para la categoría y dentro del límite autorizado por operación y del presupuesto disponible. |
| Aportante externo | Contribuir a campañas y reclamar su devolución cuando corresponda. El aporte por sí solo no da membresía. |
| Observador | Consultar saldos, operaciones y actividad pública desde la aplicación. |

Para ingresar, la persona envía nombre, apellido, fecha de nacimiento y email desde **Socios**. Secretaría revisa la solicitud. Si la aprueba, la propia billetera activa la membresía al pagar **10 MOCK por mes calendario UTC**. La cuota ingresa al fondo libre de la tesorería. Al comenzar el mes siguiente hay diez días de gracia. En mora se suspenden los permisos operativos y la incorporación a nuevos padrones. El socio conserva su historial y puede votar si ya estaba incluido en el padrón de una votación abierta. Pagar el mes corriente regulariza la membresía sin acumular cuotas anteriores. Cada billetera elegible tiene un voto del mismo peso.

## 3. Flujos funcionales

### Presupuesto y gasto delegado

1. La tesorería recibe cuotas y aportes generales. El consejo asigna fondos a categorías como **Cancha** o **Equipamiento**.
2. El consejo concede al tesorero una delegación con categoría, límite por pago y vencimiento.
3. El tesorero revisa el importe y la dirección de destino antes de firmar. El contrato comprueba que la delegación esté vigente, que la tesorería permita operar y que haya presupuesto y fondos suficientes.
4. Al confirmarse el pago, disminuye el presupuesto restante y queda registrada la transferencia. Si el tesorero intenta ampliar su presupuesto, pagar desde otra categoría o exceder su límite, la operación se rechaza.

### Campañas comunitarias

Cada campaña tiene una meta, un vencimiento y un beneficiario definido al crearla. Los fondos se mantienen separados de la tesorería general. Si se alcanza la meta antes del vencimiento, se habilita el desembolso al beneficiario. Si vence por debajo de la meta, cada aportante puede reclamar lo que aportó, incluso durante una pausa del módulo de campañas.

### Consultas de socios

El consejo abre una consulta por umbral y fija el padrón en ese momento. Cada billetera incluida puede emitir un voto público de sí, no o abstención. Con al menos la mitad del padrón participando, el balance entre sí y no da una orientación. Un empate, la falta de quórum o una votación con solo abstenciones deja la consulta sin conclusión.

El consejo puede registrar por umbral una respuesta justificada de aceptación, rechazo o aplazamiento. La pantalla distingue el resultado de la consulta, la respuesta institucional y cualquier operación de tesorería referenciada. El resultado y la respuesta tienen efecto consultivo. Cualquier gasto sigue su propio proceso de autorización.

### Propuestas vinculantes de gasto

1. Un consejero registra una revisión con el resumen criptográfico del documento Markdown y un único pago definido por categoría, destinatario e importe. La revisión queda congelada.
2. El consejo vota durante siete días. Se necesitan al menos dos consejeros habilitados para abrir la revisión y una mayoría de los habilitados al momento de apertura para aprobarla. Con tres habilitados se necesitan dos votos afirmativos.
3. Tras la aprobación, un consejero publica la copia exacta en IPFS y abre la votación de socios mediante una transacción separada. Tiene siete días desde el cierre programado del consejo para abrirla. La aplicación verifica que la copia coincida con el compromiso registrado.
4. Los socios del padrón fijado al abrir tienen siete días para votar. El quórum es el **50 % del padrón, redondeado hacia arriba**. La abstención cuenta para el quórum. Alcanzado el mínimo, la propuesta se aprueba cuando hay más votos afirmativos que negativos.
5. Cualquier billetera puede ejecutar el pago aprobado mediante una transacción explícita dentro de los siete días posteriores al cierre programado de socios. La aprobación no reserva fondos. La tesorería vuelve a comprobar la pausa, el presupuesto y los fondos disponibles, y solo puede pagar una vez por revisión.

## 4. Recorrido para la presentación

| Paso | Qué mostrar | Resultado observable |
| --- | --- | --- |
| 1. Entrar en **Inicio** y **Socios** | Estado público del club, billeteras de prueba y cuota mensual. | Se puede distinguir una membresía vigente de una billetera externa. |
| 2. Abrir **Consejo**, **Tesorería** y **Actividad** | Operación de asignación, gasto delegado y detalle del movimiento en la demo preparada. | La categoría Cancha recibió 300 MOCK. Un pago de 200 MOCK dejó 100 MOCK disponibles. |
| 3. Revisar **Campañas** | Una campaña alcanzó su meta y otra venció por debajo de ella. | El historial muestra un desembolso al beneficiario y reembolsos individuales en la campaña fallida. |
| 4. Abrir **Propuestas vinculantes** | Comparar dos propuestas con un padrón de seis billeteras. | Dos sí y una abstención alcanzan el quórum. Dos sí solos dejan la otra propuesta sin quórum. |
| 5. Verificar el pago | Mostrar el estado de ejecución, el hash de la transacción y los saldos antes y después. | En la propuesta aprobada el beneficiario recibe 1 MOCK y el presupuesto de Cancha baja en 1 MOCK. La otra propuesta no habilita el pago. |

### Cómo se desarrolla la demostración

La red local arranca con tres consejeros, un tesorero y dos socios adicionales. El presidente prepara dos propuestas para pagar 1 MOCK desde Cancha. El presidente y el secretario votan a favor de ambas. Al cerrar la etapa del consejo, se verifica el documento de cada revisión y se abre la votación de socios. El reloj de la red de prueba se adelanta hasta cada cierre para observar el proceso completo durante la presentación.

En la primera propuesta, el socio A y el tesorero votan a favor, y el socio B se abstiene. En la segunda, solo votan a favor el socio A y el tesorero. Tras el cierre, una billetera externa ejecuta el pago de la primera propuesta. El destinatario y el importe ya quedaron fijados en la revisión.

### Registro de la ejecución local

| Dato observado | Propuesta 1 | Propuesta 2 |
| --- | ---: | ---: |
| Votos afirmativos del consejo | 2 | 2 |
| Billeteras en el padrón | 6 | 6 |
| Participación mínima | 3 | 3 |
| Sí / No / Abstención | 2 / 0 / 1 | 2 / 0 / 0 |
| Participación efectiva | 3 | 2 |
| Estado final | Pago ejecutado | Sin quórum |
| Cambio en el saldo del destinatario | +1 MOCK | Sin pago |
| Cambio en el presupuesto de Cancha | −1 MOCK | Sin pago |

**Identificador de la transacción de pago en Anvil**

`0xae1ec0ff977a51204ae98fad967b9a4265879ec1f69832ac40af28b5984aa28c`

El identificador corresponde a la ejecución de prueba en la cadena local 31337. La comprobación comparó el saldo del destinatario y el presupuesto disponible antes y después de la transacción.

## 5. Implementación y evaluación

La aplicación web usa React, TypeScript, Vite y viem. Los contratos en Solidity registran la membresía, las autorizaciones del consejo, la tesorería, las campañas y las votaciones. Foundry ejecuta las pruebas de contratos y Anvil aloja la red de demostración. Las solicitudes de ingreso se guardan en SQLite local. Los documentos públicos se almacenan fuera de la cadena mediante IPFS. El compromiso en el contrato permite comprobar que los bytes recuperados son los de la revisión sometida a votación.

El cierre documentado del esquema 5 registra **110 pruebas de Foundry en 16 suites** y **51 casos distintos de navegador verificados por grupos**. Los casos incluyen permisos de gasto, límites presupuestarios, reembolsos, falta de quórum y rechazo de contenido alterado. La automatización de navegador usa Anvil y Chromium con respuestas de Pinata simuladas.

### Comprobaciones de aceptación

| Regla a comprobar | Resultado registrado |
| --- | --- |
| Un tesorero tiene un límite de 250 MOCK por operación. | El intento de pagar 251 MOCK se rechaza. También se rechaza un pago de 101 MOCK cuando quedan 100 MOCK en la categoría. |
| Una delegación se revoca mediante una operación del consejo. | Un nuevo intento del tesorero en esa categoría se rechaza. |
| Los aportes a una campaña se destinan al beneficiario definido. | Aportes de 40 y 60 MOCK completan la meta de 100 MOCK. Se desembolsa ese total al beneficiario. |
| Una campaña que vence por debajo de la meta devuelve lo aportado. | Dos aportantes recuperan 20 y 30 MOCK, respectivamente, incluso con el módulo en pausa. |
| El voto vinculado a una revisión requiere verificar su documento en la interfaz. | Al recibir bytes alterados, la interfaz retira la vista previa y bloquea la confirmación del voto. Recuperar la copia válida permite continuar. |

## 6. Alcance y límites

- **Identidad y privacidad.** Una billetera equivale a una membresía. Una persona puede controlar varias. Las direcciones, los votos y los movimientos son públicos. Los datos personales, sensibles y de menores quedan fuera de la cadena y de los documentos públicos de IPFS.
- **Autoridad y custodia.** El umbral limita las decisiones individuales. La colusión, la pérdida de claves y el fraccionamiento de gastos siguen siendo riesgos. La verificación de contenido confirma integridad y su disponibilidad depende del almacenamiento en IPFS.
- **Entorno académico.** El alcance comprende tokens mock y ejecución local. Quedan fuera los fondos fiat, los pagos bancarios, la gestión deportiva, la comprobación de entrega de bienes y la automatización del cumplimiento legal. Las pruebas corresponden al prototipo y no constituyen una auditoría de producción.

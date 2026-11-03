# Fichas públicas — E/15

`template-v1.json`, `calendar-v1.json` y `equipment-v1.json` son **borradores
ilustrativos**: sus direcciones/hashes de contexto no acreditan un despliegue.
No comprometer esos valores como si fueran datos reales. La UI permite descargar
un borrador sin gasto con contexto de la instancia e ID editorial aleatorio,
editarlo fuera de cadena y verificar los bytes antes de proponer. Descargar no
publica ni abre consultas. No hay backend de edición ni autenticación de autoría.

Para crear copias genéricas asociables a un despliegue real propio:

```sh
npm run demo:local
npm run demo:proposals
npm run demo:content
```

`demo:local` requiere Anvil propio nuevo; `demo:proposals` usa el manifiesto ready
y comprueba RPC/código/build/referencias sin transacciones. Produce calendario
sin gasto y equipamiento v1/v2 (120/150 mock, seis decimales). La captura económica
proviene del bloque real, no del reloj del sistema. Los archivos se conservan en
`published/<hash-despliegue>/<prefijo-hash-captura>/`; escritura exclusiva, nunca
sobrescribe bytes distintos. El prefijo solo organiza archivos; la ficha contiene
el hash de bloque completo. Una colisión de ruta provoca error, no sustitución.

`demo-index.json` es un catálogo editorial mutable para encontrar las últimas
copias. Se genera localmente, no certifica autoría ni consulta ni aprobación.
El runner lo restaura al salir, conserva todas las copias y registra su catálogo
en la evidencia nueva. Los archivos bajo `published/` son copias públicas
versionadas, no prueba de que cada uno haya sido sometido a voto.

El servidor carga una lista permitida de copias al arrancar: reiniciarlo tras
crear otras. Sirve exclusivamente `consultation.json` y JSON regulares bajo
`proposals/published/`, sin seguir symlinks, aceptar escrituras ni listar rutas.
HTTPS loopback con certificado de desarrollo temporal; puede ser necesario
confiar en él explícitamente o verificar la copia local desde la UI. Ninguna
copia garantiza alojamiento externo o disponibilidad permanente.

La URI y el keccak256 impresos comprometen los bytes exactos, incluido el salto
final. ID/versión/contexto están dentro de esos bytes; la consulta asigna su ID
solo al ejecutar la apertura por umbral. No hay ID de consulta circular en el JSON.
Conservar v1; corregir exige v2 con predecesor. Para votar contenido distinto,
abrir otra consulta por el cauce normal y respetar cooldown, sin reabrir la previa.

El lector compara hash/título/instancia y permite contrastar explícitamente
copias anteriores, sin descargar enlaces automáticamente. La historia se arma
solo con copias verificadas en la sesión; una predecesora ausente no se certifica.
Dos hashes de igual ID/versión se muestran como colisión, sin versión canónica.
No se promete detectar contenido que el usuario todavía no haya cargado.

`spending=null` no necesita importe. Los importes son cadenas uint256 en unidades
mínimas, nunca fiat. La captura histórica y el restante actual se contrastan por
separado; discrepancias o RPC sin historia se etiquetan. Ni ficha, consulta,
resultado ni publicación asignan fondos ni prueban entrega real.

# Copias públicas de respuesta — F/16

`template-v1.json` es un **borrador ilustrativo**, sin consulta, hash ni autoridad
reales. Sustituir su contexto, consulta, hash de ficha, ID/versión editorial,
orientación, decisión y predecesor por valores leídos de la instancia. No contiene
su propio ID/hash/timestamp efectivo: Governance los fija al ejecutar.

JSON UTF-8 estricto de hasta 16 KiB. Motivo y declaración genérica de conflictos
siempre; apartamiento requiere razón; diferir requiere fecha absoluta futura de
hasta treinta días desde ejecución. Aceptar/rechazar usan `reviewAt="0"`.
Hasta ocho referencias, sin duplicados, con payload completo de acciones 0–17.
[Esquema normativo](../../../docs/03-contratos.md#esquema-de-justificación-v1).
Sin datos personales, documentos sensibles, datos de menores o sus hashes.

`npm run responses:test` genera consultas, votos y respuestas en Anvil propio
efímero; `npm run web:test` además verifica el dashboard. Las copias bajo
`published/<hash-despliegue>/<captura>/` se crean de forma exclusiva: si una ruta
existe con bytes distintos, falla. `demo-index.json` solo descubre copias;
no autentica una respuesta. Los runners restauran los índices anteriores.

`npm run demo:content` carga una allowlist de copias públicas al arrancar y las
sirve por HTTPS local con certificado temporal. Reiniciarlo después de generar
copias; no hay backend de publicación. URI y keccak256 se conservan en el informe.
Una copia, opinión individual o commit no acredita umbral: solo la ejecución de
acción 18 crea el registro. Hash no prueba disponibilidad, verdad, identidad,
entrega, pagos fiat ni cumplimiento legal.

Para una demostración manual, generar `demo:local`/`demo:proposals` en Anvil nuevo,
abrir la consulta por umbral y esperar su cierre. Preparar/publicar el JSON,
cargarlo en «Proponer respuesta institucional», y aprobar desde dos consejeros
en «Socios y consejo». Cualquier wallet ejecuta sin poder cambiar parámetros.
Los avances de reloj de la demo automatizada se limitan al Anvil de sus runners.

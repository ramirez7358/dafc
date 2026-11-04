# Prompt 24 — Publicación IPFS verificable

Prompt histórico. El proyecto usa ahora el [transporte de Pinata](../docs/11-propuestas-vinculantes.md#publicación-vigente-con-pinata).

Lee AGENTS.md, la documentación obligatoria y
[la especificación](../docs/11-propuestas-vinculantes.md). Parte del cierre
verificado del 23. Presenta primero el plan de archivos concretos.

Implementa los helpers de bytes, SHA-256 y CIDv1 raw, y el camino local de
publicación y lectura. Comprueba con un fixture que el proveedor almacena un
bloque raw con la raíz esperada. Usa un nodo IPFS local si el proveedor
configurado no admite ese contrato de publicación. Reutiliza el control de
credenciales, límites y firma del servidor cuando sea compatible. Verifica
contra Anvil la revisión aprobada, el firmante, la instancia, la ventana y
el digest antes de publicar. Conserva los flujos Markdown de consultas.

Prueba igualdad byte a byte, codec incorrecto, manipulación, tamaño,
autorización, replay, indisponibilidad y reintentos. Registra la configuración,
el comando de reproducción y el resultado de recuperar un bloque real.
Ejecuta las verificaciones web existentes aplicables. Cierra esta fase con
helpers y transporte listos para integrar.

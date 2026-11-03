Actuá como arquitecto de DAFC. Leé AGENTS.md, README.md, todos los documentos de docs/ y prompts/README.md. No escribas código ni instales herramientas.

La estructura organizativa de ADR-005 ya está aprobada: presidente, secretario y vocal forman el consejo inicial de dos de tres; el tesorero inicial es un socio distinto. No reabras ese acuerdo ni lo confundas con una aprobación de todas las propuestas técnicas anteriores.

Prepará una tabla de decisiones pendientes con alternativas, recomendación concreta, impacto y fase que depende de cada una:
1. Aprobaciones on-chain o firmas; acciones estructurales permitidas; identificadores, vencimiento, ejecución única y tratamiento de operaciones pendientes al cambiar consejo o umbral.
2. Bootstrap sin privilegios residuales; baja de consejeros y restricciones para conservar operabilidad.
3. Conflictos de interés al delegar a consejeros o ampliar presupuestos compartidos; compatibilidad futura de tesorero y consejo.
4. Baja/reingreso de socios y vigencia de permisos antiguos.
5. Decimales del mock, ecuaciones de saldo libre/reservado, transferencias directas, liberación/reasignación y período de presupuesto. Reconciliá la mención pendiente de límites por período en arquitectura con el límite por operación ya documentado para el MVP; no agregues cupos periódicos automáticamente.
6. Custodia de campañas, autoridad para crearlas, beneficiario/ejecutor, meta, sobreaportes, éxito temprano o al cierre, instante de vencimiento y reembolso.
7. Pausa y reanudación: quién autoriza, qué operaciones afecta y qué sucede con reembolsos. Sin retiro unilateral.
8. Identidad autorizada fuera de cadena y visualización de cargos sin datos personales on-chain; qué queda explícitamente fuera del MVP.

Separá las decisiones necesarias antes de cada fase de las que pueden diferirse. Las recomendaciones de conversaciones anteriores siguen siendo propuestas salvo aprobación explícita. Presentá también el plan de archivos y fases pequeñas conforme a prompts/README.md y comandos previstos para la fase 0, verificando herramientas disponibles sin instalar ni modificar el entorno.

Pedí aprobación de las decisiones necesarias y del plan antes de implementar. Después de recibir respuesta, registrá únicamente lo aprobado en docs/06-decisiones.md y sincronizá los documentos afectados; dejá lo restante como pendiente. No inicies implementación en este paso: el siguiente es prompts/03-fase-0-base.md.

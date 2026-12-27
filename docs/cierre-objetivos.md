# Cierre de los 21 objetivos restantes — 27/12/2026

## Base de control
Recuento de trabajo provisional: 122/143 (85,31%). Histórico comunicado: 110 objetivos verificados localmente, 4 parciales autónomos, 29 bloqueados; después 112, y 114 con cierre de 1.1 y 1.7. Los ocho cierres posteriores son 9.10, 6.6, 6.7, 2.11, 3.8, 5.10, 13.9 y 15.8, con el alcance documental/de decisión ya registrado. Se recuperaron los identificadores de los 29 bloqueos originales, no el archivo local ESTADO_OBJETIVOS.md actualizado de 143 filas.

Por tanto, se identifican 19 bloqueos por ID y quedan dos posiciones autónomas por reconciliar entre 10.7, 11.8, 15.1 y 15.4. No inventar cuáles fueron los dos cierres anteriores ni sumarlos de nuevo. No equiparar 122 objetivos con aplicación publicada o validada íntegramente en producción.

## Orden por dependencias y trabajo agrupado

| Grupo | IDs | Criterio y única intervención agrupada |
|---|---|---|
| A. GitHub | 2.7 | Verificar escaneo de secretos y protección ante publicación de secretos, exigir el check de regresiones sin retirar otras reglas. Captura de configuración sin secretos. |
| B. Enable Banking y secretos | 1.4, 2.8 | Confirmar separación de aplicaciones/credenciales, inventario de nombres y permisos, procedimiento de rotación y caducidad; sin mostrar claves ni realizar una nueva renovación. |
| C. Supabase | 4.9, 5.7, 5.8, 5.9 | Una auditoría de solo lectura y revisión de Edge Functions/cron, SMTP y autenticación. Aislamiento real y recuperación únicamente con usuarios sintéticos en entorno separado; conservar método alternativo de acceso. |
| D. Dispositivo | 15.7 | Instalar/probar PWA en dispositivo del titular, sin conexión, cerrar/reabrir, reconectar, verificar actualización y ausencia de información privada almacenada. |
| E. Privacidad y operación | 16.6, 16.5, 16.8 | Aprobar textos tras revisión pendiente y modelo de uso/costes/soporte, sin prometer lanzamiento o contratar servicios. |
| F. Multibanco | 6.8, 6.9, 6.10, 6.11 | Tras A–C y condiciones documentadas, autorizar prueba de solo lectura; consentimiento del titular; reconciliación; decisión de activación. No presuponer soporte de cartera de valores. |
| G. Viabilidad comercial | 16.4, 16.7 | Evaluar marco jurídico, licencias, contratos y autorización comercial de proveedores con evidencia competente. No certificar cumplimiento por mera lectura de documentos. |
| H. Publicación y lanzamiento | 16.9, 16.10 | Autorizaciones específicas separadas, únicamente tras cerrar dependencias; PR #7, check obligatorio, Pages y verificación; reversión por PR si procede. |
| I. Conciliación de checklist | 2 de 10.7, 11.8, 15.1, 15.4 | Obtener ESTADO_OBJETIVOS.md vigente, cotejar IDs y pruebas existentes; solo ejecutar criterios faltantes. |

Total: 19 IDs bloqueados identificados + 2 pendientes de identificación. Las cifras de cada grupo son máximos de objetivos abordables, no cierres garantizados.

## Primera intervención
Abrir SQL Editor del proyecto autorizado y ejecutar el contenido de [auditoria-supabase-solo-lectura.sql](./auditoria-supabase-solo-lectura.sql). Es una transacción READ ONLY; devuelve metadatos de nueve tablas, políticas, permisos y funciones. No contiene ni lee valores de secretos o movimientos. No ejecutar llamadas bancarias. El propietario revisa el resultado antes de compartirlo. El script no ha sido ejecutado contra PostgreSQL ni producción; si falla, conservar el error saneado, no ejecutar alternativas de escritura.

Esta evidencia permite determinar qué comprobar a continuación en vez de repetir auditorías de frontend. No acredita por sí sola el aislamiento de filas, ni la ejecución de Edge Functions, ni el límite compartido.

## Operación
- No modificar producción, RLS, claves, permisos de proveedores ni límites de sincronización sin autorización específica.
- No usar datos de terceros ni vincular cuentas sin consentimiento. AIS Restricted exclusivamente; sin pagos, transferencias, retiradas ni operaciones de inversión.
- No subir CHECKLIST.md local, extractos, tokens o capturas sensibles al repositorio público.
- Reutilizar la ejecución verde de CI del candidato ya revisado, comprobar el SHA final antes de publicar y no fusionar PR parciales por separado.
- Cerrar por ID solo tras satisfacer su criterio y registrar alcance, fecha, fuente y limitaciones.

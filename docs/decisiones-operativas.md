# Decisiones operativas para cerrar objetivos pendientes

Revisión: 27/12/2026. Aplicación personal de consulta bancaria, acceso por invitación. Las cinco decisiones indicadas al final fueron aprobadas por el titular el 27/12/2026. No constituyen una autorización de publicación ni de tratamiento de terceros. No modifica sistemas activos.

## 2.11 — Incidentes y recuperación
- Ante acceso indebido, posible exposición de credenciales, datos cruzados entre titulares o discrepancia bancaria grave: detener la operación afectada; no repetir llamadas ni intentar corregir saldos mediante transacciones bancarias.
- Aislar el acceso: revocar sesiones/autorizaciones afectadas y rotar únicamente los secretos comprometidos desde el proveedor, mediante el administrador autorizado. No registrar contraseñas, tokens ni extractos en tickets públicos.
- Registrar en privado fecha, alcance, versiones, síntomas y evidencias saneadas. Si hay terceros afectados, evaluar obligaciones y comunicaciones con asesoramiento competente.
- Antes de recuperar, conservar copia autorizada y revisar cambios. Para una regresión de frontend, utilizar PR de reversión sobre main, sin force-push ni desactivar reglas.
- Para restaurar datos, probar primero una copia aislada; verificar RLS, dos identidades sintéticas, integridad de saldos, duplicados y conciliación. No sobrescribir producción sin aprobación específica.
- Reanudar solo después de confirmar causa, mitigación y verificaciones. El titular decide la reactivación y la comunicación externa.

## 3.8 — Conservación y eliminación
Propuesta de política, no afirmación sobre la configuración actual del proveedor:
- Mantener movimientos y saldos mientras sean necesarios para la finalidad personal y exista una cuenta activa.
- Tras baja solicitada, deshabilitar acceso y sincronización; borrar datos de la cuenta en un máximo objetivo de 30 días, salvo obligaciones de conservación aplicables. No borrar hasta comprobar titularidad, alcance, dependencias y autorización.
- Objetivo para copias de seguridad: caducidad máxima de 90 días cuando el plan y proveedor permitan configurarlo. Hasta verificar esa capacidad, no prometer eliminación inmediata de todas las copias.
- Registros operativos saneados: objetivo de 30 días; no registrar contenidos financieros, tokens o secretos.
- Eliminar o revocar de forma separada exportaciones privadas autorizadas, sesiones y vínculos externos; nunca borrar hojas o copias ajenas. Informar al titular de excepciones y conservar evidencia mínima no sensible de la solicitud.
- Verificar las capacidades reales, términos del proveedor y requisitos legales antes de publicar esta política o ejecutar un borrado.

## 5.10 — Administración e invitaciones
- Solo el administrador puede emitir, revocar o gestionar invitaciones y usuarios. No hay autorregistro público ni autoasignación de rol.
- Invitaciones de un solo uso, caducidad, validación de destinatario y comprobación del rol del emisor en servidor. No guardar tokens en claro.
- Cada usuario ve únicamente sus datos; revocación de acceso y cierre de sesión independiente. La revocación de acceso no equivale automáticamente al borrado de datos.
- Un usuario normal no puede consultar registros, hojas, sesiones o identificadores de otro usuario. Un administrador no recibe acceso general a datos financieros por el mero rol de administración.
- Verificar mediante cuentas ficticias y políticas RLS; la aprobación de esta regla no acredita todavía su implementación real.

## 13.9 — Objetivos y previsiones
- Escenarios editables (prudente, base y favorable), con fecha de referencia, supuestos visibles y cálculos separados de los movimientos reales.
- Los traspasos propios no son renta ni gasto habitual. Inversión y ahorro quedan separados del consumo; MYBOX no se cuenta dos veces.
- Las previsiones no presentan rendimientos futuros como garantizados. No crear movimientos reales ni ejecutar pagos, transferencias o inversiones. Las alertas son informativas y no autorizan acciones.
- Identificar ingresos previstos, gastos periódicos y datos ausentes; no inventar cantidades cuando no exista una base suficiente.

## 15.8 — Capacidad inicial
- Alcance propuesto: uso personal de un titular activo, ampliación gradual mediante invitaciones y pruebas aisladas. Sin comprometer capacidad comercial ni contratar infraestructura.
- No aumentar llamadas bancarias para medir carga. Probar concurrencia, paginación y límites mediante datos ficticios.
- Política definitiva confirmada expresamente por el titular el 27/12/2026: opción A, máximo 4 sincronizaciones totales en cualquier ventana móvil de 24 horas, mínimo 30 minutos entre reservas, cupo compartido entre manuales y automáticas. Sustituye la opción B anterior. No ampliar permisos AIS.
- No anunciar un número máximo de usuarios soportados hasta medir y verificar límites del proveedor, base de datos, autenticación, costes y sincronización.
- No activar nuevos usuarios o bancos sin verificar aislamiento y condiciones.

## 4.9 — Discrepancia del límite
El informe real aportado el 27/12 confirma dos sobrecargas: sin parámetros, 4 reservas compartidas por 24 horas y 30 minutos; con origen, 4 automáticas por día UTC, una por bloque de seis horas, y hasta 2 manuales por 24 horas. Ambas usan el mismo bloqueo transaccional, pero no la misma regla. El cron bancario está activo cada seis horas y registra 28 ejecuciones SQL satisfactorias y 0 fallos en siete días. Falta identificar la sobrecarga usada por las Edge Functions y comprobar resultado HTTP/importación. El titular confirmó posteriormente la opción A. La sobrecarga con origen no implementa esa política: debe unificarse antes de cerrar 4.9. Cualquier corrección futura debe mantener una reserva atómica coherente, reloj del servidor tras el bloqueo, validación de origen y permisos mínimos; probar en entorno aislado. Preparar migración de ambas sobrecargas, probar con datos ficticios y revisar llamadas de Edge Functions antes de solicitar autorización de aplicación en producción.

## Aceptación y seguimiento
El 27/12/2026 el titular respondió afirmativamente a la solicitud de aprobación conjunta de las decisiones 2.11, 3.8, 5.10, 13.9 y 15.8. Se registra la aceptación de los cinco criterios de decisión, no la implementación o validación técnica de cada política. La aprobación es exclusivamente de estas políticas, no autoriza cambios remotos, altas, borrados, pagos, contratos, publicación ni certificación legal. Mantener por separado los objetivos de implementación efectiva, seguridad real, capacidad comprobada y cumplimiento comercial. Recuento provisional de trabajo: 117 + 5 = 122/143 (85,31 %); 21 restantes. La conciliación con el registro maestro actualizado por ID sigue pendiente. En particular, 4.9 conserva su bloqueo de comprobación remota y no se suma en este cierre.

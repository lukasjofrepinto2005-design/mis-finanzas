# Puerta de revisión y publicación

Alcance: PR #7, integración de PR #3–#6. No fusionar los PR parciales por separado.
No usar credenciales reales, datos personales ni secretos en el repositorio público, logs o fixtures.

## 1. Pruebas automáticas (sin acceso bancario)
- [ ] En el PR, comprobar la ejecución de **Regresiones Mis Finanzas / Pruebas sin datos reales** y CodeQL si está habilitado.
- [ ] Verificar que la ejecución corresponde al SHA revisado; no aceptar ejecuciones verdes de otro commit.
- [ ] Confirmar 22 comprobaciones PWA y 14 comprobaciones integradas con Node y URL nativa. Alternativa local: `node tests/pwa-regression.cjs` y `node tests/integration-regression.cjs`.
- [ ] Verificar que ningún workflow publica la rama de integración ni requiere secretos de producción.
- [ ] Revisar el diff final: únicamente lectura bancaria, ninguna ruta de pagos ni cambio de permisos, RLS o cron.
- [ ] El propietario debe configurar el check de regresiones como obligatorio en la regla de main una vez que exista una ejecución satisfactoria. Un check verde por sí solo no impide fusionar si la regla no lo exige.

## 2. Navegador en entorno aislado
- [ ] Servir una copia de revisión en entorno separado con backend de pruebas o API simulada; nunca compartir una sesión de producción con otro entorno.
- [ ] Probar login, logout, error de login, relogin mismo usuario y cambio de usuario con solicitudes pendientes.
- [ ] Verificar saldos, buscador, filtros, selección Principal/Ahorros, MYBOX, últimos cinco/todos, estadísticas y tabla integrada.
- [ ] Simular error RPC, segunda página fallida, duplicados y cuenta desconocida: no presentar datos parciales o saldos antiguos como actuales; recuperar con lectura correcta.
- [ ] Instalar PWA en Windows/móvil; cerrar, desconectar y reabrir. Comprobar fallback sin datos y Cache Storage; revisar también caché HTTP y almacenamiento local.
- [ ] Verificar el ciclo de actualización PWA y que no se pierda una sesión por activación forzada.
- [ ] Probar registro, login, listado, cambio de nombre y revocación de passkey exclusivamente con cuentas de prueba; conservar un método alternativo y probar recuperación con correo de prueba.

## 3. Backend y sincronización (pruebas autorizadas)
- [ ] Confirmar forma real de obtener_cuentas_panel: ID de conexión, dos cuentas, prefijo de movimientos y semántica CLBD en EUR.
- [ ] Verificar aislamiento RLS con dos usuarios de prueba y acceso cruzado denegado en cada recurso de su alcance; no usar cuentas de terceros.
- [ ] Comprobar paginación con inserciones concurrentes. Duplicados detectados no certifican ausencia de filas omitidas; una instantánea consistente requiere validación del backend.
- [ ] Verificar cron, actualización manual y límites vigentes (4/día y 1/30 min) sin gastar llamadas innecesarias. No invocar PIS ni endpoints de pago.
- [ ] Renovar autorización AIS únicamente con consentimiento del titular. Verificar expiración y mensajes de error.
- [ ] Conciliar saldos y movimientos con Imagin y hoja Google Sheets autorizada; comprobar traspasos, nóminas futuras, devolución y MYBOX. Registrar diferencias y fecha de corte, sin copiar datos privados aquí.

## 4. Publicación controlada
- [ ] Revisar pruebas y bloqueos pendientes; no marcar objetivos de la lista maestra como completos sin evidencia por ID.
- [ ] Registrar SHA anterior de main y nuevo SHA candidato. Confirmar check obligatorio y estado de aprobación de entorno Pages.
- [ ] Tras aprobación, fusionar únicamente el PR de integración mediante squash conforme al ruleset. Verificar Pages y realizar comprobaciones de humo.
- [ ] Si aparece una regresión crítica, detener el despliegue o preparar un PR de reversión del commit de integración; no forzar push ni desactivar reglas.
- [ ] Cerrar los PR parciales como sustituidos únicamente cuando la integración haya sido aprobada y comprobada.

## Evidencia
Para cada comprobación registrar fecha, SHA, entorno, resultado, enlace a ejecución (si existe), limitaciones y objetivo correspondiente. Las pruebas simuladas no equivalen a validación bancaria real.

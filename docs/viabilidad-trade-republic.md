# Decisión de viabilidad multibanco — Trade Republic

Fecha de revisión documental: 27/12/2026. Alcance: aplicación personal de solo lectura. No se ha autenticado una cuenta, utilizado la API bancaria, contratado servicios ni cambiado permisos.

## 6.6 — Cobertura y compatibilidad
- Enable Banking anunció la incorporación de Trade Republic en su registro de cambios de julio de 2026 (publicado el 12/08/2026).
- Su documentación técnica identifica España entre los mercados de Trade Republic y advierte que los movimientos PSD2 tienen información limitada a importe, moneda y fecha de contabilización.
- El catálogo independiente de Fintable identifica un conector de Enable Banking para Trade Republic en España, con saldos y movimientos.
- Resultado: cobertura documentada para investigar la cuenta de efectivo. No acredita la disponibilidad para una cuenta o aplicación concreta; no presupone posiciones de bolsa, valor de cartera, ISIN, dividendos ni descripciones.
- La validación efectiva de la cuenta y su conciliación quedan en 6.8–6.11. No activar conexión sin consentimiento.

Fuentes:
- https://enablebanking.com/blog/2026/12/08/enable-banking-changelog-july-2026
- https://enablebanking.com/docs/markets/de/
- https://fintable.io/es-ES/coverage/banks/Spain/31445323_trade-republic-business-and-personal

## 6.7 — Condiciones y costes
- El proveedor permite el entorno sandbox y uso personal no comercial de cuentas propias vinculadas a una aplicación restringida sin tarifa de API bajo sus condiciones publicadas.
- El número de cuentas vinculadas puede estar limitado. No se conoce el cupo efectivo de la aplicación concreta ni se ha probado la vinculación de una tercera cuenta.
- Para uso comercial o cuentas de terceros se necesita un acuerdo distinto y verificación empresarial. El precio comercial es por volumen y requiere presupuesto; no se ha contratado ni se presupone gratuidad.
- Se mantiene AIS exclusivamente. No se habilita PIS, órdenes de inversión, transferencias o retiradas. No se modifica la sincronización de Imagin.

Fuentes:
- https://enablebanking.com/terms/
- https://enablebanking.com/docs/api/linked-accounts/
- https://enablebanking.com/docs/faq
- https://enablebanking.com/accounts-api/

## Dependencias de aceptación (6.8–6.11)
1. Entorno separado de lectura, aprobación específica del titular y verificación del cupo y cobertura efectiva de su cuenta.
2. Consentimiento personal en el proveedor. Sin intercambiar credenciales con la aplicación.
3. Identidad de cuenta estable y segregada de Imagin. Probar importes repetidos en la misma fecha: no usar importe/fecha como único ID ni inventar identificadores bancarios; si la identidad no es estable, bloquear la importación automática hasta reconciliar.
4. Si faltan conceptos, usar estado sin clasificar y permitir revisión manual. No inferir posiciones ni rentabilidades a partir del saldo de efectivo.
5. Cotejar contra extracto del mismo periodo; no mezclar con Imagin ni duplicar transferencias entre entidades.
6. Activación exclusivamente tras comprobar seguridad, exactitud y consentimiento.

Resultado de seguimiento: 6.6 cobertura documental y 6.7 régimen de costes personales documentados. No equivalen a activación operativa; los objetivos comerciales permanecen abiertos. Recuento de trabajo anterior 115/143; 117/143 si se aplica el criterio documental de la checklist provisional a ambos objetivos. Pendiente reconciliar el archivo maestro por ID.

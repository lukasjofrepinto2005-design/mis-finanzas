# Modelo económico y soporte — propuesta para aprobación (16.5 y 16.8)
Fecha: 27/12/2026. No constituye autorización de contratar, cobrar, abrir registros, activar bancos ni publicar. Se mantiene la app personal AIS de solo lectura y un único titular activo.

## 16.5 — Modelo de negocio y costes
- Etapa actual: uso personal sin ingresos comerciales, sin contratar nuevas cuotas; mantener servicios existentes dentro de sus condiciones. La existencia de invitaciones no autoriza consultar cuentas de terceros.
- Público futuro: particulares que necesitan un panel financiero consolidado, con cuentas y datos separados. Modelo candidato: suscripción mensual, sin comisión por transacción, sin vender datos personales ni publicitar rentabilidades garantizadas. Precio al público por determinar tras obtener presupuestos y medir coste por usuario.
- Supabase anuncia Free y Pro desde 25 USD/mes antes de extras. No es una factura actual ni un presupuesto cerrado. Verificar plan, consumo, almacenamiento, respaldos, autenticación, correo y límites reales antes de escalar.
- Enable Banking permite consulta restringida de cuentas propias vinculadas bajo sus condiciones; uso comercial y acceso a cuentas ajenas requieren acuerdo independiente. Solicitar oferta de precios, cupos y licencias antes de calcular margen o admitir usuarios externos. No extrapolar precio personal gratuito a comercial.
- GitHub Pages no es alojamiento gratuito autorizado para operar un SaaS comercial. Antes de esa etapa, seleccionar otro alojamiento con condiciones compatibles, comparar seguridad, ubicación y coste, y migrar en un despliegue autorizado. No migrar ahora.
- Presupuesto incremental autorizado propuesto en etapa personal: 0 EUR/mes en nuevas contrataciones sin aprobación expresa. El coste comercial permanece sin cuantificar hasta disponer de cotizaciones (API, alojamiento, correo, base de datos, seguridad, soporte y obligaciones legales).
- Modelo de cálculo futuro: margen mensual = ingresos netos sin impuestos indirectos − costes variables por usuario/cuenta − costes fijos − provisión para incidencias y soporte. Punto de equilibrio = costes fijos / (precio neto por usuario − coste variable por usuario), solo si la diferencia es positiva. No inventar precio, demanda ni capacidad.

## 16.8 — Soporte y gestión de incidencias
- Titular responsable del producto y de aprobar medidas; canal privado de soporte mediante correo designado por el titular. GitHub Issues únicamente para errores públicos reproducibles con datos sintéticos.
- P0 (acceso cruzado, exposición de secretos o datos): suspender función afectada inmediatamente al detectar, no repetir consultas, aplicar protocolo 2.11, comunicar al titular y evaluar obligaciones legales. No garantizar monitorización permanente.
- P1 (fallo de acceso, sincronización o discrepancia grave): objetivo interno de primera revisión dentro de un día laborable desde recepción. No provocar consultas repetitivas ni ampliar permisos; conservar último estado verificable y marcar datos desactualizados.
- P2 (error visual o solicitud no urgente): objetivo interno de revisión dentro de tres días laborables. Agrupar cambios por dependencia y revisar regresiones.
- Registro privado mínimo: identificador, fecha de detección, severidad, entorno, versión, impacto, responsable, evidencia saneada, estado, acción y comprobación de recuperación. No pedir contraseñas, códigos MFA, tokens o extractos completos.
- Cerrar incidencias solo con causa o mitigación documentada y evidencia de corrección. Reapertura si reaparece. Respetar política de retención 3.8 y escalado al proveedor mediante canal autorizado.
- Estos tiempos son objetivos de primera revisión, no SLA de resolución ni compromiso de atención 24/7. Antes de una fase comercial se deben comprobar personal, disponibilidad y obligaciones aplicables.

## Fuentes públicas consultadas
- https://supabase.com/pricing
- https://enablebanking.com/terms/
- https://enablebanking.com/docs/faq/
- https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features

## Aceptación
Pendiente de aprobación conjunta de 16.5 (estrategia económica y límites de gasto) y 16.8 (canal, responsable, prioridades y objetivos de respuesta). No equivale a aprobación de lanzamiento comercial ni a la validación jurídica o contractual de 16.4 y 16.7. No se asigna un nuevo cierre hasta recibir aceptación y comprobar los IDs en la lista maestra.

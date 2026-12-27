# Evidencia de rendimiento (15.1) — 27/12/2026

Pruebas del candidato 85783b97eceecb0340ebf526bb91ef94991c1645.
GitHub Actions: https://github.com/lukasjofrepinto2005-design/mis-finanzas/actions/runs/52133104610 (success).
El código del frontend se ejecuta en Chromium real, reloj real, dimensiones comprobadas mediante CDP, datos sintéticos, sin acceso de aplicación a la red externa. 1000 movimientos, 500 por cuenta; se comprueban cambios de cuenta, expansión completa de movimientos y búsqueda. No utiliza un dispositivo móvil físico, conexiones reales ni la latencia del proveedor.

| Métrica | 390×844 | 1366×768 | Criterio propuesto |
|---|---:|---:|---|
| Carga inicial local | 99,6 ms | 17,8 ms | < 2000 ms |
| Login simulado hasta panel | 88,8 ms | 41 ms | Informativo |
| Máximo de 6 cambios de cuenta | 49 ms | 32,5 ms | < 200 ms |
| Máximo de 6 filtros | 132,4 ms | 119,7 ms | < 200 ms |
| Expandir 500 movimientos | 48,3 ms | 49 ms | Informativo |
| CLS | 0 | 0 | ≤ 0,1 |
| Errores JS | 0 | 0 | 0 |
| Peticiones externas de la página observadas | 0 | 0 | 0 |

La primera medición (run 52132741710) registró CLS 0,7065 y 1,3684 usando eventos programáticos sin entrada de usuario confiable. Se corrigió la metodología, no el umbral ni el filtrado de entradas, mediante eventos de ratón y teclado CDP. La nueva medición mantiene la observación de desplazamientos inesperados y espera después de la ventana de exclusión por entrada. Ambos tamaños cumplen todos los umbrales propuestos. No se afirma un valor CLS de campo o rendimiento de producción.

Resultado técnico: criterios locales propuestos satisfechos para este recorrido y volumen. Pendientes: aceptación definitiva de umbrales y conciliación con ESTADO_OBJETIVOS.md actualizado para determinar si 15.1 ya estaba incluido en 122/143. No incrementar dos veces. Las pruebas previas mantienen 211 comprobaciones de interfaz, PWA e integración y 14 grupos PostgreSQL satisfactorios. El objetivo no requiere nuevas pruebas repetidas de este mismo alcance.

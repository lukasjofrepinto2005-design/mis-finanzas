"use strict";
// Solo se intercepta la navegación normal al documento inicial.
// No se usa Cache Storage ni se interceptan APIs, recursos externos, POST,
// parámetros de autorización o rutas distintas del inicio.
const scope = new URL(self.registration.scope);
const offline = '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mis Finanzas sin conexión</title><body style="background:#0b1220;color:#eef4ff;font:18px Arial,sans-serif;padding:24px"><h1>Sin conexión</h1><p>Conéctate a Internet y vuelve a abrir Mis Finanzas. Por seguridad, los datos financieros no están disponibles sin conexión.</p><p><a style="color:#94c5ff" href="./">Volver a intentar</a></p></body></html>';
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin || url.search ||
      (url.pathname !== scope.pathname && url.pathname !== scope.pathname + "index.html")) return;
  event.respondWith(fetch(request, {cache: "no-store"}).catch(() =>
    new Response(offline, {status: 503, headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store"
    }})
  ));
});
// Las nuevas versiones siguen el ciclo de actualización normal del navegador;
// no se fuerza la activación sobre sesiones abiertas.

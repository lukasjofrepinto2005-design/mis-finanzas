"use strict";
if ("serviceWorker" in navigator && window.isSecureContext) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js", {scope: "./", updateViaCache: "none"})
      .catch(() => console.warn("No se pudo registrar la aplicación instalable."));
  }, {once: true});
}

// Service worker mínimo: permite instalar o painel como app. Não guarda nada em cache
// (o painel mostra dados privados e sempre vai à rede).
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});

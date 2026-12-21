// Service worker mínimo: só instalabilidade. Sem cache — rede sempre,
// nada de dados do Firebase guardados, login intacto.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});

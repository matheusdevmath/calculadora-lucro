const CACHE_NAME = "calc-lucro-pwa-v1";
const ASSETS_ESTATICOS = [
    "/static/css/base.css",
    "/static/css/dashboard.css",
    "/static/css/produtos.css",
    "/static/css/vendas.css",
    "/static/css/periodos.css",
    "/static/css/relatorios.css",
    "/static/css/usuarios.css",
    "/static/css/configuracoes.css",
    "/static/css/auditoria.css",
    "/static/js/chart.umd.min.js",
    "/static/js/core.js",
    "/static/js/dashboard.js",
    "/static/js/produtos.js",
    "/static/js/vendas.js",
    "/static/js/periodos.js",
    "/static/js/relatorios.js",
    "/static/js/usuarios.js",
    "/static/js/configuracoes.js",
    "/static/js/auditoria.js",
    "/static/assets/icon-192.png",
    "/static/assets/icon-512.png"
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_ESTATICOS))
    );
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
        )
    );
    self.clients.claim();
});

self.addEventListener("fetch", (event) => {
    const url = new URL(event.request.url);

    if (url.pathname.startsWith("/api/") || url.pathname === "/login" || event.request.method !== "GET") {
        return;
    }

    if (url.pathname.startsWith("/static/")) {
        event.respondWith(
            caches.match(event.request).then((cached) => {
                const fetchNetwork = fetch(event.request).then((resp) => {
                    if (resp && resp.status === 200) {
                        const clone = resp.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
                    }
                    return resp;
                }).catch(() => cached);
                return cached || fetchNetwork;
            })
        );
    }
});

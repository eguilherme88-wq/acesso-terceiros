/* Service worker da Portaria – Controle de Terceiros.
   Feito para conviver com outros apps publicados no mesmo site (ex.: o Sistema SST):
   - nome de arquivo próprio (portaria-sw.js) e escopo só desta pasta;
   - caches sempre com o prefixo "portaria-terceiros-"; ao atualizar, apaga
     apenas os caches antigos da própria Portaria, nunca os de outros apps;
   - não intercepta nada fora desta pasta (Firebase, Sistema SST, CDNs, fontes). */
const PREFIXO = "portaria-terceiros-";
const VERSAO = "v1";            // aumente ao publicar uma nova versão dos arquivos
const CACHE = PREFIXO + VERSAO;
const BASICO = [
  "./",
  "./index.html",
  "./portaria.webmanifest",
  "./icons/portaria-192.png",
  "./icons/portaria-512.png",
  "./icons/portaria-maskable-512.png",
  "./icons/portaria-96.png"
];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(BASICO.map(u => c.add(new Request(u, { cache: "reload" })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const nomes = await caches.keys();
    await Promise.all(nomes.filter(n => n.startsWith(PREFIXO) && n !== CACHE).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

const daPortaria = url => url.href.startsWith(self.registration.scope);

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (!daPortaria(url)) return;            // outros apps, Firebase e CDNs seguem direto pela rede

  // Telas: rede primeiro (sempre a versão mais nova); sem internet, a última salva.
  if (req.mode === "navigate") {
    e.respondWith((async () => {
      try {
        const r = await fetch(req);
        if (r.ok) { const c = await caches.open(CACHE); c.put("./index.html", r.clone()); }
        return r;
      } catch {
        const c = await caches.open(CACHE);
        return (await c.match(req, { ignoreSearch: true })) || (await c.match("./index.html")) || (await c.match("./")) || Response.error();
      }
    })());
    return;
  }

  // Ícones e manifesto: usa o salvo e atualiza em segundo plano.
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const salvo = await c.match(req);
    const rede = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => null);
    return salvo || (await rede) || Response.error();
  })());
});

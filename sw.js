/* Mythbeast Realm: görsel, ses ve font dosyalarını telefonda saklar.
   İlk açılışta bir kez indirilir, sonraki açılışlarda internetten değil telefondan gelir.
   Sayfanın kendisi (index.html) saklanmaz, böylece oyun güncellemeleri hemen gelir.
   Bir dosyanın içeriği değişince sayfadaki sürüm (sw.js?v=...) artırılır, eski depo silinir. */
const V = new URL(location.href).searchParams.get('v') || '1';
const CACHE = 'mr-assets-' + V;
let CP = null;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('mr-assets-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || r.headers.has('range')) return;
  const u = new URL(r.url);
  if (u.origin !== location.origin || !/\/(img|snd|font)\//.test(u.pathname)) return;
  e.respondWith((async () => {
    const c = await (CP || (CP = caches.open(CACHE))), key = u.origin + u.pathname;   // depo bir kez açılır, her resimde tekrar açılmaz
    // Adresle doğrudan arama (hızlı). Eskiden 'ignoreSearch' ile aranıyordu: o arama depodaki BÜTÜN dosyaları tek tek tarar;
    // depo büyüdükçe (yüzlerce/binlerce resim) her resim saniyelerce gecikiyordu, özellikle Android'de.
    const hit = await c.match(key, { ignoreVary: true });
    if (hit) return hit;
    const res = await fetch(r, { cache: 'no-cache' });   // depoda yoksa sunucudan taze al (tarayıcı önbelleği eskiyse bile)
    if (res.ok && res.type === 'basic') c.put(key, res.clone()).catch(() => {});
    return res;
  })());
});

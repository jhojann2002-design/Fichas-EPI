// Service Worker para Fichas EPI - Capacidad Offline y PWA
const CACHE_NAME = 'fichas-epi-cache-v64';

const STATIC_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './catalogos.json',
  './cie10.json',
  './plantilla_epi_nuevo.xlsx',
  './plantilla_epi_general.xlsx',
  './plantilla_epicrisis.xlsx',
  './plantilla_epicrisis.pdf',
  './formato_epi.pdf',
  './formato_epi_general.pdf',
  './formato_tb.pdf',
  './plantillas_sppat/acta_y_autorizacion.pdf',
  './plantillas_sppat/form_024_consentimiento.pdf',
  './plantillas_sppat/reclamacion_sppat.pdf',
  './plantillas_sppat/form_008_emergencia.pdf',
  './plantillas_sppat/form_012a_imagenologia.pdf',
  './js/main.js',
  './js/constants.js',
  './js/formLogic.js',
  './js/contacts.js',
  './js/storage.js',
  './js/ui.js',
  './js/api.js',
  './js/epiUtils.js',
  './js/epiPdf.js',
  './js/epiPdfGeneral.js',
  './js/epiExcel.js',
  './js/cloud.js',
  './js/medicos.js',
  './js/rxCatalog.js',
  './js/sppat.js',
  './js/epicrisis.js',
  './js/counter.js',
  './navidad/navidad.css',
  './navidad/navidad.js',
  './navidad/elfos.png',
  './navidad/no_me_hohodan.jpg'
];

const EXTERNAL_ASSETS = [
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css',
  'https://cdn.jsdelivr.net/npm/tom-select@2.2.2/dist/css/tom-select.bootstrap5.min.css',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js',
  'https://cdn.jsdelivr.net/npm/sweetalert2@11',
  'https://cdn.jsdelivr.net/npm/tom-select@2.2.2/dist/js/tom-select.complete.min.js',
  'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.all(
        STATIC_ASSETS.map((assetUrl) => cache.add(new Request(assetUrl, { cache: 'reload' })))
      );
      await Promise.allSettled(
        EXTERNAL_ASSETS.map((url) =>
          fetch(url, { mode: 'cors' })
            .then((res) => { if (res.ok) cache.put(url, res); })
            .catch(() => {})
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  // Ignorar llamadas POST y llamadas a APIs de base de datos
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  if (url.origin.includes('script.google.com') || url.origin.includes('firestore.googleapis.com')) {
    return;
  }

  // Archivos locales de la app: Network-First con respaldo offline en caché
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' })
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        })
        .catch(async () => {
          const cached = await caches.match(event.request);
          if (cached) return cached;
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
        })
    );
    return;
  }

  // Librerías CDN externas: Cache-First con actualización en segundo plano
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        fetch(event.request).then((networkResponse) => {
          if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, networkResponse));
          }
        }).catch(() => {/* Modo offline silencioso */});
        return cachedResponse;
      }

      return fetch(event.request).then((networkResponse) => {
        if (!networkResponse || (networkResponse.status !== 200 && networkResponse.type !== 'opaque')) {
          return networkResponse;
        }
        const responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });
        return networkResponse;
      });
    })
  );
});

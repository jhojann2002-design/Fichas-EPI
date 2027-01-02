// Service Worker para Fichas EPI - Capacidad Offline y PWA
const CACHE_NAME = 'fichas-epi-cache-v173';

const APP_SHELL_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './favicon.png',
  './favicon.svg',
  './icon-192.png',
  './icon-512.png',
  './catalogos.json',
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
  './js/driveNube.js',
  './js/medicos.js',
  './js/rxCatalog.js',
  './js/medsEmergencia.js',
  './js/sppat.js',
  './js/derivacion.js',
  './js/derivacionStore.js',
  './js/visionEngine.js',
  './js/derivacionScanner.js',
  './js/derivacionPdf.js',
  './js/derivacionUi.js',
  './js/capturaMovil.js',
  './vendor/qrcode.min.js',
  './js/form008Excel.js',
  './js/epicrisis.js',
  './js/counter.js',
  './navidad/navidad.css',
  './navidad/navidad.js'
];

// Activos pesados: se cachean bajo demanda y en segundo plano sin bloquear la apertura inicial
const HEAVY_ASSETS = [
  './cie10.json',
  './catalogo_imagen_iess.json',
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
  './008.xlsx',
  './vendor/pdf-lib.min.js',
  './navidad/viudas.jpg'
];

const STATIC_ASSETS = [...APP_SHELL_ASSETS, ...HEAVY_ASSETS];

const EXTERNAL_ASSETS = [
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css',
  'https://cdn.jsdelivr.net/npm/tom-select@2.2.2/dist/css/tom-select.bootstrap5.min.css',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js',
  'https://cdn.jsdelivr.net/npm/sweetalert2@11',
  'https://cdn.jsdelivr.net/npm/tom-select@2.2.2/dist/js/tom-select.complete.min.js'
];

function esActivoCacheFirstLocal(pathname) {
  return /\.(?:pdf|xlsx|png|svg|jpg|jpeg|webp)$/i.test(pathname)
    || /\/(?:catalogos|cie10|catalogo_imagen_iess)\.json$/i.test(pathname)
    || /\/vendor\/(?:pdf-lib|qrcode)\.min\.js$/i.test(pathname);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.all(
        APP_SHELL_ASSETS.map((assetUrl) => cache.add(new Request(assetUrl, { cache: 'reload' })))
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
    }).then(() => self.clients.claim()).then(() => {
      // Precargar activos pesados en segundo plano sin bloquear la activación
      caches.open(CACHE_NAME).then((cache) => {
        HEAVY_ASSETS.forEach((assetUrl) => {
          cache.match(assetUrl, { ignoreSearch: true }).then((hit) => {
            if (!hit) fetch(assetUrl).then((res) => { if (res.ok) cache.put(assetUrl, res); }).catch(() => {});
          }).catch(() => {});
        });
      }).catch(() => {});
    })
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Web Share Target (PWA Android): recibir archivo compartido y redirigir a la app
  if (event.request.method === 'POST' && url.origin === self.location.origin && url.pathname.endsWith('/share-target')) {
    event.respondWith((async () => {
      try {
        const formData = await event.request.formData();
        const sharedFile = formData.get('archivo');
        if (sharedFile && typeof sharedFile.arrayBuffer === 'function') {
          const cache = await caches.open('fichas-epi-share-inbox-v1');
          const buf = await sharedFile.arrayBuffer();
          const headers = new Headers({
            'Content-Type': sharedFile.type || 'application/octet-stream',
            'X-Shared-File-Name': encodeURIComponent(sharedFile.name || 'archivo_compartido')
          });
          await cache.put('./shared-file-latest', new Response(buf, { headers }));
        }
      } catch (err) {
        // Continuar hacia la app aunque falle lectura
      }
      return Response.redirect('./index.html?shared=1', 303);
    })());
    return;
  }

  // Ignorar llamadas POST y llamadas a APIs de base de datos
  if (event.request.method !== 'GET') return;

  if (url.origin.includes('script.google.com') || url.origin.includes('firestore.googleapis.com')) {
    return;
  }

  // Archivos locales de la app
  if (url.origin === self.location.origin) {
    // Catálogos, plantillas PDF/XLSX, imágenes y pdf-lib: Cache-First con actualización silenciosa en segundo plano
    if (esActivoCacheFirstLocal(url.pathname)) {
      event.respondWith(
        caches.match(event.request, { ignoreSearch: true }).then((cachedResponse) => {
          const networkPromise = fetch(event.request).then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const clone = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
            }
            return networkResponse;
          }).catch(() => cachedResponse || new Response('', { status: 504, statusText: 'Offline' }));
          return cachedResponse || networkPromise;
        })
      );
      return;
    }

    // HTML / JS / CSS: Stale-While-Revalidate (apertura instantánea desde caché + actualización en segundo plano)
    event.respondWith(
      caches.match(event.request, { ignoreSearch: true }).then((cachedResponse) => {
        const networkPromise = fetch(event.request)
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
            if (cachedResponse) return cachedResponse;
            if (event.request.mode === 'navigate') {
              const idx = await caches.match('./index.html', { ignoreSearch: true });
              if (idx) return idx;
            }
            return new Response('', { status: 504, statusText: 'Offline' });
          });

        return cachedResponse || networkPromise;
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

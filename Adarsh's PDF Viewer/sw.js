/**
 * Service Worker: AM PDF Studio (Zero-Failure Resilient Offline Kernel)
 * Implements Cache Isolation, SWR, Range Request Synthesizer, and Quota Eviction.
 */

const CACHE_NAMES = {
  APP_SHELL: 'pdf-app-shell-v1',
  RENDERED_PAGES: 'pdf-rendered-pages-v1',
  OFFLINE_DOCS: 'pdf-offline-docs-v1'
};

const STATIC_APP_SHELL_ASSETS = [
  './',
  './manifest.json',
  './idb-storage.js',
  './icon-dark-192.png',
  './icon-dark-512.png',
  './icon-light-192.png',
  './icon-light-512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
  'https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css',
  'https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.js',
  'https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/contrib/auto-render.min.js',
  'https://fonts.googleapis.com/css2?family=Caveat:wght@600&family=Cinzel:wght@600&family=Comic+Neue:wght@400;700&family=Fira+Code:wght@500&family=Fredoka:wght@500;600&family=Google+Sans+Flex:opsz,wght@8..144,100..1000&family=Inter:wght@400;500;700&family=Kalam:wght@400;700&family=Montserrat:wght@500;700&family=Outfit:wght@400;600;700&family=Playfair+Display:ital,wght@0,600;1,600&family=Plus+Jakarta+Sans:wght@400;600;700&family=Poppins:wght@400;600&family=Roboto+Flex:wght@400;600;800&family=Space+Grotesk:wght@500;700&family=Syne:wght@600;800&family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAMES.APP_SHELL).then(async (cache) => {
      const cachePromises = STATIC_APP_SHELL_ASSETS.map(async (url) => {
        try {
          const req = new Request(url, { mode: url.startsWith('http') && !url.includes(self.location.hostname) ? 'cors' : 'same-origin' });
          const res = await fetch(req);
          if (res.ok || res.type === 'opaque') {
            return cache.put(req, res);
          }
        } catch (err) {
          console.warn(`[SW Install] Non-fatal caching deferral for asset: ${url}`, err);
        }
      });
      await Promise.all(cachePromises);
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', (event) => {
  const allowedCaches = new Set(Object.values(CACHE_NAMES));
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (!allowedCaches.has(key)) {
            console.log(`[SW Activate] Purging stale cache generation: ${key}`);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

/* =============================================================================
   RANGE REQUEST SYNTHESIZER FOR CHUNKED PDF STREAMING
   ============================================================================= */

async function handleRangeRequest(request, cachedResponse) {
  const rangeHeader = request.headers.get('range');
  if (!rangeHeader) return cachedResponse;

  const arrayBuffer = await cachedResponse.arrayBuffer();
  const totalLength = arrayBuffer.byteLength;
  const matches = rangeHeader.match(/bytes=(\d+)-(\d*)/);

  if (!matches) {
    return new Response(arrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': cachedResponse.headers.get('Content-Type') || 'application/pdf',
        'Content-Length': totalLength.toString(),
        'Accept-Ranges': 'bytes'
      }
    });
  }

  const start = parseInt(matches[1], 10);
  const end = matches[2] ? parseInt(matches[2], 10) : totalLength - 1;

  if (start >= totalLength || end >= totalLength) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${totalLength}` }
    });
  }

  const slicedBuffer = arrayBuffer.slice(start, end + 1);
  return new Response(slicedBuffer, {
    status: 206,
    headers: {
      'Content-Type': cachedResponse.headers.get('Content-Type') || 'application/pdf',
      'Content-Range': `bytes ${start}-${end}/${totalLength}`,
      'Content-Length': slicedBuffer.byteLength.toString(),
      'Accept-Ranges': 'bytes'
    }
  });
}

/* =============================================================================
   STORAGE QUOTA EVICTION ENGINE
   ============================================================================= */

async function safelyCache(cacheName, request, response) {
  try {
    const cache = await caches.open(cacheName);
    await cache.put(request, response.clone());
  } catch (error) {
    if (error.name === 'QuotaExceededError' || error.code === 22) {
      console.warn('[SW Quota] Disk limit reached. Auto-purging dynamic page cache.');
      await caches.delete(CACHE_NAMES.RENDERED_PAGES);
      try {
        const cache = await caches.open(cacheName);
        await cache.put(request, response);
      } catch (innerErr) {
        console.error('[SW Quota] Secondary cache allocation failed:', innerErr);
      }
    }
  }
}

/* =============================================================================
   INTERCEPTED DISPATCH ROUTING WITH GUARANTEED RESOLUTION
   ============================================================================= */

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Ignore non-GET requests (e.g., Share Target POSTs handled by DOM)
  if (request.method !== 'GET') {
    return;
  }

  // Strategy A: Range Requests for Cached Documents
  if (request.headers.has('range')) {
    event.respondWith(
      (async () => {
        try {
          const cached = await caches.match(request, { ignoreSearch: true });
          if (cached) {
            return await handleRangeRequest(request, cached);
          }
          const networkRes = await fetch(request);
          return networkRes;
        } catch (err) {
          return new Response(null, { status: 504, statusText: 'Range Request Gateway Timeout' });
        }
      })()
    );
    return;
  }

  // Strategy B: Navigation Requests (HTML Shell)
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(request);
          if (networkResponse.ok) {
            safelyCache(CACHE_NAMES.APP_SHELL, request, networkResponse.clone());
            return networkResponse;
          }
        } catch (netErr) {
          // Network failed, proceed to cache fallback
        }

        const cachedHtml = await caches.match('./') || await caches.match('./index.html') || await caches.match(request);
        if (cachedHtml) {
          return cachedHtml;
        }

        return new Response('<!DOCTYPE html><html><body><h1 style="color:#00FF66;text-align:center;margin-top:20vh;font-family:sans-serif;">AM PDF Studio Offline</h1><p style="text-align:center;color:#eee;">Workspace asset not found in storage cache.</p></body></html>', {
          headers: { 'Content-Type': 'text/html' }
        });
      })()
    );
    return;
  }

  // Strategy C: Fonts, Scripts, CDNs, and Static Assets (Stale-While-Revalidate)
  event.respondWith(
    (async () => {
      const cached = await caches.match(request, { ignoreSearch: false });
      
      const fetchPromise = fetch(request).then(async (networkResponse) => {
        if (networkResponse && (networkResponse.ok || networkResponse.type === 'opaque')) {
          const targetCache = url.pathname.includes('/cmaps/') ? CACHE_NAMES.APP_SHELL : CACHE_NAMES.APP_SHELL;
          safelyCache(targetCache, request, networkResponse);
        }
        return networkResponse;
      }).catch((fetchErr) => {
        return null;
      });

      if (cached) {
        return cached;
      }

      const netRes = await fetchPromise;
      if (netRes) {
        return netRes;
      }

      // Defensive Fallback by MIME Type
      if (request.headers.get('accept')?.includes('image/')) {
        return new Response('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#050a07"/></svg>', {
          headers: { 'Content-Type': 'image/svg+xml' }
        });
      }

      return new Response(null, { status: 404, statusText: 'Resource Not Available in Offline Cache' });
    })()
  );
});

/* =============================================================================
   BROADCAST & SYNC MESSAGE ROUTING
   ============================================================================= */

self.addEventListener('message', (event) => {
  if (!event.data) return;

  if (event.data.action === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (event.data.action === 'PURGE_EXPIRED_PAGES') {
    caches.delete(CACHE_NAMES.RENDERED_PAGES).then(() => {
      console.log('[SW Message] Rendered page canvas cache purged on request.');
    });
  }
});
/**
 * Service Worker: AM PDF Studio (Zero-Failure Resilient Offline Kernel)
 * Implements Cache Isolation, SWR, Range Request Synthesizer, and Quota Eviction.
 */

const APP_VERSION = '2.3.2';

const CACHE_NAMES = {
  APP_SHELL: `pdf-app-shell-v${APP_VERSION}`,
  RENDERED_PAGES: `pdf-rendered-pages-v${APP_VERSION}`,
  OFFLINE_DOCS: `pdf-offline-docs-v${APP_VERSION}`
};

const STATIC_APP_SHELL_ASSETS = [
  './',
  '/',
  './index.html',
  '/index.html',
  './manifest.json',
  '/manifest.json',
  './favicon.ico',
  '/favicon.ico',
  './apple-touch-icon.png',
  '/apple-touch-icon.png',
  './icon-512.png',
  '/icon-512.png',
  './icon-192.png',
  '/icon-192.png',
  './pdf-file-icon.png',
  './pdf-file-icon-16.png',
  './pdf-file-icon-24.png',
  './pdf-file-icon-32.png',
  './pdf-file-icon-48.png',
  './pdf-file-icon-64.png',
  './pdf-file-icon-96.png',
  './pdf-file-icon-128.png',
  './pdf-file-icon-192.png',
  './pdf-file-icon-256.png',
  './pdf-file-icon-512.png',
  './idb-storage.js',
  './material-web.js',
  './pdfium-engine.js',
  './pdfium.wasm',
  './pdf-lib.min.js',
  './fonts/material-symbols-rounded.woff2',
  './am-loading-video.webm',
  './am-loading-video.mp4',
  './am-loading-animation.webp',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
  'https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css',
  'https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.js',
  'https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/contrib/auto-render.min.js'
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
   RANGE REQUEST SYNTHESIZER FOR CHUNKED PDF STREAMING & MEDIA
   ============================================================================= */

function inferContentType(url, cachedResponse) {
  const header = cachedResponse && typeof cachedResponse.headers?.get === 'function' ? cachedResponse.headers.get('Content-Type') : null;
  if (header && header !== 'text/plain' && header !== 'application/octet-stream') return header;
  const path = (url ? url.pathname : '').toLowerCase();
  if (path.endsWith('.webm')) return 'video/webm';
  if (path.endsWith('.mp4')) return 'video/mp4';
  if (path.endsWith('.webp')) return 'image/webp';
  if (path.endsWith('.png')) return 'image/png';
  if (path.endsWith('.woff2')) return 'font/woff2';
  if (path.endsWith('.wasm')) return 'application/wasm';
  if (path.endsWith('.pdf')) return 'application/pdf';
  return header || 'application/octet-stream';
}

async function handleRangeRequest(request, cachedResponse, url) {
  const rangeHeader = request.headers.get('range');
  const contentType = inferContentType(url, cachedResponse);
  if (!rangeHeader) return cachedResponse;

  const arrayBuffer = await cachedResponse.arrayBuffer();
  const totalLength = arrayBuffer.byteLength;
  const matches = rangeHeader.match(/bytes=(\d+)-(\d*)/);

  if (!matches) {
    return new Response(arrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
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
      'Content-Type': contentType,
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
  let url;
  try {
    url = new URL(request.url);
  } catch (e) {
    return;
  }

  // STRICT RULE: Never intercept file://, app://, chrome://, or any non-HTTP local protocols
  if (!url.protocol.startsWith('http')) {
    return;
  }

  // Ignore non-GET requests (e.g., Share Target POSTs handled by DOM)
  if (request.method !== 'GET') {
    return;
  }

  // Strategy A: Range Requests for Cached Documents
  if (request.headers.has('range')) {
    event.respondWith(
      (async () => {
        try {
          const cached = await caches.match(request, { ignoreSearch: true }) || await caches.match(url.pathname);
          if (cached) {
            return await handleRangeRequest(request, cached, url);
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
          if (networkResponse && networkResponse.ok) {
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

        try {
          return await fetch(request);
        } catch (e) {
          return new Response('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Offline</title></head><body style="background:#09030B;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;margin:0;"><h2 style="color:#00FF66;">AM PDF Studio</h2><p style="opacity:0.8;">Please connect to internet or open via Desktop App.</p></body></html>', {
            headers: { 'Content-Type': 'text/html' }
          });
        }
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

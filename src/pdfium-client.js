import { PDFiumLibrary } from '@hyzyla/pdfium';
import { PDFDocument, degrees } from 'pdf-lib';
import { jsPDF } from 'jspdf';

// Expose PDFium library, PDF-Lib, and jsPDF for document manipulation
window.PDFiumLibrary = PDFiumLibrary;
window.PDFLib = { PDFDocument, degrees };
window.jsPDF = jsPDF;
window.jspdf = { jsPDF };

// Global WASM operation serialization queue to prevent memory collisions & re-entrancy issues
let wasmQueue = Promise.resolve();
function queueWasmTask(task) {
  const result = wasmQueue.then(task, task);
  wasmQueue = result.catch(() => {});
  return result;
}

// Global cross-page object pool and resilience cache for PDF.js to fix "Requesting object that isn't resolved yet"
const globalPdfObjectsPool = new Map();

function ensurePdfObjectsPatched(objsInstance) {
  if (!objsInstance) return;
  const proto = Object.getPrototypeOf(objsInstance);
  if (!proto || proto.__isPatchedForResilience) return;
  proto.__isPatchedForResilience = true;

  const origResolve = proto.resolve;
  if (typeof origResolve === 'function') {
    proto.resolve = function(objId, data = null) {
      if (objId && data !== null && data !== undefined) {
        globalPdfObjectsPool.set(objId, data);
      }
      return origResolve.call(this, objId, data);
    };
  }

  const origHas = proto.has;
  if (typeof origHas === 'function') {
    proto.has = function(objId) {
      try {
        if (origHas.call(this, objId)) return true;
      } catch (e) {}
      if (globalPdfObjectsPool.has(objId)) return true;
      if (typeof objId === 'string' && (objId.startsWith('pattern_') || objId.startsWith('shading_'))) {
        return true;
      }
      return false;
    };
  }

  const origGet = proto.get;
  if (typeof origGet === 'function') {
    proto.get = function(objId, callback = null) {
      if (callback) {
        if (globalPdfObjectsPool.has(objId)) {
          const pooledData = globalPdfObjectsPool.get(objId);
          try { callback(pooledData); } catch (cbErr) {}
          return null;
        }
        return origGet.call(this, objId, callback);
      }

      try {
        return origGet.call(this, objId);
      } catch (err) {
        if (globalPdfObjectsPool.has(objId)) {
          return globalPdfObjectsPool.get(objId);
        }

        // If it's a cross-page pattern or shading reference (e.g., pattern_p5_3 requested on page 6, 7, or 8)
        if (typeof objId === 'string' && (objId.startsWith('pattern_') || objId.startsWith('shading_'))) {
          // Return valid built-in PDF.js Dummy shading pattern descriptor so getShadingPattern() doesn't fail
          return ['Dummy'];
        }

        console.warn(`[PDF.js Resilience] Missing object '${objId}' caught safely:`, err.message);
        return null;
      }
    };
  }
}

class PDFiumEngine {
  constructor() {
    this.lib = null;
    this.initPromise = null;
    this.currentRawBytes = null;
  }

  async init(wasmUrl = './pdfium.wasm') {
    if (this.lib) return this.lib;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        let wasmBinary = null;

        // Try local wasm first
        try {
          const res = await fetch(wasmUrl);
          if (res.ok) {
            wasmBinary = await res.arrayBuffer();
          }
        } catch (e) {
          console.warn('[PDFium] Local wasm fetch failed, falling back to CDN...', e);
        }

        // Fallback to CDN if local not accessible
        if (!wasmBinary) {
          try {
            const cdnRes = await fetch('https://cdn.jsdelivr.net/npm/@hyzyla/pdfium@2.1.13/dist/pdfium.wasm');
            if (cdnRes.ok) {
              wasmBinary = await cdnRes.arrayBuffer();
            }
          } catch (e2) {
            console.warn('[PDFium] CDN fetch failed:', e2);
          }
        }

        this.lib = await PDFiumLibrary.init({
          wasmBinary: wasmBinary || undefined,
          wasmUrl: wasmBinary ? undefined : wasmUrl
        });

        console.log('⚡ [PDFium Engine] High-performance WebAssembly engine initialized successfully!');
        return this.lib;
      } catch (err) {
        this.initPromise = null;
        console.error('❌ [PDFium Engine Init Error]', err);
        throw err;
      }
    })();

    return this.initPromise;
  }

  async loadDocument(data) {
    let uint8Array;

    if (data instanceof Uint8Array) {
      uint8Array = data;
    } else if (data instanceof ArrayBuffer) {
      uint8Array = new Uint8Array(data);
    } else if (typeof data === 'string') {
      if (data.startsWith('data:')) {
        const base64 = data.split(',')[1];
        const binary = atob(base64);
        uint8Array = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          uint8Array[i] = binary.charCodeAt(i);
        }
      } else {
        const res = await fetch(data);
        const ab = await res.arrayBuffer();
        uint8Array = new Uint8Array(ab);
      }
    } else if (data && data.url) {
      const res = await fetch(data.url);
      const ab = await res.arrayBuffer();
      uint8Array = new Uint8Array(ab);
    } else if (data && data.data) {
      uint8Array = data.data instanceof Uint8Array ? data.data : new Uint8Array(data.data);
    } else {
      throw new Error('Unsupported document data format for PDF engine');
    }

    this.currentRawBytes = uint8Array;
    window.currentLoadedPdfBytes = uint8Array;

    // Concurrently load native PDF.js document as fallback/text provider if available
    let nativeDoc = null;
    if (window.pdfjsNative && typeof window.pdfjsNative.getDocument === 'function') {
      try {
        const nativeLoading = window.pdfjsNative.getDocument({
          data: uint8Array,
          cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/cmaps/',
          cMapPacked: true
        });
        if (nativeLoading && nativeLoading._transport && nativeLoading._transport.commonObjs) {
          ensurePdfObjectsPatched(nativeLoading._transport.commonObjs);
        }
        nativeDoc = await nativeLoading.promise;
        if (nativeDoc && nativeDoc._transport && nativeDoc._transport.commonObjs) {
          ensurePdfObjectsPatched(nativeDoc._transport.commonObjs);
        }
      } catch (nativeErr) {
        console.warn('[PDF.js Native] Background load notice:', nativeErr);
      }
    }

    try {
      const lib = await this.init();
      const doc = await queueWasmTask(() => lib.loadDocument(uint8Array));
      return new PDFiumDocWrapper(doc, uint8Array, nativeDoc);
    } catch (pdfiumErr) {
      console.warn('[PDFium Engine] Failed to load with WebAssembly, falling back to Native PDF.js:', pdfiumErr);
      if (nativeDoc) {
        return nativeDoc;
      }
      throw pdfiumErr;
    }
  }
}

class PDFiumDocWrapper {
  constructor(doc, rawBytes, nativeDoc = null) {
    this.doc = doc;
    this.rawBytes = rawBytes;
    this.nativeDoc = nativeDoc;
    this.numPages = doc ? doc.getPageCount() : (nativeDoc ? nativeDoc.numPages : 0);
    this.pageCache = new Map();
    // FIX: Limit page cache to 20 entries to prevent memory crash on heavy PDFs (300+ pages)
    this._maxCacheSize = 20;
  }

  async getPage(pageNumber) {
    // 1-indexed to match standard PDF.js interface
    const idx = Math.max(0, Math.min(this.numPages - 1, (pageNumber || 1) - 1));
    if (this.pageCache.has(idx)) {
      return this.pageCache.get(idx);
    }

    let nativePage = null;
    if (this.nativeDoc) {
      try {
        nativePage = await this.nativeDoc.getPage(idx + 1);
        if (nativePage) {
          if (nativePage.objs) ensurePdfObjectsPatched(nativePage.objs);
          if (nativePage.commonObjs) ensurePdfObjectsPatched(nativePage.commonObjs);
        }
      } catch (e) {}
    }

    let wrappedPage;
    if (this.doc) {
      try {
        const pageObj = await queueWasmTask(() => this.doc.getPage(idx));
        const size = pageObj.getOriginalSize();
        wrappedPage = new PDFiumPageWrapper(pageObj, idx + 1, size, nativePage);
      } catch (e) {
        console.warn(`[PDFium] Page ${idx + 1} getPage warning, using fallback:`, e);
        if (nativePage) return nativePage;
        throw e;
      }
    } else if (nativePage) {
      return nativePage;
    }

    // FIX: Evict oldest cache entries when cache is full (LRU-style)
    if (this.pageCache.size >= this._maxCacheSize) {
      const firstKey = this.pageCache.keys().next().value;
      this.pageCache.delete(firstKey);
    }
    this.pageCache.set(idx, wrappedPage);
    return wrappedPage;
  }

  async getData() {
    return this.rawBytes;
  }

  destroy() {
    try {
      this.pageCache.clear();
      if (this.doc) {
        queueWasmTask(() => {
          try { this.doc.destroy(); } catch (e) {}
        });
      }
      if (this.nativeDoc && typeof this.nativeDoc.destroy === 'function') {
        this.nativeDoc.destroy();
      }
    } catch (e) {
      console.warn('Error destroying PDF document:', e);
    }
  }
}

class PDFiumPageWrapper {
  constructor(pageObj, pageNumber, originalSize, nativePage = null) {
    this.pageObj = pageObj;
    this.pageNumber = pageNumber;
    this.originalWidth = originalSize.originalWidth || (nativePage ? nativePage.view[2] : 595.28);
    this.originalHeight = originalSize.originalHeight || (nativePage ? nativePage.view[3] : 841.89);
    this.nativePage = nativePage;
  }

  getViewport({ scale = 1.0, rotation = 0 } = {}) {
    if (this.nativePage && typeof this.nativePage.getViewport === 'function') {
      return this.nativePage.getViewport({ scale, rotation });
    }
    const width = this.originalWidth * scale;
    const height = this.originalHeight * scale;
    return {
      width,
      height,
      scale,
      rotation,
      transform: [scale, 0, 0, scale, 0, 0]
    };
  }

  render(renderContext) {
    const { canvasContext, viewport, transform } = renderContext;
    const canvas = canvasContext.canvas;
    const scale = viewport.scale || 1.0;
    
    // Check if high-DPI scaling factor is provided
    const dprX = (transform && transform[0]) ? transform[0] : 1.0;
    const dprY = (transform && transform[3]) ? transform[3] : 1.0;
    const finalScale = scale * Math.max(dprX, dprY);

    // Keep WASM buffer allocation safely bounded (max 2.2 scale for WASM linear heap)
    // Canvas dimensions are already allocated at full 4K / HD resolution and drawImage scales smoothly
    const wasmScale = Math.min(finalScale, 2.2);

    let isCancelled = false;
    let nativeRenderTask = null;

    const renderPromise = (async () => {
      try {
        // Safe WASM render: renderFormFields MUST BE FALSE to prevent uninitialized callback crash
        const renderResult = await queueWasmTask(async () => {
          if (isCancelled) return null;
          return await this.pageObj.render({
            scale: wasmScale,
            colorSpace: 'BGRA',
            renderFormFields: false
          });
        });

        if (isCancelled || !renderResult) return;

        const targetW = renderResult.width;
        const targetH = renderResult.height;

        const clampedArray = new Uint8ClampedArray(
          renderResult.data.buffer,
          renderResult.data.byteOffset,
          renderResult.data.byteLength
        );
        const imgData = new ImageData(clampedArray, targetW, targetH);

        if (isCancelled) return;

        // Fast drawing to canvas
        if (canvas.width === targetW && canvas.height === targetH) {
          canvasContext.putImageData(imgData, 0, 0);
        } else {
          if (typeof createImageBitmap === 'function') {
            try {
              const bitmap = await createImageBitmap(imgData);
              if (isCancelled) {
                bitmap.close();
                return;
              }
              canvasContext.save();
              canvasContext.setTransform(1, 0, 0, 1, 0, 0);
              canvasContext.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
              canvasContext.restore();
              bitmap.close();
              return;
            } catch (bmpErr) {
              // Fallback to offscreen canvas
            }
          }

          const offscreen = document.createElement('canvas');
          offscreen.width = targetW;
          offscreen.height = targetH;
          const offCtx = offscreen.getContext('2d');
          offCtx.putImageData(imgData, 0, 0);

          if (isCancelled) return;

          canvasContext.save();
          canvasContext.setTransform(1, 0, 0, 1, 0, 0);
          canvasContext.drawImage(offscreen, 0, 0, canvas.width, canvas.height);
          canvasContext.restore();
        }
      } catch (err) {
        if (isCancelled) return;
        if (err && (err.name === 'RenderingCancelledException' || (err.message && err.message.includes('Rendering cancelled')))) {
          return;
        }
        console.warn(`[PDFium Page ${this.pageNumber}] WASM render fallback triggered:`, err);
        
        // Automatic fallback to native PDF.js rendering
        if (this.nativePage) {
          try {
            if (isCancelled) return;
            if (this.nativePage.objs) ensurePdfObjectsPatched(this.nativePage.objs);
            if (this.nativePage.commonObjs) ensurePdfObjectsPatched(this.nativePage.commonObjs);

            nativeRenderTask = this.nativePage.render(renderContext);
            await nativeRenderTask.promise;
            return;
          } catch (nativeErr) {
            if (isCancelled || (nativeErr && (nativeErr.name === 'RenderingCancelledException' || (nativeErr.message && nativeErr.message.includes('Rendering cancelled'))))) {
              return; // Normal cancellation during zoom or page navigation
            }
            if (nativeErr && nativeErr.message && nativeErr.message.includes("isn't resolved yet")) {
              console.warn(`[PDF.js Fallback Page ${this.pageNumber}] Handled non-critical unresolved object:`, nativeErr.message);
              return;
            }
            console.error(`[PDF.js Fallback Page ${this.pageNumber} Error]:`, nativeErr);
            throw nativeErr;
          }
        }
        throw err;
      }
    })();

    return {
      promise: renderPromise,
      cancel: () => {
        isCancelled = true;
        if (nativeRenderTask && typeof nativeRenderTask.cancel === 'function') {
          try { nativeRenderTask.cancel(); } catch (e) {}
        }
      }
    };
  }

  async getTextContent() {
    // Prefer native PDF.js high-accuracy glyph bounding boxes if available
    if (this.nativePage && typeof this.nativePage.getTextContent === 'function') {
      try {
        return await this.nativePage.getTextContent();
      } catch (e) {
        console.warn('[PDF.js] Native getTextContent error:', e);
      }
    }

    try {
      const fullText = await queueWasmTask(() => {
        try {
          return this.pageObj.getText();
        } catch (e) {
          return '';
        }
      });

      if (!fullText) return { items: [] };

      const lines = fullText.split(/\r?\n/);
      const items = [];
      const totalLines = Math.max(1, lines.length);
      // FIX: PDF coordinate system has y-axis flipped (0 at bottom).
      // Use originalHeight to distribute lines from top to bottom correctly.
      const lineHeight = this.originalHeight / totalLines;
      // FIX: Standard font size is approximately lineHeight * 0.72 for readability
      const fontSize = Math.min(18, Math.max(8, lineHeight * 0.72));
      const leftMargin = this.originalWidth * 0.05; // 5% margin

      lines.forEach((line, idx) => {
        if (line.trim()) {
          // FIX: In PDF coords y goes bottom-up, so line idx 0 = near bottom of page.
          // We reverse so text appears top-to-bottom visually.
          const pdfY = this.originalHeight - (idx + 1) * lineHeight + lineHeight * 0.2;
          items.push({
            str: line,
            dir: 'ltr',
            width: Math.min(this.originalWidth * 0.9, line.length * fontSize * 0.55),
            height: fontSize,
            left: leftMargin,
            top: pdfY,
            // FIX: transform[5] (ty) must be in PDF page coordinates (bottom-up y)
            // The viewport transform will flip and scale it to canvas coordinates
            transform: [fontSize, 0, 0, fontSize, leftMargin, pdfY],
            fontName: 'sans-serif',
            hasEOL: true
          });
        }
      });

      return { items };
    } catch (e) {
      console.warn('PDF text extraction error:', e);
      return { items: [] };
    }
  }
}

// Preserve any previously loaded native pdfjsLib
if (window.pdfjsLib && !window.pdfjsNative) {
  window.pdfjsNative = window.pdfjsLib;
}

window.pdfiumEngine = new PDFiumEngine();
window.PDFiumEngine = PDFiumEngine;

// Unified drop-in pdfjsLib interface supporting PDFium WebAssembly + Seamless PDF.js Fallback
window.pdfjsLib = {
  GlobalWorkerOptions: {
    workerSrc: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js'
  },
  getDocument: (params) => {
    let urlOrData = params;
    if (typeof params === 'object' && params !== null) {
      urlOrData = params.url || params.data || params;
    }
    const promise = window.pdfiumEngine.loadDocument(urlOrData);
    return {
      promise
    };
  },
  Util: {
    // FIX: Full 2D affine matrix multiplication [a,b,c,d,e,f]
    // Original had v1 and v2 hardcoded as 0 — this broke text selection
    // for rotated, skewed, or multi-column PDF text spans
    transform: (viewportTransform, itemTransform) => {
      const [v0, v1, v2, v3, v4, v5] = viewportTransform || [1, 0, 0, 1, 0, 0];
      const [i0, i1, i2, i3, i4, i5] = itemTransform || [1, 0, 0, 1, 0, 0];
      return [
        v0 * i0 + v2 * i1,   // a
        v1 * i0 + v3 * i1,   // b
        v0 * i2 + v2 * i3,   // c
        v1 * i2 + v3 * i3,   // d
        v0 * i4 + v2 * i5 + v4, // e (tx)
        v1 * i4 + v3 * i5 + v5  // f (ty)
      ];
    }
  }
};

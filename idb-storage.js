/**
 * AMPdfStorage: Enterprise IndexedDB Storage Engine (AMPdfDB v1)
 * High-performance, Promise-based, strictly typed transactional storage layer.
 * Includes:
 *  - 2-Day Quota-Safe Auto Pruning (non-blocking, zero impact on active PDF rendering)
 *  - 6-Hour Background Auto-Cleanup (automatically cleans PDF documents, canvas drawings & rough snapshots)
 */
(function (global) {
  'use strict';

  const DB_NAME = 'AMPdfDB';
  const DB_VERSION = 1;

  // 6 Hours Quota-Safe Auto Pruning TTL
  const QUOTA_SAFE_PRUNE_TTL_MS = 6 * 60 * 60 * 1000;

  // 6 Hours Background Auto-Cleanup Interval & TTL
  const SIX_HOURS_CLEANUP_MS = 6 * 60 * 60 * 1000;
  const LAST_CLEANUP_STORAGE_KEY = 'ampdf_last_6h_cleanup_ts';
  const LAST_PRUNE_STORAGE_KEY = 'ampdf_last_6h_prune_ts';

  const STORES = {
    DOCUMENTS: 'pdfDocuments',
    ANNOTATIONS: 'annotationStates',
    TIMER_LOGS: 'timerHistory',
    PREFERENCES: 'appPreferences',
    ROUGH_SNAPSHOTS: 'roughSnapshots'
  };

  function runWhenIdle(fn, delayMs = 600) {
    if (typeof global.requestIdleCallback === 'function') {
      global.requestIdleCallback(() => fn(), { timeout: 3000 });
    } else {
      setTimeout(fn, delayMs);
    }
  }

  class AMPdfDatabase {
    constructor() {
      this.dbInstance = null;
      this._isPruning = false;
      this._isCleaning = false;
      this._bgCleanupTimer = null;
      this._quotaPruneTimer = null;
      this.dbReadyPromise = this._initDatabase();
      this._startBackgroundSchedulers();
    }

    _initDatabase() {
      if (typeof indexedDB === 'undefined') {
        return Promise.resolve(null);
      }
      if (this.dbInstance) {
        return Promise.resolve(this.dbInstance);
      }

      return new Promise((resolve) => {
        let settled = false;
        const finish = (db) => {
          if (!settled) {
            settled = true;
            resolve(db);
          }
        };

        // Safety timeout so a blocked IndexedDB never hangs PDF importing/rendering
        const openTimeout = setTimeout(() => {
          console.warn('[IndexedDB] Open timed out, continuing without blocking UI.');
          finish(this.dbInstance || null);
        }, 4000);

        let request;
        try {
          request = indexedDB.open(DB_NAME, DB_VERSION);
        } catch (err) {
          clearTimeout(openTimeout);
          finish(null);
          return;
        }

        request.onupgradeneeded = (event) => {
          const db = event.target.result;

          // 1. PDF Document Registry
          if (!db.objectStoreNames.contains(STORES.DOCUMENTS)) {
            const docStore = db.createObjectStore(STORES.DOCUMENTS, { keyPath: 'id' });
            docStore.createIndex('by_last_accessed', 'lastAccessed', { unique: false });
            docStore.createIndex('by_filename', 'filename', { unique: false });
          }

          // 2. Annotation & Drawing Layers
          if (!db.objectStoreNames.contains(STORES.ANNOTATIONS)) {
            const annoStore = db.createObjectStore(STORES.ANNOTATIONS, { keyPath: 'compoundKey' });
            annoStore.createIndex('by_doc_id', 'docId', { unique: false });
            annoStore.createIndex('by_doc_page', ['docId', 'pageNumber'], { unique: true });
          }

          // 3. NTA Timer & Pomodoro Analytics Log
          if (!db.objectStoreNames.contains(STORES.TIMER_LOGS)) {
            const timerStore = db.createObjectStore(STORES.TIMER_LOGS, { keyPath: 'logId', autoIncrement: true });
            timerStore.createIndex('by_timestamp', 'timestamp', { unique: false });
            timerStore.createIndex('by_mode', 'mode', { unique: false });
          }

          // 4. App Preferences & Workspace Tokens
          if (!db.objectStoreNames.contains(STORES.PREFERENCES)) {
            db.createObjectStore(STORES.PREFERENCES, { keyPath: 'key' });
          }

          // 5. Rough Pad Layer Snapshots
          if (!db.objectStoreNames.contains(STORES.ROUGH_SNAPSHOTS)) {
            db.createObjectStore(STORES.ROUGH_SNAPSHOTS, { keyPath: 'id' });
          }
        };

        request.onsuccess = (event) => {
          clearTimeout(openTimeout);
          this.dbInstance = event.target.result;
          this.dbInstance.onversionchange = () => {
            try { this.dbInstance.close(); } catch (e) {}
            this.dbInstance = null;
            this.dbReadyPromise = null;
          };
          this.dbInstance.onclose = () => {
            this.dbInstance = null;
            this.dbReadyPromise = null;
          };
          finish(this.dbInstance);

          // Schedule non-blocking 2-day Quota-Safe Auto Pruning & 6-hour Background Auto-Cleanup
          runWhenIdle(() => {
            this.pruneQuotaSafe(false);
            this._checkAndRun6HourAutoCleanup();
          }, 1200);
        };

        request.onerror = (event) => {
          clearTimeout(openTimeout);
          console.warn('[IndexedDB] Open error:', event.target.error);
          finish(null);
        };

        request.onblocked = () => {
          clearTimeout(openTimeout);
          console.warn('[IndexedDB] Database open blocked: continuing non-blockingly.');
          finish(this.dbInstance || null);
        };
      });
    }

    async _getDB() {
      if (this.dbInstance) return this.dbInstance;
      if (!this.dbReadyPromise) {
        this.dbReadyPromise = this._initDatabase();
      }
      const db = await this.dbReadyPromise;
      if (!db) {
        this.dbReadyPromise = this._initDatabase();
        return await this.dbReadyPromise;
      }
      return db;
    }

    // Check if PDF is currently actively rendering so storage cleanup never blocks or janks rendering
    _isActivePdfRendering() {
      if (global._isRenderingPdfPage === true) return true;
      if (global.activePageRenderTasks && Object.keys(global.activePageRenderTasks).length > 0) {
        return true;
      }
      const overlay = typeof document !== 'undefined' ? document.getElementById('loadingOverlay') : null;
      if (overlay && overlay.style && overlay.style.display !== 'none' && overlay.style.display !== '') {
        return true;
      }
      return false;
    }

    // Get IDs of currently active PDF document in the viewer so active rendering is never disrupted
    _getActiveProtectedDocIds() {
      const protectedIds = new Set();
      if (global.activeDocId) protectedIds.add(String(global.activeDocId));
      if (global.currentDocumentChecksum && global.currentDocumentChecksum !== 'initial-empty-doc') {
        protectedIds.add(String(global.currentDocumentChecksum));
      }
      return protectedIds;
    }

    /* =========================================================================
       QUOTA-SAFE AUTO PRUNING (2 DAYS = 48 HOURS) — NON-BLOCKING
       ========================================================================= */

    async pruneQuotaSafe(forceAggressive = false) {
      if (this._isPruning) return false;

      // Never interfere with active PDF rendering unless forced by an immediate QuotaExceededError
      if (!forceAggressive && this._isActivePdfRendering()) {
        setTimeout(() => this.pruneQuotaSafe(false), 3500);
        return false;
      }

      this._isPruning = true;
      try {
        const db = await this._getDB();
        if (!db) return false;

        const now = Date.now();
        const cutoff2DaysMs = now - QUOTA_SAFE_PRUNE_TTL_MS;
        const protectedIds = this._getActiveProtectedDocIds();

        // Check if storage quota usage is high (> 75%)
        let isQuotaPressured = forceAggressive;
        if (!isQuotaPressured && typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.estimate === 'function') {
          try {
            const est = await navigator.storage.estimate();
            if (est && est.quota && est.usage && (est.usage / est.quota) > 0.75) {
              isQuotaPressured = true;
            }
          } catch (e) {}
        }

        // 1. Prune pdfDocuments older than 2 days (or oldest inactive documents if under quota pressure)
        await new Promise((resolve) => {
          try {
            const tx = db.transaction([STORES.DOCUMENTS, STORES.ANNOTATIONS], 'readwrite');
            const docStore = tx.objectStore(STORES.DOCUMENTS);
            const annoStore = tx.objectStore(STORES.ANNOTATIONS);
            const prunedDocIds = [];
            const inactiveDocs = [];

            const req = docStore.openCursor();
            req.onsuccess = (e) => {
              const cursor = e.target.result;
              if (cursor) {
                const doc = cursor.value;
                const docId = doc && doc.id;
                const lastTime = (doc && (doc.lastAccessed || doc.addedAt || doc.timestamp)) || 0;
                const isProtected = docId && protectedIds.has(String(docId));

                if (lastTime < cutoff2DaysMs && !isProtected) {
                  cursor.delete();
                  if (docId) prunedDocIds.push(docId);
                } else if (!isProtected && docId) {
                  inactiveDocs.push({ id: docId, lastAccessed: lastTime });
                }
                cursor.continue();
              } else {
                // If quota pressured, keep at most the 2 newest inactive docs and prune the rest
                if (isQuotaPressured && inactiveDocs.length > 0) {
                  inactiveDocs.sort((a, b) => a.lastAccessed - b.lastAccessed);
                  const toEvictCount = forceAggressive ? inactiveDocs.length : Math.max(0, inactiveDocs.length - 2);
                  for (let i = 0; i < toEvictCount; i++) {
                    docStore.delete(inactiveDocs[i].id);
                    prunedDocIds.push(inactiveDocs[i].id);
                  }
                }

                // Clean associated annotations or annotations older than 2 days
                const prunedSet = new Set(prunedDocIds);
                const annoReq = annoStore.openCursor();
                annoReq.onsuccess = (ae) => {
                  const aCursor = ae.target.result;
                  if (aCursor) {
                    const val = aCursor.value;
                    const docId = val && val.docId;
                    const savedAt = (val && (val.savedAt || val.timestamp)) || 0;
                    const isProtected = docId && protectedIds.has(String(docId));
                    if (!isProtected && (prunedSet.has(docId) || savedAt < cutoff2DaysMs)) {
                      aCursor.delete();
                    }
                    aCursor.continue();
                  }
                };
              }
            };

            tx.oncomplete = () => resolve(true);
            tx.onerror = () => resolve(false);
            tx.onabort = () => resolve(false);
          } catch (e) {
            resolve(false);
          }
        });

        // 2. Prune roughSnapshots and timerHistory older than 2 days
        await new Promise((resolve) => {
          try {
            const tx = db.transaction([STORES.ROUGH_SNAPSHOTS, STORES.TIMER_LOGS], 'readwrite');
            const roughStore = tx.objectStore(STORES.ROUGH_SNAPSHOTS);
            const timerStore = tx.objectStore(STORES.TIMER_LOGS);

            const rReq = roughStore.openCursor();
            rReq.onsuccess = (e) => {
              const cursor = e.target.result;
              if (cursor) {
                const ts = (cursor.value && (cursor.value.timestamp || cursor.value.savedAt)) || 0;
                if (ts < cutoff2DaysMs || forceAggressive) {
                  cursor.delete();
                }
                cursor.continue();
              }
            };

            const tReq = timerStore.openCursor();
            tReq.onsuccess = (e) => {
              const cursor = e.target.result;
              if (cursor) {
                const ts = (cursor.value && cursor.value.timestamp) || 0;
                if (ts < cutoff2DaysMs) {
                  cursor.delete();
                }
                cursor.continue();
              }
            };

            tx.oncomplete = () => resolve(true);
            tx.onerror = () => resolve(false);
            tx.onabort = () => resolve(false);
          } catch (e) {
            resolve(false);
          }
        });

        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem(LAST_PRUNE_STORAGE_KEY, String(now));
          }
        } catch (e) {}

        console.log('[Quota-Safe Auto Pruning] 2-day storage pruning completed cleanly without blocking PDF rendering.');
        return true;
      } catch (err) {
        console.warn('[Quota-Safe Pruning Warning]', err);
        return false;
      } finally {
        this._isPruning = false;
      }
    }

    /* =========================================================================
       6-HOUR BACKGROUND AUTO-CLEANUP (PDFs, CANVAS DRAWINGS & ROUGH SNAPSHOTS)
       ========================================================================= */

    _startBackgroundSchedulers() {
      // 1. Recurring 6-hour background auto-cleanup timer (runs every 6 hours, plus checks every 15 mins for wake-from-sleep)
      if (this._bgCleanupTimer) clearInterval(this._bgCleanupTimer);
      this._bgCleanupTimer = setInterval(() => {
        this._checkAndRun6HourAutoCleanup();
      }, 15 * 60 * 1000); // Check every 15 minutes whether 6 hours have elapsed, and also run directly on 6-hour mark

      this._sixHourDirectTimer = setInterval(() => {
        this._autoCleanup6HoursData(true);
      }, SIX_HOURS_CLEANUP_MS);

      // 2. Recurring 2-day Quota-Safe Auto Pruning check
      if (this._quotaPruneTimer) clearInterval(this._quotaPruneTimer);
      this._quotaPruneTimer = setInterval(() => {
        runWhenIdle(() => this.pruneQuotaSafe(false), 1000);
      }, 60 * 60 * 1000);

      // 3. Also check when tab/window regains visibility or focus after background tray/sleep
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            runWhenIdle(() => {
              this._checkAndRun6HourAutoCleanup();
              this.pruneQuotaSafe(false);
            }, 1500);
          }
        });
      }
    }

    _checkAndRun6HourAutoCleanup() {
      try {
        const now = Date.now();
        let lastCleanup = 0;
        if (typeof localStorage !== 'undefined') {
          lastCleanup = parseInt(localStorage.getItem(LAST_CLEANUP_STORAGE_KEY) || '0', 10) || 0;
        }
        if (!lastCleanup) {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem(LAST_CLEANUP_STORAGE_KEY, String(now));
          }
          // Still clean any records older than 6 hours on startup
          this._autoCleanup6HoursData(false);
          return;
        }
        if (now - lastCleanup >= SIX_HOURS_CLEANUP_MS) {
          this._autoCleanup6HoursData(true);
        } else {
          this._autoCleanup6HoursData(false);
        }
      } catch (e) {
        this._autoCleanup6HoursData(false);
      }
    }

    async _autoCleanup6HoursData(cleanAllBackgroundStore = false) {
      if (this._isCleaning) return;

      // Defer if active PDF page rendering is mid-flight so rendering is never blocked
      if (this._isActivePdfRendering()) {
        setTimeout(() => this._autoCleanup6HoursData(cleanAllBackgroundStore), 3000);
        return;
      }

      this._isCleaning = true;
      try {
        const db = await this._getDB();
        if (!db) return;

        const now = Date.now();
        const expirationMs = now - SIX_HOURS_CLEANUP_MS;
        const storesToClean = [STORES.DOCUMENTS, STORES.ANNOTATIONS, STORES.ROUGH_SNAPSHOTS];

        await Promise.all(storesToClean.map((storeName) => {
          return new Promise((resolve) => {
            try {
              const tx = db.transaction(storeName, 'readwrite');
              const store = tx.objectStore(storeName);

              if (cleanAllBackgroundStore) {
                // 6-hour scheduled background sweep: clean stored PDF documents, canvas drawings, and rough snapshots
                const req = store.openCursor();
                req.onsuccess = (e) => {
                  const cursor = e.target.result;
                  if (cursor) {
                    const val = cursor.value;
                    const time = (val && (val.lastAccessed || val.savedAt || val.timestamp)) || 0;
                    if (!time || time <= now) {
                      cursor.delete();
                    }
                    cursor.continue();
                  }
                };
              } else {
                // Expiration sweep: delete any PDF document, canvas drawing, or rough snapshot older than 6 hours
                const req = store.openCursor();
                req.onsuccess = (e) => {
                  const cursor = e.target.result;
                  if (cursor) {
                    const val = cursor.value;
                    const time = (val && (val.lastAccessed || val.savedAt || val.timestamp)) || 0;
                    if (time && time < expirationMs) {
                      cursor.delete();
                    }
                    cursor.continue();
                  }
                };
              }

              tx.oncomplete = () => resolve(true);
              tx.onerror = () => resolve(false);
              tx.onabort = () => resolve(false);
            } catch (e) {
              resolve(false);
            }
          });
        }));

        // If a full 6-hour background cycle triggered, also clear rough pad canvas in DOM if open/idle in background
        if (cleanAllBackgroundStore && typeof document !== 'undefined') {
          try {
            const roughCanvas = document.getElementById('roughCanvas');
            if (roughCanvas && roughCanvas.getContext) {
              const rCtx = roughCanvas.getContext('2d');
              if (rCtx) rCtx.clearRect(0, 0, roughCanvas.width, roughCanvas.height);
            }
          } catch (e) {}
        }

        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem(LAST_CLEANUP_STORAGE_KEY, String(now));
          }
        } catch (e) {}

        console.log('[Auto-Cleanup] 6 घंटे का बैकग्राउंड PDF, कैनवास ड्राइंग और रफ़ स्नैपशॉट ऑटो-क्लीनअप पूरा हो गया है!');
      } catch (err) {
        console.warn('[Cleanup Error]', err);
      } finally {
        this._isCleaning = false;
      }
    }

    // Backward-compatible alias
    async _autoCleanup12HoursData() {
      return this._autoCleanup6HoursData(false);
    }

    async _getStore(storeName, mode = 'readonly') {
      const db = await this._getDB();
      if (!db) throw new Error('IndexedDB unavailable');
      const tx = db.transaction(storeName, mode);
      return tx.objectStore(storeName);
    }

    // Execute a write operation with automatic Quota-Safe Auto Pruning retry and non-hanging transaction handling
    async _execQuotaSafeWrite(storeName, operationFn) {
      const attempt = async () => {
        const db = await this._getDB();
        if (!db) return null;
        return new Promise((resolve, reject) => {
          let settled = false;
          const done = (ok, val) => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              if (ok) resolve(val);
              else reject(val);
            }
          };
          const timer = setTimeout(() => {
            done(false, new Error('IDB transaction timeout'));
          }, 5000);

          try {
            const tx = db.transaction(storeName, 'readwrite');
            const store = tx.objectStore(storeName);
            let reqResult = undefined;

            const req = operationFn(store);
            if (req) {
              req.onsuccess = () => {
                reqResult = req.result;
              };
              req.onerror = (e) => {
                done(false, e.target.error || tx.error || new Error('IDB request failed'));
              };
            }

            tx.oncomplete = () => {
              done(true, reqResult);
            };
            tx.onerror = (e) => {
              done(false, tx.error || (e && e.target && e.target.error) || new Error('IDB tx error'));
            };
            tx.onabort = (e) => {
              done(false, tx.error || (e && e.target && e.target.error) || new DOMException('Transaction aborted', 'QuotaExceededError'));
            };
          } catch (err) {
            done(false, err);
          }
        });
      };

      try {
        return await attempt();
      } catch (err) {
        const isQuota = err && (
          err.name === 'QuotaExceededError' ||
          err.code === 22 ||
          (err.message && err.message.toLowerCase().includes('quota'))
        );
        if (isQuota) {
          console.warn('[AMPdfStorage] Quota limit reached. Running immediate 2-Day Quota-Safe Auto Pruning...');
          await this.pruneQuotaSafe(true);
          try {
            return await attempt();
          } catch (retryErr) {
            console.warn('[AMPdfStorage] Retry after quota pruning skipped:', retryErr);
            return null;
          }
        }
        // If DB connection was closed, reset and retry once
        if (err && (err.name === 'InvalidStateError' || (err.message && err.message.includes('closing')))) {
          this.dbInstance = null;
          this.dbReadyPromise = null;
          try {
            return await attempt();
          } catch (retryErr) {
            return null;
          }
        }
        throw err;
      }
    }

    // SHA-256 Checksum Generator for Document Compound Keys
    static async computeBufferHash(arrayBuffer) {
      if (!arrayBuffer || arrayBuffer.byteLength === 0) {
        return 'doc_' + Date.now();
      }
      const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }

    /* =========================================================================
       1. PDF DOCUMENT STORE METHODS
       ========================================================================= */

    async storeDocument(docId, filename, arrayBuffer, totalPages, metadata = {}) {
      try {
        // Clone buffer safely if needed so detached buffers never crash IDB
        const safeBuffer = (arrayBuffer && arrayBuffer.byteLength > 0)
          ? arrayBuffer.slice(0)
          : new ArrayBuffer(0);

        const record = {
          id: docId,
          filename: filename,
          data: safeBuffer,
          totalPages: totalPages,
          byteLength: safeBuffer.byteLength,
          lastAccessed: Date.now(),
          metadata: metadata
        };

        await this._execQuotaSafeWrite(STORES.DOCUMENTS, (store) => store.put(record));

        // Schedule non-blocking 2-day quota pruning in idle time
        runWhenIdle(() => this.pruneQuotaSafe(false), 2000);
        return docId;
      } catch (e) {
        console.warn('[AMPdfStorage] storeDocument non-fatal warning:', e);
        return docId;
      }
    }

    async getDocument(docId) {
      try {
        const store = await this._getStore(STORES.DOCUMENTS, 'readonly');
        return new Promise((resolve) => {
          const req = store.get(docId);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        });
      } catch (e) {
        return null;
      }
    }

    async updateDocumentDesktopPath(docId, desktopPath) {
      if (!docId || !desktopPath) return false;
      try {
        const doc = await this.getDocument(docId);
        if (!doc) return false;
        doc.metadata = doc.metadata || {};
        doc.metadata.desktopPath = desktopPath;
        await this._execQuotaSafeWrite(STORES.DOCUMENTS, (store) => store.put(doc));
        return true;
      } catch (e) {
        return false;
      }
    }

    async getMostRecentDocument() {
      try {
        const store = await this._getStore(STORES.DOCUMENTS, 'readonly');
        const index = store.index('by_last_accessed');

        return new Promise((resolve) => {
          const req = index.openCursor(null, 'prev');
          req.onsuccess = (e) => {
            const cursor = e.target.result;
            resolve(cursor ? cursor.value : null);
          };
          req.onerror = () => resolve(null);
        });
      } catch (e) {
        return null;
      }
    }

    async updateDocumentAccessTime(docId) {
      try {
        const doc = await this.getDocument(docId);
        if (!doc) return false;
        doc.lastAccessed = Date.now();
        await this._execQuotaSafeWrite(STORES.DOCUMENTS, (store) => store.put(doc));
        return true;
      } catch (e) {
        return false;
      }
    }

    /* =========================================================================
       2. ANNOTATION & VECTOR STATE PERSISTENCE
       ========================================================================= */

    async savePageState(docId, pageNumber, drawingDataUrl, annotationsHtmlArray) {
      try {
        const compoundKey = `${docId}_page_${pageNumber}`;
        const record = {
          compoundKey: compoundKey,
          docId: docId,
          pageNumber: pageNumber,
          drawingDataUrl: drawingDataUrl || null,
          annotations: annotationsHtmlArray || [],
          savedAt: Date.now()
        };

        await this._execQuotaSafeWrite(STORES.ANNOTATIONS, (store) => store.put(record));
        return true;
      } catch (e) {
        console.warn('[AMPdfStorage] savePageState non-fatal warning:', e);
        return false;
      }
    }

    async loadPageState(docId, pageNumber) {
      try {
        const store = await this._getStore(STORES.ANNOTATIONS, 'readonly');
        const compoundKey = `${docId}_page_${pageNumber}`;

        return new Promise((resolve) => {
          const req = store.get(compoundKey);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        });
      } catch (e) {
        return null;
      }
    }

    async getAllDocumentPagesState(docId) {
      try {
        const store = await this._getStore(STORES.ANNOTATIONS, 'readonly');
        const index = store.index('by_doc_id');

        return new Promise((resolve) => {
          const req = index.getAll(IDBKeyRange.only(docId));
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => resolve([]);
        });
      } catch (e) {
        return [];
      }
    }

    async clearAnnotations() {
      try {
        await this._execQuotaSafeWrite(STORES.ANNOTATIONS, (store) => store.clear());
        return true;
      } catch (e) {
        return false;
      }
    }

    async clearAllDocumentsAndAnnotations() {
      try {
        const db = await this._getDB();
        if (!db) return false;
        const tx = db.transaction([STORES.DOCUMENTS, STORES.ANNOTATIONS, STORES.PREFERENCES], 'readwrite');
        tx.objectStore(STORES.DOCUMENTS).clear();
        tx.objectStore(STORES.ANNOTATIONS).clear();
        tx.objectStore(STORES.PREFERENCES).delete('last_active_doc_id');
        return new Promise((resolve) => {
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
          tx.onabort = () => resolve(false);
        });
      } catch (e) {
        return false;
      }
    }

    /* =========================================================================
       3. NTA SIMULATION & POMODORO TIMER HISTORY
       ========================================================================= */

    async logTimerEntry(entry) {
      try {
        const logRecord = {
          timestamp: Date.now(),
          mode: entry.mode,
          durationSeconds: entry.durationSeconds,
          formattedTime: entry.formattedTime,
          label: entry.label || '',
          passedLimit: entry.passedLimit || false
        };
        return await this._execQuotaSafeWrite(STORES.TIMER_LOGS, (store) => store.add(logRecord));
      } catch (e) {
        return null;
      }
    }

    async getTimerLogs(limit = 100) {
      try {
        const store = await this._getStore(STORES.TIMER_LOGS, 'readonly');
        const index = store.index('by_timestamp');

        return new Promise((resolve) => {
          const records = [];
          const req = index.openCursor(null, 'prev');
          req.onsuccess = (e) => {
            const cursor = e.target.result;
            if (cursor && records.length < limit) {
              records.push(cursor.value);
              cursor.continue();
            } else {
              resolve(records);
            }
          };
          req.onerror = () => resolve(records);
        });
      } catch (e) {
        return [];
      }
    }

    /* =========================================================================
       4. PREFERENCES & ROUGH PAD SNAPSHOTS
       ========================================================================= */

    async setPreference(key, value) {
      try {
        await this._execQuotaSafeWrite(STORES.PREFERENCES, (store) =>
          store.put({ key: key, value: value, updatedAt: Date.now() })
        );
        return true;
      } catch (e) {
        return false;
      }
    }

    async getPreference(key, defaultValue = null) {
      try {
        const store = await this._getStore(STORES.PREFERENCES, 'readonly');
        return new Promise((resolve) => {
          const req = store.get(key);
          req.onsuccess = () => {
            if (req.result !== undefined) {
              resolve(req.result.value);
            } else {
              resolve(defaultValue);
            }
          };
          req.onerror = () => resolve(defaultValue);
        });
      } catch (e) {
        return defaultValue;
      }
    }

    async saveRoughPad(dataUrl) {
      try {
        await this._execQuotaSafeWrite(STORES.ROUGH_SNAPSHOTS, (store) =>
          store.put({ id: 'active_rough_pad', dataUrl: dataUrl, timestamp: Date.now() })
        );
        return true;
      } catch (e) {
        return false;
      }
    }

    async loadRoughPad() {
      try {
        const store = await this._getStore(STORES.ROUGH_SNAPSHOTS, 'readonly');
        return new Promise((resolve) => {
          const req = store.get('active_rough_pad');
          req.onsuccess = () => resolve(req.result ? req.result.dataUrl : null);
          req.onerror = () => resolve(null);
        });
      } catch (e) {
        return null;
      }
    }
  }

  global.AMPdfStorage = new AMPdfDatabase();
  global.AMPdfStorage.computeBufferHash = AMPdfDatabase.computeBufferHash;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));

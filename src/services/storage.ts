import { PdfDocumentRecord, PageAnnotationState, AppSettings } from '../types';

const DB_NAME = 'AMPdfDB';
const DB_VERSION = 1;

const STORES = {
  DOCUMENTS: 'pdfDocuments',
  ANNOTATIONS: 'annotationStates',
  PREFERENCES: 'appPreferences',
  ROUGH_SNAPSHOTS: 'roughSnapshots'
};

const QUOTA_SAFE_PRUNE_TTL_MS = 6 * 60 * 60 * 1000; // 6 Hours
const SIX_HOURS_CLEANUP_MS = 6 * 60 * 60 * 1000; // 6 Hours

class StorageService {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private dbInstance: IDBDatabase | null = null;
  private pruneTimer: ReturnType<typeof setInterval> | null = null;
  private sixHourCleanupTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      this.startBackgroundSchedulers();
    }
  }

  private getDB(): Promise<IDBDatabase> {
    if (this.dbInstance) return Promise.resolve(this.dbInstance);
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        this.dbPromise = null;
        reject(new Error('IndexedDB not supported'));
        return;
      }

      let settled = false;
      const timeoutId = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.dbPromise = null;
          reject(new Error('IndexedDB open timeout'));
        }
      }, 4000);

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORES.DOCUMENTS)) {
          const docStore = db.createObjectStore(STORES.DOCUMENTS, { keyPath: 'id' });
          docStore.createIndex('by_last_accessed', 'lastAccessed', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORES.ANNOTATIONS)) {
          const annoStore = db.createObjectStore(STORES.ANNOTATIONS, { keyPath: 'compoundKey' });
          annoStore.createIndex('by_doc_id', 'docId', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORES.PREFERENCES)) {
          db.createObjectStore(STORES.PREFERENCES, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(STORES.ROUGH_SNAPSHOTS)) {
          db.createObjectStore(STORES.ROUGH_SNAPSHOTS, { keyPath: 'id' });
        }
      };

      request.onsuccess = (event) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        const db = (event.target as IDBOpenDBRequest).result;
        this.dbInstance = db;

        db.onversionchange = () => {
          db.close();
          this.dbInstance = null;
          this.dbPromise = null;
        };
        db.onclose = () => {
          this.dbInstance = null;
          this.dbPromise = null;
        };

        resolve(db);
      };

      request.onerror = (event) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        this.dbPromise = null;
        reject((event.target as IDBOpenDBRequest).error);
      };

      request.onblocked = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        this.dbPromise = null;
        reject(new Error('IndexedDB connection blocked'));
      };
    });

    return this.dbPromise;
  }

  private isActivePdfRendering(): boolean {
    if (typeof window === 'undefined') return false;
    const win = window as unknown as Record<string, unknown>;
    if (win._isRenderingPdfPage === true) return true;
    const overlay = document.getElementById('loadingOverlay');
    if (overlay && overlay.style.display && overlay.style.display !== 'none') {
      return true;
    }
    return false;
  }

  private scheduleWhenIdle(taskFn: () => void): void {
    const run = () => {
      if (this.isActivePdfRendering()) {
        setTimeout(run, 2500);
        return;
      }
      taskFn();
    };
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      (window as unknown as { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback(run, { timeout: 5000 });
    } else {
      setTimeout(run, 1000);
    }
  }

  private startBackgroundSchedulers(): void {
    // 1. 2-Day Quota-Safe Auto Pruning check
    setTimeout(() => {
      this.scheduleWhenIdle(() => {
        this.pruneQuotaSafe(QUOTA_SAFE_PRUNE_TTL_MS).catch(() => {});
      });
    }, 8000);

    if (this.pruneTimer) clearInterval(this.pruneTimer);
    this.pruneTimer = setInterval(() => {
      this.scheduleWhenIdle(() => {
        this.pruneQuotaSafe(QUOTA_SAFE_PRUNE_TTL_MS).catch(() => {});
      });
    }, 30 * 60 * 1000);

    // 2. 6-Hour Background Auto-Cleanup for PDF documents, canvas drawings & rough snapshots
    try {
      const lastCleanupRaw = localStorage.getItem('ampdf_last_6h_cleanup_ts');
      const now = Date.now();
      if (!lastCleanupRaw) {
        localStorage.setItem('ampdf_last_6h_cleanup_ts', String(now));
      } else if (now - Number(lastCleanupRaw) >= SIX_HOURS_CLEANUP_MS) {
        setTimeout(() => {
          this.scheduleWhenIdle(() => {
            this.autoCleanup6HoursData().catch(() => {});
          });
        }, 4000);
      }
    } catch {}

    if (this.sixHourCleanupTimer) clearInterval(this.sixHourCleanupTimer);
    this.sixHourCleanupTimer = setInterval(() => {
      this.scheduleWhenIdle(() => {
        this.autoCleanup6HoursData().catch(() => {});
      });
    }, SIX_HOURS_CLEANUP_MS);
  }

  /**
   * Quota-Safe Auto Pruning (2 Days default):
   * Cleans up stored PDFs, annotations, and rough snapshots older than 2 days
   * without blocking or affecting active PDF rendering.
   */
  async pruneQuotaSafe(maxAgeMs: number = QUOTA_SAFE_PRUNE_TTL_MS, forceEvenIfRecent = false): Promise<boolean> {
    if (!forceEvenIfRecent && this.isActivePdfRendering()) {
      return false;
    }
    try {
      const db = await this.getDB();
      const cutoff = Date.now() - maxAgeMs;
      const win = (typeof window !== 'undefined' ? window : {}) as Record<string, unknown>;
      const protectedIds = new Set<string>();
      if (typeof win.activeDocId === 'string') protectedIds.add(win.activeDocId);
      if (typeof win.currentDocumentChecksum === 'string') protectedIds.add(win.currentDocumentChecksum);

      await new Promise<void>((resolve) => {
        const tx = db.transaction([STORES.DOCUMENTS, STORES.ANNOTATIONS, STORES.ROUGH_SNAPSHOTS], 'readwrite');
        const docStore = tx.objectStore(STORES.DOCUMENTS);
        const annoStore = tx.objectStore(STORES.ANNOTATIONS);
        const roughStore = tx.objectStore(STORES.ROUGH_SNAPSHOTS);

        const docReq = docStore.openCursor();
        docReq.onsuccess = (e) => {
          const cursor = (e.target as IDBRequest<IDBCursorWithValue | null>).result;
          if (cursor) {
            const val = cursor.value as PdfDocumentRecord;
            const docId = val.id;
            const lastAcc = val.lastAccessed || 0;
            const shouldRemove = forceEvenIfRecent ? !protectedIds.has(docId) : (lastAcc < cutoff && !protectedIds.has(docId));
            if (shouldRemove) {
              cursor.delete();
              const annoIdx = annoStore.index('by_doc_id');
              const annoCursorReq = annoIdx.openCursor(IDBKeyRange.only(docId));
              annoCursorReq.onsuccess = (ev) => {
                const aCursor = (ev.target as IDBRequest<IDBCursorWithValue | null>).result;
                if (aCursor) {
                  aCursor.delete();
                  aCursor.continue();
                }
              };
            }
            cursor.continue();
          }
        };

        const allAnnoReq = annoStore.openCursor();
        allAnnoReq.onsuccess = (e) => {
          const cursor = (e.target as IDBRequest<IDBCursorWithValue | null>).result;
          if (cursor) {
            const val = cursor.value as { docId?: string; savedAt?: number; updatedAt?: number };
            const ts = val.savedAt || val.updatedAt || 0;
            const docId = val.docId || '';
            const shouldRemove = forceEvenIfRecent ? !protectedIds.has(docId) : (ts > 0 && ts < cutoff && !protectedIds.has(docId));
            if (shouldRemove) {
              cursor.delete();
            }
            cursor.continue();
          }
        };

        const roughReq = roughStore.openCursor();
        roughReq.onsuccess = (e) => {
          const cursor = (e.target as IDBRequest<IDBCursorWithValue | null>).result;
          if (cursor) {
            const val = cursor.value as { createdAt?: number };
            const ts = val.createdAt || 0;
            if (forceEvenIfRecent || (ts > 0 && ts < cutoff)) {
              cursor.delete();
            }
            cursor.continue();
          }
        };

        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 6-Hour Background Auto-Cleanup:
   * Automatically cleans stored PDF documents, canvas drawings, and rough snapshots every 6 hours.
   */
  async autoCleanup6HoursData(): Promise<boolean> {
    if (this.isActivePdfRendering()) {
      setTimeout(() => this.autoCleanup6HoursData().catch(() => {}), 5000);
      return false;
    }
    try {
      const db = await this.getDB();
      await new Promise<void>((resolve) => {
        const tx = db.transaction([STORES.DOCUMENTS, STORES.ANNOTATIONS, STORES.ROUGH_SNAPSHOTS], 'readwrite');
        tx.objectStore(STORES.DOCUMENTS).clear();
        tx.objectStore(STORES.ANNOTATIONS).clear();
        tx.objectStore(STORES.ROUGH_SNAPSHOTS).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      });
      try {
        localStorage.setItem('ampdf_last_6h_cleanup_ts', String(Date.now()));
      } catch {}
      return true;
    } catch {
      return false;
    }
  }

  async getAllDocuments(): Promise<PdfDocumentRecord[]> {
    try {
      const db = await this.getDB();
      return new Promise((resolve) => {
        const tx = db.transaction(STORES.DOCUMENTS, 'readonly');
        const store = tx.objectStore(STORES.DOCUMENTS);
        const req = store.getAll();
        req.onsuccess = () => resolve((req.result as PdfDocumentRecord[]) || []);
        req.onerror = () => resolve([]);
      });
    } catch {
      return [];
    }
  }

  async saveDocument(doc: PdfDocumentRecord): Promise<void> {
    try {
      const db = await this.getDB();
      const safeData = doc.data && doc.data.byteLength > 0 ? doc.data.slice(0) : doc.data;
      const recordToSave: PdfDocumentRecord = {
        ...doc,
        data: safeData,
        lastAccessed: Date.now()
      };
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORES.DOCUMENTS, 'readwrite');
        const store = tx.objectStore(STORES.DOCUMENTS);
        const req = store.put(recordToSave);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch (e: unknown) {
      const err = e as { name?: string } | null;
      if (err && (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED')) {
        await this.pruneQuotaSafe(QUOTA_SAFE_PRUNE_TTL_MS, true);
      } else {
        console.warn('Storage saveDocument error:', e);
      }
    }
  }

  async deleteDocument(id: string): Promise<void> {
    try {
      const db = await this.getDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction([STORES.DOCUMENTS, STORES.ANNOTATIONS], 'readwrite');
        const docStore = tx.objectStore(STORES.DOCUMENTS);
        docStore.delete(id);

        const annoStore = tx.objectStore(STORES.ANNOTATIONS);
        const index = annoStore.index('by_doc_id');
        const req = index.openCursor(IDBKeyRange.only(id));
        req.onsuccess = (e) => {
          const cursor = (e.target as IDBRequest).result;
          if (cursor) {
            cursor.delete();
            cursor.continue();
          }
        };

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (e) {
      console.warn('Storage deleteDocument error:', e);
    }
  }

  async getAnnotations(docId: string, pageNumber: number): Promise<PageAnnotationState | null> {
    try {
      const db = await this.getDB();
      const compoundKey = `${docId}_page_${pageNumber}`;
      return new Promise((resolve) => {
        const tx = db.transaction(STORES.ANNOTATIONS, 'readonly');
        const store = tx.objectStore(STORES.ANNOTATIONS);
        const req = store.get(compoundKey);
        req.onsuccess = () => {
          if (req.result && req.result.state) {
            resolve(req.result.state as PageAnnotationState);
          } else {
            resolve(null);
          }
        };
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  async saveAnnotations(docId: string, pageNumber: number, state: PageAnnotationState): Promise<void> {
    try {
      const db = await this.getDB();
      const compoundKey = `${docId}_page_${pageNumber}`;
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORES.ANNOTATIONS, 'readwrite');
        const store = tx.objectStore(STORES.ANNOTATIONS);
        const record = {
          compoundKey,
          docId,
          pageNumber,
          state,
          savedAt: Date.now()
        };
        const req = store.put(record);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch (e: unknown) {
      const err = e as { name?: string } | null;
      if (err && (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED')) {
        await this.pruneQuotaSafe(QUOTA_SAFE_PRUNE_TTL_MS, true);
      } else {
        console.warn('Storage saveAnnotations error:', e);
      }
    }
  }

  getSavedSettings(): Partial<AppSettings> {
    try {
      const data = localStorage.getItem('pdf_app_settings');
      if (data) return JSON.parse(data);
    } catch {}
    return {};
  }

  saveSettings(settings: AppSettings): void {
    try {
      localStorage.setItem('pdf_app_settings', JSON.stringify(settings));
    } catch {}
  }
}

export const storageService = new StorageService();

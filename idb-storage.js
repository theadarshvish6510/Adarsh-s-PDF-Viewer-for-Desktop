/**
 * AMPdfStorage: Enterprise IndexedDB Storage Engine (AMPdfDB v1)
 * High-performance, Promise-based, strictly typed transactional storage layer.
 */
(function (global) {
  'use strict';

  const DB_NAME = 'AMPdfDB';
  const DB_VERSION = 1;

  const STORES = {
    DOCUMENTS: 'pdfDocuments',
    ANNOTATIONS: 'annotationStates',
    TIMER_LOGS: 'timerHistory',
    PREFERENCES: 'appPreferences',
    ROUGH_SNAPSHOTS: 'roughSnapshots'
  };

  class AMPdfDatabase {
    constructor() {
      this.dbInstance = null;
      this.dbReadyPromise = this._initDatabase();
    }

    _initDatabase() {
      if (typeof indexedDB === 'undefined') {
        return Promise.resolve(null);
      }
      return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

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
          this.dbInstance = event.target.result;
          this.dbInstance.onversionchange = () => {
            this.dbInstance.close();
            this.dbInstance = null;
          };
          resolve(this.dbInstance);
          
          // NAYA CODE: App खुलते ही 12 घंटे पुराना डेटा डिलीट करने की कमांड
          this._autoCleanup12HoursData();
        };

        request.onerror = (event) => {
          reject(new Error(`IndexedDB open failed: ${event.target.error}`));
        };

        request.onblocked = () => {
          console.warn('[IndexedDB] Database open blocked: close all other tabs running AM PDF Studio.');
        };
      });
    }

    // NAYA CODE: 12 घंटे पुराना डेटा डिलीट करने वाला मुख्य फंक्शन यहाँ जोड़ा गया है
    async _autoCleanup12HoursData() {
      try {
        const db = await this.dbReadyPromise;
        const expirationMs = Date.now() - (12 * 60 * 60 * 1000); 
        const storesToClean = [STORES.DOCUMENTS, STORES.ANNOTATIONS, STORES.ROUGH_SNAPSHOTS];
        
        storesToClean.forEach(storeName => {
          const tx = db.transaction(storeName, 'readwrite');
          const store = tx.objectStore(storeName);
          const req = store.openCursor();
          
          req.onsuccess = (e) => {
            const cursor = e.target.result;
            if (cursor) {
              let time = cursor.value.lastAccessed || cursor.value.savedAt || cursor.value.timestamp;
              if (time && time < expirationMs) {
                cursor.delete(); 
              }
              cursor.continue();
            }
          };
        });
        console.log('[Auto-Cleanup] 12 घंटे पुराना PDF और ड्राइंग डेटा डिलीट हो गया है!');
      } catch (err) {
        console.warn('[Cleanup Error]', err);
      }
    }

    async _getStore(storeName, mode = 'readonly') {
      const db = await this.dbReadyPromise;
      const tx = db.transaction(storeName, mode);
      return tx.objectStore(storeName);
    }

    // SHA-256 Checksum Generator for Document Compound Keys
    static async computeBufferHash(arrayBuffer) {
      const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }

    /* =========================================================================
       1. PDF DOCUMENT STORE METHODS
       ========================================================================= */

    async storeDocument(docId, filename, arrayBuffer, totalPages, metadata = {}) {
      const store = await this._getStore(STORES.DOCUMENTS, 'readwrite');
      const record = {
        id: docId,
        filename: filename,
        data: arrayBuffer,
        totalPages: totalPages,
        byteLength: arrayBuffer.byteLength,
        lastAccessed: Date.now(),
        metadata: metadata
      };

      return new Promise((resolve, reject) => {
        const req = store.put(record);
        req.onsuccess = () => resolve(docId);
        req.onerror = (e) => reject(e.target.error);
      });
    }

    async getDocument(docId) {
      const store = await this._getStore(STORES.DOCUMENTS, 'readonly');
      return new Promise((resolve, reject) => {
        const req = store.get(docId);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = (e) => reject(e.target.error);
      });
    }

    async getMostRecentDocument() {
      const store = await this._getStore(STORES.DOCUMENTS, 'readonly');
      const index = store.index('by_last_accessed');

      return new Promise((resolve, reject) => {
        const req = index.openCursor(null, 'prev');
        req.onsuccess = (e) => {
          const cursor = e.target.result;
          if (cursor) {
            resolve(cursor.value);
          } else {
            resolve(null);
          }
        };
        req.onerror = (e) => reject(e.target.error);
      });
    }

    async updateDocumentAccessTime(docId) {
      const db = await this.dbReadyPromise;
      const tx = db.transaction(STORES.DOCUMENTS, 'readwrite');
      const store = tx.objectStore(STORES.DOCUMENTS);

      return new Promise((resolve, reject) => {
        const req = store.get(docId);
        req.onsuccess = () => {
          const data = req.result;
          if (data) {
            data.lastAccessed = Date.now();
            const updateReq = store.put(data);
            updateReq.onsuccess = () => resolve(true);
            updateReq.onerror = (e) => reject(e.target.error);
          } else {
            resolve(false);
          }
        };
        req.onerror = (e) => reject(e.target.error);
      });
    }

    /* =========================================================================
       2. ANNOTATION & VECTOR STATE PERSISTENCE
       ========================================================================= */

    async savePageState(docId, pageNumber, drawingDataUrl, annotationsHtmlArray) {
      const store = await this._getStore(STORES.ANNOTATIONS, 'readwrite');
      const compoundKey = `${docId}_page_${pageNumber}`;
      const record = {
        compoundKey: compoundKey,
        docId: docId,
        pageNumber: pageNumber,
        drawingDataUrl: drawingDataUrl || null,
        annotations: annotationsHtmlArray || [],
        savedAt: Date.now()
      };

      return new Promise((resolve, reject) => {
        const req = store.put(record);
        req.onsuccess = () => resolve(true);
        req.onerror = (e) => reject(e.target.error);
      });
    }

    async loadPageState(docId, pageNumber) {
      const store = await this._getStore(STORES.ANNOTATIONS, 'readonly');
      const compoundKey = `${docId}_page_${pageNumber}`;

      return new Promise((resolve, reject) => {
        const req = store.get(compoundKey);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = (e) => reject(e.target.error);
      });
    }

    async getAllDocumentPagesState(docId) {
      const store = await this._getStore(STORES.ANNOTATIONS, 'readonly');
      const index = store.index('by_doc_id');

      return new Promise((resolve, reject) => {
        const req = index.getAll(IDBKeyRange.only(docId));
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = (e) => reject(e.target.error);
      });
    }

    async clearAnnotations() {
      try {
        const store = await this._getStore(STORES.ANNOTATIONS, 'readwrite');
        return new Promise((resolve) => {
          const req = store.clear();
          req.onsuccess = () => resolve(true);
          req.onerror = () => resolve(false);
        });
      } catch (e) {
        return false;
      }
    }

    async clearAllDocumentsAndAnnotations() {
      try {
        const db = await this.dbReadyPromise;
        const tx = db.transaction([STORES.DOCUMENTS, STORES.ANNOTATIONS, STORES.PREFERENCES], 'readwrite');
        tx.objectStore(STORES.DOCUMENTS).clear();
        tx.objectStore(STORES.ANNOTATIONS).clear();
        tx.objectStore(STORES.PREFERENCES).delete('last_active_doc_id');
        return new Promise((resolve) => {
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        });
      } catch (e) {
        return false;
      }
    }

    /* =========================================================================
       3. NTA SIMULATION & POMODORO TIMER HISTORY
       ========================================================================= */

    async logTimerEntry(entry) {
      const store = await this._getStore(STORES.TIMER_LOGS, 'readwrite');
      const logRecord = {
        timestamp: Date.now(),
        mode: entry.mode,
        durationSeconds: entry.durationSeconds,
        formattedTime: entry.formattedTime,
        label: entry.label || '',
        passedLimit: entry.passedLimit || false
      };

      return new Promise((resolve, reject) => {
        const req = store.add(logRecord);
        req.onsuccess = () => resolve(req.result);
        req.onerror = (e) => reject(e.target.error);
      });
    }

    async getTimerLogs(limit = 100) {
      const store = await this._getStore(STORES.TIMER_LOGS, 'readonly');
      const index = store.index('by_timestamp');

      return new Promise((resolve, reject) => {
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
        req.onerror = (e) => reject(e.target.error);
      });
    }

    /* =========================================================================
       4. PREFERENCES & ROUGH PAD SNAPSHOTS
       ========================================================================= */

    async setPreference(key, value) {
      const store = await this._getStore(STORES.PREFERENCES, 'readwrite');
      return new Promise((resolve, reject) => {
        const req = store.put({ key: key, value: value, updatedAt: Date.now() });
        req.onsuccess = () => resolve(true);
        req.onerror = (e) => reject(e.target.error);
      });
    }

    async getPreference(key, defaultValue = null) {
      const store = await this._getStore(STORES.PREFERENCES, 'readonly');
      return new Promise((resolve, reject) => {
        const req = store.get(key);
        req.onsuccess = () => {
          if (req.result !== undefined) {
            resolve(req.result.value);
          } else {
            resolve(defaultValue);
          }
        };
        req.onerror = (e) => reject(e.target.error);
      });
    }

    async saveRoughPad(dataUrl) {
      const store = await this._getStore(STORES.ROUGH_SNAPSHOTS, 'readwrite');
      return new Promise((resolve, reject) => {
        const req = store.put({ id: 'active_rough_pad', dataUrl: dataUrl, timestamp: Date.now() });
        req.onsuccess = () => resolve(true);
        req.onerror = (e) => reject(e.target.error);
      });
    }

    async loadRoughPad() {
      const store = await this._getStore(STORES.ROUGH_SNAPSHOTS, 'readonly');
      return new Promise((resolve, reject) => {
        const req = store.get('active_rough_pad');
        req.onsuccess = () => resolve(req.result ? req.result.dataUrl : null);
        req.onerror = (e) => reject(e.target.error);
      });
    }
  }

  global.AMPdfStorage = new AMPdfDatabase();
  global.AMPdfStorage.computeBufferHash = AMPdfDatabase.computeBufferHash;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));

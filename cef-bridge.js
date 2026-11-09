/**
 * CEF Desktop Runtime IPC Bridge for Adarsh's PDF Viewer
 * Pure Rust Chromium Embedded Framework Native Integration
 */
(function(window) {
  'use strict';

  // Detect whether we are running inside the native Rust CEF shell
  const isCefNative = window.location.protocol === 'app:' || 
                      window.navigator.userAgent.includes('AdarshPdfViewerCEF') ||
                      typeof window.cefQuery === 'function';

  const CEF_IPC = {
    isCef: isCefNative,
    activeFilePath: null,
    listeners: new Set(),

    /**
     * System-Level Instant Save (Zero-Dialog Disk Overwrite)
     * Passes the modified ArrayBuffer / Uint8Array directly to Rust via zero-copy binary HTTP stream.
     */
    async savePdfDirect(arrayBufferOrUint8) {
      try {
        const buffer = arrayBufferOrUint8 instanceof Uint8Array ? arrayBufferOrUint8.buffer : arrayBufferOrUint8;
        const activeDoc = (window.openDocumentsList || []).find(d => d.id === window.activeDocId);
        const fileName = (activeDoc && activeDoc.filename) || window.originalFileName || 'Document.pdf';
        const targetPath = this.activeFilePath || (activeDoc && activeDoc.desktopPath) || window.currentDesktopFilePath || '';

        const response = await fetch('app://local/api/save', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/pdf',
            'X-File-Path': encodeURIComponent(targetPath),
            'X-File-Name': encodeURIComponent(fileName)
          },
          body: buffer
        });

        if (!response.ok) {
          const errText = await response.text();
          throw new Error(`Disk write failed (${response.status}): ${errText}`);
        }

        const result = await response.json();
        if (result.path) {
          this.activeFilePath = result.path;
          window.currentDesktopFilePath = result.path;
          if (activeDoc) activeDoc.desktopPath = result.path;
          if (window.AMPdfStorage && activeDoc && activeDoc.id && typeof window.AMPdfStorage.updateDocumentDesktopPath === 'function') {
            window.AMPdfStorage.updateDocumentDesktopPath(activeDoc.id, result.path).catch(() => {});
          }
        }
        return result;
      } catch (err) {
        console.error('[CEF IPC] Direct save failed:', err);
        return { success: false, error: err.message };
      }
    },

    /**
     * Trigger native file picker dialog in Rust
     */
    async openFileDialog() {
      try {
        const resp = await fetch('app://local/api/open', { method: 'POST' });
        if (!resp.ok) return null;
        const res = await resp.json();
        if (res && res.filePath) {
          await this.loadPdfFromPath(res.filePath, res.fileName);
          return res;
        }
        return null;
      } catch (err) {
        console.error('[CEF IPC] Open file dialog failed:', err);
        return null;
      }
    },

    /**
     * Check if a startup PDF was provided via Windows CLI / Explorer double-click
     */
    async checkStartupFile() {
      try {
        const resp = await fetch('app://local/api/startup-file');
        if (!resp.ok) return;
        const data = await resp.json();
        if (data && data.hasFile && data.path) {
          await this.loadPdfFromPath(data.path, data.name);
        }
      } catch (err) {
        console.warn('[CEF IPC] Startup file check ignored:', err);
      }
    },

    /**
     * Load a PDF from an absolute OS path
     */
    async loadPdfFromPath(filePath, fileName) {
      if (!filePath) return;
      this.activeFilePath = filePath;
      window.currentDesktopFilePath = filePath;
      try {
        const fileUrl = 'app://local/api/file?path=' + encodeURIComponent(filePath);
        const response = await fetch(fileUrl);
        if (!response.ok) throw new Error(`Could not load local file: ${response.statusText}`);
        const arrayBuffer = await response.arrayBuffer();
        const resolvedName = fileName || filePath.split(/[\\/]/).pop();
        
        const fileObj = new File([arrayBuffer], resolvedName, { type: 'application/pdf' });
        fileObj.desktopPath = filePath;

        if (typeof window.processAndMountPdfFile === 'function') {
          await window.processAndMountPdfFile(fileObj, false);
        }
      } catch (err) {
        console.error('[CEF IPC] Error loading PDF from path:', err);
      }
    },

    /**
     * Register a callback for incoming file requests (e.g., from Windows Named Pipe)
     */
    onOpenFile(callback) {
      if (typeof callback === 'function') {
        this.listeners.add(callback);
      }
    },

    /**
     * Called by Rust or window event when another instance sends a file via Named Pipe
     */
    triggerOpenFile(filePath) {
      this.loadPdfFromPath(filePath);
      this.listeners.forEach(cb => {
        try { cb(filePath); } catch (e) { console.error(e); }
      });
    }
  };

  window.__AM_CEF_IPC__ = CEF_IPC;

  // Global window hook called directly from Rust via CefFrame::ExecuteJavaScript
  window.__cefNativeOpenFile = function(filePath) {
    if (CEF_IPC && filePath) {
      CEF_IPC.triggerOpenFile(filePath);
    }
  };

  // Window bridge listener for named pipe messages pushed into DOM
  window.addEventListener('cef-open-file', (event) => {
    if (event.detail && event.detail.path) {
      CEF_IPC.triggerOpenFile(event.detail.path);
    }
  });

  // Auto-check for startup file on load
  if (isCefNative) {
    window.addEventListener('DOMContentLoaded', () => {
      setTimeout(() => CEF_IPC.checkStartupFile(), 350);
    });
  }

})(window);

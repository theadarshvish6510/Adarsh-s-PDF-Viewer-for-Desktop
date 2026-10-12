// Secure Context Bridge Preload Script for Adarsh's PDF Viewer (Electron)
// High-performance direct bridge between web renderer and native Node.js filesystem

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    isElectron: true,

    // High-speed native file reading
    readPdfFile: async (filePath) => {
        return await ipcRenderer.invoke('read-pdf-file', filePath);
    },

    // High-speed native file saving
    savePdfFile: async (targetPath, arrayBuffer) => {
        return await ipcRenderer.invoke('save-pdf-file', { targetPath, arrayBuffer });
    },

    // Native OS file dialogs
    showOpenDialog: async () => {
        return await ipcRenderer.invoke('show-open-dialog');
    },
    showSaveDialog: async (defaultName) => {
        return await ipcRenderer.invoke('show-save-dialog', defaultName);
    },

    // Startup & second-instance file opener
    getStartupFile: async () => {
        return await ipcRenderer.invoke('get-startup-file');
    },
    onOpenFile: (callback) => {
        if (typeof callback === 'function') {
            ipcRenderer.on('open-file-path', (event, filePath) => {
                callback(filePath);
            });
        }
    },

    // Native window controls
    minimize: () => ipcRenderer.invoke('window-minimize'),
    maximize: () => ipcRenderer.invoke('window-maximize'),
    close: () => ipcRenderer.invoke('window-close'),
    isMaximized: () => ipcRenderer.invoke('window-is-maximized')
});

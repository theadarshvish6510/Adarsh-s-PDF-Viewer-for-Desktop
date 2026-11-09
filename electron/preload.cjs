const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getStartupFile: () => ipcRenderer.invoke('get-startup-file'),
  getAutoStartup: () => ipcRenderer.invoke('get-auto-startup'),
  setAutoStartup: (enabled) => ipcRenderer.invoke('set-auto-startup', enabled),
  readPdfFile: (filePath) => ipcRenderer.invoke('read-pdf-file', filePath),
  showOpenDialog: () => ipcRenderer.invoke('show-open-dialog'),
  showSaveDialog: (defaultName) => ipcRenderer.invoke('show-save-dialog', defaultName),
  savePdfFile: (targetPath, arrayBuffer) => ipcRenderer.invoke('save-pdf-file', targetPath, arrayBuffer),
  onOpenFile: (callback) => {
    const subscription = (_event, filePath) => {
      if (typeof callback === 'function') callback(filePath);
    };
    ipcRenderer.on('open-file-path', subscription);
    return () => ipcRenderer.removeListener('open-file-path', subscription);
  }
});

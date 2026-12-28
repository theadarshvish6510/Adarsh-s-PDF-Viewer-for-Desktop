const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  openExternalUrl: (url) => ipcRenderer.invoke('open-external-url', url),
  checkGitHubUpdate: (payload) => ipcRenderer.invoke('check-github-update', payload),
  registerPdfDefault: () => ipcRenderer.invoke('register-pdf-default'),
  openDefaultAppsSettings: () => ipcRenderer.invoke('open-default-apps-settings'),
  getStartupFile: () => ipcRenderer.invoke('get-startup-file'),
  getAutoStartup: () => ipcRenderer.invoke('get-auto-startup'),
  setAutoStartup: (enabled) => ipcRenderer.invoke('set-auto-startup', enabled),
  readPdfFile: (filePath) => ipcRenderer.invoke('read-pdf-file', filePath),
  showOpenDialog: () => ipcRenderer.invoke('show-open-dialog'),
  showSaveDialog: (defaultName) => ipcRenderer.invoke('show-save-dialog', defaultName),
  savePdfFile: (targetPath, arrayBuffer) => ipcRenderer.invoke('save-pdf-file', targetPath, arrayBuffer),
  saveImageToSourceFolder: (payload) => ipcRenderer.invoke('save-image-to-source-folder', payload),
  setKioskMode: (enabled) => ipcRenderer.invoke('set-kiosk-mode', Boolean(enabled)),
  isKioskMode: () => ipcRenderer.invoke('is-kiosk-mode'),
  watchFolderForPdfs: (folderPath) => ipcRenderer.invoke('watch-folder-for-pdfs', folderPath),
  testPdfNotification: () => ipcRenderer.invoke('test-pdf-notification'),
  getPathForFile: (file) => {
    try {
      if (webUtils && typeof webUtils.getPathForFile === 'function') {
        return webUtils.getPathForFile(file);
      }
      return (file && file.path) || '';
    } catch (e) {
      return (file && file.path) || '';
    }
  },
  onOpenFile: (callback) => {
    const subscription = (_event, filePath) => {
      if (typeof callback === 'function') callback(filePath);
    };
    ipcRenderer.on('open-file-path', subscription);
    return () => ipcRenderer.removeListener('open-file-path', subscription);
  },
  onKioskModeChanged: (callback) => {
    const subscription = (_event, isKiosk) => {
      if (typeof callback === 'function') callback(Boolean(isKiosk));
    };
    ipcRenderer.on('kiosk-mode-changed', subscription);
    return () => ipcRenderer.removeListener('kiosk-mode-changed', subscription);
  },
  onNewPdfDetected: (callback) => {
    const subscription = (_event, info) => {
      if (typeof callback === 'function') callback(info);
    };
    ipcRenderer.on('new-pdf-detected', subscription);
    return () => ipcRenderer.removeListener('new-pdf-detected', subscription);
  },
  onOpenSettings: (callback) => {
    const subscription = () => {
      if (typeof callback === 'function') callback();
    };
    ipcRenderer.on('open-settings-panel', subscription);
    return () => ipcRenderer.removeListener('open-settings-panel', subscription);
  }
});

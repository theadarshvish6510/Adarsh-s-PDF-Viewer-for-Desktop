const { app, BrowserWindow, ipcMain, dialog, Tray, Menu, nativeImage, Notification, screen, shell } = require('electron');
const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

// Set AppUserModelID on Windows so system notifications display cleanly
if (process.platform === 'win32') {
  app.setAppUserModelId('com.adarsh.pdfviewer');
}

// Global main-process crash resilience so transient OS/IPC errors never bring down the app
process.on('uncaughtException', (err) => {
  console.error('[Electron Uncaught Exception]', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[Electron Unhandled Rejection]', reason);
});

const APP_VERSION = '2.3.6';
let mainWindow = null;
let tray = null;
let isQuitting = false;
let startupFilePath = null;

// Background PDF watcher state
const activeWatchers = new Map(); // folderPath -> FSWatcher
const knownPdfFiles = new Set(); // lowercase resolved paths already seen
const MAX_KNOWN_PDF_ENTRIES = 10000;
const pendingPdfTimers = new Map(); // lowercase resolved path -> timeoutId
const recentlySavedPaths = new Map(); // lowercase resolved path -> timestamp
const activeToastWindows = new Set();

function rememberKnownPdfFile(fileKey) {
  if (!fileKey) return;
  if (knownPdfFiles.size >= MAX_KNOWN_PDF_ENTRIES && !knownPdfFiles.has(fileKey)) {
    const oldest = knownPdfFiles.values().next().value;
    if (oldest) knownPdfFiles.delete(oldest);
  }
  knownPdfFiles.add(fileKey);
}

// Helper to resolve main app icon (Window, Taskbar, Tray & Notifications) — separate from File Explorer .pdf icon
function resolveAppIconPath() {
  const candidates = process.platform === 'win32'
    ? ['../icon-512.png', '../icon-192.png', '../favicon.ico', '../pdf-file-icon.ico']
    : ['../icon-512.png', '../icon-192.png', '../favicon.ico', '../pdf-file-icon-256.png'];
  for (const rel of candidates) {
    const full = path.join(__dirname, rel);
    if (fs.existsSync(full)) return full;
  }
  return undefined;
}

// Helper to resolve standalone PDF file icon on disk for Windows File Explorer (.pdf DefaultIcon)
function resolvePdfFileIconPath() {
  const candidates = [
    process.resourcesPath ? path.join(process.resourcesPath, 'pdf-file-icon.ico') : '',
    path.join(path.dirname(process.execPath), 'resources', 'pdf-file-icon.ico'),
    path.join(__dirname, '..', 'pdf-file-icon.ico')
  ];
  for (const full of candidates) {
    if (full && fs.existsSync(full)) return full;
  }
  return '';
}

// Configure Auto-Startup on OS Login (Windows, macOS, and Linux XDG autostart)
function setAutoStartupEnabled(enabled = true) {
  try {
    if (process.platform === 'win32' || process.platform === 'darwin') {
      app.setLoginItemSettings({
        openAtLogin: Boolean(enabled),
        openAsHidden: false,
        path: process.execPath,
        args: ['--autostart']
      });
    } else if (process.platform === 'linux') {
      const autostartDir = path.join(os.homedir(), '.config', 'autostart');
      const desktopFile = path.join(autostartDir, 'adarsh-pdf-studio.desktop');
      if (enabled) {
        fs.mkdirSync(autostartDir, { recursive: true });
        const iconPath = resolveAppIconPath() || '';
        const desktopEntry = [
          '[Desktop Entry]',
          'Type=Application',
          'Version=1.0',
          "Name=Adarsh's PDF Studio",
          'Comment=High-performance Material Design 3 PDF Viewer and Editor',
          `Exec="${process.execPath}" --autostart`,
          `Icon=${iconPath}`,
          'Terminal=false',
          'StartupNotify=false',
          'X-GNOME-Autostart-enabled=true'
        ].join('\n');
        fs.writeFileSync(desktopFile, desktopEntry, 'utf8');
      } else if (fs.existsSync(desktopFile)) {
        fs.unlinkSync(desktopFile);
      }
    }
  } catch (err) {
    console.warn('[Electron Auto-Startup] Failed to configure login item:', err);
  }
}

function isAutoStartupEnabled() {
  try {
    if (process.platform === 'win32' || process.platform === 'darwin') {
      return Boolean(app.getLoginItemSettings().openAtLogin);
    } else if (process.platform === 'linux') {
      const desktopFile = path.join(os.homedir(), '.config', 'autostart', 'adarsh-pdf-studio.desktop');
      return fs.existsSync(desktopFile);
    }
  } catch (e) {}
  return true;
}

function showAndFocusMainWindow() {
  if (!mainWindow) {
    createWindow();
    return;
  }
  if (!mainWindow.isVisible()) {
    mainWindow.show();
  }
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  if (!mainWindow.isKiosk() && !mainWindow.isFullScreen()) {
    mainWindow.maximize();
  }
  mainWindow.focus();
}

function openPdfInMainWindow(filePath) {
  if (!filePath) return;
  showAndFocusMainWindow();
  if (mainWindow && mainWindow.webContents) {
    if (mainWindow.webContents.isLoading()) {
      mainWindow.webContents.once('did-finish-load', () => {
        if (mainWindow && mainWindow.webContents) {
          mainWindow.webContents.send('open-file-path', filePath);
        }
      });
    } else {
      mainWindow.webContents.send('open-file-path', filePath);
    }
  } else {
    startupFilePath = filePath;
  }
}

function setWindowKioskMode(enabled) {
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  try {
    if (enabled) {
      if (!mainWindow.isVisible()) mainWindow.show();
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.setKiosk(true);
      if (!mainWindow.isKiosk() && !mainWindow.isFullScreen()) {
        mainWindow.setFullScreen(true);
      }
      mainWindow.focus();
    } else {
      if (mainWindow.isKiosk()) {
        mainWindow.setKiosk(false);
      }
      if (mainWindow.isFullScreen()) {
        mainWindow.setFullScreen(false);
      }
      mainWindow.maximize();
    }
    const nowKiosk = Boolean(mainWindow.isKiosk() || mainWindow.isFullScreen());
    if (mainWindow.webContents && !mainWindow.webContents.isDestroyed()) {
      mainWindow.webContents.send('kiosk-mode-changed', nowKiosk);
    }
    return nowKiosk;
  } catch (err) {
    console.warn('[Electron Kiosk] Failed toggling kiosk mode:', err);
    return false;
  }
}

// ==========================================
// BACKGROUND PDF WATCHER & SYSTEM NOTIFICATIONS
// ==========================================

function markRecentlySaved(filePath) {
  if (!filePath) return;
  const key = path.resolve(filePath).toLowerCase();
  recentlySavedPaths.set(key, Date.now());
  rememberKnownPdfFile(key);
}

function isRecentlySaved(filePath) {
  const key = path.resolve(filePath).toLowerCase();
  const ts = recentlySavedPaths.get(key);
  if (!ts) return false;
  if (Date.now() - ts < 6000) return true;
  recentlySavedPaths.delete(key);
  return false;
}

function isAppInBackground() {
  if (!mainWindow || mainWindow.isDestroyed()) return true;
  return !mainWindow.isVisible() || mainWindow.isMinimized() || !mainWindow.isFocused();
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Convert local PNG icon into inline data URL so sandboxed data: toast windows render crisp real icons offline
function readIconDataUrl(relName) {
  try {
    const candidates = [
      path.join(__dirname, '..', relName),
      path.join(process.resourcesPath || '', relName)
    ];
    for (const p of candidates) {
      if (p && fs.existsSync(p)) {
        const buf = fs.readFileSync(p);
        return `data:image/png;base64,${buf.toString('base64')}`;
      }
    }
  } catch (e) {}
  return '';
}

// Custom bottom-right APViewer notification banner (matches user screenshot exactly, no OS system notification)
function showInteractivePdfToast(filePath, options = {}) {
  try {
    const isTest = Boolean(options && options.isTest);
    const fileName = (options && options.fileName) || path.basename(filePath);
    const rawFolder = (options && options.folder) || path.dirname(filePath);
    const folderDisplay = rawFolder.length > 48 ? rawFolder.slice(0, 45) + '...' : rawFolder;

    const appIconUrl = readIconDataUrl('icon-192.png');
    const pdfIconUrl = readIconDataUrl('pdf-file-icon-48.png') || readIconDataUrl('pdf-file-icon-64.png');

    const appIconHtml = appIconUrl
      ? `<img src="${appIconUrl}" alt="" class="app-icon" />`
      : `<svg class="app-icon" viewBox="0 0 24 24" fill="none"><rect width="24" height="24" rx="5" fill="#e53935"/><path d="M6 7l3 10 3-6 3 6 3-10" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

    const pdfIconHtml = pdfIconUrl
      ? `<img src="${pdfIconUrl}" alt="PDF" class="pdf-icon" />`
      : `<div class="pdf-icon pdf-fallback">PDF</div>`;

    const display = screen.getPrimaryDisplay();
    const { width: workW, height: workH, x: workX, y: workY } = display.workArea;

    const toastW = 480;
    const toastH = 152;
    const offsetIndex = activeToastWindows.size;
    const posX = workX + workW - toastW - 18;
    const posY = Math.max(workY + 18, workY + workH - toastH - 18 - offsetIndex * (toastH + 10));

    const toastWin = new BrowserWindow({
      width: toastW,
      height: toastH,
      x: posX,
      y: posY,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true
      }
    });

    activeToastWindows.add(toastWin);
    const toastId = `pdf_toast_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const closeToast = () => {
      if (toastWin && !toastWin.isDestroyed()) {
        toastWin.close();
      }
      activeToastWindows.delete(toastWin);
    };

    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; }
  body { background: transparent; overflow: hidden; padding: 6px; user-select: none; }
  .card {
    background: #232528;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 12px;
    padding: 18px 20px 18px;
    color: #f3f4f6;
    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.6);
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-height: 136px;
    justify-content: space-between;
    animation: slideIn 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  @keyframes slideIn {
    from { opacity: 0; transform: translateY(12px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .top-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .top-left {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }
  .app-icon {
    width: 22px;
    height: 22px;
    border-radius: 5px;
    object-fit: cover;
    flex-shrink: 0;
  }
  .title {
    font-size: 15.5px;
    font-weight: 700;
    color: #ffffff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    letter-spacing: 0.1px;
  }
  .top-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }
  .icon-btn {
    width: 28px;
    height: 28px;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: #b0b5bd;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background 0.15s ease, color 0.15s ease;
  }
  .icon-btn:hover {
    background: rgba(255, 255, 255, 0.1);
    color: #ffffff;
  }
  .bottom-row {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .pdf-icon {
    width: 46px;
    height: 46px;
    border-radius: 8px;
    object-fit: contain;
    flex-shrink: 0;
  }
  .pdf-fallback {
    background: #e23d4f;
    color: #fff;
    font-size: 12px;
    font-weight: 900;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .meta {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .file-name {
    font-size: 14px;
    font-weight: 600;
    color: #f3f4f6;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .folder-path {
    font-size: 12.5px;
    color: #9ca3af;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .right-controls {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
  }
  .folder-btn {
    width: 34px;
    height: 34px;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: #b8bec7;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background 0.15s ease, color 0.15s ease;
  }
  .folder-btn:hover {
    background: rgba(255, 255, 255, 0.1);
    color: #ffffff;
  }
  .btn-open {
    border: none;
    cursor: pointer;
    height: 35px;
    padding: 0 24px;
    border-radius: 6px;
    background: #59c2ff;
    color: #0e141b;
    font-size: 13.5px;
    font-weight: 700;
    transition: filter 0.15s ease, transform 0.1s ease;
  }
  .btn-open:hover {
    filter: brightness(1.08);
  }
  .btn-open:active {
    transform: scale(0.97);
  }
</style>
</head>
<body>
  <div class="card" id="toastCard">
    <div class="top-row">
      <div class="top-left">
        ${appIconHtml}
        <div class="title">APViewer detect a new pdf file</div>
      </div>
      <div class="top-actions">
        <button class="icon-btn" id="btnSettings" title="Notification Settings">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
        </button>
        <button class="icon-btn" id="btnDismiss" title="Close">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    </div>
    <div class="bottom-row">
      ${pdfIconHtml}
      <div class="meta">
        <div class="file-name" title="${escapeHtml(fileName)}">${escapeHtml(fileName)}</div>
        <div class="folder-path" title="${escapeHtml(rawFolder)}">${escapeHtml(folderDisplay)}</div>
      </div>
      <div class="right-controls">
        <button class="folder-btn" id="btnFolder" title="Open File Location">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
        </button>
        <button class="btn-open" id="btnOpen">Open</button>
      </div>
    </div>
  </div>
  <script>
    const card = document.getElementById('toastCard');
    document.getElementById('btnOpen').addEventListener('click', () => { window.location.hash = 'action-open'; });
    document.getElementById('btnFolder').addEventListener('click', () => { window.location.hash = 'action-folder'; });
    document.getElementById('btnSettings').addEventListener('click', () => { window.location.hash = 'action-settings'; });
    document.getElementById('btnDismiss').addEventListener('click', () => { window.location.hash = 'action-dismiss'; });
    card.addEventListener('mouseenter', () => { window.location.hash = 'action-hover-enter'; });
    card.addEventListener('mouseleave', () => { window.location.hash = 'action-hover-leave'; });
  </script>
</body>
</html>`;

    let autoCloseTimer = null;
    const clearAutoClose = () => {
      if (autoCloseTimer) {
        clearTimeout(autoCloseTimer);
        autoCloseTimer = null;
      }
    };

    const scheduleAutoClose = (delayMs = 2000) => {
      clearAutoClose();
      autoCloseTimer = setTimeout(() => {
        closeToast();
      }, delayMs);
    };

    toastWin.webContents.on('did-navigate-in-page', (_ev, url) => {
      if (url.endsWith('#action-open')) {
        closeToast();
        if (!isTest && filePath) {
          openPdfInMainWindow(filePath);
        } else if (mainWindow && !mainWindow.isDestroyed()) {
          if (mainWindow.isMinimized()) mainWindow.restore();
          mainWindow.show();
          mainWindow.focus();
        }
      } else if (url.endsWith('#action-folder')) {
        try {
          if (!isTest && filePath && fs.existsSync(filePath)) {
            shell.showItemInFolder(filePath);
          } else if (rawFolder && fs.existsSync(rawFolder)) {
            shell.openPath(rawFolder);
          }
        } catch (e) {}
        closeToast();
      } else if (url.endsWith('#action-settings')) {
        closeToast();
        if (mainWindow && !mainWindow.isDestroyed()) {
          if (mainWindow.isMinimized()) mainWindow.restore();
          mainWindow.show();
          mainWindow.focus();
          mainWindow.webContents.send('open-settings-panel');
        }
      } else if (url.endsWith('#action-dismiss')) {
        closeToast();
      } else if (url.endsWith('#action-hover-enter')) {
        clearAutoClose();
      } else if (url.endsWith('#action-hover-leave')) {
        scheduleAutoClose(2000);
      }
    });

    toastWin.once('ready-to-show', () => {
      if (!toastWin.isDestroyed()) {
        toastWin.showInactive();
        // Auto-dismiss strictly after 2 seconds when not hovered
        scheduleAutoClose(2000);
      }
    });

    toastWin.on('closed', () => {
      clearAutoClose();
      activeToastWindows.delete(toastWin);
    });

    toastWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}#${toastId}`);

    // Fallback safety timer in case ready-to-show is delayed
    scheduleAutoClose(2600);

    return () => {
      clearAutoClose();
      closeToast();
    };
  } catch (err) {
    console.warn('[Electron Toast] Custom banner error:', err);
    return () => {};
  }
}

function triggerNewPdfNotification(filePath) {
  const fileName = path.basename(filePath);

  // Show ONLY the custom APViewer bottom-right notification banner (no OS system notification!)
  showInteractivePdfToast(filePath);

  // Also inform renderer if alive
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
    mainWindow.webContents.send('new-pdf-detected', {
      filePath,
      fileName,
      folder: path.dirname(filePath)
    });
  }
}

function watchFolderForNewPdfs(folderPath) {
  if (!folderPath || typeof folderPath !== 'string') return;
  let resolvedDir;
  try {
    const resolvedInput = path.resolve(folderPath);
    if (!fs.existsSync(resolvedInput)) return;
    const stat = fs.statSync(resolvedInput);
    // Support both folder paths AND PDF file paths (automatically watch parent folder)
    resolvedDir = stat.isDirectory() ? resolvedInput : path.dirname(resolvedInput);
    if (!fs.existsSync(resolvedDir) || !fs.statSync(resolvedDir).isDirectory()) return;
  } catch (e) {
    return;
  }

  const dirKey = resolvedDir.toLowerCase();
  if (activeWatchers.has(dirKey)) return;

  // Snapshot existing PDFs in this directory so only newly arriving PDFs trigger notifications
  try {
    const entries = fs.readdirSync(resolvedDir);
    for (const entry of entries) {
      if (entry.toLowerCase().endsWith('.pdf')) {
        rememberKnownPdfFile(path.join(resolvedDir, entry).toLowerCase());
      }
    }
  } catch (e) {}

  try {
    const watcher = fs.watch(resolvedDir, { persistent: false }, (_eventType, filename) => {
      if (!filename) return;
      const strName = String(filename);
      if (!strName.toLowerCase().endsWith('.pdf')) return;
      if (strName.startsWith('.') || strName.startsWith('~')) return;

      const fullPath = path.join(resolvedDir, strName);
      const fileKey = fullPath.toLowerCase();

      if (knownPdfFiles.has(fileKey) || isRecentlySaved(fullPath)) return;

      if (pendingPdfTimers.has(fileKey)) {
        clearTimeout(pendingPdfTimers.get(fileKey));
      }

      // Debounce briefly so downloads finish flushing before we inspect and notify
      const timer = setTimeout(() => {
        pendingPdfTimers.delete(fileKey);
        try {
          if (!fs.existsSync(fullPath)) return;
          const stat = fs.statSync(fullPath);
          if (!stat.isFile() || stat.size < 64) return;
          if (knownPdfFiles.has(fileKey) || isRecentlySaved(fullPath)) return;

          rememberKnownPdfFile(fileKey);

          if (isAppInBackground()) {
            triggerNewPdfNotification(fullPath);
          }
        } catch (err) {}
      }, 700);

      pendingPdfTimers.set(fileKey, timer);
    });

    watcher.on('error', () => {
      try { watcher.close(); } catch (e) {}
      activeWatchers.delete(dirKey);
    });

    activeWatchers.set(dirKey, watcher);
  } catch (err) {
    console.warn('[Electron Watcher] Unable to watch folder:', resolvedDir, err.message);
  }
}

function startDefaultBackgroundPdfWatchers() {
  const dirs = [];
  for (const key of ['downloads', 'desktop', 'documents']) {
    try {
      const p = app.getPath(key);
      if (p) dirs.push(p);
    } catch (e) {}
  }
  dirs.forEach(watchFolderForNewPdfs);
}

function createSystemTray() {
  if (tray) return tray;
  try {
    const iconPath = resolveAppIconPath();
    let trayImage = iconPath ? nativeImage.createFromPath(iconPath) : nativeImage.createEmpty();
    if (!trayImage.isEmpty() && process.platform !== 'win32') {
      trayImage = trayImage.resize({ width: 22, height: 22 });
    }

    tray = new Tray(trayImage);
    tray.setToolTip(`Adarsh's PDF Studio v${APP_VERSION}`);

    const updateTrayMenu = () => {
      const contextMenu = Menu.buildFromTemplate([
        {
          label: "Open Adarsh's PDF Studio",
          click: () => showAndFocusMainWindow()
        },
        {
          type: 'separator'
        },
        {
          label: 'Auto-Start on System Boot',
          type: 'checkbox',
          checked: isAutoStartupEnabled(),
          click: (menuItem) => {
            setAutoStartupEnabled(menuItem.checked);
            updateTrayMenu();
          }
        },
        {
          type: 'separator'
        },
        {
          label: 'Quit Completely',
          click: () => {
            isQuitting = true;
            app.quit();
          }
        }
      ]);
      tray.setContextMenu(contextMenu);
    };

    updateTrayMenu();

    tray.on('click', () => {
      showAndFocusMainWindow();
    });

    tray.on('double-click', () => {
      showAndFocusMainWindow();
    });

    return tray;
  } catch (err) {
    console.warn('[Electron Tray] Could not initialize system tray:', err);
    return null;
  }
}

// Helper to extract .pdf argument from argv (handles Windows shell association & drag-drop)
function extractPdfArg(argv) {
  if (!argv || argv.length < 2) return null;
  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i];
    if (arg && !arg.startsWith('--') && !arg.startsWith('-') && arg.toLowerCase().endsWith('.pdf')) {
      try {
        if (fs.existsSync(arg)) {
          return path.resolve(arg);
        }
      } catch (e) {}
    }
  }
  return null;
}

// Single-Instance Lock: Ensures only one instance runs and secondary launches pass file to active instance
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  // Capture initial startup file from process.argv
  startupFilePath = extractPdfArg(process.argv);

  app.on('second-instance', (_event, commandLine) => {
    const newFilePath = extractPdfArg(commandLine);
    if (newFilePath) {
      openPdfInMainWindow(newFilePath);
    } else {
      showAndFocusMainWindow();
    }
  });

  // macOS open-file event handler
  app.on('open-file', (event, filePath) => {
    event.preventDefault();
    if (mainWindow && mainWindow.webContents) {
      openPdfInMainWindow(filePath);
    } else {
      startupFilePath = filePath;
    }
  });

  app.on('before-quit', () => {
    isQuitting = true;
    activeWatchers.forEach((w) => {
      try { w.close(); } catch (e) {}
    });
    activeWatchers.clear();
    pendingPdfTimers.forEach((t) => {
      try { clearTimeout(t); } catch (e) {}
    });
    pendingPdfTimers.clear();
    activeToastWindows.forEach((win) => {
      try { if (win && !win.isDestroyed()) win.close(); } catch (e) {}
    });
    activeToastWindows.clear();
  });

  app.whenReady().then(() => {
    setAutoStartupEnabled(true);
    ensureDefaultPdfAssociationWindows();
    createSystemTray();
    createWindow();
    startDefaultBackgroundPdfWatchers();
  });
}

function createWindow() {
  const iconPath = resolveAppIconPath();

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 800,
    minHeight: 560,
    title: "Adarsh's PDF Studio",
    backgroundColor: '#09030B', // M3 surface color: zero white flash on boot
    icon: iconPath,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false, // Allows local file:// access to load pdfium.wasm, workers, and assets
      allowRunningInsecureContent: false,
      backgroundThrottling: false // Ensures background watchers & timers run reliably while in tray
    }
  });

  // Always open in maximized screen when launching app
  mainWindow.maximize();

  // Clear any existing service workers or stale cache so local assets load directly without intercept
  try {
    mainWindow.webContents.session.clearStorageData({
      storages: ['serviceworkers', 'cachestorage']
    });
  } catch (e) {}

  // Load the production index.html directly
  const htmlPath = path.join(__dirname, '../index.html');
  mainWindow.loadFile(htmlPath);

  // Sync renderer when leaving fullscreen/kiosk natively
  mainWindow.on('leave-full-screen', () => {
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
      mainWindow.webContents.send('kiosk-mode-changed', Boolean(mainWindow.isKiosk()));
    }
  });

  // Intercept window close: keep running in background system tray instead of closing
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      if (mainWindow.isKiosk()) mainWindow.setKiosk(false);
      if (mainWindow.isFullScreen()) mainWindow.setFullScreen(false);
      if (!tray) {
        createSystemTray();
      }
      mainWindow.hide();
      return false;
    }
  });

  // Automatic recovery if renderer process crashes or becomes unresponsive under extreme memory load
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error('[Electron Renderer Crashed]', details && details.reason);
    if (!isQuitting && mainWindow && !mainWindow.isDestroyed()) {
      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.loadFile(htmlPath).catch(() => {});
        }
      }, 400);
    }
  });

  mainWindow.on('unresponsive', () => {
    console.warn('[Electron MainWindow] Renderer became temporarily unresponsive');
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ==========================================
// IPC HANDLERS FOR NATIVE PDF FILE ACCESS
// ==========================================

// 1. Get initial startup file if opened via double-click / context menu
ipcMain.handle('get-startup-file', () => {
  const file = startupFilePath;
  startupFilePath = null; // Return once
  return file;
});

// Keep HKCU Windows .pdf ProgID & OpenWithProgids registered so PDF files default cleanly to this app
function ensureDefaultPdfAssociationWindows() {
  if (process.platform !== 'win32' || !app.isPackaged) return false;
  try {
    const exePath = process.execPath;
    const progId = 'AdarshPdfStudio.PDF';
    const exeName = path.basename(exePath);
    const pdfIconPath = resolvePdfFileIconPath();
    const defaultIconValue = pdfIconPath ? `"${pdfIconPath}",0` : `"${exePath}",0`;
    const cmds = [
      ['add', `HKCU\\Software\\Classes\\${progId}`, '/ve', '/d', "PDF Document (Adarsh PDF Studio)", '/f'],
      ['add', `HKCU\\Software\\Classes\\${progId}`, '/v', 'FriendlyTypeName', '/d', 'PDF Document', '/f'],
      ['add', `HKCU\\Software\\Classes\\${progId}\\DefaultIcon`, '/ve', '/d', defaultIconValue, '/f'],
      ['add', `HKCU\\Software\\Classes\\${progId}\\shell\\open\\command`, '/ve', '/d', `"${exePath}" "%1"`, '/f'],
      ['add', 'HKCU\\Software\\Classes\\.pdf', '/ve', '/d', progId, '/f'],
      ['add', 'HKCU\\Software\\Classes\\.pdf', '/v', 'Content Type', '/d', 'application/pdf', '/f'],
      ['add', 'HKCU\\Software\\Classes\\.pdf\\OpenWithProgids', '/v', progId, '/d', '', '/f'],
      ['add', 'HKCU\\Software\\AdarshPdfStudio\\Capabilities', '/v', 'ApplicationName', '/d', "Adarsh's PDF Studio", '/f'],
      ['add', 'HKCU\\Software\\AdarshPdfStudio\\Capabilities', '/v', 'ApplicationDescription', '/d', 'High-performance Material Design 3 PDF Viewer and Editor', '/f'],
      ['add', 'HKCU\\Software\\AdarshPdfStudio\\Capabilities\\FileAssociations', '/v', '.pdf', '/d', progId, '/f'],
      ['add', 'HKCU\\Software\\RegisteredApplications', '/v', 'AdarshPdfStudio', '/d', 'Software\\AdarshPdfStudio\\Capabilities', '/f'],
      ['add', `HKCU\\Software\\Classes\\Applications\\${exeName}`, '/v', 'FriendlyAppName', '/d', "Adarsh's PDF Studio", '/f'],
      ['add', `HKCU\\Software\\Classes\\Applications\\${exeName}\\SupportedTypes`, '/v', '.pdf', '/d', '', '/f'],
      ['add', `HKCU\\Software\\Classes\\Applications\\${exeName}\\shell\\open\\command`, '/ve', '/d', `"${exePath}" "%1"`, '/f']
    ];
    cmds.forEach((args) => {
      try {
        execFile('reg.exe', args, { windowsHide: true }, () => {});
      } catch (e) {}
    });
    return true;
  } catch (err) {
    console.warn('[Electron PDF Association] Failed registering HKCU ProgID:', err);
    return false;
  }
}

// 1a. Get application version
ipcMain.handle('get-app-version', () => {
  return app.getVersion() || APP_VERSION;
});

// 1a-2. Open external link safely in user's default browser (e.g. GitHub release installer download)
ipcMain.handle('open-external-url', async (_event, targetUrl) => {
  try {
    if (!targetUrl || typeof targetUrl !== 'string') return false;
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    await shell.openExternal(parsed.toString());
    return true;
  } catch (err) {
    console.warn('[Electron IPC] Failed opening external URL:', err);
    return false;
  }
});

// 1a-3. Check latest GitHub release in main process (avoids renderer CORS limits)
ipcMain.handle('check-github-update', async (_event, { owner, repo }) => {
  try {
    const cleanOwner = encodeURIComponent(String(owner || 'theadarshvish6510').trim());
    const cleanRepo = String(repo || '').trim();
    const headers = {
      'Accept': 'application/vnd.github+json',
      'User-Agent': `AdarshPdfStudio/${APP_VERSION}`
    };

    const fetchJson = async (url) => {
      const resp = await fetch(url, { headers });
      if (!resp.ok) return null;
      return resp.json();
    };

    // If explicit repo provided, query its latest release directly
    if (cleanRepo) {
      const rel = await fetchJson(`https://api.github.com/repos/${cleanOwner}/${encodeURIComponent(cleanRepo)}/releases/latest`);
      if (rel && rel.tag_name) return { ok: true, repo: cleanRepo, release: rel };
    }

    // Otherwise auto-discover the user's PDF viewer repository and find the newest release
    const repos = await fetchJson(`https://api.github.com/users/${cleanOwner}/repos?sort=updated&per_page=20`);
    if (Array.isArray(repos)) {
      const prioritized = [
        ...repos.filter((r) => /pdf|adarsh|studio|viewer/i.test(String(r.name || ''))),
        ...repos.filter((r) => !/pdf|adarsh|studio|viewer/i.test(String(r.name || '')))
      ];
      for (const r of prioritized.slice(0, 6)) {
        if (!r || !r.name) continue;
        const rel = await fetchJson(`https://api.github.com/repos/${cleanOwner}/${encodeURIComponent(r.name)}/releases/latest`);
        if (rel && rel.tag_name) {
          return { ok: true, repo: r.name, release: rel };
        }
      }
    }
    return { ok: false };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// 1a-4. Re-register .pdf association & open Windows Default Apps settings if needed
ipcMain.handle('register-pdf-default', () => {
  return ensureDefaultPdfAssociationWindows();
});

ipcMain.handle('open-default-apps-settings', async () => {
  try {
    ensureDefaultPdfAssociationWindows();
    if (process.platform === 'win32') {
      await shell.openExternal('ms-settings:defaultapps');
      return true;
    }
    return false;
  } catch (err) {
    return false;
  }
});

// 1b. Auto-startup status & toggle IPC handlers
ipcMain.handle('get-auto-startup', () => {
  return isAutoStartupEnabled();
});

ipcMain.handle('set-auto-startup', (_event, enabled) => {
  setAutoStartupEnabled(Boolean(enabled));
  return isAutoStartupEnabled();
});

// 1b-2. Trigger a live preview of the custom APViewer PDF notification banner
ipcMain.handle('test-pdf-notification', () => {
  try {
    let sampleFolder = 'D:\\';
    try {
      sampleFolder = app.getPath('downloads') || 'D:\\';
    } catch (e) {}
    const sampleName = 'Sample_Lecture_06_Notes.pdf';
    showInteractivePdfToast(path.join(sampleFolder, sampleName), {
      isTest: true,
      fileName: sampleName,
      folder: sampleFolder
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// 1c. Kiosk Mode (Fullscreen) IPC handlers
ipcMain.handle('set-kiosk-mode', (_event, enabled) => {
  return setWindowKioskMode(Boolean(enabled));
});

ipcMain.handle('is-kiosk-mode', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  return Boolean(mainWindow.isKiosk() || mainWindow.isFullScreen());
});

// 1d. Register additional folder for background PDF watcher
ipcMain.handle('watch-folder-for-pdfs', (_event, folderPath) => {
  if (folderPath) {
    watchFolderForNewPdfs(folderPath);
    return true;
  }
  return false;
});

// 2. Read local PDF file into ArrayBuffer
ipcMain.handle('read-pdf-file', async (_event, filePath) => {
  try {
    if (!filePath || typeof filePath !== 'string' || !fs.existsSync(filePath)) {
      return { success: false, error: 'File does not exist: ' + filePath };
    }
    const resolvedPath = path.resolve(filePath);
    rememberKnownPdfFile(resolvedPath.toLowerCase());
    watchFolderForNewPdfs(path.dirname(resolvedPath));

    const buffer = await fs.promises.readFile(resolvedPath);
    return {
      success: true,
      data: buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength),
      name: path.basename(resolvedPath),
      filePath: resolvedPath
    };
  } catch (err) {
    console.error('[Electron IPC] Error reading PDF file:', err);
    return { success: false, error: err.message || 'Failed to read PDF file' };
  }
});

// 3. Show native Open File dialog
ipcMain.handle('show-open-dialog', async () => {
  try {
    const parentWin = (mainWindow && !mainWindow.isDestroyed()) ? mainWindow : undefined;
    const options = {
      title: "Open PDF Document - Adarsh's PDF Studio",
      filters: [
        { name: 'PDF Documents (*.pdf)', extensions: ['pdf'] },
        { name: 'All Files (*.*)', extensions: ['*'] }
      ],
      properties: ['openFile']
    };
    const result = parentWin
      ? await dialog.showOpenDialog(parentWin, options)
      : await dialog.showOpenDialog(options);

    if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
      return { canceled: true };
    }
    return { canceled: false, filePath: result.filePaths[0] };
  } catch (err) {
    console.error('[Electron IPC] Error showing open dialog:', err);
    return { canceled: true, error: err.message };
  }
});

// 4. Show native Save File dialog
ipcMain.handle('show-save-dialog', async (_event, defaultName) => {
  try {
    const parentWin = (mainWindow && !mainWindow.isDestroyed()) ? mainWindow : undefined;
    const options = {
      title: "Save PDF Document - Adarsh's PDF Studio",
      defaultPath: defaultName || 'annotated-document.pdf',
      filters: [
        { name: 'PDF Documents (*.pdf)', extensions: ['pdf'] },
        { name: 'All Files (*.*)', extensions: ['*'] }
      ]
    };
    const result = parentWin
      ? await dialog.showSaveDialog(parentWin, options)
      : await dialog.showSaveDialog(options);

    if (result.canceled || !result.filePath) {
      return { canceled: true };
    }
    return { canceled: false, filePath: result.filePath };
  } catch (err) {
    console.error('[Electron IPC] Error showing save dialog:', err);
    return { canceled: true, error: err.message };
  }
});

// 5. Direct Save / Overwrite PDF file to disk (validated & atomic temp-file swap)
ipcMain.handle('save-pdf-file', async (_event, targetPath, rawArrayBuffer) => {
  try {
    if (!targetPath || typeof targetPath !== 'string') {
      return { success: false, error: 'No target file path provided' };
    }
    if (!rawArrayBuffer) {
      return { success: false, error: 'Invalid PDF buffer' };
    }
    const resolvedTarget = path.resolve(targetPath);
    markRecentlySaved(resolvedTarget);
    const buffer = Buffer.isBuffer(rawArrayBuffer)
      ? rawArrayBuffer
      : (rawArrayBuffer instanceof Uint8Array
          ? Buffer.from(rawArrayBuffer.buffer, rawArrayBuffer.byteOffset, rawArrayBuffer.byteLength)
          : Buffer.from(rawArrayBuffer));

    const tempTarget = `${resolvedTarget}.tmp_${Date.now()}`;
    try {
      await fs.promises.writeFile(tempTarget, buffer);
      await fs.promises.rename(tempTarget, resolvedTarget);
    } catch (_atomicErr) {
      try { if (fs.existsSync(tempTarget)) await fs.promises.unlink(tempTarget); } catch (_e) {}
      await fs.promises.writeFile(resolvedTarget, buffer);
    }
    return {
      success: true,
      name: path.basename(resolvedTarget),
      filePath: resolvedTarget
    };
  } catch (err) {
    console.error('[Electron IPC] Error saving PDF file:', err);
    return { success: false, error: err.message || 'Failed to write PDF file to disk' };
  }
});

// 6. Silent Auto-Save PNG directly into the exact source folder of the currently open PDF (ZERO dialogs)
ipcMain.handle('save-image-to-source-folder', async (_event, payload) => {
  try {
    const { pdfFilePath, fileName, pngDataUrl } = payload || {};
    if (!pngDataUrl || typeof pngDataUrl !== 'string') {
      return { success: false, error: 'Invalid image data' };
    }

    let targetDir = '';
    if (pdfFilePath && typeof pdfFilePath === 'string') {
      const candidateDir = path.dirname(path.resolve(pdfFilePath));
      if (fs.existsSync(candidateDir) && fs.statSync(candidateDir).isDirectory()) {
        targetDir = candidateDir;
      }
    }
    if (!targetDir) {
      targetDir = app.getPath('downloads');
    }

    // Sanitize fileName to prevent path traversal or invalid OS characters
    const rawName = path.basename(String(fileName || `capture_${Date.now()}.png`));
    const safeName = rawName.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim() || `capture_${Date.now()}.png`;
    const finalBase = safeName.toLowerCase().endsWith('.png') ? safeName.slice(0, -4) : safeName;

    let finalName = `${finalBase}.png`;
    let fullTargetPath = path.join(targetDir, finalName);
    let counter = 1;
    while (fs.existsSync(fullTargetPath)) {
      finalName = `${finalBase}_${counter}.png`;
      fullTargetPath = path.join(targetDir, finalName);
      counter++;
    }

    const base64Body = pngDataUrl.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Body, 'base64');
    await fs.promises.writeFile(fullTargetPath, buffer);

    return {
      success: true,
      fileName: finalName,
      filePath: fullTargetPath,
      folder: targetDir
    };
  } catch (err) {
    console.error('[Electron IPC] Error silent-saving image:', err);
    return { success: false, error: err.message || 'Failed to save image' };
  }
});

// Keep app alive in system tray when all windows are closed unless explicitly quitting
app.on('window-all-closed', () => {
  if (isQuitting && process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  } else {
    showAndFocusMainWindow();
  }
});

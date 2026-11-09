const { app, BrowserWindow, ipcMain, dialog, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

let mainWindow = null;
let tray = null;
let isQuitting = false;
let startupFilePath = null;

// Helper to resolve best available app icon for Window and System Tray
function resolveAppIconPath() {
  const candidates = process.platform === 'win32'
    ? ['../pdf-file-icon.ico', '../pdf-file-icon-256.png', '../pdf-file-icon-64.png', '../icon-192.png']
    : ['../pdf-file-icon-256.png', '../pdf-file-icon-64.png', '../icon-192.png', '../pdf-file-icon.ico'];
  for (const rel of candidates) {
    const full = path.join(__dirname, rel);
    if (fs.existsSync(full)) return full;
  }
  return undefined;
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
  mainWindow.maximize();
  mainWindow.focus();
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
    tray.setToolTip("Adarsh's PDF Studio");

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
    showAndFocusMainWindow();

    const newFilePath = extractPdfArg(commandLine);
    if (newFilePath && mainWindow && mainWindow.webContents) {
      mainWindow.webContents.send('open-file-path', newFilePath);
    }
  });

  // macOS open-file event handler
  app.on('open-file', (event, filePath) => {
    event.preventDefault();
    if (mainWindow && mainWindow.webContents) {
      showAndFocusMainWindow();
      mainWindow.webContents.send('open-file-path', filePath);
    } else {
      startupFilePath = filePath;
    }
  });

  app.on('before-quit', () => {
    isQuitting = true;
  });

  app.whenReady().then(() => {
    setAutoStartupEnabled(true);
    createSystemTray();
    createWindow();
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
      backgroundThrottling: false // Ensures background 6-hour auto-cleanup timers run reliably while in tray
    }
  });

  // Always open in maximized screen when launching app or opening files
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

  // Intercept window close: keep running in background system tray instead of closing
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      if (!tray) {
        createSystemTray();
      }
      mainWindow.hide();
      return false;
    }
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

// 1b. Auto-startup status & toggle IPC handlers
ipcMain.handle('get-auto-startup', () => {
  return isAutoStartupEnabled();
});

ipcMain.handle('set-auto-startup', (_event, enabled) => {
  setAutoStartupEnabled(Boolean(enabled));
  return isAutoStartupEnabled();
});

// 2. Read local PDF file into ArrayBuffer
ipcMain.handle('read-pdf-file', async (_event, filePath) => {
  try {
    if (!filePath || !fs.existsSync(filePath)) {
      return { success: false, error: 'File does not exist: ' + filePath };
    }
    const buffer = await fs.promises.readFile(filePath);
    return {
      success: true,
      data: buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength),
      name: path.basename(filePath),
      filePath: filePath
    };
  } catch (err) {
    console.error('[Electron IPC] Error reading PDF file:', err);
    return { success: false, error: err.message || 'Failed to read PDF file' };
  }
});

// 3. Show native Open File dialog
ipcMain.handle('show-open-dialog', async () => {
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Open PDF Document - Adarsh\'s PDF Studio',
      filters: [
        { name: 'PDF Documents (*.pdf)', extensions: ['pdf'] },
        { name: 'All Files (*.*)', extensions: ['*'] }
      ],
      properties: ['openFile']
    });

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
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save PDF Document - Adarsh\'s PDF Studio',
      defaultPath: defaultName || 'annotated-document.pdf',
      filters: [
        { name: 'PDF Documents (*.pdf)', extensions: ['pdf'] },
        { name: 'All Files (*.*)', extensions: ['*'] }
      ]
    });

    if (result.canceled || !result.filePath) {
      return { canceled: true };
    }
    return { canceled: false, filePath: result.filePath };
  } catch (err) {
    console.error('[Electron IPC] Error showing save dialog:', err);
    return { canceled: true, error: err.message };
  }
});

// 5. Direct Save / Overwrite PDF file to disk
ipcMain.handle('save-pdf-file', async (_event, targetPath, rawArrayBuffer) => {
  try {
    if (!targetPath) {
      return { success: false, error: 'No target file path provided' };
    }
    const buffer = Buffer.from(rawArrayBuffer);
    await fs.promises.writeFile(targetPath, buffer);
    return {
      success: true,
      name: path.basename(targetPath),
      filePath: targetPath
    };
  } catch (err) {
    console.error('[Electron IPC] Error saving PDF file:', err);
    return { success: false, error: err.message || 'Failed to write PDF file to disk' };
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

// Ultra-fast, lightweight Electron Main Process for Adarsh's PDF Viewer
// Engineered for near-native Rust/C++ performance, zero-latency I/O, and minimal RAM footprint

const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

// 1. High-Performance Chromium & Hardware-Accelerated GPU Flags (Rust-grade throughput)
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-accelerated-2d-canvas');
app.commandLine.appendSwitch('enable-features', 'VaapiVideoDecoder,CanvasOopRasterization');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=4096');

let mainWindow = null;
let startupFilePath = null;

// Parse command line arguments for opened PDF file path (Windows / Linux double-click association)
function extractPdfFromArgv(argv) {
    if (!argv || !Array.isArray(argv)) return null;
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

startupFilePath = extractPdfFromArgv(process.argv);

// 2. Single-Instance Lock (Prevents duplicate RAM-heavy processes; focuses active window)
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
    app.quit();
} else {
    app.on('second-instance', (event, commandLine) => {
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();

            const secondFilePath = extractPdfFromArgv(commandLine);
            if (secondFilePath) {
                mainWindow.webContents.send('open-file-path', secondFilePath);
            }
        }
    });
}

// macOS open-file event
app.on('open-file', (event, filePath) => {
    event.preventDefault();
    if (filePath && filePath.toLowerCase().endsWith('.pdf')) {
        if (mainWindow && mainWindow.webContents) {
            mainWindow.webContents.send('open-file-path', filePath);
        } else {
            startupFilePath = filePath;
        }
    }
});

function createWindow() {
    // Determine icon path - prioritize icon-512.bak.png for high-DPI desktop display
    let iconPath = path.join(__dirname, '..', 'icon-512.bak.png');
    if (!fs.existsSync(iconPath)) {
        iconPath = path.join(__dirname, '..', 'icon-512.png');
    }
    if (!fs.existsSync(iconPath)) {
        iconPath = path.join(__dirname, '..', 'pdf-file-icon.ico');
    }

    mainWindow = new BrowserWindow({
        width: 1360,
        height: 860,
        minWidth: 720,
        minHeight: 520,
        title: "Adarsh's PDF Viewer",
        icon: fs.existsSync(iconPath) ? iconPath : undefined,
        backgroundColor: '#151216',
        show: false, // Prevent white flash until HTML is rendered
        webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'),
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: false,
            spellcheck: false, // Huge performance & RAM boost
            backgroundThrottling: false // Keep continuous smooth rendering active
        }
    });

    // Clean, unobtrusive menu bar (press Alt to view)
    mainWindow.setAutoHideMenuBar(true);
    mainWindow.setMenuBarVisibility(false);

    // Fast local file loading (direct from disk, zero HTTP network latency)
    const indexPath = path.join(__dirname, '..', 'index.html');
    mainWindow.loadFile(indexPath);

    // Show gracefully once ready
    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
        mainWindow.focus();
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

app.whenReady().then(() => {
    // Register IPC Handlers for high-speed native file streaming
    setupIpcHandlers();
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

// 3. High-Speed Native IPC Handlers
function setupIpcHandlers() {
    // Read PDF file directly from disk into memory Buffer (ultra-fast zero-copy)
    ipcMain.handle('read-pdf-file', async (event, targetPath) => {
        try {
            if (!targetPath || typeof targetPath !== 'string') {
                throw new Error('Invalid file path specified');
            }
            const buffer = await fs.promises.readFile(targetPath);
            return {
                success: true,
                path: targetPath,
                name: path.basename(targetPath),
                size: buffer.length,
                data: buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
            };
        } catch (err) {
            return {
                success: false,
                error: err.message || 'Failed to read PDF file'
            };
        }
    });

    // Save PDF directly to disk without browser download prompts
    ipcMain.handle('save-pdf-file', async (event, { targetPath, arrayBuffer }) => {
        try {
            if (!targetPath || !arrayBuffer) {
                throw new Error('Missing file path or file data');
            }
            const buffer = Buffer.from(arrayBuffer);
            await fs.promises.writeFile(targetPath, buffer);
            return {
                success: true,
                path: targetPath,
                name: path.basename(targetPath),
                size: buffer.length
            };
        } catch (err) {
            return {
                success: false,
                error: err.message || 'Failed to write PDF file'
            };
        }
    });

    // Native OS Open File Dialog
    ipcMain.handle('show-open-dialog', async () => {
        if (!mainWindow) return { canceled: true };
        const result = await dialog.showOpenDialog(mainWindow, {
            title: 'Open PDF Document',
            buttonLabel: 'Open PDF',
            filters: [
                { name: 'PDF Documents (*.pdf)', extensions: ['pdf'] },
                { name: 'All Files (*.*)', extensions: ['*'] }
            ],
            properties: ['openFile']
        });
        if (result.canceled || !result.filePaths.length) {
            return { canceled: true };
        }
        return { canceled: false, filePath: result.filePaths[0] };
    });

    // Native OS Save File Dialog
    ipcMain.handle('show-save-dialog', async (event, defaultName) => {
        if (!mainWindow) return { canceled: true };
        const result = await dialog.showSaveDialog(mainWindow, {
            title: 'Save PDF Document',
            defaultPath: defaultName || 'document.pdf',
            buttonLabel: 'Save PDF',
            filters: [
                { name: 'PDF Documents (*.pdf)', extensions: ['pdf'] },
                { name: 'All Files (*.*)', extensions: ['*'] }
            ]
        });
        if (result.canceled || !result.filePath) {
            return { canceled: true };
        }
        return { canceled: false, filePath: result.filePath };
    });

    // Startup File (File passed when user launched app or double clicked in File Explorer)
    ipcMain.handle('get-startup-file', () => {
        const fileToReturn = startupFilePath;
        startupFilePath = null; // Clear once consumed
        return fileToReturn;
    });

    // Native window controls
    ipcMain.handle('window-minimize', () => {
        if (mainWindow) mainWindow.minimize();
    });
    ipcMain.handle('window-maximize', () => {
        if (mainWindow) {
            if (mainWindow.isMaximized()) {
                mainWindow.unmaximize();
            } else {
                mainWindow.maximize();
            }
        }
    });
    ipcMain.handle('window-close', () => {
        if (mainWindow) mainWindow.close();
    });
    ipcMain.handle('window-is-maximized', () => {
        return mainWindow ? mainWindow.isMaximized() : false;
    });
}

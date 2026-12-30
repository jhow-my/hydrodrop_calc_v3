const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, shell } = require('electron');
const fs = require('fs');
const path = require('path');

let autoUpdater = null;
try {
  ({ autoUpdater } = require('electron-updater'));
} catch {
  // Optional in unpackaged dev runs without staging dependencies
}

const APP_SCHEME = 'app';
const APP_HOST = 'hydrodrop';
const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;
const DIST_DIR = path.join(__dirname, '..', 'dist');
const RELEASES_URL = 'https://github.com/jhow-my/hydrodrop_calc_v3/releases';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wasm': 'application/wasm',
  '.map': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

// Register custom privileged scheme before app ready so ES modules, localStorage,
// Web Workers (pdfjs-dist), and relative asset paths work fully offline with zero open ports.
protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

let mainWindow = null;

function resolveAssetPath(requestUrl) {
  const url = new URL(requestUrl);
  let pathname = decodeURIComponent(url.pathname || '/');
  if (pathname === '/' || pathname === '') {
    pathname = '/index.html';
  }

  const normalized = path.normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');
  const relativePath = normalized.replace(/^[/\\]+/, '');
  const fullPath = path.resolve(DIST_DIR, relativePath);

  if (!fullPath.startsWith(path.resolve(DIST_DIR))) {
    return null;
  }

  return fullPath;
}

function registerAppProtocol() {
  protocol.handle(APP_SCHEME, async (request) => {
    try {
      let filePath = resolveAssetPath(request.url);
      if (!filePath) {
        return new Response('Forbidden', { status: 403 });
      }

      // Fall back to index.html for extension-less SPA routes
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        if (!path.extname(filePath)) {
          filePath = path.join(DIST_DIR, 'index.html');
        } else {
          return new Response('Not Found', { status: 404 });
        }
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      const data = await fs.promises.readFile(filePath);

      return new Response(data, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Cache-Control':
            ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
        },
      });
    } catch (error) {
      console.error('Failed to serve offline asset:', request.url, error);
      return new Response('Internal Server Error', { status: 500 });
    }
  });
}

function sendUpdateStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:status', payload);
  }
}

function normalizeReleaseNotes(notes) {
  if (!notes) return '';
  if (typeof notes === 'string') {
    return notes.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  if (Array.isArray(notes)) {
    return notes
      .map((entry) => {
        const noteText =
          entry && typeof entry.note === 'string'
            ? entry.note.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
            : '';
        return entry && entry.version ? `${entry.version}: ${noteText}` : noteText;
      })
      .filter(Boolean)
      .join('\n');
  }
  return '';
}

function setupAutoUpdater() {
  if (!autoUpdater) return;

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.disableWebInstaller = true;

  autoUpdater.on('checking-for-update', () => {
    sendUpdateStatus({ status: 'checking', currentVersion: app.getVersion() });
  });

  autoUpdater.on('update-available', (info) => {
    sendUpdateStatus({
      status: 'available',
      currentVersion: app.getVersion(),
      version: info?.version || '',
      releaseDate: info?.releaseDate || '',
      releaseNotes: normalizeReleaseNotes(info?.releaseNotes),
    });
  });

  autoUpdater.on('update-not-available', (info) => {
    sendUpdateStatus({
      status: 'not-available',
      currentVersion: app.getVersion(),
      version: info?.version || app.getVersion(),
    });
  });

  autoUpdater.on('download-progress', (progress) => {
    sendUpdateStatus({
      status: 'downloading',
      currentVersion: app.getVersion(),
      percent: Math.round((progress?.percent || 0) * 10) / 10,
      transferred: progress?.transferred || 0,
      total: progress?.total || 0,
      bytesPerSecond: progress?.bytesPerSecond || 0,
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    sendUpdateStatus({
      status: 'downloaded',
      currentVersion: app.getVersion(),
      version: info?.version || '',
    });
  });

  autoUpdater.on('error', (error) => {
    const rawMsg = error instanceof Error ? error.message : String(error);
    sendUpdateStatus({
      status: 'error',
      currentVersion: app.getVersion(),
      message: rawMsg.split('\n')[0].slice(0, 260),
    });
  });
}

function registerDesktopIpcHandlers() {
  ipcMain.handle('desktop:get-version', () => app.getVersion());

  ipcMain.handle('file:save-dialog', async (_event, defaultName) => {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save Project As',
      defaultPath: defaultName || 'HydroDrop_Project.xlsx',
      filters: [
        { name: 'Excel Workbook (*.xlsx)', extensions: ['xlsx'] },
        { name: 'JSON Project Template (*.json)', extensions: ['json'] },
      ],
    });
    if (result.canceled || !result.filePath) {
      return { canceled: true };
    }
    const ext = path.extname(result.filePath).toLowerCase();
    const format = ext === '.json' ? 'json' : 'xlsx';
    return {
      canceled: false,
      filePath: result.filePath,
      name: path.basename(result.filePath),
      format,
    };
  });

  ipcMain.handle('file:open-dialog', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Open Project File',
      properties: ['openFile'],
      filters: [
        {
          name: 'HydroDrop Projects',
          extensions: ['xlsx', 'xls', 'json', 'csv'],
        },
        { name: 'Excel Workbook (*.xlsx, *.xls)', extensions: ['xlsx', 'xls'] },
        { name: 'JSON Project Template (*.json)', extensions: ['json'] },
        { name: 'CSV Floor Data (*.csv)', extensions: ['csv'] },
      ],
    });
    if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
      return { canceled: true };
    }
    const filePath = result.filePaths[0];
    const buffer = await fs.promises.readFile(filePath);
    return {
      canceled: false,
      filePath,
      name: path.basename(filePath),
      bytes: new Uint8Array(buffer),
    };
  });

  ipcMain.handle('file:write', async (_event, filePath, data) => {
    try {
      if (typeof filePath !== 'string' || !filePath.trim()) {
        return { ok: false, error: 'Invalid file path.' };
      }
      if (typeof data === 'string') {
        await fs.promises.writeFile(filePath, data, 'utf8');
      } else {
        await fs.promises.writeFile(filePath, Buffer.from(data));
      }
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  });

  ipcMain.handle('updater:check', async () => {
    if (process.env.PORTABLE_EXECUTABLE_DIR) {
      sendUpdateStatus({
        status: 'portable',
        currentVersion: app.getVersion(),
      });
      return { ok: false, reason: 'portable' };
    }
    if (!app.isPackaged) {
      sendUpdateStatus({
        status: 'error',
        currentVersion: app.getVersion(),
        message: 'Auto-update checks only run in the installed Windows app.',
      });
      return { ok: false, reason: 'unpackaged' };
    }
    if (!autoUpdater) {
      sendUpdateStatus({
        status: 'error',
        currentVersion: app.getVersion(),
        message: 'Updater module is not included in this build.',
      });
      return { ok: false, reason: 'missing-updater' };
    }
    try {
      await autoUpdater.checkForUpdates();
      return { ok: true };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      sendUpdateStatus({
        status: 'error',
        currentVersion: app.getVersion(),
        message: msg.split('\n')[0].slice(0, 260),
      });
      return { ok: false, reason: 'error' };
    }
  });

  ipcMain.handle('updater:download', async () => {
    if (!autoUpdater) return { ok: false };
    try {
      await autoUpdater.downloadUpdate();
      return { ok: true };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      sendUpdateStatus({
        status: 'error',
        currentVersion: app.getVersion(),
        message: msg.split('\n')[0].slice(0, 260),
      });
      return { ok: false };
    }
  });

  ipcMain.on('updater:install', () => {
    if (autoUpdater) {
      setImmediate(() => {
        autoUpdater.quitAndInstall(false, true);
      });
    }
  });

  ipcMain.on('updater:open-releases', () => {
    shell.openExternal(RELEASES_URL);
  });

  ipcMain.on('desktop:print', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.print();
    }
  });

  ipcMain.on('desktop:quit', () => {
    app.quit();
  });

  ipcMain.on('desktop:reload', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.reload();
    }
  });

  ipcMain.on('desktop:toggle-fullscreen', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
    }
  });

  ipcMain.on('desktop:toggle-devtools', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.toggleDevTools();
    }
  });

  ipcMain.on('desktop:zoom', (_event, direction) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const wc = mainWindow.webContents;
    const current = wc.getZoomLevel();
    if (direction === 'in') {
      wc.setZoomLevel(Math.min(current + 0.5, 4));
    } else if (direction === 'out') {
      wc.setZoomLevel(Math.max(current - 0.5, -3));
    } else if (direction === 'reset') {
      wc.setZoomLevel(0);
    }
  });

  ipcMain.on('desktop:edit', (_event, action) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const wc = mainWindow.webContents;
    if (action === 'cut') wc.cut();
    else if (action === 'copy') wc.copy();
    else if (action === 'paste') wc.paste();
    else if (action === 'selectAll') wc.selectAll();
  });
}

function getWindowIconPath() {
  const candidates = [
    path.join(__dirname, 'resources', 'icon.ico'),
    path.join(DIST_DIR, 'favicon.ico'),
    path.join(__dirname, 'resources', 'icon.png'),
  ];
  return candidates.find((p) => fs.existsSync(p));
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: 'HydroDrop Calc',
    backgroundColor: '#f8f8f8',
    icon: getWindowIconPath(),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Open external links in default system browser instead of inside the app window
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(APP_ORIGIN)) {
      event.preventDefault();
      if (url.startsWith('https://') || url.startsWith('http://')) {
        shell.openExternal(url);
      }
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.loadURL(`${APP_ORIGIN}/index.html`);
}

// Windows taskbar icon grouping & notifications identity
if (process.platform === 'win32') {
  app.setAppUserModelId('com.hydrodrop.calc');
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    registerAppProtocol();
    setupAutoUpdater();
    registerDesktopIpcHandlers();
    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

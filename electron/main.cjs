const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const { autoUpdater } = require('electron-updater');
const museManager = require('./museManager.cjs');

let mainWindow = null;
let localServer = null;

const FIXED_LOCAL_PORTS = [39421, 39422, 39423, 39424, 39425, 0];

function getSettingsFilePath() {
  return path.join(app.getPath('userData'), 'user-settings.json');
}

function getSettingsBackupPath() {
  return path.join(app.getPath('userData'), 'user-settings.backup.json');
}

function discoverSavedMusePartitionIds() {
  try {
    const partDir = path.join(app.getPath('userData'), 'Partitions');
    if (!fs.existsSync(partDir)) return [];
    return fs
      .readdirSync(partDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name.startsWith('muse-'))
      .map((d) => d.name.replace(/^muse-/, ''))
      .filter(Boolean);
  } catch {
    return [];
  }
}

function readSettingsFromDisk() {
  const tryRead = (filePath) => {
    try {
      if (!fs.existsSync(filePath)) return null;
      const raw = fs.readFileSync(filePath, 'utf8');
      if (!raw.trim()) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  };
  const data = tryRead(getSettingsFilePath()) || tryRead(getSettingsBackupPath()) || {};
  return {
    ...data,
    recoveredPartitionIds: discoverSavedMusePartitionIds(),
    settingsPath: getSettingsFilePath(),
  };
}

function writeSettingsToDisk(payload) {
  try {
    const dir = app.getPath('userData');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const target = getSettingsFilePath();
    const tmp = `${target}.tmp`;
    const backup = getSettingsBackupPath();
    const existing = readSettingsFromDisk();
    const merged = {
      aiSettings: payload?.aiSettings ?? existing.aiSettings,
      voiceSettings: payload?.voiceSettings ?? existing.voiceSettings,
      renderOptions: payload?.renderOptions ?? existing.renderOptions,
      updatedAt: new Date().toISOString(),
    };
    const serialized = JSON.stringify(merged, null, 2);
    fs.writeFileSync(tmp, serialized, 'utf8');
    if (fs.existsSync(target)) {
      try {
        fs.copyFileSync(target, backup);
      } catch {
        // ignore backup error
      }
    }
    fs.renameSync(tmp, target);
    return { ok: true, path: target };
  } catch (err) {
    return { ok: false, error: err?.message || 'Không thể lưu cấu hình vào đĩa.' };
  }
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function sendUpdateStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:status', payload);
  }
}

/**
 * Starts a local HTTP server inside the packaged Electron app that serves:
 * - Static compiled Vite bundle (`dist/`)
 * - `/api/proxy-image?url=...` (CORS-safe image loader for MP4 export)
 * - `/api/muse-pro/*` (CORS-safe proxy to https://muse-ai.pro)
 */
function startLocalServer(distDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const parsed = new URL(req.url || '/', 'http://127.0.0.1');
        const pathname = parsed.pathname;

        // 1. CORS-safe image proxy for remote AI-generated images
        if (pathname === '/api/proxy-image') {
          const target = parsed.searchParams.get('url');
          if (!target || !/^https?:\/\//i.test(target)) {
            res.writeHead(400);
            res.end('Invalid url');
            return;
          }
          const upstream = await fetch(target);
          if (!upstream.ok) {
            res.writeHead(upstream.status);
            res.end('Upstream error');
            return;
          }
          const ct = upstream.headers.get('content-type') || 'image/png';
          const buf = Buffer.from(await upstream.arrayBuffer());
          res.writeHead(200, {
            'Content-Type': ct,
            'Access-Control-Allow-Origin': '*',
            'Cache-Control': 'public, max-age=3600',
          });
          res.end(buf);
          return;
        }

        // 2. Proxy for https://muse-ai.pro
        if (pathname.startsWith('/api/muse-pro/')) {
          const subPath = pathname.replace(/^\/api\/muse-pro/, '') + parsed.search;
          const targetUrl = `https://muse-ai.pro${subPath}`;
          const chunks = [];
          for await (const ch of req) chunks.push(ch);
          const bodyBuf = chunks.length ? Buffer.concat(chunks) : undefined;

          const headers = {};
          if (req.headers['authorization']) headers['Authorization'] = req.headers['authorization'];
          if (req.headers['content-type']) headers['Content-Type'] = req.headers['content-type'];

          const upstream = await fetch(targetUrl, {
            method: req.method || 'GET',
            headers,
            body: req.method === 'GET' || req.method === 'HEAD' ? undefined : bodyBuf,
          });
          const respBuf = Buffer.from(await upstream.arrayBuffer());
          res.writeHead(upstream.status, {
            'Content-Type': upstream.headers.get('content-type') || 'application/json',
            'Access-Control-Allow-Origin': '*',
          });
          res.end(respBuf);
          return;
        }

        // 3. Static files from dist/
        let relPath = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
        let filePath = path.join(distDir, relPath);
        if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          filePath = path.join(distDir, 'index.html');
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        fs.createReadStream(filePath).pipe(res);
      } catch (err) {
        res.writeHead(500);
        res.end(err?.message || 'Internal error');
      }
    });

    const tryListen = (idx) => {
      const port = FIXED_LOCAL_PORTS[idx] ?? 0;
      const onErr = (err) => {
        if (err && err.code === 'EADDRINUSE' && idx < FIXED_LOCAL_PORTS.length - 1) {
          server.removeListener('error', onErr);
          tryListen(idx + 1);
        } else {
          reject(err);
        }
      };
      server.once('error', onErr);
      server.listen(port, '127.0.0.1', () => {
        server.removeListener('error', onErr);
        const addr = server.address();
        resolve({ server, port: addr.port });
      });
    };
    tryListen(0);
  });
}

function setupAutoUpdater() {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    sendUpdateStatus({ state: 'checking', message: 'Đang kiểm tra phiên bản mới từ GitHub...' });
  });

  autoUpdater.on('update-available', (info) => {
    sendUpdateStatus({
      state: 'available',
      version: info?.version || '',
      releaseNotes: typeof info?.releaseNotes === 'string' ? info.releaseNotes : '',
      message: `Đã có phiên bản mới v${info?.version}!`,
    });
  });

  autoUpdater.on('update-not-available', () => {
    sendUpdateStatus({
      state: 'up-to-date',
      version: app.getVersion(),
      message: `Bạn đang dùng phiên bản mới nhất (v${app.getVersion()}).`,
    });
  });

  autoUpdater.on('download-progress', (prog) => {
    sendUpdateStatus({
      state: 'downloading',
      percent: Math.round(prog?.percent || 0),
      message: `Đang tải bản cập nhật... ${Math.round(prog?.percent || 0)}%`,
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    sendUpdateStatus({
      state: 'downloaded',
      version: info?.version || '',
      message: `Đã tải xong v${info?.version}! Bấm để cài đặt & khởi động lại.`,
    });
  });

  autoUpdater.on('error', (err) => {
    sendUpdateStatus({
      state: 'error',
      message: err?.message ? `Lỗi cập nhật: ${err.message}` : 'Không thể kiểm tra cập nhật lúc này.',
    });
  });
}

async function createWindow() {
  const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);
  let targetUrl = process.env.VITE_DEV_SERVER_URL;

  if (!isDev) {
    const distDir = path.join(__dirname, '..', 'dist');
    const started = await startLocalServer(distDir);
    localServer = started.server;
    targetUrl = `http://127.0.0.1:${started.port}`;
  }

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 700,
    backgroundColor: '#090d16',
    title: `Stickman Crime Studio v${app.getVersion()}`,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  await mainWindow.loadURL(targetUrl);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  if (app.isPackaged) {
    setupAutoUpdater();
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch(() => {});
    }, 3500);
  }
}

ipcMain.handle('app:get-version', () => app.getVersion());

ipcMain.handle('settings:load', () => readSettingsFromDisk());
ipcMain.handle('settings:save', (_, payload) => writeSettingsToDisk(payload));
ipcMain.handle('settings:get-path', () => getSettingsFilePath());

ipcMain.handle('updater:check', async () => {
  if (!app.isPackaged) {
    return { devMode: true, version: app.getVersion() };
  }
  try {
    await autoUpdater.checkForUpdates();
    return { ok: true };
  } catch (err) {
    sendUpdateStatus({ state: 'error', message: err?.message || 'Lỗi kiểm tra cập nhật.' });
    return { ok: false, error: err?.message };
  }
});

ipcMain.handle('updater:download', async () => {
  if (!app.isPackaged) return { ok: false };
  try {
    await autoUpdater.downloadUpdate();
    return { ok: true };
  } catch (err) {
    sendUpdateStatus({ state: 'error', message: err?.message || 'Lỗi tải cập nhật.' });
    return { ok: false, error: err?.message };
  }
});

ipcMain.handle('updater:install', () => {
  if (app.isPackaged) {
    autoUpdater.quitAndInstall(false, true);
  }
});

ipcMain.handle('shell:open-external', (_, url) => {
  if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
    shell.openExternal(url);
  }
});

// Multi-Account Direct-Login Muse AI IPC Handlers
ipcMain.handle('muse:open-login', (_, payload) => {
  return museManager.openLoginWindow({
    accountId: payload?.accountId,
    label: payload?.label,
    loginUrl: payload?.loginUrl,
    onStatusChange: (status) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('muse:account-status', status);
      }
    },
  });
});

ipcMain.handle('muse:check-session', (_, payload) => {
  return museManager.checkAccountSession({
    accountId: payload?.accountId,
    loginUrl: payload?.loginUrl,
  });
});

ipcMain.handle('muse:logout', (_, payload) => {
  return museManager.logoutAccount({ accountId: payload?.accountId });
});

ipcMain.handle('muse:generate-image', (_, payload) => {
  return museManager.generateImageViaSession(payload || {});
});

ipcMain.handle('muse:toggle-workers', (_, visible) => {
  return museManager.setWorkerWindowsVisible(Boolean(visible));
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  museManager.closeAllMuseWindows();
  if (localServer) {
    try {
      localServer.close();
    } catch {}
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

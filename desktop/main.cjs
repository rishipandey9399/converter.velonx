const {
  app,
  BrowserWindow,
  Menu,
  Notification,
  Tray,
  globalShortcut,
  ipcMain,
  nativeImage,
  screen,
  shell,
} = require('electron');
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {
  compareVersions,
  createFileBatchCoalescer,
  parseCliFileArgs,
  pickInstallerAsset,
  resolveNonCollidingPath,
} = require('./helpers.cjs');

const RELEASES_REPO = 'rishipandey9399/converter.velonx';
const RELEASES_API = `https://api.github.com/repos/${RELEASES_REPO}/releases/latest`;
const UPDATE_URL_PREFIX = `https://github.com/${RELEASES_REPO}/`;
const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

const HOTKEY = 'CommandOrControl+Alt+C';
const REG_KEY = 'HKCU\\Software\\Classes\\*\\shell\\ConverterDonut';

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.wasm': 'application/wasm',
};

let baseUrl = '';
let staticServer = null;
let mainWindow = null;
let donutWindow = null;
let tray = null;
let donutReady = false;
let queuedDonutPaths = null;
const approvedFilePaths = new Set();

function getDistDir() {
  const packagedDist = path.join(__dirname, 'dist');
  if (fs.existsSync(packagedDist)) return packagedDist;
  return path.join(__dirname, '..', 'dist');
}

function startStaticServer() {
  const distRoot = path.resolve(getDistDir());
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
        const rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
        const resolved = path.resolve(distRoot, rel);
        if (!resolved.startsWith(distRoot + path.sep) && resolved !== path.join(distRoot, 'index.html')) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        const target = fs.existsSync(resolved) && fs.statSync(resolved).isFile()
          ? resolved
          : path.join(distRoot, 'index.html');
        const ext = path.extname(target).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_MAP[ext] || 'application/octet-stream' });
        fs.createReadStream(target).pipe(res);
      } catch {
        res.writeHead(500);
        res.end('Internal Error');
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      staticServer = server;
      resolve(baseUrl);
    });
  });
}

// ---- Update check -------------------------------------------------------
// Windows (installed build): electron-updater downloads the new installer and
// installs it silently. Everywhere else, or if the updater cannot work (for
// example the release has no latest.yml), we look at the latest GitHub release
// and let the user download the installer. The renderer never supplies a URL;
// only one found here (and only on github.com/<repo>) can be opened.
//
// availableUpdate: { version, currentVersion, url, direct, auto, status, percent }
//   status: 'available' | 'downloading' | 'ready'
let availableUpdate = null;
let autoUpdater = null;
let updaterBroken = false;

function broadcastUpdate() {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed() && win !== donutWindow) win.webContents.send('update:available', availableUpdate);
  }
}

function setUpdate(patch) {
  availableUpdate = patch && { ...(availableUpdate || {}), ...patch };
  broadcastUpdate();
}

function canAutoUpdate() {
  return app.isPackaged && process.platform === 'win32' && !updaterBroken;
}

function getAutoUpdater() {
  if (autoUpdater) return autoUpdater;
  ({ autoUpdater } = require('electron-updater'));
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.logger = null;

  autoUpdater.on('update-available', (info) => {
    const version = String(info.version || '');
    if (!version || compareVersions(version, app.getVersion()) <= 0) return;
    // Keep an in-flight download/ready state for the same version.
    if (availableUpdate?.auto && availableUpdate.version === version) return;
    setUpdate({
      version,
      currentVersion: app.getVersion(),
      url: `${UPDATE_URL_PREFIX}releases/tag/v${version}`,
      direct: true,
      auto: true,
      status: 'available',
      percent: 0,
    });
  });
  autoUpdater.on('update-not-available', () => {
    if (availableUpdate?.auto) setUpdate(null);
  });
  autoUpdater.on('download-progress', (p) => {
    const percent = Math.max(0, Math.min(100, Math.round(p.percent || 0)));
    if (availableUpdate?.status !== 'downloading' || availableUpdate.percent !== percent) {
      setUpdate({ status: 'downloading', percent });
    }
  });
  autoUpdater.on('update-downloaded', () => setUpdate({ status: 'ready', percent: 100 }));
  return autoUpdater;
}

async function checkViaGithub() {
  try {
    const res = await fetch(RELEASES_API, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'converter-desktop' },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return availableUpdate;
    const release = await res.json();
    const latest = String(release.tag_name || '');
    if (!latest || release.draft || release.prerelease) return availableUpdate;
    if (compareVersions(latest, app.getVersion()) <= 0) {
      if (availableUpdate && !availableUpdate.auto) setUpdate(null);
      return availableUpdate;
    }
    const asset = pickInstallerAsset(release.assets, process.platform);
    const url = asset?.url || String(release.html_url || '');
    if (!url.startsWith(UPDATE_URL_PREFIX)) return availableUpdate;
    const version = latest.replace(/^v/i, '');
    if (!availableUpdate || availableUpdate.version !== version) {
      setUpdate({
        version,
        currentVersion: app.getVersion(),
        url,
        direct: Boolean(asset),
        auto: false,
        status: 'available',
        percent: 0,
      });
    }
    return availableUpdate;
  } catch {
    // Offline or rate-limited: try again at the next interval.
    return availableUpdate;
  }
}

async function checkForUpdates() {
  // Don't disturb a download that is already running or finished.
  if (availableUpdate?.auto && availableUpdate.status !== 'available') return availableUpdate;
  if (canAutoUpdate()) {
    try {
      await getAutoUpdater().checkForUpdates();
      return availableUpdate;
    } catch {
      // No latest.yml on the release, or the updater is blocked: use the link fallback.
      updaterBroken = true;
    }
  }
  return checkViaGithub();
}

async function downloadUpdate() {
  if (!availableUpdate?.auto || availableUpdate.status !== 'available') return false;
  setUpdate({ status: 'downloading', percent: 0 });
  try {
    await getAutoUpdater().downloadUpdate();
    return true;
  } catch {
    // Download failed: fall back to the browser download of the same release.
    updaterBroken = true;
    setUpdate({ auto: false, status: 'available', percent: 0 });
    return false;
  }
}

function installUpdate() {
  if (!availableUpdate?.auto || availableUpdate.status !== 'ready') return false;
  // Let the window close handler quit instead of hiding to the tray.
  app.isQuiting = true;
  getAutoUpdater().quitAndInstall(true, true);
  return true;
}

// Converter logo, shipped inside the app package (see "files" in package.json).
let appIcon = null;
function getAppIcon() {
  if (!appIcon) appIcon = nativeImage.createFromPath(path.join(__dirname, 'build', 'icon.png'));
  return appIcon;
}

function createMainWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show();
    mainWindow.focus();
    return mainWindow;
  }

  mainWindow = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 420,
    minHeight: 540,
    title: 'Converter',
    icon: getAppIcon(),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadURL(baseUrl);
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('close', (e) => {
    if (!app.isQuiting && tray) {
      e.preventDefault();
      mainWindow.hide();
    }
  });
  return mainWindow;
}

function positionWindowAtCursor(win, width, height) {
  const pt = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(pt);
  const wa = display.workArea;
  const x = Math.max(wa.x, Math.min(wa.x + wa.width - width, Math.round(pt.x - width / 2)));
  const y = Math.max(wa.y, Math.min(wa.y + wa.height - height, Math.round(pt.y - height / 2)));
  win.setBounds({ x, y, width, height });
}

function openDonutForFiles(filePaths) {
  const valid = filePaths
    .map((p) => path.resolve(p))
    .filter((p) => {
      try {
        return fs.existsSync(p) && fs.statSync(p).isFile();
      } catch {
        return false;
      }
    });

  if (valid.length === 0) return;
  valid.forEach((p) => approvedFilePaths.add(p));

  const size = 396;
  if (!donutWindow || donutWindow.isDestroyed()) {
    donutReady = false;
    donutWindow = new BrowserWindow({
      width: size,
      height: size,
      frame: false,
      transparent: true,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      hasShadow: false,
      show: false,
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    positionWindowAtCursor(donutWindow, size, size);
    queuedDonutPaths = valid;
    donutWindow.loadURL(`${baseUrl}/#donut`);
    donutWindow.once('ready-to-show', () => {
      donutWindow.show();
      donutWindow.focus();
    });
    donutWindow.on('blur', () => {
      if (donutWindow && !donutWindow.isDestroyed()) {
        // Keep open during modals, otherwise allow clean close via Esc/X
      }
    });
  } else {
    positionWindowAtCursor(donutWindow, size, size);
    donutWindow.show();
    donutWindow.focus();
    if (donutReady) {
      donutWindow.webContents.send('donut:open-files', valid);
    } else {
      queuedDonutPaths = valid;
    }
  }
}

function queryWindowsExplorerSelection() {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') {
      resolve([]);
      return;
    }
    const psScript = `
      $paths = @()
      try {
        $shell = New-Object -ComObject Shell.Application
        $fg = Add-Type -MemberDefinition '[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();' -Name Win32FG -Namespace Converter -PassThru
        $hwnd = $fg::GetForegroundWindow().ToInt64()
        foreach ($w in $shell.Windows()) {
          if ($w.HWND -eq $hwnd) {
            foreach ($item in $w.Document.SelectedItems()) {
              if (-not $item.IsFolder) { $paths += $item.Path }
            }
          }
        }
      } catch {}
      if ($paths.Count -eq 0) {
        try {
          Add-Type -AssemblyName System.Windows.Forms
          if ([System.Windows.Forms.Clipboard]::ContainsFileDropList()) {
            foreach ($f in [System.Windows.Forms.Clipboard]::GetFileDropList()) {
              if (Test-Path -LiteralPath $f -PathType Leaf) { $paths += $f }
            }
          }
        } catch {}
      }
      $paths | ConvertTo-Json -Compress
    `;
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', psScript],
      { timeout: 3000 },
      (err, stdout) => {
        if (err || !stdout || !stdout.trim()) {
          resolve([]);
          return;
        }
        try {
          const parsed = JSON.parse(stdout.trim());
          resolve(Array.isArray(parsed) ? parsed : typeof parsed === 'string' ? [parsed] : []);
        } catch {
          resolve([]);
        }
      },
    );
  });
}

function runReg(args) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') {
      resolve({ ok: false, stdout: '' });
      return;
    }
    execFile('reg.exe', args, (err, stdout) => {
      resolve({ ok: !err, stdout: stdout || '' });
    });
  });
}

async function isContextMenuEnabled() {
  if (process.platform !== 'win32') return false;
  const res = await runReg(['query', REG_KEY]);
  return res.ok;
}

async function setContextMenuEnabled(enable) {
  if (process.platform !== 'win32') {
    return { platform: process.platform, supported: false, contextMenuEnabled: false, hotkey: HOTKEY };
  }
  if (enable) {
    const exePath = process.execPath;
    await runReg(['add', REG_KEY, '/ve', '/t', 'REG_SZ', '/d', 'Convert with Converter', '/f']);
    await runReg(['add', REG_KEY, '/v', 'Icon', '/t', 'REG_SZ', '/d', exePath, '/f']);
    await runReg(['add', `${REG_KEY}\\command`, '/ve', '/t', 'REG_SZ', '/d', `"${exePath}" --donut "%1"`, '/f']);
  } else {
    await runReg(['delete', REG_KEY, '/f']);
  }
  return {
    platform: process.platform,
    supported: true,
    contextMenuEnabled: await isContextMenuEnabled(),
    hotkey: HOTKEY,
  };
}

function createTray() {
  const icon = getAppIcon().resize({ width: 32, height: 32, quality: 'best' });
  tray = new Tray(icon);
  tray.setToolTip('Converter — Press Ctrl+Alt+C in File Explorer');
  const menu = Menu.buildFromTemplate([
    { label: 'Open Converter', click: () => createMainWindow() },
    {
      label: `Convert Explorer Selection (${HOTKEY})`,
      click: async () => {
        const files = await queryWindowsExplorerSelection();
        if (files.length > 0) openDonutForFiles(files);
        else createMainWindow();
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        app.isQuiting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(menu);
  tray.on('double-click', () => createMainWindow());
}

const batchCoalescer = createFileBatchCoalescer(180, (paths) => {
  openDonutForFiles(paths);
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine) => {
    const parsed = parseCliFileArgs(commandLine);
    if (parsed.donutRequested && parsed.files.length > 0) {
      batchCoalescer.push(parsed.files);
    } else if (parsed.files.length > 0) {
      batchCoalescer.push(parsed.files);
    } else {
      createMainWindow();
    }
  });

  app.whenReady().then(async () => {
    await startStaticServer();

    // Repair the Explorer entry on first launch in case the installer was
    // upgraded, extracted, or ran without executing its NSIS custom hook.
    if (process.platform === 'win32' && !(await isContextMenuEnabled())) {
      await setContextMenuEnabled(true);
    }

    ipcMain.on('donut:ready', () => {
      donutReady = true;
      if (queuedDonutPaths && donutWindow && !donutWindow.isDestroyed()) {
        donutWindow.webContents.send('donut:open-files', queuedDonutPaths);
        queuedDonutPaths = null;
      }
    });

    ipcMain.on('donut:close', () => {
      if (donutWindow && !donutWindow.isDestroyed()) donutWindow.hide();
    });

    ipcMain.on('app:show-main', () => {
      createMainWindow();
    });

    ipcMain.on('desktop:notify', (_e, { title, body }) => {
      if (Notification.isSupported()) {
        new Notification({ title: String(title || 'Converter'), body: String(body || '') }).show();
      }
    });

    ipcMain.handle('desktop:read-file', async (_e, filePath) => {
      const resolved = path.resolve(String(filePath || ''));
      if (!approvedFilePaths.has(resolved)) {
        throw new Error('Access denied: file was not selected via Explorer or hotkey.');
      }
      const bytes = await fs.promises.readFile(resolved);
      return {
        path: resolved,
        name: path.basename(resolved),
        mime: '',
        bytes: new Uint8Array(bytes),
      };
    });

    ipcMain.handle('desktop:save-beside', async (_e, { originalPath, outputFilename, bytes }) => {
      const resolvedOrig = path.resolve(String(originalPath || ''));
      if (!approvedFilePaths.has(resolvedOrig)) {
        throw new Error('Access denied: original file path not approved.');
      }
      const folderPath = path.dirname(resolvedOrig);
      const { fullPath, filename } = resolveNonCollidingPath(folderPath, outputFilename, fs.existsSync);
      await fs.promises.writeFile(fullPath, Buffer.from(bytes));
      return { savedPath: fullPath, folderPath, filename };
    });

    ipcMain.handle('explorer:get-status', async () => ({
      platform: process.platform,
      supported: process.platform === 'win32',
      contextMenuEnabled: await isContextMenuEnabled(),
      hotkey: HOTKEY,
    }));

    ipcMain.handle('update:get', () => availableUpdate);
    ipcMain.handle('update:check', () => checkForUpdates());
    ipcMain.handle('update:download', () => downloadUpdate());
    ipcMain.handle('update:install', () => installUpdate());
    ipcMain.handle('update:open', async () => {
      if (!availableUpdate || !availableUpdate.url.startsWith(UPDATE_URL_PREFIX)) return false;
      await shell.openExternal(availableUpdate.url);
      return true;
    });

    ipcMain.handle('explorer:set-menu', async (_e, enabled) => setContextMenuEnabled(Boolean(enabled)));

    globalShortcut.register(HOTKEY, async () => {
      const files = await queryWindowsExplorerSelection();
      if (files.length > 0) {
        openDonutForFiles(files);
      } else if (Notification.isSupported()) {
        new Notification({
          title: 'Converter',
          body: 'Select file(s) in Windows File Explorer first, then press Ctrl+Alt+C.',
        }).show();
      }
    });

    createTray();

    if (app.isPackaged) {
      setTimeout(() => void checkForUpdates(), 5000);
      setInterval(() => void checkForUpdates(), UPDATE_CHECK_INTERVAL_MS).unref();
    }

    const initial = parseCliFileArgs(process.argv);
    const startHidden = process.argv.includes('--background');
    if (initial.donutRequested && initial.files.length > 0) {
      openDonutForFiles(initial.files);
    } else if (!startHidden) {
      createMainWindow();
      if (initial.files.length > 0) openDonutForFiles(initial.files);
    }
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    if (staticServer) staticServer.close();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && !tray) app.quit();
  });
}

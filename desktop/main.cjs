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
} = require('electron');
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {
  createFileBatchCoalescer,
  parseCliFileArgs,
  resolveNonCollidingPath,
} = require('./helpers.cjs');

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
  const svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#161618"/><circle cx="16" cy="16" r="9" fill="none" stroke="#f7cf46" stroke-width="5"/></svg>`;
  const icon = nativeImage.createFromDataURL(
    `data:image/svg+xml;base64,${Buffer.from(svgIcon).toString('base64')}`,
  );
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

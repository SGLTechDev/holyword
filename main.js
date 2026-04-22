const { app, Tray, Menu, globalShortcut, BrowserWindow, ipcMain, nativeImage, screen } = require('electron');
const path = require('path');
const https = require('https');
const { getRandomRef } = require('./verses');
const verseCache = require('./cache');

// Prevent dock icon on macOS and taskbar icon
app.dock && app.dock.hide();
app.setName('HolyWord');

let tray = null;
let popupWindow = null;
let fetchController = null;

app.whenReady().then(() => {
  verseCache.init();
  createTray();
  registerShortcut();
});

app.on('window-all-closed', (e) => {
  // Keep running in tray — never quit on window close
  e.preventDefault && e.preventDefault();
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

// ── Tray ──────────────────────────────────────────────────────────────────────

function createTray() {
  const iconPath = path.join(__dirname, 'assets', 'icon.png');
  let icon;
  try {
    icon = nativeImage.createFromPath(iconPath);
    if (icon.isEmpty()) icon = nativeImage.createEmpty();
  } catch {
    icon = nativeImage.createEmpty();
  }

  // macOS: mark as template image so it adapts to light/dark menu bar
  if (process.platform === 'darwin') icon.setTemplateImage(true);

  tray = new Tray(icon);
  tray.setToolTip('HolyWord — Click for a Bible verse');

  const contextMenu = Menu.buildFromTemplate([
    { label: 'Show Verse', click: showVerse },
    { label: 'Settings', click: showSettings },
    { type: 'separator' },
    { label: 'Quit HolyWord', click: () => { app.exit(0); } }
  ]);

  tray.on('click', showVerse);
  tray.setContextMenu(contextMenu);
}

// ── Global shortcut ───────────────────────────────────────────────────────────

function registerShortcut() {
  const key = process.platform === 'darwin' ? 'CommandOrControl+Shift+B' : 'CommandOrControl+Shift+B';
  const ok = globalShortcut.register(key, showVerse);
  if (!ok) console.warn('HolyWord: could not register global shortcut', key);
}

// ── Verse fetching ────────────────────────────────────────────────────────────

function fetchVerse(ref) {
  return new Promise((resolve, reject) => {
    const encoded = encodeURIComponent(ref);
    const url = `https://bible-api.com/${encoded}`;
    const req = https.get(url, { timeout: 6000 }, (res) => {
      let body = '';
      res.on('data', (d) => (body += d));
      res.on('end', () => {
        try {
          const data = JSON.parse(body);
          if (data.text && data.reference) {
            resolve({ text: data.text.trim().replace(/\n/g, ' '), reference: data.reference });
          } else {
            reject(new Error('Bad API response'));
          }
        } catch (e) {
          reject(e);
        }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
  });
}

async function getVerse() {
  const ref = getRandomRef();
  const cached = verseCache.get(ref);
  if (cached) return cached;

  try {
    const verse = await fetchVerse(ref);
    verseCache.set(ref, verse);
    return verse;
  } catch {
    // Offline fallback — return any cached verse or hardcoded default
    const any = verseCache.getAnyCached();
    if (any) return any;
    return {
      text: "For God so loved the world that he gave his one and only Son, that whoever believes in him shall not perish but have eternal life.",
      reference: "John 3:16"
    };
  }
}

// ── Popup window ──────────────────────────────────────────────────────────────

async function showVerse() {
  if (popupWindow && !popupWindow.isDestroyed()) {
    popupWindow.close();
    return;
  }

  // Determine position — near tray on mac/win, centered on linux
  const { x, y } = getPopupPosition();

  popupWindow = new BrowserWindow({
    width: 500,
    height: 300,
    x,
    y,
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  popupWindow.loadFile('popup.html');

  popupWindow.once('ready-to-show', async () => {
    popupWindow.show();
    const verse = await getVerse();
    if (popupWindow && !popupWindow.isDestroyed()) {
      popupWindow.webContents.send('verse', verse);
    }
  });

  popupWindow.on('closed', () => { popupWindow = null; });

  // Hide when focus lost
  popupWindow.on('blur', () => {
    if (popupWindow && !popupWindow.isDestroyed()) {
      popupWindow.webContents.send('fade-out');
    }
  });
}

function getPopupPosition() {
  const display = screen.getPrimaryDisplay();
  const { bounds } = display;
  const winW = 500, winH = 300;

  if (tray) {
    const trayBounds = tray.getBounds();
    let x = Math.round(trayBounds.x + trayBounds.width / 2 - winW / 2);
    let y = process.platform === 'darwin'
      ? trayBounds.y + trayBounds.height + 4
      : trayBounds.y - winH - 4;
    x = Math.max(0, Math.min(x, bounds.width - winW));
    y = Math.max(0, Math.min(y, bounds.height - winH));
    return { x, y };
  }

  return {
    x: Math.round(bounds.x + bounds.width / 2 - winW / 2),
    y: Math.round(bounds.y + bounds.height / 2 - winH / 2)
  };
}

// ── IPC ───────────────────────────────────────────────────────────────────────

ipcMain.on('close-popup', () => {
  if (popupWindow && !popupWindow.isDestroyed()) popupWindow.close();
});

ipcMain.handle('get-verse', async () => {
  return await getVerse();
});

// ── Settings (stub) ───────────────────────────────────────────────────────────

function showSettings() {
  // Placeholder — Settings window can be expanded in future
  const win = new BrowserWindow({
    width: 380,
    height: 240,
    frame: true,
    resizable: false,
    title: 'HolyWord Settings',
    skipTaskbar: true,
    webPreferences: { contextIsolation: true }
  });
  win.loadURL('data:text/html,<html><body style="font-family:sans-serif;padding:30px;background:#1a1a2e;color:#ccc"><h2 style="color:#fff">HolyWord Settings</h2><p>Hotkey: <b>Cmd/Ctrl + Shift + B</b></p><p>Verse source: <a style="color:#8b5cf6" href="https://bible-api.com">bible-api.com</a></p><p style="margin-top:20px;font-size:12px">Verses are cached locally for offline use.</p></body></html>');
}

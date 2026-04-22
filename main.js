const { app, BrowserWindow, globalShortcut, Tray, Menu, nativeImage, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

// Prevent second instance
if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

// Verses cached at startup — never reloaded from disk
let verses = [];
let verseWindow = null;
let tray = null;

const FALLBACK_VERSE = {
  text: 'For God so loved the world, that he gave his only Son, that whoever believes in him should not perish but have eternal life.',
  book: 'John', chapter: 3, verse: 16, translation: 'ESV'
};

function loadVerses() {
  try {
    const p = path.join(__dirname, 'verses.json');
    const raw = fs.readFileSync(p, 'utf8');
    verses = JSON.parse(raw);
    if (!Array.isArray(verses) || verses.length === 0) throw new Error('empty');
  } catch (err) {
    console.error('Failed to load verses.json, using fallback:', err.message);
    verses = [FALLBACK_VERSE];
  }
}

function pickVerse() {
  if (verses.length === 0) return FALLBACK_VERSE;
  return verses[Math.floor(Math.random() * verses.length)];
}

function createVerseWindow() {
  verseWindow = new BrowserWindow({
    width: 720,
    height: 340,
    show: false,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  verseWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // Keep the window alive — never destroy it
  verseWindow.on('close', (e) => {
    e.preventDefault();
    verseWindow.hide();
  });

  verseWindow.on('blur', () => {
    verseWindow.hide();
  });
}

function showVerse() {
  if (!verseWindow) return;
  const v = pickVerse();
  const ref = `${v.book} ${v.chapter}:${v.verse} — ${v.translation}`;
  verseWindow.webContents.send('show-verse', { text: v.text, ref });

  const { width: sw, height: sh } = require('electron').screen.getPrimaryDisplay().workAreaSize;
  const [ww, wh] = verseWindow.getSize();
  verseWindow.setPosition(Math.round((sw - ww) / 2), Math.round((sh - wh) / 2));
  verseWindow.show();
  verseWindow.focus();
}

function createTray() {
  // Prefer PNG; fall back to ICO on Windows
  let iconPath = path.join(__dirname, 'assets', 'icon.png');
  if (process.platform === 'win32') {
    const ico = path.join(__dirname, 'assets', 'icon.ico');
    if (fs.existsSync(ico)) iconPath = ico;
  }

  const icon = nativeImage.createFromPath(iconPath);
  // Use template image on macOS so it adapts to light/dark menu bar
  if (process.platform === 'darwin') icon.setTemplateImage(true);

  tray = new Tray(icon);
  tray.setToolTip('HolyWord');

  const menu = Menu.buildFromTemplate([
    { label: 'Show Verse', click: showVerse },
    { type: 'separator' },
    {
      label: 'Launch at Login',
      type: 'checkbox',
      checked: app.getLoginItemSettings().openAtLogin,
      click(item) {
        app.setLoginItemSettings({ openAtLogin: item.checked });
      },
    },
    { type: 'separator' },
    { label: 'Quit HolyWord', role: 'quit' },
  ]);

  tray.setContextMenu(menu);
  tray.on('click', showVerse);
}

app.whenReady().then(() => {
  // Cache verses before anything else
  loadVerses();

  // Enable auto-launch cross-platform (respects user toggle in tray menu)
  // Only set on first run — leave user preference intact after that
  const loginSettings = app.getLoginItemSettings();
  if (!loginSettings.wasOpenedAtLogin && loginSettings.openAtLogin === undefined) {
    app.setLoginItemSettings({ openAtLogin: true });
  }

  app.setAppUserModelId('com.frank.holyword'); // Windows taskbar identity

  createVerseWindow();
  createTray();

  // Cross-platform global shortcut: Cmd+Alt+B on Mac, Ctrl+Alt+B on Windows/Linux
  const registered = globalShortcut.register('CommandOrControl+Alt+B', showVerse);
  if (!registered) console.warn('Global shortcut CommandOrControl+Alt+B could not be registered');

  // On macOS, keep app alive even when all windows are closed (tray-only app)
  app.on('window-all-closed', (e) => e.preventDefault());
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

// IPC: renderer asks to hide the window
ipcMain.on('hide-window', () => {
  if (verseWindow) verseWindow.hide();
});

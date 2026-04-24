const { app, BrowserWindow, globalShortcut, Tray, Menu, nativeImage, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { buildThemePool, getDailyVerse, pickThemed, todayTheme, THEME_LABELS } = require('./verse-themes');

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

let verses = [];
let themePool = {};
let verseWindow = null;
let tray = null;
let isQuitting = false;

const FALLBACK_VERSE = {
  text: 'For God so loved the world, that he gave his only begotten Son, that whoever believes in him should not perish, but have eternal life.',
  book: 'John', chapter: 3, verse: 16, translation: 'WEB', theme: 'love'
};

function loadVerses() {
  try {
    const p = path.join(__dirname, 'verses.json');
    const raw = fs.readFileSync(p, 'utf8');
    verses = JSON.parse(raw);
    if (!Array.isArray(verses) || verses.length === 0) throw new Error('empty');
    themePool = buildThemePool(verses);
  } catch (err) {
    console.error('Failed to load verses.json, using fallback:', err.message);
    verses = [FALLBACK_VERSE];
    themePool = { love: [FALLBACK_VERSE] };
  }
}

function pickVerse(daily) {
  const v = daily ? getDailyVerse(themePool) : pickThemed(themePool);
  return v || FALLBACK_VERSE;
}

function createVerseWindow() {
  verseWindow = new BrowserWindow({
    width: 760,
    height: 400,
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

  // Send all curated verses to renderer once so it can maintain localStorage history
  verseWindow.webContents.on('did-finish-load', () => {
    verseWindow.webContents.send('load-verses', verses);
  });

  verseWindow.on('close', (e) => {
    if (isQuitting) return;
    e.preventDefault();
    verseWindow.hide();
  });

  verseWindow.on('blur', () => {
    verseWindow.hide();
  });
}

function showVerse(daily = false) {
  if (!verseWindow) return;
  const v = pickVerse(daily);
  const ref = `${v.book} ${v.chapter}:${v.verse}  —  ${v.translation}`;
  const theme = v.theme || 'hope';
  const themeLabel = THEME_LABELS[theme] || theme;
  const themeOfDay = todayTheme();
  const themeOfDayLabel = THEME_LABELS[themeOfDay] || themeOfDay;

  verseWindow.webContents.send('show-verse', {
    text: v.text,
    ref,
    theme,
    themeLabel,
    themeOfDay,
    themeOfDayLabel,
    daily,
    verseKey: `${v.book}|${v.chapter}|${v.verse}`,
  });

  const { width: sw, height: sh } = require('electron').screen.getPrimaryDisplay().workAreaSize;
  const [ww, wh] = verseWindow.getSize();
  verseWindow.setPosition(Math.round((sw - ww) / 2), Math.round((sh - wh) / 2));
  verseWindow.show();
  verseWindow.focus();
}

function createTray() {
  let icon;
  if (process.platform === 'darwin') {
    // Template image: black cross on transparent, auto-adapts to light/dark menu bar
    const trayPath = path.join(__dirname, 'assets', 'trayTemplate.png');
    icon = nativeImage.createFromPath(trayPath);
    icon.setTemplateImage(true);
  } else if (process.platform === 'win32') {
    const ico = path.join(__dirname, 'assets', 'icon.ico');
    icon = nativeImage.createFromPath(fs.existsSync(ico) ? ico : path.join(__dirname, 'assets', 'icon.png'));
  } else {
    icon = nativeImage.createFromPath(path.join(__dirname, 'assets', 'icon.png'));
  }

  tray = new Tray(icon);
  tray.setToolTip('HolyWord');

  const menu = Menu.buildFromTemplate([
    { label: 'Show Verse', click: () => showVerse(false) },
    { label: "Today's Verse", click: () => showVerse(true) },
    { type: 'separator' },
    {
      label: 'Launch at Login',
      type: 'checkbox',
      checked: app.getLoginItemSettings().openAtLogin,
      click(item) { app.setLoginItemSettings({ openAtLogin: item.checked }); },
    },
    { type: 'separator' },
    { label: 'Quit HolyWord', click: () => { isQuitting = true; app.quit(); } },
  ]);

  tray.setContextMenu(menu);
  tray.on('click', () => showVerse(false));
}

app.whenReady().then(() => {
  loadVerses();

  const loginSettings = app.getLoginItemSettings();
  if (!loginSettings.wasOpenedAtLogin && loginSettings.openAtLogin === undefined) {
    app.setLoginItemSettings({ openAtLogin: true });
  }

  app.setAppUserModelId('com.frank.holyword');

  // Set Dock icon on macOS using the full-resolution .icns
  if (process.platform === 'darwin') {
    const icns = path.join(__dirname, 'assets', 'icon.icns');
    if (fs.existsSync(icns)) {
      app.dock.setIcon(nativeImage.createFromPath(icns));
    }
  }

  createVerseWindow();
  createTray();

  const registered = globalShortcut.register('CommandOrControl+Alt+B', () => showVerse(false));
  if (!registered) console.warn('Global shortcut CommandOrControl+Alt+B could not be registered');

  const dailyReg = globalShortcut.register('CommandOrControl+Alt+D', () => showVerse(true));
  if (!dailyReg) console.warn('Global shortcut CommandOrControl+Alt+D could not be registered');

  app.on('window-all-closed', (e) => e.preventDefault());
});

app.on('before-quit', () => { isQuitting = true; });
app.on('will-quit', () => { globalShortcut.unregisterAll(); });

ipcMain.on('hide-window', () => {
  if (verseWindow) verseWindow.hide();
});

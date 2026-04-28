const { app, BrowserWindow, globalShortcut, Tray, Menu, nativeImage, ipcMain, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');
const { buildThemePool, getDailyVerse, pickThemed, todayTheme, THEME_LABELS } = require('./verse-themes');

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

let verses = [];
let themePool = {};
let verseWindow = null;
let searchWindow = null;
let bookmarksWindow = null;
let settingsWindow = null;
let tray = null;
let isQuitting = false;
let notifTimer = null;

const FALLBACK_VERSE = {
  text: 'For God so loved the world, that he gave his only begotten Son, that whoever believes in him should not perish, but have eternal life.',
  book: 'John', chapter: 3, verse: 16, translation: 'WEB', theme: 'love'
};

// ─── Persistence ──────────────────────────────────────────────────────────────

function storePath(filename) {
  return path.join(app.getPath('userData'), filename);
}

function loadJSON(filename, defaultVal) {
  try {
    const p = storePath(filename);
    if (!fs.existsSync(p)) return defaultVal;
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch { return defaultVal; }
}

function saveJSON(filename, data) {
  try {
    fs.writeFileSync(storePath(filename), JSON.stringify(data, null, 2), 'utf8');
  } catch (e) { console.error('saveJSON error:', e.message); }
}

// ─── Verses ───────────────────────────────────────────────────────────────────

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

// ─── Streak ───────────────────────────────────────────────────────────────────

function getStreak() {
  return loadJSON('streak.json', { streak: 0, lastDate: null, longestStreak: 0 });
}

function recordDailyRead() {
  const data = getStreak();
  const today = new Date().toISOString().slice(0, 10);
  if (data.lastDate === today) return data;
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  data.streak = (data.lastDate === yesterday) ? data.streak + 1 : 1;
  data.lastDate = today;
  data.longestStreak = Math.max(data.streak, data.longestStreak || 0);
  saveJSON('streak.json', data);
  return data;
}

// ─── Bookmarks ────────────────────────────────────────────────────────────────

function getBookmarks() {
  return loadJSON('bookmarks.json', []);
}

function isBookmarked(verse) {
  const key = `${verse.book}|${verse.chapter}|${verse.verse}`;
  return getBookmarks().some(b => `${b.book}|${b.chapter}|${b.verse}` === key);
}

function toggleBookmark(verse, highlight) {
  let bookmarks = getBookmarks();
  const key = `${verse.book}|${verse.chapter}|${verse.verse}`;
  const idx = bookmarks.findIndex(b => `${b.book}|${b.chapter}|${b.verse}` === key);
  if (idx >= 0) {
    bookmarks.splice(idx, 1);
    saveJSON('bookmarks.json', bookmarks);
    return false;
  }
  bookmarks.unshift({ ...verse, highlight: highlight || 'gold', savedAt: Date.now() });
  saveJSON('bookmarks.json', bookmarks);
  return true;
}

// ─── Translations ─────────────────────────────────────────────────────────────

function getTranslationCache() {
  return loadJSON('translation-cache.json', {});
}

function setTranslationCache(cache) {
  saveJSON('translation-cache.json', cache);
}

// KJV is public domain and freely available via bible-api.com
// NIV/ESV require API keys (copyrighted) — see .env.example
function fetchVerseText(verse, translation) {
  return new Promise((resolve) => {
    if (translation === 'WEB') {
      resolve({ text: verse.text, translation });
      return;
    }
    if (translation === 'NIV' || translation === 'ESV') {
      const key = process.env[`${translation}_API_KEY`];
      if (!key) {
        resolve({ text: `[${translation} requires an API key — see .env.example for setup instructions]`, translation });
        return;
      }
    }

    const cache = getTranslationCache();
    const cacheKey = `${translation}|${verse.book}|${verse.chapter}|${verse.verse}`;
    if (cache[cacheKey]) {
      resolve({ text: cache[cacheKey], translation });
      return;
    }

    const ref = encodeURIComponent(`${verse.book} ${verse.chapter}:${verse.verse}`);
    const url = `https://bible-api.com/${ref}?translation=${translation.toLowerCase()}`;

    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          const text = (parsed.verses?.[0]?.text || parsed.text || '').trim();
          if (text) {
            cache[cacheKey] = text;
            setTranslationCache(cache);
            resolve({ text, translation });
          } else {
            resolve({ text: `[${translation} unavailable for this verse]`, translation });
          }
        } catch {
          resolve({ text: `[Failed to fetch ${translation} — check internet connection]`, translation });
        }
      });
    }).on('error', () => {
      resolve({ text: `[Failed to fetch ${translation} — check internet connection]`, translation });
    });
  });
}

// ─── OS Notifications ─────────────────────────────────────────────────────────

function scheduleNotifications() {
  if (notifTimer) clearInterval(notifTimer);
  const settings = loadJSON('settings.json', { notificationTime: '08:00', notificationsEnabled: true });
  if (!settings.notificationsEnabled) return;

  let lastFiredMinute = null;

  notifTimer = setInterval(() => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    if (timeStr !== settings.notificationTime || timeStr === lastFiredMinute) return;
    lastFiredMinute = timeStr;

    const verse = getDailyVerse(themePool);
    if (!verse) return;

    const notif = new Notification({
      title: 'HolyWord — Daily Verse',
      body: `"${verse.text}"\n— ${verse.book} ${verse.chapter}:${verse.verse}`,
      icon: path.join(__dirname, 'assets', 'icon.png'),
    });
    notif.on('click', () => showVerse(true));
    notif.show();
  }, 30000);
}

// ─── Windows ──────────────────────────────────────────────────────────────────

function createVerseWindow() {
  verseWindow = new BrowserWindow({
    width: 800,
    height: 460,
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

  verseWindow.webContents.on('did-finish-load', () => {
    verseWindow.webContents.send('load-verses', verses);
  });

  verseWindow.on('close', (e) => {
    if (isQuitting) return;
    e.preventDefault();
    verseWindow.hide();
  });

  verseWindow.on('blur', () => verseWindow.hide());
}

function createSearchWindow() {
  searchWindow = new BrowserWindow({
    width: 680,
    height: 520,
    show: false,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  searchWindow.loadFile(path.join(__dirname, 'renderer', 'search.html'));

  searchWindow.on('close', (e) => {
    if (isQuitting) return;
    e.preventDefault();
    searchWindow.hide();
  });

  searchWindow.on('blur', () => searchWindow.hide());
}

function createBookmarksWindow() {
  bookmarksWindow = new BrowserWindow({
    width: 680,
    height: 520,
    show: false,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  bookmarksWindow.loadFile(path.join(__dirname, 'renderer', 'bookmarks.html'));

  bookmarksWindow.on('close', (e) => {
    if (isQuitting) return;
    e.preventDefault();
    bookmarksWindow.hide();
  });

  bookmarksWindow.on('blur', () => bookmarksWindow.hide());
}

function createSettingsWindow() {
  settingsWindow = new BrowserWindow({
    width: 420,
    height: 380,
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

  settingsWindow.loadFile(path.join(__dirname, 'renderer', 'settings.html'));

  settingsWindow.on('close', (e) => {
    if (isQuitting) return;
    e.preventDefault();
    settingsWindow.hide();
  });

  settingsWindow.on('blur', () => settingsWindow.hide());
}

// ─── Show Windows ─────────────────────────────────────────────────────────────

function centerAndShow(win) {
  const { width: sw, height: sh } = require('electron').screen.getPrimaryDisplay().workAreaSize;
  const [ww, wh] = win.getSize();
  win.setPosition(Math.round((sw - ww) / 2), Math.round((sh - wh) / 2));
  win.show();
  win.focus();
}

function showVerse(daily = false) {
  if (!verseWindow) return;
  const v = pickVerse(daily);
  const ref = `${v.book} ${v.chapter}:${v.verse}  —  ${v.translation || 'WEB'}`;
  const theme = v.theme || 'hope';

  let streakData = { streak: 0, longestStreak: 0 };
  if (daily) {
    streakData = recordDailyRead();
  } else {
    streakData = getStreak();
  }

  verseWindow.webContents.send('show-verse', {
    text: v.text,
    ref,
    theme,
    themeLabel: THEME_LABELS[theme] || theme,
    themeOfDay: todayTheme(),
    themeOfDayLabel: THEME_LABELS[todayTheme()] || todayTheme(),
    daily,
    verseKey: `${v.book}|${v.chapter}|${v.verse}`,
    streak: streakData.streak,
    longestStreak: streakData.longestStreak,
    bookmarked: isBookmarked(v),
    verseObj: { book: v.book, chapter: v.chapter, verse: v.verse, text: v.text, translation: v.translation || 'WEB', theme: v.theme },
  });

  centerAndShow(verseWindow);
}

function showSearch() {
  if (!searchWindow) return;
  centerAndShow(searchWindow);
  searchWindow.webContents.send('search-opened', { totalVerses: verses.length });
}

function showBookmarks() {
  if (!bookmarksWindow) return;
  centerAndShow(bookmarksWindow);
  bookmarksWindow.webContents.send('bookmarks-opened', { bookmarks: getBookmarks() });
}

function showSettings() {
  if (!settingsWindow) return;
  const settings = loadJSON('settings.json', { notificationTime: '08:00', notificationsEnabled: true });
  centerAndShow(settingsWindow);
  settingsWindow.webContents.send('settings-opened', settings);
}

// ─── Tray ─────────────────────────────────────────────────────────────────────

function createTray() {
  let icon;
  if (process.platform === 'darwin') {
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
    { label: 'Show Verse  (⌘⌥B)', click: () => showVerse(false) },
    { label: "Today's Verse  (⌘⌥D)", click: () => showVerse(true) },
    { type: 'separator' },
    { label: 'Search Verses  (⌘⌥S)', click: showSearch },
    { label: 'Bookmarks  (⌘⌥K)', click: showBookmarks },
    { label: 'Settings  (⌘⌥,)', click: showSettings },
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

// ─── IPC Handlers ─────────────────────────────────────────────────────────────

ipcMain.on('hide-window', () => {
  if (verseWindow) verseWindow.hide();
  if (searchWindow) searchWindow.hide();
  if (bookmarksWindow) bookmarksWindow.hide();
  if (settingsWindow) settingsWindow.hide();
});

ipcMain.handle('toggle-bookmark', async (_e, verse, highlight) => {
  const added = toggleBookmark(verse, highlight);
  if (bookmarksWindow && bookmarksWindow.isVisible()) {
    bookmarksWindow.webContents.send('bookmarks-opened', { bookmarks: getBookmarks() });
  }
  return added;
});

ipcMain.handle('get-bookmarks', async () => getBookmarks());

ipcMain.handle('remove-bookmark', async (_e, verseKey) => {
  let bookmarks = getBookmarks();
  bookmarks = bookmarks.filter(b => `${b.book}|${b.chapter}|${b.verse}` !== verseKey);
  saveJSON('bookmarks.json', bookmarks);
  return bookmarks;
});

ipcMain.handle('update-bookmark-highlight', async (_e, verseKey, highlight) => {
  let bookmarks = getBookmarks();
  const bm = bookmarks.find(b => `${b.book}|${b.chapter}|${b.verse}` === verseKey);
  if (bm) {
    bm.highlight = highlight;
    saveJSON('bookmarks.json', bookmarks);
  }
  return bookmarks;
});

ipcMain.handle('search-verses', async (_e, query) => {
  if (!query || query.trim().length < 2) return [];
  const q = query.trim().toLowerCase();
  return verses.filter(v =>
    v.text.toLowerCase().includes(q) ||
    v.book.toLowerCase().includes(q) ||
    `${v.book} ${v.chapter}:${v.verse}`.toLowerCase().includes(q)
  ).slice(0, 50);
});

ipcMain.handle('fetch-translation', async (_e, verse, translation) => {
  return fetchVerseText(verse, translation);
});

ipcMain.handle('get-streak', async () => getStreak());

ipcMain.handle('show-verse-from-search', async (_e, verse) => {
  if (!verse || !verseWindow) return;
  if (searchWindow) searchWindow.hide();
  const streakData = getStreak();
  verseWindow.webContents.send('show-verse', {
    text: verse.text,
    ref: `${verse.book} ${verse.chapter}:${verse.verse}  —  ${verse.translation || 'WEB'}`,
    theme: verse.theme || 'hope',
    themeLabel: THEME_LABELS[verse.theme] || verse.theme || 'Hope',
    themeOfDay: todayTheme(),
    themeOfDayLabel: THEME_LABELS[todayTheme()] || todayTheme(),
    daily: false,
    verseKey: `${verse.book}|${verse.chapter}|${verse.verse}`,
    streak: streakData.streak,
    longestStreak: streakData.longestStreak,
    bookmarked: isBookmarked(verse),
    verseObj: { book: verse.book, chapter: verse.chapter, verse: verse.verse, text: verse.text, translation: verse.translation || 'WEB', theme: verse.theme },
  });
  centerAndShow(verseWindow);
});

ipcMain.handle('next-verse', async () => {
  showVerse(false);
});

ipcMain.handle('get-settings', async () => {
  return loadJSON('settings.json', { notificationTime: '08:00', notificationsEnabled: true });
});

ipcMain.handle('save-settings', async (_e, settings) => {
  saveJSON('settings.json', settings);
  scheduleNotifications();
  return true;
});

// ─── App Lifecycle ────────────────────────────────────────────────────────────

app.whenReady().then(() => {
  loadVerses();

  const loginSettings = app.getLoginItemSettings();
  if (!loginSettings.wasOpenedAtLogin && loginSettings.openAtLogin === undefined) {
    app.setLoginItemSettings({ openAtLogin: true });
  }

  app.setAppUserModelId('com.frank.holyword');

  if (process.platform === 'darwin') {
    const icns = path.join(__dirname, 'assets', 'icon.icns');
    if (fs.existsSync(icns)) app.dock.setIcon(nativeImage.createFromPath(icns));
  }

  createVerseWindow();
  createSearchWindow();
  createBookmarksWindow();
  createSettingsWindow();
  createTray();
  scheduleNotifications();

  const shortcuts = [
    ['CommandOrControl+Alt+B', () => showVerse(false)],
    ['CommandOrControl+Alt+D', () => showVerse(true)],
    ['CommandOrControl+Alt+S', showSearch],
    ['CommandOrControl+Alt+K', showBookmarks],
    ['CommandOrControl+Alt+,', showSettings],
  ];

  for (const [key, fn] of shortcuts) {
    if (!globalShortcut.register(key, fn)) {
      console.warn(`Global shortcut ${key} could not be registered`);
    }
  }

  app.on('window-all-closed', (e) => e.preventDefault());
});

app.on('before-quit', () => { isQuitting = true; });
app.on('will-quit', () => {
  if (notifTimer) clearInterval(notifTimer);
  globalShortcut.unregisterAll();
});

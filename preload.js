const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('holyword', {
  // Verse display
  onLoadVerses:  (cb) => ipcRenderer.on('load-verses',       (_e, d) => cb(d)),
  onShowVerse:   (cb) => ipcRenderer.on('show-verse',        (_e, d) => cb(d)),
  hide:          ()   => ipcRenderer.send('hide-window'),

  // Bookmarks
  toggleBookmark:          (verse, hl) => ipcRenderer.invoke('toggle-bookmark', verse, hl),
  getBookmarks:            ()          => ipcRenderer.invoke('get-bookmarks'),
  removeBookmark:          (key)       => ipcRenderer.invoke('remove-bookmark', key),
  updateBookmarkHighlight: (key, hl)   => ipcRenderer.invoke('update-bookmark-highlight', key, hl),
  onBookmarksOpened:       (cb)        => ipcRenderer.on('bookmarks-opened', (_e, d) => cb(d)),

  // Search
  searchVerses:   (q)  => ipcRenderer.invoke('search-verses', q),
  onSearchOpened: (cb) => ipcRenderer.on('search-opened', (_e, d) => cb(d)),

  // Translations
  fetchTranslation: (verse, t) => ipcRenderer.invoke('fetch-translation', verse, t),

  // Streak
  getStreak: () => ipcRenderer.invoke('get-streak'),

  // Settings
  getSettings:  ()  => ipcRenderer.invoke('get-settings'),
  saveSettings: (s) => ipcRenderer.invoke('save-settings', s),
  onSettingsOpened: (cb) => ipcRenderer.on('settings-opened', (_e, d) => cb(d)),

  // Verse from search
  showVerseFromSearch: (verse) => ipcRenderer.invoke('show-verse-from-search', verse),

  // Next verse (random, same theme window)
  nextVerse: () => ipcRenderer.invoke('next-verse'),
});

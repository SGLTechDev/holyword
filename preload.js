const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('holyword', {
  onLoadVerses: (cb) => ipcRenderer.on('load-verses', (_e, verses) => cb(verses)),
  onShowVerse:  (cb) => ipcRenderer.on('show-verse',  (_e, data)   => cb(data)),
  hide:         ()   => ipcRenderer.send('hide-window'),
});

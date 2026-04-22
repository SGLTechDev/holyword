const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('holyword', {
  onShowVerse: (cb) => ipcRenderer.on('show-verse', (_e, data) => cb(data)),
  hide: () => ipcRenderer.send('hide-window'),
});

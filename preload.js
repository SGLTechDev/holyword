const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('holyword', {
  onVerse: (cb) => ipcRenderer.on('verse', (_e, verse) => cb(verse)),
  onFadeOut: (cb) => ipcRenderer.on('fade-out', () => cb()),
  closePopup: () => ipcRenderer.send('close-popup')
});

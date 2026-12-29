const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('canchaDisplay', {
  watch(callback) {
    ipcRenderer.on('cancha-screen-frame', (_,data)=>callback(data));
    ipcRenderer.send('cancha-screen-ready');
  },
  toggle() { ipcRenderer.send('cancha-screen-fullscreen'); }
});

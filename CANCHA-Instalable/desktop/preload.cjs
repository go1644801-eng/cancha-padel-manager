const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('canchaNative', Object.freeze({
  openDisplay(frame) { return ipcRenderer.invoke('cancha-screen-open',frame); },
  displayFrame(frame) { ipcRenderer.send('cancha-screen-update',frame); },
  get(key) {
    return ipcRenderer.sendSync('cancha-store-get', key);
  },
  set(key, value) {
    const ok = ipcRenderer.sendSync('cancha-store-set', key, value);
    if (!ok) throw new Error('No se pudo guardar la información de CANCHA.');
    return true;
  },
  backup(serialized) { return ipcRenderer.invoke('cancha-backup',serialized); },
  checkForUpdates() {
    ipcRenderer.send('cancha-check-updates');
  },
  getVersion() {
    return ipcRenderer.sendSync('cancha-app-version');
  }
}));

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('canchaNative', Object.freeze({
  openDisplay(frame,options) { return ipcRenderer.invoke('cancha-screen-open',frame,options); },
  displayStatus(){return ipcRenderer.invoke('cancha-screen-state');},
  displayCommand(action,value){return ipcRenderer.invoke('cancha-screen-command',action,value);},
  onDisplayStatus(callback){ipcRenderer.on('cancha-screen-status',(_,value)=>callback(value));},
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
  updateState(){return ipcRenderer.invoke('cancha-update-state');},
  installUpdate(){ipcRenderer.send('cancha-update-install');},
  onUpdateStatus(callback){ipcRenderer.on('cancha-update-status',(_event,value)=>callback(value));},
  onPrepareUpdate(callback){
    ipcRenderer.on('cancha-update-prepare',async(_event,id)=>{
      let ok=false;try{ok=(await callback())===true}catch{}
      ipcRenderer.send('cancha-update-prepared',id,ok);
    });
  },
  getVersion() {
    return ipcRenderer.sendSync('cancha-app-version');
  }
}));

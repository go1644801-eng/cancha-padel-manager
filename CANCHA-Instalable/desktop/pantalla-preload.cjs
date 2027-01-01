const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('canchaDisplay', {
  watch(callback) {
    ipcRenderer.on('cancha-screen-frame', (_,data)=>callback(data));
    ipcRenderer.send('cancha-screen-ready');
  },
  watchCommands(callback){
    ipcRenderer.on('cancha-screen-command',async (_,id,command)=>{
      try{await callback(command);ipcRenderer.send('cancha-screen-command-result',id,{ok:true});}
      catch(e){ipcRenderer.send('cancha-screen-command-result',id,{ok:false,message:String(e?.message||'No se pudo ejecutar.')});}
    });
  },
  report(value){ipcRenderer.send('cancha-screen-render-status',value);},
  toggle() { ipcRenderer.send('cancha-screen-fullscreen'); }
});

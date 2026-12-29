const { BrowserWindow, ipcMain, screen }=require('electron');
const path=require('node:path');

module.exports=function setup(getMain){
  let tv=null,frame=null,targetId=null;
  const valid=(event,win)=>!!win && !win.isDestroyed() &&
    event.sender===win.webContents && event.senderFrame===win.webContents.mainFrame;
  function stop(){
    if(tv&&!tv.isDestroyed())tv.destroy();
    tv=null;frame=null;targetId=null;
  }
  function send(){
    if(tv&&!tv.isDestroyed())tv.webContents.send('cancha-screen-frame',frame);
  }
  function toggle(){if(tv)tv.setFullScreen(!tv.isFullScreen())}
  ipcMain.on('cancha-screen-ready',event=>{if(valid(event,tv))send()});
  ipcMain.on('cancha-screen-fullscreen',event=>{if(valid(event,tv))toggle()});
  ipcMain.on('cancha-screen-update',(event,data)=>{
    if(!valid(event,getMain())||!tv)return;
    if(!data)return stop();
    frame=data;
    send();
  });
  ipcMain.handle('cancha-screen-open',async(event,data)=>{
    const main=getMain();
    if(!valid(event,main)||!data)throw Error('Pantalla no disponible');
    const primary=screen.getDisplayMatching(main.getBounds());
    const other=screen.getAllDisplays().find(d=>d.id!==primary.id);
    const target=other||primary;
    if(tv&&targetId!==target.id)stop();
    frame=data;
    if(!tv){
      targetId=target.id;
      const {x,y,width,height}=target.workArea;
      const win=tv=new BrowserWindow({
        title:'CANCHA · Pantalla del torneo',show:false,
        x:x+(other?0:Math.floor(width*.08)),y:y+(other?0:Math.floor(height*.08)),
        width:Math.floor(width*(other?1:.84)),height:Math.floor(height*(other?1:.84)),
        backgroundColor:'#0a1626',autoHideMenuBar:true,
        webPreferences:{preload:path.join(__dirname,'pantalla-preload.cjs'),
          contextIsolation:true,nodeIntegration:false,sandbox:true,partition:'cancha-tv'}
      });
      win.setMenu(null);
      win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
      win.webContents.on('will-navigate',ev=>ev.preventDefault());
      win.webContents.on('before-input-event',(ev,key)=>{
        if(key.type!=='keyDown'||key.isAutoRepeat)return;
        if(key.key==='F11'){ev.preventDefault();toggle()}
        if(key.key==='Escape'){ev.preventDefault();if(win.isFullScreen())win.setFullScreen(false);else stop()}
      });
      win.on('closed',()=>{if(tv===win){tv=null;targetId=null;frame=null}});
      try{await win.loadFile(path.join(__dirname,'..','app','pantalla.html'),{query:{local:'desktop'}})}
      catch(e){if(tv===win)stop();throw e}
      if(tv!==win)return false;
    }
    if(tv.isMinimized())tv.restore();
    tv.show();
    if(other){tv.setFullScreen(true);main.focus()}
    else tv.focus();
    send();
    return !!other;
  });
  screen.on('display-removed',(_,d)=>{if(d.id===targetId)stop()});
  return stop;
};

const { BrowserWindow, ipcMain, screen }=require('electron');
const path=require('node:path');
const H=require('../app/hdmi-protocol.js');

module.exports=function setup(getMain){
  let tv=null,frame=null,targetId=null,ready=false,displayState=H.status(),opening=null;
  let counter=0,pending=new Map();
  const valid=(event,win)=>!!win&&!win.isDestroyed() &&
    event.sender===win.webContents&&event.senderFrame===win.webContents.mainFrame;
  function target(){
    const main=getMain();
    if(!main||main.isDestroyed())return {};
    const primary=screen.getDisplayMatching(main.getBounds());
    const other=screen.getAllDisplays().find(d=>d.id!==primary.id);
    return {primary,other};
  }
  function snapshot(){
    const exists=!!tv&&!tv.isDestroyed()&&ready;
    return H.status({...displayState,open:exists,second:!!target().other,
      fullscreen:exists&&tv.isFullScreen()});
  }
  function report(){
    const main=getMain();
    if(main&&!main.isDestroyed())main.webContents.send('cancha-screen-status',snapshot());
  }
  function rejectPending(){
    for(const job of pending.values()){clearTimeout(job.timer);job.reject(Error('La pantalla HDMI se cerró.'))}
    pending.clear();
  }
  function stop(){
    const old=tv;tv=null;ready=false;frame=null;targetId=null;
    displayState=H.status({speed:displayState.speed,zoom:displayState.zoom,controls:displayState.controls,theme:displayState.theme});
    rejectPending();
    if(old&&!old.isDestroyed())old.destroy();
    report();
  }
  function send(){
    if(tv&&!tv.isDestroyed())tv.webContents.send('cancha-screen-frame',frame);
  }
  function fullscreen(value){
    if(!tv||tv.isDestroyed()||!ready)throw Error('La pantalla HDMI no está abierta.');
    // Never let a remote request fullscreen the organizer's only monitor.
    tv.setFullScreen(value);report();
  }
  function toggle(){try{fullscreen(!tv.isFullScreen())}catch{}}
  ipcMain.on('cancha-screen-ready',event=>{if(valid(event,tv)){ready=true;send();report()}});
  ipcMain.on('cancha-screen-fullscreen',event=>{if(valid(event,tv))toggle()});
  ipcMain.on('cancha-screen-render-status',(event,value)=>{
    if(!valid(event,tv)||!value||typeof value!=='object')return;
    displayState=H.status(value);report();
  });
  ipcMain.on('cancha-screen-command-result',(event,id,result)=>{
    if(!valid(event,tv)||!pending.has(id))return;
    const job=pending.get(id);pending.delete(id);clearTimeout(job.timer);
    if(result?.ok===true)job.resolve(snapshot());
    else job.reject(Error(String(result?.message||'La pantalla no aceptó el comando.').slice(0,120)));
  });
  ipcMain.on('cancha-screen-update',(event,data)=>{
    if(!valid(event,getMain())||!tv)return;
    if(!data)return stop();
    frame=data;send();
  });
  async function open(data,options={}){
    if(!data)throw Error('No hay torneo activo.');
    const main=getMain(),{primary,other}=target();
    if(!primary)throw Error('CANCHA no está disponible.');
    if(options.remote===true&&!other)throw Error('Windows no detecta una segunda pantalla. Elegí Win + P → Ampliar.');
    const dest=other||primary;
    if(opening)await opening;
    if(tv&&targetId!==dest.id)stop();
    frame=data;
    if(!tv){
      // Seed preferences before the window reports its initial state.
      displayState=H.status(data.hdmiPrefs||{});
      targetId=dest.id;
      const {x,y,width,height}=dest.workArea;
      const win=tv=new BrowserWindow({
        title:'CANCHA · Pantalla del torneo',show:false,
        x:x+(other?0:Math.floor(width*.08)),y:y+(other?0:Math.floor(height*.08)),
        width:Math.floor(width*(other?1:.84)),height:Math.floor(height*(other?1:.84)),
        backgroundColor:'#0a1626',autoHideMenuBar:true,
        webPreferences:{preload:path.join(__dirname,'pantalla-preload.cjs'),
          contextIsolation:true,backgroundThrottling:false,nodeIntegration:false,sandbox:true,partition:'cancha-tv'}
      });
      win.setMenu(null);
      win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
      win.webContents.on('will-navigate',ev=>ev.preventDefault());
      win.webContents.on('before-input-event',(ev,key)=>{
        if(key.type!=='keyDown'||key.isAutoRepeat)return;
        if(key.key==='F11'){ev.preventDefault();toggle()}
        if(key.key==='Escape'){ev.preventDefault();if(win.isFullScreen())win.setFullScreen(false);else stop()}
      });
      win.on('enter-full-screen',report);win.on('leave-full-screen',report);
      win.webContents.on('render-process-gone',()=>{if(tv===win)stop()});
      win.on('closed',()=>{if(tv===win){tv=null;ready=false;targetId=null;frame=null;rejectPending();report()}});
      const loading=win.loadFile(path.join(__dirname,'..','app','pantalla.html'),{query:{local:'desktop'}});
      opening=loading;
      try{await loading}
      catch(e){if(tv===win)stop();throw e}
      finally{if(opening===loading)opening=null}
      if(tv!==win)throw Error('La pantalla HDMI se cerró.');
      // The preload/renderer listener has been installed after loadFile resolves.
      ready=true;
    }
    if(tv.isMinimized())tv.restore();
    if(other){tv.setFullScreen(true);if(tv.showInactive)tv.showInactive();else tv.show();main.focus()}
    else{tv.show();tv.focus()}
    send();report();
    return !!other;
  }
  ipcMain.handle('cancha-screen-open',async(event,data,options)=>{
    if(!valid(event,getMain()))throw Error('Pantalla no disponible');
    return open(data,{remote:options?.remote===true});
  });
  ipcMain.handle('cancha-screen-state',event=>{
    if(!valid(event,getMain()))throw Error('Pantalla no disponible');
    return snapshot();
  });
  ipcMain.handle('cancha-screen-command',async(event,action,value)=>{
    if(!valid(event,getMain()))throw Error('Pantalla no disponible');
    const cmd=H.command(action,value);
    if(action==='close'){stop();return snapshot()}
    if(!tv||!ready||tv.isDestroyed())throw Error('La pantalla HDMI no está abierta.');
    if(action==='fullscreen'){
      if(tvTargetIsPrimary()&&value===1)throw Error('No hay una segunda pantalla HDMI.');
      const win=tv,wanted=value===1;
      fullscreen(wanted);
      const deadline=Date.now()+3000;
      while(tv===win&&!win.isDestroyed()&&win.isFullScreen()!==wanted&&Date.now()<deadline)
        await new Promise(resolve=>setTimeout(resolve,80));
      if(tv!==win||win.isDestroyed()||win.isFullScreen()!==wanted)throw Error('Windows no confirmó el modo de pantalla.');
      return snapshot();
    }
    if(action==='open')throw Error('Abrí la pantalla con la grilla del torneo.');
    return new Promise((resolve,reject)=>{
      const id=++counter;
      const timer=setTimeout(()=>{pending.delete(id);reject(Error('La pantalla no confirmó el comando.'))},4000);
      pending.set(id,{resolve,reject,timer});
      tv.webContents.send('cancha-screen-command',id,cmd);
    });
  });
  function tvTargetIsPrimary(){return target().primary?.id===targetId||!target().other}
  screen.on('display-removed',(_,d)=>{if(d.id===targetId)stop();else report()});
  screen.on('display-added',report);
  return stop;
};

// Updates are downloaded silently. Installation is allowed only after the
// renderer confirms that edits are saved and the main process saves a backup.
function configureUpdates({updater,version,packaged,publish,prepare,backup,log=console}){
  let state={phase:'idle',version:'',percent:0,message:''};
  let checking=false,manual=false,installing=false,skipClose=false;
  const snapshot=()=>({...state});
  function emit(phase,next={}){
    state={...state,phase,...next};publish(snapshot());
  }
  function failed(error){
    log.warn('CANCHA: actualización no disponible por el momento:',error?.message||error);
    checking=false;
    if(installing){
      if(state.phase==='installing'){installing=false;skipClose=true;emit('blocked',{message:'No se pudo iniciar el instalador. CANCHA seguirá funcionando.'})}
      return;
    }
    if(manual||state.phase==='downloading'||state.phase==='ready')emit('error',{message:'No se pudo completar la actualización. CANCHA sigue funcionando.'});
    else emit('idle',{message:''});
    manual=false;
  }
  if(packaged){
    updater.autoDownload=true;
    // The default quit hook would bypass the backup and pending-write checks.
    updater.autoInstallOnAppQuit=false;
    updater.autoRunAppAfterInstall=false;
    updater.allowPrerelease=false;
    updater.allowDowngrade=false;
    updater.disableWebInstaller=true;
    updater.on('checking-for-update',()=>{if(manual)emit('checking',{message:''})});
    updater.on('update-available',info=>emit('downloading',{version:info.version,percent:0,message:''}));
    updater.on('download-progress',p=>{if(state.phase==='downloading')emit('downloading',{percent:Math.max(0,Math.min(100,Math.round(Number(p.percent)||0)))})});
    updater.on('update-not-available',()=>{
      checking=false;
      if(manual)emit('current',{version,percent:0,message:''});
      else emit('idle',{message:''});
      manual=false;
    });
    updater.on('update-downloaded',info=>{
      checking=false;manual=false;skipClose=false;emit('ready',{version:info.version,percent:100,message:''});
    });
    updater.on('error',failed);
  }
  async function check(requested=false){
    if(!packaged){if(requested)emit('development',{message:''});return snapshot()}
    if(['ready','blocked','preparing','installing'].includes(state.phase)){if(requested)publish(snapshot());return snapshot()}
    if(checking){if(requested){manual=true;if(state.phase!=='downloading')emit('checking',{message:''});else publish(snapshot())}return snapshot()}
    checking=true;manual=requested;
    if(requested)emit('checking',{message:''});
    try{await updater.checkForUpdates()}catch(error){if(checking)failed(error)}
    return snapshot();
  }
  async function install(restart){
    if(!packaged||installing||!['ready','blocked'].includes(state.phase))return false;
    installing=true;skipClose=false;emit('preparing',{message:''});
    try{
      await prepare();
      await backup();
      emit('installing',{message:''});
      updater.autoRunAppAfterInstall=!!restart;
      updater.quitAndInstall(true,!!restart);
      return true;
    }catch(error){
      installing=false;skipClose=true;
      log.warn('CANCHA: instalación diferida:',error?.message||error);
      emit('blocked',{message:'Guardá los cambios y verificá la sincronización. Podés reintentar o cerrar sin actualizar.'});
      return false;
    }
  }
  function onClose(event){
    if(installing){if(state.phase==='preparing')event.preventDefault();return}
    if(!['ready','blocked'].includes(state.phase)||skipClose)return;
    event.preventDefault();void install(false);
  }
  return {check,install,onClose,snapshot};
}
module.exports={configureUpdates};

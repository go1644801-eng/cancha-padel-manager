// The updater is available only in the installed desktop application.
(function(){
  'use strict';
  window.setupCanchaUpdates=function(prepare){
    const api=window.canchaNative;
    if(!api?.onUpdateStatus)return;
    const $=id=>document.getElementById(id);
    const panel=$('updatePanel'),title=$('updateTitle'),message=$('updateMessage'),progress=$('updateProgress'),actions=$('updateActions'),check=$('checkUpdatesBtn');
    let dismissed=false,version='',lastPhase='',revision=0;
    function show(value){
      if(!value)return;
      if(value.version!==version||value.phase==='blocked'||lastPhase!=='ready'&&value.phase==='ready')dismissed=false;
      version=value.version;lastPhase=value.phase;
      const phase=value.phase,download=phase==='downloading',ready=phase==='ready'||phase==='blocked',busy=['preparing','installing'].includes(phase);
      if(!busy)document.body.inert=false;
      panel.hidden=phase==='idle'||(phase==='ready'&&dismissed);
      progress.hidden=!download;actions.hidden=!ready;
      check.disabled=busy;
      check.textContent=ready?'↻ Actualización disponible':'↻ Buscar actualizaciones';
      title.textContent=({checking:'Buscando actualización…',downloading:'Descargando en segundo plano',ready:'Actualización lista',blocked:'Instalación pendiente',preparing:'Guardando y verificando…',installing:'Instalando actualización…',current:'CANCHA está actualizada',error:'No se pudo actualizar',development:'Modo desarrollo'})[phase]||'';
      message.textContent=download?'CANCHA '+version+' · '+value.percent+' %':phase==='ready'?'CANCHA '+version+' se instalará al cerrar.':phase==='blocked'?value.message:phase==='current'?'Versión '+version:phase==='error'?value.message:phase==='development'?'Disponible en el instalador.':'';
      if(download)progress.value=value.percent;
      $('installUpdateBtn').textContent=phase==='blocked'?'Reintentar':'Reiniciar ahora';
    }
    api.onUpdateStatus(value=>{revision++;show(value)});
    const initial=revision;api.updateState().then(value=>{if(revision===initial)show(value)}).catch(()=>{});
    api.onPrepareUpdate(async()=>{
      document.body.inert=true;
      try{const ok=await prepare();if(!ok)document.body.inert=false;return ok}catch{document.body.inert=false;return false}
    });
    check.addEventListener('click',()=>{dismissed=false;api.checkForUpdates()});
    $('installUpdateBtn').addEventListener('click',()=>api.installUpdate());
    $('laterUpdateBtn').addEventListener('click',()=>{dismissed=true;panel.hidden=true});
  };
})();

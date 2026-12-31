(function(){
  const $=id=>document.getElementById(id);
  const url='https://cancha-club-bb371.web.app/admin.html';
  document.documentElement.classList.add(WEB_MANAGER?'web-manager':'desktop-manager');
  if(WEB_MANAGER){
    document.title='CANCHA — Web Manager';
    $('appVersionLabel').textContent='CANCHA WEB MANAGER · 3.4.5';
    document.querySelector('.cloud-brand small').textContent='WEB MANAGER';
    $('managerSignOut').onclick=()=>$('cloudSignOutBtn').click();
    $('managerClubSettings').onclick=()=>$('clubSettingsBtn').click();
    $('remoteShareBtn').onclick=()=>$('shareBoardBtn').click();
    $('managerInstall').onclick=()=>$('installAppBtn').click();
    window.addEventListener('beforeinstallprompt',()=>{$('managerInstall').hidden=false});
    window.addEventListener('appinstalled',()=>{$('managerInstall').hidden=true});
  }
  $('copyManagerLink').onclick=async()=>{
    try{await navigator.clipboard.writeText(url);showToast('Enlace de Web Manager copiado.')}
    catch{window.prompt('Copiá este enlace:',url)}
  };
  $('openManagerLink').onclick=()=>window.open(url,'_blank','noopener,noreferrer');
  $('retrySyncBtn').onclick=()=>window.canchaFirebase?.retrySync?.();
  $('syncConflictDialog').addEventListener('cancel',e=>e.preventDefault());
  $('conflictExport').onclick=()=>exportData();
  $('conflictReload').onclick=async()=>{
    if(!confirm('¿Descartar la edición sin sincronizar y recargar los datos de la nube?'))return;
    if(!WEB_MANAGER)await downloadStateBackup(state);
    window.allowManagerReload=true;
    location.reload();
  };
  window.addEventListener('beforeunload',e=>{
    if(!window.allowManagerReload&&window.canchaFirebase?.hasPending?.()){e.preventDefault();e.returnValue=''}
  });
})();

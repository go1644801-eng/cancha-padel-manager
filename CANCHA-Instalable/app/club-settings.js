(function(){
  'use strict';
  const $=id=>document.getElementById(id), C=window.CanchaClub;
  let current=C.normalize(),draft=current,stop,revision=0,connected=false,saving=false,uploading=false;
  const dialog=$('clubSettingsDialog'), name=$('clubName'), file=$('clubLogoFile'),status=$('clubSettingsStatus');
  function message(msg,error=false){status.textContent=msg;status.className='club-settings-status'+(error?' error':'')}
  function updatePreview(){
    const value=C.normalize({name:name.value||C.defaults.name,logo:draft.logo});
    $('clubPreviewName').textContent=value.name;
    const src=C.source(value.logo);
    $('clubPreviewLogo').hidden=!src;
    if(src)$('clubPreviewLogo').src=src;
    else $('clubPreviewLogo').removeAttribute('src');
    $('clubPreviewCancha').hidden=value.logo!=='cancha';
  }
  function controls(){
    $('clubSettingsSave').disabled=!connected||saving||uploading;
    $('clubSettingsClose').disabled=saving;
    file.disabled=!connected||saving||uploading;
    name.disabled=!connected||saving;
    for(const id of ['clubUseDefault','clubUseCancha','clubRemoveLogo'])$(id).disabled=!connected||saving||uploading;
  }
  function select(value){
    draft=C.normalize(value);name.value=draft.name;file.value='';updatePreview();
  }
  function receive(value){
    current=C.normalize(value);
    window.boardShare?.refresh();
  }
  function login(){
    if(stop)stop();
    connected=false;controls();
    if(!window.canchaFirebase?.watchClub)return;
    stop=window.canchaFirebase.watchClub(value=>{
      const first=!connected;connected=true;receive(value);controls();
      if(dialog.open&&!saving&&!uploading){
        if(first)select(current);
        message(first?'Podés guardar los cambios para HDMI y web.':'La configuración del club se actualizó en la nube. Revisá tus cambios antes de guardar.');
      }
    },()=>{
      connected=false;controls();
      if(dialog.open)message('No se pudo leer la configuración del club. Comprobá Firebase y las reglas de acceso.',true);
    });
  }
  function logout(){
    ++revision;stop?.();stop=null;connected=false;saving=uploading=false;current=C.normalize();
    if(dialog.open)dialog.close();controls();
  }
  $('clubSettingsBtn').onclick=()=>{
    if(!cloudReady)return;
    ++revision;uploading=false;select(current);controls();
    message(connected?'El nombre y escudo se comparten entre las pantallas.':'Esperando acceso a la configuración del club…');
    dialog.showModal();
  };
  $('clubSettingsClose').onclick=()=>{if(!saving){++revision;uploading=false;dialog.close();controls()}};
  dialog.addEventListener('cancel',e=>{if(saving)e.preventDefault();else{++revision;uploading=false;controls()}});
  name.addEventListener('input',updatePreview);
  $('clubUseDefault').onclick=()=>select(C.defaults);
  $('clubUseCancha').onclick=()=>select(C.original);
  $('clubRemoveLogo').onclick=()=>{draft.logo='none';file.value='';updatePreview()};
  file.addEventListener('change',async()=>{
    const f=file.files?.[0];if(!f)return;
    if(!['image/png','image/jpeg'].includes(f.type)||f.size>10*1024*1024){message('Elegí una imagen PNG o JPG de hasta 10 MB.',true);file.value='';return}
    uploading=true;controls();const token=++revision;message('Preparando el escudo…');
    const url=URL.createObjectURL(f);
    try{
      const img=new Image();
      await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url});
      if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>40000000)throw Error('Imagen demasiado grande');
      let data='';
      for(const size of [256,192,144,112,80]){
        const canvas=document.createElement('canvas');
        const scale=Math.min(1,size/Math.max(img.naturalWidth,img.naturalHeight));
        canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
        canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
        data=canvas.toDataURL('image/png');
        if(C.validLogo(data))break;
      }
      if(!C.validLogo(data))throw Error('Imagen demasiado pesada');
      if(token===revision&&dialog.open){draft.logo=data;updatePreview();message('Escudo preparado. Guardá para aplicarlo.')}
    }catch(e){if(token===revision)message('No se pudo preparar la imagen. Probá otro PNG o JPG.',true)}
    finally{URL.revokeObjectURL(url);if(token===revision){uploading=false;controls()}}
  });
  $('clubSettingsForm').addEventListener('submit',async e=>{
    e.preventDefault();
    if(!connected||saving||uploading||!cloudReady)return;
    if(!name.value.trim()){message('Ingresá el nombre del club.',true);return}
    const value=C.normalize({name:name.value,logo:draft.logo});
    saving=true;controls();message('Guardando en Firebase…');
    const token=revision;
    try{
      await window.canchaFirebase.saveClub(value);
      if(token!==revision)return;
      receive(value);select(value);message('Identidad guardada. Se aplicó a HDMI y web.');
    }catch(e){if(token===revision)message('No se pudo guardar. Revisá la conexión y los permisos de Firebase.',true)}
    finally{if(token===revision){saving=false;controls()}}
  });
  window.clubSettings={login,logout,get:()=>({...current})};
  controls();
})();

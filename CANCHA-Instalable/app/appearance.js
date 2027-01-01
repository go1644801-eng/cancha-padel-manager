(function(){
  'use strict';
  const T=window.CanchaThemes,$=id=>document.getElementById(id),dialog=$('appearanceDialog');
  let busy=false;
  function status(message,error=false){
    $('appearanceStatus').textContent=message;
    $('appearanceStatus').classList.toggle('error',error);
  }
  function build(container,scope,choose){
    for(const p of T.palettes){
      const button=document.createElement('button');
      button.type='button';button.className='theme-choice';button.dataset.theme=String(p.id);
      button.setAttribute('aria-pressed','false');
      const sample=document.createElement('span');sample.className='theme-preview';sample.setAttribute('aria-hidden','true');
      const colors=p[scope];
      ['bg','card','main','accent'].forEach((key,i)=>sample.style.setProperty('--preview-'+key,colors[i]));
      sample.append(document.createElement('i'),document.createElement('b'));
      const name=document.createElement('span');name.className='theme-name';name.textContent=p.name;
      button.append(sample,name);button.onclick=()=>choose(p.id);container.append(button);
    }
  }
  function select(container,id,disabled=false){
    for(const button of container.querySelectorAll('button')){
      button.setAttribute('aria-pressed',String(Number(button.dataset.theme)===id));
      button.disabled=disabled;
    }
  }
  build($('managerThemes'),'manager',id=>{
    try{window.canchaAppearance.set(id);select($('managerThemes'),id);status('Tema guardado en este dispositivo.')}
    catch(error){status('No se pudo guardar el tema. '+error.message,true)}
  });
  build($('localHDMIThemes'),'hdmi',async id=>{
    if(busy)return;busy=true;select($('localHDMIThemes'),window.hdmiRemote.preferences().theme,true);
    try{await window.hdmiRemote.setLocalTheme(id);status('Tema HDMI guardado.')}
    catch(error){status(error.message||'No se pudo cambiar el tema HDMI.',true)}
    finally{busy=false;select($('localHDMIThemes'),window.hdmiRemote.preferences().theme)}
  });
  build($('remoteThemes'),'hdmi',id=>window.hdmiRemote.sendTheme(id));
  function open(){
    select($('managerThemes'),window.canchaAppearance.get());
    select($('localHDMIThemes'),window.hdmiRemote.preferences().theme,busy);
    status('');dialog.showModal();
  }
  $('appearanceBtn').onclick=open;$('managerAppearanceBtn').onclick=open;
  $('appearanceClose').onclick=()=>dialog.close();
  window.addEventListener('cancha-hdmi-theme',()=>{
    select($('localHDMIThemes'),window.hdmiRemote.preferences().theme,busy);
  });
  window.addEventListener('cancha-hdmi-theme-state',e=>{
    select($('remoteThemes'),e.detail.theme,e.detail.disabled);
  });
  select($('remoteThemes'),0,true);
})();

(function(){
  const $=id=>document.getElementById(id);
  const dialog=$('shareBoardDialog'), url='https://cancha-club-bb371.web.app/pantalla.html';
  const info=$('shareBoardStatus'),warn=$('shareBoardError'),native=window.canchaNative;
  let channel,heartbeat,localId,publicApi,active=null,working=false,local=false;
  function notify(msg){info.textContent=msg}
  function ui(){
    const t=state.tournament;
    $('shareBoardBtn').textContent=active?'● Grilla publicada':'▣ Compartir grilla';
    $('shareTitle').textContent=t?.name||'Sin torneo activo';
    $('publicActions').hidden=!active;
    $('publish').hidden=!!active;
    $('publish').disabled=working||!t?.id||!publicApi;
    $('unpublish').disabled=working;
    $('openLocal').disabled=!t;
    $('stopLocal').hidden=!local;
    $('shareState').textContent=active?'Publicada · '+(active.board?.name||active.name||'Torneo anterior'):'Pantalla pública del club';
  }
  function closeLocal(){
    if(channel){
      channel.postMessage({type:'frame',value:null});
      channel.close();channel=null;
    }
    clearInterval(heartbeat);
    if(local)native?.displayFrame?.(null);
    localId=null;local=false;
    ui();
  }
  function localFrame(t){
    const frame=window.canchaBoard(t);
    if(frame&&window.clubSettings)frame.clubBrand=window.clubSettings.get();
    return frame;
  }
  function refresh(){
    ui();
    if(!local)return;
    if(!cloudReady||!state.tournament||state.tournament.id!==localId)return closeLocal();
    const value=localFrame(state.tournament);
    if(channel)channel.postMessage({type:'frame',value});
    else native?.displayFrame?.(value);
  }
  window.boardShare={
    refresh,
    async openHdmi(remote=false){
      const t=state.tournament;
      if(!t||!cloudReady||!native?.openDisplay)throw Error('Abrí un torneo en CANCHA Windows primero.');
      localId=t.id;local=true;
      try{
        const value=localFrame(t);
        value.hdmiPrefs=window.hdmiRemote?.preferences?.()||{speed:15,zoom:100,controls:false,theme:0};
        const second=await native.openDisplay(value,{remote});
        ui();return second;
      }catch(error){closeLocal();throw error}
    },
    login(){
      try{publicApi=window.canchaFirebase.startBoard()}
      catch{warn.textContent='No se pudo iniciar la pantalla pública.'}
      ui();
    },
    logout(){
      closeLocal();publicApi?.close();publicApi=null;active=null;
      if(dialog.open)dialog.close();
      warn.textContent='';ui();
    }
  };
  window.addEventListener('cancha-publication',e=>{
    active=e.detail.current;
    warn.textContent=e.detail.error;
    ui();
  });
  window.addEventListener('pagehide',closeLocal);
  $('shareBoardBtn').onclick=()=>{
    if(!cloudReady)return;
    ui();notify(state.tournament?'':'Creá un torneo para compartir sus partidos.');
    dialog.showModal();
  };
  $('closeBoardDialog').onclick=()=>dialog.close();
  $('openLocal').onclick=async()=>{
    const t=state.tournament;
    if(!t||!cloudReady)return;
    try{
      localId=t.id;local=true;
      if(native?.openDisplay){
        const second=await window.boardShare.openHdmi(false);
        notify(second?'Grilla abierta en la segunda pantalla.':'Vista previa abierta. Para usar otra pantalla, elegí Win + P → Ampliar y volvé a abrirla.');
        if(second)void window.hdmiRemote?.enable?.();
      }else{
        if(!window.BroadcastChannel)throw Error();
        if(channel)closeLocal();
        localId=t.id;local=true;
        const key=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
        channel=new BroadcastChannel('cancha-'+key);
        channel.onmessage=e=>{if(e.data==='ready')refresh()};
        heartbeat=setInterval(()=>channel?.postMessage({type:'ping'}),6000);
        window.open('./pantalla.html?local='+key,'_blank','noopener,popup,width=1152,height=648');
        notify('Si no se abre la ventana, permití las ventanas emergentes de CANCHA.');
      }
      ui();
    }catch{closeLocal();notify('No se pudo abrir la ventana de la grilla.')}
  };
  $('stopLocal').onclick=()=>{closeLocal();notify('Vista local cerrada.')};
  native?.onDisplayStatus?.(value=>{if(!value.open&&!channel){local=false;localId=null;ui();}});
  async function action(stop){
    if(working||!cloudReady||!publicApi)return;
    const key=state.tournament?.id;
    if(stop&&!active)return;
    working=true;ui();notify(stop?'Retirando la grilla…':'Publicando…');
    try{
      if(stop)await publicApi.stop(active.session||'legacy');
      else await publicApi.start(key);
      notify(stop?'Se retiró la grilla.':'Grilla publicada. El enlace está listo.');
      warn.textContent='';
    }catch(e){
      notify(e.code==='permission-denied'?'Falta habilitar la pantalla en Firebase.':e.code?'No se pudo confirmar el cambio. Revisá tu conexión e intentá de nuevo.':e.message);
    }finally{working=false;ui()}
  }
  $('publish').onclick=()=>action(false);
  $('unpublish').onclick=()=>action(true);
  $('publicBoardUrl').value=url;
  $('copyBoardLink').onclick=async()=>{
    try{await navigator.clipboard.writeText(url);notify('Enlace copiado.')}
    catch{$('publicBoardUrl').select();notify('Presioná Ctrl + C para copiar el enlace.')}
  };
  $('openBoardLink').onclick=()=>window.open(url,'_blank','noopener');
  $('shareBoardWhatsApp').onclick=()=>window.open('https://wa.me/?text='+encodeURIComponent('Seguí la grilla del club en vivo · '+url),'_blank','noopener');
})();

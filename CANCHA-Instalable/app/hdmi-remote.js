(function(){
  'use strict';
  const H=window.CanchaHDMI,$=id=>document.getElementById(id),native=window.canchaNative;
  const buttons=[...document.querySelectorAll('[data-hdmi]')];
  const key='cancha-padel-manager-hdmi-prefs';
  let api=null,unsubscribe=null,received=null,confirmed=false,interval=null,session=null,connecting=false,epoch=0;
  let desktopState=H.status(),ack=null,lastSeen=0,handling=false,buffered=null,writeTimer=null,writing=false,writeAgain=false;
  let lastLeaseAt=0,requestedAt=0;
  let busy=false,requested=null,feedback='',feedbackError=false;
  let prefs={speed:15,zoom:100,controls:false,theme:0};
  try{const saved=JSON.parse(native?.get?.(key)||'null');if(saved){const normalized=H.status(saved);prefs={speed:normalized.speed,zoom:normalized.zoom,controls:normalized.controls,theme:normalized.theme}}}catch{}
  function persistPrefs(next){
    if(JSON.stringify(prefs)===JSON.stringify(next))return;
    native?.set?.(key,JSON.stringify(next));
    prefs=next;
    window.dispatchEvent(new Event('cancha-hdmi-theme'));
  }
  function savePrefs(s){
    if(!s.open)return;
    persistPrefs({speed:s.speed,zoom:s.zoom,controls:s.controls,theme:s.theme});
  }
  async function setLocalTheme(id){
    H.command('theme',id);
    if(WEB_MANAGER||!native?.displayStatus)throw Error('Configurá la pantalla desde CANCHA Windows.');
    const current=H.status(await native.displayStatus());
    if(current.open){
      const next=H.status(await native.displayCommand('theme',id));
      if(next.theme!==id)throw Error('La pantalla no confirmó el tema.');
      savePrefs(next);desktopState=next;
    }else{
      persistPrefs({...prefs,theme:id});desktopState=H.status({...current,theme:id});
    }
    scheduleWrite(0);
  }
  function message(msg,error=false){feedback=msg;feedbackError=error;render()}
  function desktopMessage(msg){
    $('hdmiDesktopStatus').textContent=msg;
    $('hdmiLinkBtn').textContent=session?'Deshabilitar control remoto':'Habilitar control remoto';
    $('hdmiLinkBtn').disabled=connecting||!api||!native?.displayStatus;
  }
  function render(){
    if(!WEB_MANAGER)return;
    const linked=confirmed&&H.live(received),s=H.status(received?.state),pending=linked&&H.pending(received);
    const waiting=busy||pending||(requested!==null&&linked&&Date.now()-requestedAt<H.COMMAND_MS);
    $('hdmiConnection').textContent=linked?(s.open?'Pantalla conectada':'PC vinculada'):'PC sin conexión';
    $('hdmiConnectionDot').classList.toggle('live',linked);
    $('hdmiViewTitle').textContent=linked&&s.open?(s.title||'Pantalla HDMI'):'Pantalla HDMI';
    $('hdmiScreenDetail').textContent=linked?(s.open?(s.fullscreen?'Pantalla completa':'Modo ventana')+(s.pages?' · Página '+s.page+' de '+s.pages:'')+(s.paused?' · Pausada':' · Rotación activa'):(s.second?'Pantalla cerrada · Lista para abrir':'Windows no detecta una segunda pantalla')):'Abrí CANCHA Windows y habilitá el control en Compartir grilla.';
    $('hdmiFeedback').textContent=waiting?'Esperando confirmación de la PC…':feedback||(!linked?'Se necesita una PC vinculada y conectada a Internet.':'Los controles afectan únicamente la pantalla HDMI.');
    $('hdmiFeedback').classList.toggle('error',!waiting&&feedbackError);
    $('hdmiPause').textContent=s.paused?'▶ Reanudar':'Ⅱ Pausar';
    $('hdmiFullscreen').textContent=s.fullscreen?'Salir de pantalla completa':'Pantalla completa';
    $('hdmiControls').textContent=s.controls?'Ocultar botones en TV':'Mostrar botones en TV';
    for(const button of buttons){
      const action=button.dataset.hdmi;
      let available=s.open;
      if(action==='open')available=!s.open&&s.second;
      else if(action==='fullscreen')available=s.open&&(s.second||s.fullscreen);
      else if(['positions','matches','draw','award'].includes(action))available=s.open&&s[action];
      else if(['previous','next'].includes(action))available=s.open&&s.pages>1;
      button.disabled=!linked||waiting||!available;
      if(['positions','matches','draw','award','welcome'].includes(action))button.setAttribute('aria-pressed',String(s.view===action));
    }
    const select=$('hdmiPage');
    if(select.options.length!==s.pages){
      select.replaceChildren(...Array.from({length:s.pages},(_,i)=>new Option('Página '+(i+1),String(i+1))));
    }
    if(document.activeElement!==select)select.value=String(s.page);
    select.disabled=!linked||waiting||!s.open||!s.pages;
    window.dispatchEvent(new CustomEvent('cancha-hdmi-theme-state',{detail:{theme:s.theme,disabled:!linked||waiting||!s.open}}));
    for(const [id,val,suffix] of [['hdmiSpeed',s.speed,' s'],['hdmiZoom',s.zoom,' %']]){
      const input=$(id);if(document.activeElement!==input||input.disabled)input.value=String(val);
      $(id+'Value').textContent=input.value+suffix;input.disabled=!linked||waiting||!s.open;
    }
  }
  async function send(action,value=0){
    if(!api||!confirmed||!H.live(received)||busy||H.pending(received))return;
    busy=true;feedback='';feedbackError=false;const own=epoch;render();
    try{
      const seq=await api.send(received.session,action,value);
      if(own!==epoch)return;
      requested=seq;requestedAt=Date.now();
      if(received?.ack?.seq===seq){feedback=received.ack.message||'Comando confirmado.';feedbackError=!received.ack.ok;requested=null}
    }catch(error){if(own===epoch){feedback=error.message||'No se pudo enviar el comando.';feedbackError=true}}
    finally{if(own===epoch){busy=false;render()}}
  }
  function scheduleWrite(delay=400){
    if(!session||!api)return;
    clearTimeout(writeTimer);writeTimer=setTimeout(push,delay);
  }
  async function push(){
    if(!session||!api)return;
    if(writing){writeAgain=true;return}
    writing=true;const own=epoch,token=session,currentApi=api;
    try{
      await currentApi.update(token,desktopState,ack);
      if(own===epoch&&session===token)lastLeaseAt=Date.now();
      if(own===epoch&&session===token)desktopMessage('Control remoto habilitado · '+(desktopState.open?'Pantalla abierta':'Pantalla cerrada, lista para abrir'));
    }catch(error){
      if(own===epoch&&session===token){
        desktopMessage('Control remoto sin confirmar. La pantalla local sigue funcionando.');
        if(Date.now()-lastLeaseAt>=H.LEASE_MS||(confirmed&&received?.session!==token)){
          session=null;desktopMessage('Vinculación vencida. Habilitá nuevamente el control remoto.');
        }
      }
    }finally{
      writing=false;if(writeAgain){writeAgain=false;scheduleWrite(0)}
    }
  }
  async function execute(cmd){
    if(!session||handling){buffered=cmd;return}
    if(cmd.seq<=lastSeen)return;
    lastSeen=cmd.seq;handling=true;const own=epoch,token=session;
    let result={seq:cmd.seq,ok:false,message:'El comando venció antes de llegar a la PC.'};
    try{
      if(H.fresh(cmd)){
        const {action,value}=H.command(cmd.action,cmd.value);
        if(!cloudReady)throw Error('CANCHA Windows no tiene una sesión autorizada.');
        if(action==='open'){
          await window.boardShare.openHdmi(true);
          desktopState=H.status(await native.displayStatus());
        }else desktopState=H.status(await native.displayCommand(action,value));
        if(action==='theme'&&desktopState.theme!==value)throw Error('La pantalla no confirmó el tema.');
        savePrefs(desktopState);
        result={seq:cmd.seq,ok:true,message:'Comando confirmado por CANCHA Windows.'};
      }
    }catch(error){result={seq:cmd.seq,ok:false,message:String(error.message||'No se pudo ejecutar el comando.').slice(0,120)}}
    finally{
      handling=false;
      if(own===epoch&&session===token){ack=result;scheduleWrite(0)}
      const next=buffered;buffered=null;
      if(next&&next.seq>lastSeen&&session===token&&own===epoch)void execute(next);
    }
  }
  function onData(data,isConfirmed=true){
    confirmed=isConfirmed;if(isConfirmed||WEB_MANAGER)received=data;
    if(WEB_MANAGER){
      if(requested!==null&&data?.ack?.seq===requested){
        feedback=data.ack.message||'Comando confirmado.';feedbackError=!data.ack.ok;requested=null;
      }else if(requested!==null&&(!data||!H.live(data)||data.command.seq>requested||(data.command.seq===requested&&!H.fresh(data.command)&&data.ack.seq<requested))){
        feedback='No se recibió confirmación. Revisá la pantalla antes de volver a enviar.';feedbackError=true;requested=null;
      }
      render();return;
    }
    if(!isConfirmed)return;
    if(session&&(!data||data.session!==session)){session=null;ack=null;buffered=null;desktopMessage('La vinculación terminó. La pantalla local sigue funcionando.');return}
    if(session&&data?.session===session&&data.command.seq>data.ack.seq&&data.command.seq>lastSeen){
      void execute(data.command);
    }
  }
  async function enable(){
    if(WEB_MANAGER||session||connecting||!api||!native?.displayStatus)return;
    connecting=true;const own=epoch,token=Array.from(crypto.getRandomValues(new Uint32Array(4))).map(n=>n.toString(16).padStart(8,'0')).join('');
    const bridge=api;desktopMessage('Vinculando la PC…');
    try{
      desktopState=H.status(await native.displayStatus());
      if(!desktopState.open)desktopState.theme=prefs.theme;
      await bridge.claim(token,desktopState);
      if(own!==epoch){await bridge.release(token).catch(()=>{});return}
      session=token;lastLeaseAt=Date.now();lastSeen=0;ack=null;buffered=null;
      // Listen again so any command arriving between claim and local assignment is seen.
      unsubscribe?.();unsubscribe=api.watch(onData,onError);
      desktopMessage('Control remoto habilitado · Abrí la solapa Remoto en el celular.');
    }catch(error){if(own===epoch)desktopMessage(error.message||'No se pudo habilitar el control remoto.')}
    finally{if(own===epoch){connecting=false;$('hdmiLinkBtn').disabled=!api;}}
  }
  async function disable(){
    const token=session,bridge=api;session=null;ack=null;buffered=null;clearTimeout(writeTimer);
    desktopMessage('Control remoto deshabilitado.');if(token&&bridge)try{await bridge.release(token)}catch{}
  }
  function onError(error){
    confirmed=false;
    if(WEB_MANAGER)message('No se pudo conectar al control HDMI. Revisá Internet o los permisos de Firebase.',true);
    else desktopMessage('No se pudo confirmar el control remoto. Podés seguir usando la pantalla local.');
  }
  native?.onDisplayStatus?.(value=>{
    const next=H.status(value);
    try{savePrefs(next)}catch{desktopMessage('No se pudieron guardar las preferencias HDMI en esta PC.')}
    if(!next.open)next.theme=prefs.theme;
    if(JSON.stringify(next)!==JSON.stringify(desktopState)){desktopState=next;scheduleWrite()}
  });
  $('hdmiLinkBtn').onclick=()=>session?disable():enable();
  for(const button of buttons)button.onclick=()=>{
    const action=button.dataset.hdmi,s=H.status(received?.state);
    const val=action==='fullscreen'?(s.fullscreen?0:1):action==='paused'?(s.paused?0:1):action==='controls'?(s.controls?0:1):0;
    void send(action,val);
  };
  $('hdmiPage').onchange=()=>{const value=Number($('hdmiPage').value);$('hdmiPage').blur();send('page',value)};
  for(const [id,action,suffix] of [['hdmiSpeed','speed',' s'],['hdmiZoom','zoom',' %']]){
    $(id).oninput=()=>{$(id+'Value').textContent=$(id).value+suffix};
    $(id).onchange=()=>{const value=Number($(id).value);$(id).blur();send(action,value)};
  }
  window.hdmiRemote={
    preferences:()=>({...prefs}),enable,setLocalTheme,sendTheme:id=>send('theme',id),
    login(){
      if(api)return;
      epoch++;received=null;confirmed=false;feedback='';feedbackError=false;
      try{
        if(!window.canchaFirebase?.createHDMI)throw Error('Control HDMI no disponible.');
        api=window.canchaFirebase.createHDMI();unsubscribe=api.watch(onData,onError);
        interval=setInterval(()=>{
          if(WEB_MANAGER){
            if(requested!==null&&(!H.live(received)||Date.now()-requestedAt>=H.COMMAND_MS)){feedback='No se recibió confirmación del comando.';feedbackError=true;requested=null}
            render();
          }else if(session)void push();
        },WEB_MANAGER?1000:H.HEARTBEAT_MS);
        desktopMessage('Control remoto deshabilitado. Abrí HDMI o habilitalo manualmente.');
      }catch(error){onError(error)}
      render();
    },
    async logout(){
      epoch++;clearInterval(interval);clearTimeout(writeTimer);
      unsubscribe?.();unsubscribe=null;const bridge=api,token=session;
      api=null;session=null;ack=null;buffered=null;received=null;confirmed=false;busy=false;requested=null;connecting=false;
      desktopMessage('Control remoto deshabilitado.');render();
      if(token&&bridge)try{await Promise.race([bridge.release(token),new Promise(resolve=>setTimeout(resolve,1200))])}catch{}
    }
  };
  window.addEventListener('pagehide',()=>{void window.hdmiRemote.logout()});
  window.addEventListener('offline',()=>{confirmed=false;render()});
  render();desktopMessage('Control remoto deshabilitado.');
})();

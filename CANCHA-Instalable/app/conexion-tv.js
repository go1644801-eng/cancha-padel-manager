// El cargador de la pantalla usa sintaxis compatible con navegadores antiguos.
(function(){
  var show=window.screenBoard.show,connection=window.screenBoard.connection,brand=window.screenBoard.brand;
  if(window.canchaDisplay){connection('Pantalla local',true);window.canchaDisplay.watch(function(data){show(data,'Se cerró la transmisión local.')});if(window.canchaDisplay.watchCommands)window.canchaDisplay.watchCommands(window.screenBoard.control);return}
  var match=location.search.match(/[?&]local=([^&]+)/),local=match&&decodeURIComponent(match[1]);
  if(local){
    if(!window.BroadcastChannel){connection('Sin conexión');show(null,'Abrí la pantalla con un navegador actualizado.');return}
    var channel=new BroadcastChannel('cancha-'+local),timeout;
    function heartbeat(){clearTimeout(timeout);timeout=setTimeout(function(){connection('Sin conexión');show(null,'Volvé a abrir la pantalla desde CANCHA.')},30000)}
    channel.onmessage=function(e){heartbeat();if(e.data.type==='ping')return;connection(e.data.value?'Pantalla local':'Fin de la transmisión',!!e.data.value);show(e.data.value,'Se cerró la transmisión local.')};
    heartbeat();channel.postMessage('ready');addEventListener('pagehide',function(){channel.close()});return;
  }
  var CANCHA_PUBLIC_CONFIG={
  apiKey: 'AIzaSyDOw67mP6cLXVBcUcLmKde6XA98BdwXkjA',
  authDomain: 'cancha-club-bb371.firebaseapp.com',
  projectId: 'cancha-club-bb371',
  storageBucket: 'cancha-club-bb371.firebasestorage.app',
  messagingSenderId: '351303125664',
  appId: '1:351303125664:web:d36a2b6ce66f9044dd97c5'
};
  var received=false, fallback=false, timer, firstTimer, stopSdk, request, brandRequest, brandTimer, stopped=false;
  function update(data,compat){
    if(stopped)return;
    received=true;clearTimeout(firstTimer);
    var live=!!(data&&data.active&&data.schema===1);
    show(live?data.board:null);connection(live?(compat?'En vivo · compatibilidad':'En vivo'):'En espera',live);
  }
  function decode(v){
    if(!v)return null;
    if(v.mapValue){var out={},fields=v.mapValue.fields||{};Object.keys(fields).forEach(function(k){if(k!=='__proto__'&&k!=='constructor'&&k!=='prototype')out[k]=decode(fields[k])});return out}
    if(v.arrayValue)return (v.arrayValue.values||[]).map(decode);
    if(v.stringValue!==undefined)return v.stringValue;
    if(v.integerValue!==undefined)return Number(v.integerValue);
    if(v.doubleValue!==undefined)return Number(v.doubleValue);
    if(v.booleanValue!==undefined)return v.booleanValue;
    return null;
  }
  function poll(){
    if(stopped||!fallback||request)return;
    var xhr=request=new XMLHttpRequest();
    var url='https://firestore.googleapis.com/v1/projects/'+CANCHA_PUBLIC_CONFIG.projectId+'/databases/(default)/documents/publicBoards/current?key='+encodeURIComponent(CANCHA_PUBLIC_CONFIG.apiKey);
    xhr.open('GET',url,true);xhr.timeout=15000;
    function finish(ok){
      if(request!==xhr)return;request=null;
      if(stopped)return;
      try{
        if(ok&&xhr.status===200)update(decode({mapValue:{fields:JSON.parse(xhr.responseText).fields}}),true);
        else if(ok&&xhr.status===404)update(null,true);
        else{connection('Sin conexión');if(!received||xhr.status===403||xhr.status===401)show(null,xhr.status===403?'Firebase rechazó la lectura pública.':'No se pudo conectar. Reintentando…')}
      }catch(e){connection('Sin conexión');show(null,'Respuesta de la grilla no válida.')}
      clearTimeout(timer);timer=setTimeout(poll,ok&&(xhr.status===200||xhr.status===404)?20000:60000);
    }
    xhr.onload=function(){finish(true)};xhr.onerror=xhr.ontimeout=function(){finish(false)};xhr.send();
  }
  // Reading the branding document must never interfere with live tournament scores.
  function pollBrand(){
    if(stopped||!fallback||brandRequest)return;
    var xhr=brandRequest=new XMLHttpRequest();
    var url='https://firestore.googleapis.com/v1/projects/'+CANCHA_PUBLIC_CONFIG.projectId+'/databases/(default)/documents/publicBoards/branding?key='+encodeURIComponent(CANCHA_PUBLIC_CONFIG.apiKey);
    xhr.open('GET',url,true);xhr.timeout=15000;
    function finish(ok){
      if(brandRequest!==xhr)return;brandRequest=null;
      if(stopped)return;
      try{
        if(ok&&xhr.status===200)brand(decode({mapValue:{fields:JSON.parse(xhr.responseText).fields}}));
        else if(ok&&xhr.status===404)brand(null);
      }catch(e){}
      clearTimeout(brandTimer);brandTimer=setTimeout(pollBrand,60000);
    }
    xhr.onload=function(){finish(true)};xhr.onerror=xhr.ontimeout=function(){finish(false)};xhr.send();
  }
  function startFallback(){
    if(stopped||fallback)return;fallback=true;clearTimeout(firstTimer);if(stopSdk)stopSdk();poll();pollBrand();
  }
  window.canchaTVBridge={
    config:CANCHA_PUBLIC_CONFIG,
    onData:function(data){if(!fallback)update(data,false)},
    onBrand:function(value){if(!fallback&&!stopped)brand(value)},
    onError:startFallback,
    onStop:function(fn){stopSdk=fn;if(fallback)fn()},
    onOffline:function(){connection('Sin conexión')}
  };
  // Navegadores modernos reciben instantáneas; equipos antiguos usan lectura pública
  // periódica. Solo un mecanismo permanece activo por pantalla.
  firstTimer=setTimeout(startFallback,12000);
  var script=document.createElement('script');script.type='module';script.src='conexion-tv-sdk.js';script.onerror=startFallback;document.head.appendChild(script);
  addEventListener('offline',function(){connection('Sin conexión')});
  addEventListener('online',function(){if(fallback){clearTimeout(timer);clearTimeout(brandTimer);poll();pollBrand()}});
  addEventListener('pagehide',function(){stopped=true;clearTimeout(timer);clearTimeout(firstTimer);clearTimeout(brandTimer);if(request)request.abort();if(brandRequest)brandRequest.abort();if(stopSdk)stopSdk()});
})();

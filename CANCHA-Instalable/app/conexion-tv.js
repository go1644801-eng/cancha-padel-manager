(function(){
  const {show,connection}=window.screenBoard;
  const local=new URLSearchParams(location.search).get('local');
  if(window.canchaDisplay){
    connection('Pantalla local',true);
    window.canchaDisplay.watch(data=>show(data,'Se cerró la transmisión local.'));
    return;
  }
  if(local){
    if(!window.BroadcastChannel){connection('Sin conexión');show(null,'Abrí la pantalla con un navegador actualizado.');return}
    const channel=new BroadcastChannel('cancha-'+local);
    let timeout;
    function heartbeat(){
      clearTimeout(timeout);
      timeout=setTimeout(()=>{connection('Sin conexión');show(null,'Volvé a abrir la pantalla desde CANCHA.')},30000);
    }
    channel.onmessage=({data})=>{
      heartbeat();
      if(data.type==='ping')return;
      connection(data.value?'Pantalla local':'Fin de la transmisión',!!data.value);
      show(data.value,'Se cerró la transmisión local.');
    };
    heartbeat();
    channel.postMessage('ready');
    addEventListener('pagehide',()=>channel.close());
    return;
  }
  const CANCHA_PUBLIC_CONFIG={
  apiKey: 'AIzaSyDOw67mP6cLXVBcUcLmKde6XA98BdwXkjA',
  authDomain: 'cancha-club-bb371.firebaseapp.com',
  projectId: 'cancha-club-bb371',
  storageBucket: 'cancha-club-bb371.firebasestorage.app',
  messagingSenderId: '351303125664',
  appId: '1:351303125664:web:d36a2b6ce66f9044dd97c5'
};
  let stop,loading=false,retry;
  const offline=()=>connection('Sin conexión');
  addEventListener('offline',offline);
  function failed(error){
    clearTimeout(retry);
    connection('Sin conexión');
    show(null,error.code==='permission-denied'?'Falta habilitar la grilla pública del club.':'No se pudo conectar. Reintentando…');
    retry=setTimeout(connect,30000);
  }
  async function connect(){
    if(loading)return;
    loading=true;
    clearTimeout(retry);
    if(stop)stop();
    try {
      const base='https://www.gstatic.com/firebasejs/13.5.1/firebase-';
      const [{initializeApp},{doc,getFirestore,onSnapshot}]=await Promise.all([import(base+'app.js'),import(base+'firestore.js')]);
      const app=initializeApp(CANCHA_PUBLIC_CONFIG,'cancha-pantalla');
      stop=onSnapshot(doc(getFirestore(app),'publicBoards','current'),{includeMetadataChanges:true},snap=>{
        if(snap.metadata.fromCache){offline();return}
        const data=snap.data();
        const live=!!(data?.active && data?.schema===1);
        show(live?data.board:null);
        connection(live?'En vivo':'En espera',live);
      },failed);
    }catch(e){failed(e)}
    finally{loading=false}
  }
  addEventListener('online',connect);
  connect();
})();

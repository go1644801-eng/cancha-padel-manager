import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {getFirestore,doc,onSnapshot} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
const bridge=window.canchaTVBridge;
try{
  const app=initializeApp(bridge.config,'cancha-pantalla');
  const stop=onSnapshot(doc(getFirestore(app),'publicBoards','current'),{includeMetadataChanges:true},snap=>{
    if(snap.metadata.fromCache){bridge.onOffline();return}
    bridge.onData(snap.data());
  },bridge.onError);
  bridge.onStop(stop);
}catch(e){bridge.onError()}

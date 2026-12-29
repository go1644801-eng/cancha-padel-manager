import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {getFirestore,doc,onSnapshot} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
const bridge=window.canchaTVBridge;
try{
  const app=initializeApp(bridge.config,'cancha-pantalla');
  const db=getFirestore(app);
  const stop=onSnapshot(doc(db,'publicBoards','current'),{includeMetadataChanges:true},snap=>{
    if(snap.metadata.fromCache){bridge.onOffline();return}
    bridge.onData(snap.data());
  },bridge.onError);
  let stopBrand=()=>{};
  try{
    stopBrand=onSnapshot(doc(db,'publicBoards','branding'),{includeMetadataChanges:true},snap=>{
      if(!snap.metadata.fromCache)bridge.onBrand(snap.data());
    },()=>{/* Older Firebase rules: retain bundled identity; keep results live. */});
  }catch(e){}
  bridge.onStop(()=>{stop();stopBrand()});
}catch(e){bridge.onError()}

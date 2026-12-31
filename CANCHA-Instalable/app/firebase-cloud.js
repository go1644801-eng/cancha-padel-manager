import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  getDocFromServer, setDoc,
  getDocsFromServer,
  onSnapshot,
  runTransaction, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

// La configuración web de Firebase identifica al proyecto; no contiene una contraseña de administrador.
const firebaseConfig = {
  apiKey: 'AIzaSyDOw67mP6cLXVBcUcLmKde6XA98BdwXkjA',
  authDomain: 'cancha-club-bb371.firebaseapp.com',
  projectId: 'cancha-club-bb371',
  storageBucket: 'cancha-club-bb371.firebasestorage.app',
  messagingSenderId: '351303125664',
  appId: '1:351303125664:web:d36a2b6ce66f9044dd97c5'
};

let db;
let auth;
let publication=null;
const S=window.CanchaSync;
let baseline=null,revision=0,stopRevision=null,applyTimer=null,syncTimer=null;
let pendingState=null,syncInProgress=false,lastSyncError=null,blocked=false;
let refreshInProgress=false,refreshAgain=false,session=0,remoteCallback=null,deferredRemote=null;
function emitStatus(status,detail=''){
  window.dispatchEvent(new CustomEvent('cancha-cloud-status',{detail:{status,detail}}));
}
const revisionRef=()=>doc(db,'managerState','revision');
function revisionOf(snapshot){
  const value=snapshot.data()?.revision??0;
  if(!Number.isSafeInteger(value)||value<0)throw Error('Revisión de nube inválida.');
  return value;
}
function stateFromSnapshots(players,tournaments){
  const records=tournaments.docs.map(d=>d.data());
  const current=records.filter(x=>x.status==='current'&&x.data);
  if(current.length>1)throw Error('Hay más de un torneo activo en la nube. Revisá los datos antes de continuar.');
  const state={
    players:players.docs.map(d=>d.data()).sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'es')),
    history:records.filter(x=>x.status==='history'&&x.data).map(x=>x.data).sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||''))),
    tournament:current[0]?.data??null
  };
  return state;
}
// Server-only reads: a stale browser cache must never seed a write.
// The revision is read on both sides of the collection reads.
async function readConsistent(){
  for(let attempt=0;attempt<5;attempt++){
    const before=revisionOf(await getDocFromServer(revisionRef()));
    const [players,tournaments]=await Promise.all([
      getDocsFromServer(collection(db,'players')),getDocsFromServer(collection(db,'tournaments'))
    ]);
    const after=revisionOf(await getDocFromServer(revisionRef()));
    if(before===after)return {state:stateFromSnapshots(players,tournaments),revision:after};
  }
  throw Error('Hay cambios continuos en el club. Intentá nuevamente.');
}
async function loadState(){
  const result=await readConsistent();
  baseline=S.clone(result.state);revision=result.revision;
  return {...S.clone(baseline),hasData:!!(baseline.players.length||baseline.history.length||baseline.tournament),revision};
}
function write(next){
  if(!baseline)throw Error('Primero cargá los datos del club.');
  return S.commit({
    transaction:fn=>runTransaction(db,fn),ref:(c,id)=>doc(db,c,id),
    revisionRef:revisionRef(),timestamp:serverTimestamp
  },baseline,next,revision);
}
async function replaceState(state){
  revision=await write(state);baseline=S.clone(state);
  emitStatus('synced');
}
async function flushState(){
  if(!pendingState||syncInProgress||blocked||!auth?.currentUser)return;
  const next=pendingState,ownSession=session;
  pendingState=null;syncInProgress=true;emitStatus('syncing');
  try{
    const committed=await write(next);
    if(ownSession!==session)return;
    revision=committed;baseline=S.clone(next);lastSyncError=null;deferredRemote=null;
    emitStatus(pendingState?'syncing':'synced');
  }catch(error){
    if(ownSession!==session)return;
    lastSyncError=error;pendingState??=next;
    // Never retry stale edits or silently overwrite the winner of a conflict.
    if(error.code==='cancha/conflict'){
      blocked=true;emitStatus('conflict',error.message);
    }else{
      emitStatus('error',error.message||'No se pudo sincronizar.');
    }
  }finally{
    syncInProgress=false;
    if(ownSession===session&&!blocked){
      if(pendingState&&!lastSyncError)syncTimer=setTimeout(flushState,0);
      else if(!pendingState)scheduleRefresh();
    }
  }
}
function queueStateSync(state){
  if(blocked)return;
  pendingState=S.clone(state);clearTimeout(syncTimer);
  syncTimer=setTimeout(flushState,350);
}
function hasPending(){return !!(pendingState||syncInProgress||blocked)}
async function flushForUpdate(){
  clearTimeout(syncTimer);
  const deadline=Date.now()+8000;
  if(blocked)return false;
  while(hasPending()){
    if(!auth?.currentUser||blocked||Date.now()>=deadline)return false;
    if(pendingState&&!syncInProgress)void flushState();
    await new Promise(resolve=>setTimeout(resolve,120));
    if(lastSyncError&&!syncInProgress)return false;
  }
  return !lastSyncError;
}
function scheduleRefresh(delay=150){
  clearTimeout(applyTimer);
  applyTimer=setTimeout(refresh,delay);
}
async function refresh(){
  if(!remoteCallback||blocked||hasPending()||!auth?.currentUser)return;
  if(refreshInProgress){refreshAgain=true;return}
  refreshInProgress=true;
  const ownSession=session;
  try{
    const result=deferredRemote??await readConsistent();
    if(ownSession!==session||hasPending())return;
    if(result.revision===revision&&S.same(result.state,baseline)){deferredRemote=null;emitStatus('synced');return;}
    // A dialog or unsaved score field may be open. Keep the actual displayed
    // revision until the UI accepts the fresh state.
    if(remoteCallback(S.clone(result.state))===false){
      deferredRemote=result;scheduleRefresh(1500);return;
    }
    baseline=S.clone(result.state);revision=result.revision;deferredRemote=null;emitStatus('synced');
  }catch(error){if(ownSession===session)emitStatus('error',error.message)}
  finally{
    refreshInProgress=false;
    if(refreshAgain){refreshAgain=false;scheduleRefresh()}
  }
}
function startSync(onRemoteState){
  stopRevision?.();remoteCallback=onRemoteState;
  stopRevision=onSnapshot(revisionRef(),{includeMetadataChanges:true},snapshot=>{
    if(snapshot.metadata.hasPendingWrites||snapshot.metadata.fromCache)return;
    if(revisionOf(snapshot)!==revision){deferredRemote=null;scheduleRefresh();}
  },error=>emitStatus('error',error.message));
  scheduleRefresh();
}
function stopSync(){
  session++;deferredRemote=null;stopRevision?.();stopRevision=null;remoteCallback=null;
  clearTimeout(syncTimer);clearTimeout(applyTimer);baseline=null;pendingState=null;blocked=false;lastSyncError=null;
}
async function isAdmin() {
  const user = auth.currentUser;
  if (!user) return false;
  const snapshot = await getDocFromServer(doc(db, 'admins', user.uid));
  return snapshot.exists() && snapshot.data().role === 'admin';
}

try {
  const firebaseApp = initializeApp(firebaseConfig);
  auth = getAuth(firebaseApp);
  db = getFirestore(firebaseApp);
  try { await setPersistence(auth, browserLocalPersistence); }
  catch (error) { console.warn('No se pudo guardar la sesión del navegador; se usará la persistencia disponible.', error); }

  window.canchaFirebase = Object.freeze({
    signIn(email, password) { return signInWithEmailAndPassword(auth, email, password); },
    watchClub(onValue,onError){
      return onSnapshot(doc(db,'publicBoards','branding'),{includeMetadataChanges:true},snap=>{
        if(!snap.metadata.hasPendingWrites&&!snap.metadata.fromCache)onValue(snap.data());
      },onError);
    },
    saveClub(value){
      return setDoc(doc(db,'publicBoards','branding'),window.CanchaClub.normalize(value));
    },
    createHDMI(){
      const user=auth.currentUser;
      if(!user)throw Error('Ingresá a CANCHA primero.');
      return window.CanchaHDMI.createBridge({
        transact:fn=>runTransaction(db,fn),ref:doc(db,'hdmiControl','current'),
        listen:onSnapshot,timestamp:serverTimestamp,uid:user.uid
      });
    },
    startBoard(){
      publication?.close();
      publication=window.createPublication({db,doc,runTransaction,serverTimestamp,onSnapshot,project:window.canchaBoard});
      publication.listen();
      return publication;
    },
    signOut() { publication?.close(); stopSync(); return signOut(auth); },
    onAuthStateChanged(callback) { return onAuthStateChanged(auth,user=>{if(!user){publication?.close();stopSync()}callback(user)}); },
    isAdmin,
    loadState,
    replaceState,
    startSync,
    queueStateSync,
    flushForUpdate,
    hasPending,
    retrySync(){if(pendingState)return flushState();deferredRemote=null;scheduleRefresh(0)}
  });
  window.dispatchEvent(new Event('cancha-firebase-ready'));
} catch (error) {
  console.error('No se pudo inicializar Firebase en CANCHA:', error);
  window.dispatchEvent(new CustomEvent('cancha-firebase-error', { detail: { message: 'No se pudo cargar Firebase. Revisá tu conexión a Internet y recargá CANCHA.' } }));
}

window.addEventListener('online',()=>{if(pendingState&&!blocked)flushState();else scheduleRefresh()});

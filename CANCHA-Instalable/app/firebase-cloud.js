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
  getDoc, setDoc,
  getDocs,
  onSnapshot,
  runTransaction, serverTimestamp,
  writeBatch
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
let playerCache = new Map();
let tournamentCache = new Map();
let stopPlayers = null;
let stopTournaments = null;
let applyTimer = null;
let syncTimer = null;
let pendingState = null;
let syncInProgress = false;
let lastSyncError = null;

function emitStatus(status, detail = '') {
  window.dispatchEvent(new CustomEvent('cancha-cloud-status', { detail: { status, detail } }));
}
function clone(value) { return JSON.parse(JSON.stringify(value)); }
function hasData(state) {
  return !!(state && ((state.players || []).length || (state.history || []).length || state.tournament));
}
function mapsFromState(state) {
  const players = new Map();
  const tournaments = new Map();
  for (const player of (state.players || [])) {
    if (player && player.id) players.set(String(player.id), clone(player));
  }
  for (const tournament of (state.history || [])) {
    if (tournament && tournament.id) tournaments.set(String(tournament.id), { status: 'history', data: clone(tournament) });
  }
  if (state.tournament && state.tournament.id) {
    tournaments.set(String(state.tournament.id), { status: 'current', data: clone(state.tournament) });
  }
  return { players, tournaments };
}
function stateFromCaches() {
  const players = [...playerCache.values()].map(clone).sort((a,b) => String(a.name || '').localeCompare(String(b.name || ''), 'es'));
  const records = [...tournamentCache.values()].map(clone);
  const history = records.filter(x => x.status === 'history' && x.data).map(x => x.data)
    .sort((a,b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
  const currentRecord = records.find(x => x.status === 'current' && x.data);
  return { players, history, tournament: currentRecord ? currentRecord.data : null, hasData: players.length > 0 || history.length > 0 || !!currentRecord };
}
async function loadState() {
  const [playersSnapshot, tournamentsSnapshot] = await Promise.all([
    getDocs(collection(db, 'players')),
    getDocs(collection(db, 'tournaments'))
  ]);
  playerCache = new Map(playersSnapshot.docs.map(d => [d.id, d.data()]));
  tournamentCache = new Map(tournamentsSnapshot.docs.map(d => [d.id, d.data()]));
  return stateFromCaches();
}
async function commitOperations(operations) {
  for (let i = 0; i < operations.length; i += 400) {
    const batch = writeBatch(db);
    for (const op of operations.slice(i, i + 400)) {
      if (op.type === 'set') batch.set(op.ref, op.data);
      else batch.delete(op.ref);
    }
    await batch.commit();
  }
}
async function replaceState(state) {
  const maps = mapsFromState(state);
  const [playersSnapshot, tournamentsSnapshot] = await Promise.all([
    getDocs(collection(db, 'players')),
    getDocs(collection(db, 'tournaments'))
  ]);
  const operations = [];
  for (const [id, data] of maps.players) operations.push({ type: 'set', ref: doc(db, 'players', id), data });
  for (const oldDoc of playersSnapshot.docs) if (!maps.players.has(oldDoc.id)) operations.push({ type: 'delete', ref: oldDoc.ref });
  for (const [id, data] of maps.tournaments) operations.push({ type: 'set', ref: doc(db, 'tournaments', id), data });
  for (const oldDoc of tournamentsSnapshot.docs) if (!maps.tournaments.has(oldDoc.id)) operations.push({ type: 'delete', ref: oldDoc.ref });
  await commitOperations(operations);
  playerCache = maps.players;
  tournamentCache = maps.tournaments;
  emitStatus('synced');
}
async function flushState() {
  if (!pendingState || syncInProgress || !auth?.currentUser) return;
  const state = pendingState;
  pendingState = null;
  syncInProgress = true;
  emitStatus('syncing');
  try {
    const maps = mapsFromState(state);
    const operations = [];
    for (const [id, data] of maps.players) {
      if (CanchaRules.canonical(playerCache.get(id) ?? null) !== CanchaRules.canonical(data)) operations.push({ type: 'set', ref: doc(db, 'players', id), data });
    }
    for (const id of playerCache.keys()) if (!maps.players.has(id)) operations.push({ type: 'delete', ref: doc(db, 'players', id) });
    for (const [id, data] of maps.tournaments) {
      if (CanchaRules.canonical(tournamentCache.get(id) ?? null) !== CanchaRules.canonical(data)) operations.push({ type: 'set', ref: doc(db, 'tournaments', id), data });
    }
    for (const id of tournamentCache.keys()) if (!maps.tournaments.has(id)) operations.push({ type: 'delete', ref: doc(db, 'tournaments', id) });
    await commitOperations(operations);
    // El listener en tiempo real actualizará las cachés con la confirmación del servidor.
    emitStatus('synced');
    lastSyncError = null;
  } catch (error) {
    lastSyncError = error;
    console.error('CANCHA: error al sincronizar con Firestore:', error);
    emitStatus('error', error.message || 'No se pudo sincronizar.');
    if(!pendingState)pendingState = state;
  } finally {
    syncInProgress = false;
    if (pendingState) setTimeout(flushState, 900);
  }
}
function queueStateSync(state) {
  pendingState = clone(state);
  clearTimeout(syncTimer);
  syncTimer = setTimeout(flushState, 650);
}
// Espera la confirmación del servidor antes de permitir un reinicio por actualización.
async function flushForUpdate(){
  clearTimeout(syncTimer);
  const deadline=Date.now()+8000;
  while(pendingState||syncInProgress){
    if(!auth?.currentUser||Date.now()>=deadline)return false;
    if(pendingState&&!syncInProgress)void flushState();
    await new Promise(resolve=>setTimeout(resolve,120));
  }
  return !lastSyncError;
}
function startSync(onRemoteState) {
  if (stopPlayers) stopPlayers();
  if (stopTournaments) stopTournaments();
  let playersReady = false;
  let tournamentsReady = false;
  const notify = () => {
    if (!playersReady || !tournamentsReady) return;
    clearTimeout(applyTimer);
    applyTimer = setTimeout(() => { if(!pendingState&&!syncInProgress)onRemoteState(stateFromCaches()); }, 140);
  };
  stopPlayers = onSnapshot(collection(db, 'players'), snapshot => {
    playerCache = new Map(snapshot.docs.map(d => [d.id, d.data()]));
    playersReady = true;
    if(!snapshot.metadata.hasPendingWrites)notify();
  }, error => { console.error(error); emitStatus('error', error.message); });
  stopTournaments = onSnapshot(collection(db, 'tournaments'), snapshot => {
    tournamentCache = new Map(snapshot.docs.map(d => [d.id, d.data()]));
    tournamentsReady = true;
    if(!snapshot.metadata.hasPendingWrites)notify();
  }, error => { console.error(error); emitStatus('error', error.message); });
}
async function isAdmin() {
  const user = auth.currentUser;
  if (!user) return false;
  const snapshot = await getDoc(doc(db, 'admins', user.uid));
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
    startBoard(){
      publication?.close();
      publication=window.createPublication({db,doc,runTransaction,serverTimestamp,onSnapshot,project:window.canchaBoard});
      publication.listen();
      return publication;
    },
    signOut() { publication?.close(); if (stopPlayers) stopPlayers(); if (stopTournaments) stopTournaments(); return signOut(auth); },
    onAuthStateChanged(callback) { return onAuthStateChanged(auth, callback); },
    isAdmin,
    loadState,
    replaceState,
    startSync,
    queueStateSync,
    flushForUpdate
  });
  window.dispatchEvent(new Event('cancha-firebase-ready'));
} catch (error) {
  console.error('No se pudo inicializar Firebase en CANCHA:', error);
  window.dispatchEvent(new CustomEvent('cancha-firebase-error', { detail: { message: 'No se pudo cargar Firebase. Revisá tu conexión a Internet y recargá CANCHA.' } }));
}

window.addEventListener('online', () => { if (pendingState) flushState(); });

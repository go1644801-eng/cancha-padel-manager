// Run only against an isolated demo emulator, never a real Firebase project.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,writeBatch,serverTimestamp,deleteDoc} from 'firebase/firestore';
const projectId='demo-cancha-manager';
assert.ok(process.env.FIRESTORE_EMULATOR_HOST,'Se requiere el emulador de Firestore');
assert.ok(process.env.CANCHA_RULES_PATH,'Se requiere la ruta de reglas locales');
const env=await initializeTestEnvironment({
  projectId,firestore:{rules:readFileSync(process.env.CANCHA_RULES_PATH,'utf8')}
});
try{
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx=>{
    await setDoc(doc(ctx.firestore(),'admins','admin'),{role:'admin'});
    await setDoc(doc(ctx.firestore(),'admins','viewer'),{role:'viewer'});
  });
  const admin=env.authenticatedContext('admin').firestore();
  const viewer=env.authenticatedContext('viewer').firestore();
  const guest=env.unauthenticatedContext().firestore();
  const ref=db=>doc(db,'managerState','revision');
  const player=db=>doc(db,'players','ana');
  await assertFails(getDoc(ref(guest)));
  await assertFails(getDoc(ref(viewer)));
  await assertFails(getDoc(player(viewer)));
  await assertFails(setDoc(player(admin),{id:'ana',name:'Ana'})); // Old 3.4.4 write
  await assertFails(setDoc(ref(viewer),{revision:1,updatedAt:serverTimestamp()}));
  let batch=writeBatch(admin);
  batch.set(player(admin),{id:'ana',name:'Ana'});
  batch.set(ref(admin),{revision:1,updatedAt:serverTimestamp()});
  await assertSucceeds(batch.commit());
  assert.equal((await getDoc(player(admin))).data().name,'Ana');
  assert.equal((await getDoc(ref(admin))).data().revision,1);
  await assertFails(setDoc(player(admin),{id:'ana',name:'Viejo resultado'}));
  await assertFails(setDoc(ref(admin),{revision:3,updatedAt:serverTimestamp()}));
  await assertFails(deleteDoc(ref(admin)));
  batch=writeBatch(admin);
  batch.set(player(admin),{id:'ana',name:'Ana actualizada'});
  batch.set(ref(admin),{revision:2,updatedAt:serverTimestamp()});
  await assertSucceeds(batch.commit());
  assert.equal((await getDoc(player(admin))).data().name,'Ana actualizada');
  await assertFails(getDoc(player(guest)));
  await assertSucceeds(getDoc(doc(guest,'publicBoards','current')));
  await assertSucceeds(getDoc(doc(guest,'publicBoards','branding')));
  await assertFails(setDoc(doc(guest,'publicBoards','branding'),{name:'No autorizado',logo:'none'}));
  console.log('Reglas Firestore: administrador autorizado, espectadores sin escritura y revisiones atómicas OK.');
}finally{await env.cleanup()}

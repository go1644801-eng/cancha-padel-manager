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
    await setDoc(doc(ctx.firestore(),'admins','phone'),{role:'admin'});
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
  const phone=env.authenticatedContext('phone').firestore();
  const hdmi=db=>doc(db,'hdmiControl','current');
  const hdmiState={open:true,second:true,fullscreen:false,page:1,pages:3,title:'Zona A',paused:false,speed:15,zoom:100,controls:false,theme:0,positions:true,matches:true,draw:false,award:false,view:'positions'};
  const session='desktop-session-123456789';
  const claim={owner:'admin',session,leaseAt:serverTimestamp(),state:hdmiState,command:{seq:0,action:'none',value:0,at:serverTimestamp()},ack:{seq:0,ok:true,message:''}};
  await assertFails(getDoc(hdmi(guest)));
  await assertFails(getDoc(hdmi(viewer)));
  await assertFails(setDoc(hdmi(guest),claim));
  await assertSucceeds(setDoc(hdmi(admin),claim));
  await assertFails(setDoc(hdmi(phone),{...claim,owner:'phone'}));
  await assertSucceeds(getDoc(hdmi(phone)));
  await assertFails(setDoc(hdmi(phone),{state:{...hdmiState,speed:30}},{merge:true}));
  await assertFails(setDoc(hdmi(phone),{command:{seq:1,action:'run-script',value:0,at:serverTimestamp()}},{merge:true}));
  await assertFails(setDoc(hdmi(phone),{command:{seq:1,action:'speed',value:100,at:serverTimestamp()}},{merge:true}));
  await assertSucceeds(setDoc(hdmi(phone),{command:{seq:1,action:'fullscreen',value:1,at:serverTimestamp()}},{merge:true}));
  await assertFails(setDoc(hdmi(phone),{command:{seq:2,action:'next',value:0,at:serverTimestamp()}},{merge:true}));
  await assertFails(setDoc(hdmi(phone),{ack:{seq:1,ok:true,message:'Falso'},leaseAt:serverTimestamp()},{merge:true}));
  await assertSucceeds(setDoc(hdmi(admin),{ack:{seq:1,ok:true,message:'OK'},state:{...hdmiState,fullscreen:true},leaseAt:serverTimestamp()},{merge:true}));
  await assertSucceeds(setDoc(hdmi(phone),{command:{seq:2,action:'speed',value:25,at:serverTimestamp()}},{merge:true}));
  await assertSucceeds(setDoc(hdmi(admin),{ack:{seq:2,ok:true,message:'OK'},state:{...hdmiState,speed:25},leaseAt:serverTimestamp()},{merge:true}));
  await assertFails(setDoc(hdmi(phone),{command:{seq:3,action:'theme',value:8,at:serverTimestamp()}},{merge:true}));
  await assertFails(setDoc(hdmi(phone),{command:{seq:3,action:'theme',value:-1,at:serverTimestamp()}},{merge:true}));
  await assertSucceeds(setDoc(hdmi(phone),{command:{seq:3,action:'theme',value:3,at:serverTimestamp()}},{merge:true}));
  await assertFails(setDoc(hdmi(admin),{ack:{seq:3,ok:true,message:'OK'},state:{...hdmiState,theme:8},leaseAt:serverTimestamp()},{merge:true}));
  await assertSucceeds(setDoc(hdmi(admin),{ack:{seq:3,ok:true,message:'OK'},state:{...hdmiState,theme:3},leaseAt:serverTimestamp()},{merge:true}));
  await assertFails(deleteDoc(hdmi(phone)));
  await assertSucceeds(deleteDoc(hdmi(admin)));
  console.log('Control HDMI: solo administradores, vinculación exclusiva, comandos permitidos y confirmación de PC OK.');
  console.log('Reglas Firestore: administrador autorizado, espectadores sin escritura y revisiones atómicas OK.');
}finally{await env.cleanup()}

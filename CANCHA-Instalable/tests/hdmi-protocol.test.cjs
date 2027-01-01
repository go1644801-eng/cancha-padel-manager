const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../app/hdmi-protocol.js');
function server(){
  let now=1000000,value=null,tail=Promise.resolve();
  const listeners=new Set(),snap=()=>({data:()=>structuredClone(value),metadata:{hasPendingWrites:false,fromCache:false}});
  function notify(){listeners.forEach(fn=>fn(snap()))}
  function bridge(uid){
    const a=H.createBridge({uid,ref:'current',now:()=>now,timestamp:()=>now,
      listen(ref,opts,fn){listeners.add(fn);fn(snap());return ()=>listeners.delete(fn)},
      transact(fn){
        const op=tail.then(async()=>{
          let next=structuredClone(value);
          const result=await fn({get:async()=>snap(),set:(ref,v)=>{next=structuredClone(v)},update:(ref,v)=>{next={...next,...structuredClone(v)}},delete:()=>{next=null}});
          value=next;notify();return result;
        });tail=op.catch(()=>{});return op;
      }});
    return a;
  }
  return {bridge,get:()=>structuredClone(value),advance:ms=>now+=ms,now:()=>now};
}
const sid='desktop-session-0123456789';
test('Solo los comandos HDMI previstos son válidos',()=>{
  for(const [action,value] of [['speed',5],['speed',60],['zoom',150],['fullscreen',1],['award',0],['page',500],['scrollDown',0],['theme',0],['theme',7]])assert.deepEqual(H.command(action,value),{action,value});
  for(const [action,value] of [['speed',61],['fullscreen',2],['open',1],['page',0],['script',0],['url','https://example.com'],['speed',12.5],['theme',8],['theme',-1],['theme','3']])assert.throws(()=>H.command(action,value));
});
test('Vinculación exclusiva, comando pendiente, confirmación por PC y nueva orden',async()=>{
  const s=server(),pc=s.bridge('pc'),phone=s.bridge('phone'),other=s.bridge('other');
  await pc.claim(sid,{open:true,second:true});
  await assert.rejects(other.claim('another-session-1234',{}),/Otra PC/);
  assert.equal(await phone.send(sid,'fullscreen',1),1);
  await assert.rejects(phone.send(sid,'speed',25),/confirmación/);
  await pc.update(sid,{open:true,second:true,fullscreen:true},{seq:1,ok:true,message:'Listo'});
  assert.equal(s.get().ack.seq,1);assert.equal(s.get().state.fullscreen,true);
  assert.equal(await phone.send(sid,'speed',25),2);
  await pc.update(sid,{open:true,second:true,speed:25},{seq:2,ok:true,message:'Listo'});
  assert.equal(s.get().state.speed,25);
  assert.equal(s.get().ack.seq,2);
});
test('Las órdenes caducan y no se repiten después de renovar la vinculación',async()=>{
  const s=server(),pc=s.bridge('pc'),phone=s.bridge('phone');
  await pc.claim(sid,{open:true});
  await phone.send(sid,'next');
  s.advance(H.COMMAND_MS+1);assert.equal(H.fresh(s.get().command,s.now()),false);
  await phone.send(sid,'previous');assert.equal(s.get().command.seq,2);
  s.advance(H.LEASE_MS+1);
  await assert.rejects(phone.send(sid,'page',1),/no está vinculada/);
  await pc.claim('desktop-session-999999',{open:false,second:true});
  assert.equal(s.get().command.seq,0);
  await assert.rejects(phone.send(sid,'open'),/no está vinculada/);
  await pc.release(sid);assert.ok(s.get());
});
test('El estado proporcionado por la PC no incluye nombres privados ni otras propiedades',()=>{
  const state=H.status({open:true,fullscreen:true,players:['NO'],speed:200,zoom:0,page:9,pages:2,title:'a'.repeat(300)});
  assert.equal(state.speed,60);assert.equal(state.zoom,75);assert.equal(state.page,2);assert.equal(state.title.length,90);assert.equal('players' in state,false);assert.equal(state.theme,0);assert.equal(H.status({theme:5}).theme,5);
});
test('Dos teléfonos no pueden sobrescribir comandos pendientes',async()=>{
  const s=server(),pc=s.bridge('pc');await pc.claim(sid,{open:true});
  const results=await Promise.allSettled([s.bridge('p1').send(sid,'next'),s.bridge('p2').send(sid,'previous')]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(s.get().command.seq,1);
});

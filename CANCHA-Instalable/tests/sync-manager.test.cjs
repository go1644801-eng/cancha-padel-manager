const test=require('node:test');
const assert=require('node:assert/strict');
const S=require('../app/sync-manager.js');
const blank=()=>({players:[],history:[],tournament:null});
function memory(){
  const store=new Map(),revisionRef='managerState/revision';
  let tail=Promise.resolve();
  const adapter={
    revisionRef,ref:(collection,id)=>collection+'/'+id,timestamp:()=>123,
    transaction(fn){
      const op=tail.then(async()=>{
        const written=new Map(store);let writing=false;
        const tx={
          async get(ref){assert.equal(writing,false,'All reads precede writes');return {data:()=>S.clone(store.get(ref)??null)}},
          set(ref,data){writing=true;written.set(ref,S.clone(data))},
          delete(ref){writing=true;written.delete(ref)}
        };
        const result=await fn(tx);
        store.clear();for(const [k,v] of written)store.set(k,v);
        return result;
      });
      tail=op.catch(()=>{});return op;
    }
  };
  return {store,adapter};
}
test('La edición crea la revisión y los documentos juntos; no escribe si no cambió nada',async()=>{
  const {store,adapter}=memory(),a=blank(),b={...a,players:[{id:'p',name:'Ana'}]};
  assert.equal(await S.commit(adapter,a,b,0),1);
  assert.equal(store.get('players/p').name,'Ana');
  assert.equal(store.get(adapter.revisionRef).revision,1);
  assert.equal(await S.commit(adapter,b,b,1),1);
  assert.equal(await S.commit(adapter,b,a,1),2);
  assert.equal(store.has('players/p'),false);
});
test('Dos organizadores simultáneos no pueden crear dos torneos activos',async()=>{
  const {store,adapter}=memory(),a=blank();
  const results=await Promise.allSettled(['a','b'].map(id=>S.commit(adapter,a,{...a,tournament:{id}},0)));
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
  assert.equal(results.find(x=>x.status==='rejected').reason.code,'cancha/conflict');
  assert.equal([...store.keys()].filter(k=>k.startsWith('tournaments/')).length,1);
});
test('Un resultado nuevo desde el celular no es sobrescrito por una PC con datos viejos',async()=>{
  const {store,adapter}=memory(),a=blank(),base={...a,tournament:{id:'t',matches:[{id:'m',score:null}]}};
  await S.commit(adapter,a,base,0);
  const edited=score=>({...base,tournament:{id:'t',matches:[{id:'m',score}]}});
  await S.commit(adapter,base,edited('6-4'),1);
  await assert.rejects(S.commit(adapter,base,edited('4-6'),1),{code:'cancha/conflict'});
  assert.equal(store.get('tournaments/t').data.matches[0].score,'6-4');
  assert.equal(store.get(adapter.revisionRef).revision,2);
});
test('Detecta también un cambio legado en un documento afectado aunque no avance la revisión',async()=>{
  const {store,adapter}=memory(),a=blank(),b={...a,players:[{id:'x',name:'Ana'}]};
  await S.commit(adapter,a,b,0);store.set('players/x',{id:'x',name:'Laura'});
  await assert.rejects(S.commit(adapter,b,{...a,players:[{id:'x',name:'Guille'}]},1),{code:'cancha/conflict'});
  assert.equal(store.get('players/x').name,'Laura');
});
test('Archivar un torneo y crear otro es una operación atómica',async()=>{
  const {store,adapter}=memory(),a=blank(),b={...a,tournament:{id:'a'}};
  await S.commit(adapter,a,b,0);
  const next={...a,history:[b.tournament],tournament:{id:'b'}};
  await S.commit(adapter,b,next,1);
  assert.equal(store.get('tournaments/a').status,'history');
  assert.equal(store.get('tournaments/b').status,'current');
});
test('Rechaza identificadores ambiguos o lotes demasiado grandes sin modificar los datos',async()=>{
  const {store,adapter}=memory(),a=blank();
  for(const players of [[{id:'a/b'}],[{id:'a'},{id:'a'}],Array.from({length:400},(_,i)=>({id:String(i)}))]){
    await assert.rejects(S.commit(adapter,a,{...a,players},0));
  }
  assert.equal(store.size,0);
});
test('El orden de las claves no provoca escrituras',()=>{
  assert.equal(S.changes({...blank(),players:[{id:'a',name:'Ana'}]},{...blank(),players:[{name:'Ana',id:'a'}]}).length,0);
});

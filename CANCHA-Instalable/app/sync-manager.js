// Shared optimistic concurrency protocol for Web Manager and Windows.
// A revision document serializes edits across all tournament and roster documents.
(function(root){
  'use strict';
  const clone=v=>JSON.parse(JSON.stringify(v));
  const canonical=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
  const same=(a,b)=>canonical(a??null)===canonical(b??null);
  const validId=id=>typeof id==='string'&&id.length>0&&id.length<=500&&!id.includes('/')&&id!=='.'&&id!=='..';
  function records(state){
    const maps={players:new Map(),tournaments:new Map()};
    const add=(map,id,value)=>{
      if(!validId(id)||map.has(id))throw Error('Identificador inválido o repetido.');
      map.set(id,clone(value));
    };
    for(const p of state.players||[])add(maps.players,p.id,p);
    for(const t of state.history||[])add(maps.tournaments,t.id,{status:'history',data:t});
    if(state.tournament)add(maps.tournaments,state.tournament.id,{status:'current',data:state.tournament});
    return maps;
  }
  function changes(base,next){
    const a=records(base),b=records(next),ops=[];
    for(const collection of ['players','tournaments']){
      for(const id of new Set([...a[collection].keys(),...b[collection].keys()])){
        const before=a[collection].get(id)??null,after=b[collection].get(id)??null;
        if(!same(before,after))ops.push({collection,id,before,after});
      }
    }
    // Firestore commits all affected records plus revision, or none.
    if(ops.length>399)throw Error('Demasiados cambios juntos. Dividí la importación en grupos menores.');
    return ops;
  }
  function conflict(){
    const e=Error('Otro dispositivo modificó los datos. Tu edición no se guardó en la nube.');
    e.code='cancha/conflict';return e;
  }
  async function commit({transaction,ref,revisionRef,timestamp},baseline,next,revision){
    const ops=changes(baseline,next);
    if(!ops.length)return revision;
    return transaction(async tx=>{
      const snapshot=await tx.get(revisionRef);
      const current=snapshot.data()?.revision??0;
      if(!Number.isSafeInteger(current)||current!==revision)throw conflict();
      // Also reject modifications made by older clients to the records touched.
      const snapshots=await Promise.all(ops.map(op=>tx.get(ref(op.collection,op.id))));
      for(let i=0;i<ops.length;i++)if(!same(snapshots[i].data(),ops[i].before))throw conflict();
      for(const op of ops){
        const target=ref(op.collection,op.id);
        if(op.after===null)tx.delete(target);else tx.set(target,op.after);
      }
      tx.set(revisionRef,{revision:revision+1,updatedAt:timestamp()});
      return revision+1;
    });
  }
  root.CanchaSync=Object.freeze({clone,same,changes,commit,conflict});
  if(typeof module!=='undefined')module.exports=root.CanchaSync;
})(globalThis);

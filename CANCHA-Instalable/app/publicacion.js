// Un fallo en esta vía nunca integra la cola de guardado del club.
(function(root){
  root.createPublication=function({db,doc,runTransaction,serverTimestamp,onSnapshot,project}){
    const ref=doc(db,'publicBoards','current');
    const validKey=k=>typeof k==='string' && k.length>0 && !k.includes('/') && k!=='.' && k!=='..';
    let closed=false,current=null,unsubscribe,stopBoard,busy=false,queued=false,last=null;
    function status(error=''){
      if(!closed) window.dispatchEvent(new CustomEvent('cancha-publication',{detail:{current,error}}));
    }
    function error(e){
      console.warn('CANCHA · Pantalla',e.code);
      status(e.code==='permission-denied'?'Falta habilitar los permisos de la pantalla en Firebase.':'No se pudo actualizar la pantalla pública. Revisá tu conexión.');
    }
    // Volvemos a leer dentro de la transacción para no sobrescribir un resultado
    // más nuevo ni reactivar una publicación cancelada desde otra computadora.
    async function change(kind,key,expected){
      if(closed)throw Error('La sesión se cerró.');
      return runTransaction(db,async tx=>{
        const prev=(await tx.get(ref)).data();
        if(closed)throw Error('La sesión se cerró.');
        if(kind==='stop'){
          if(prev && (prev.session||'legacy')===expected)tx.delete(ref);
          return;
        }
        if(!validKey(key))throw Error('Elegí un torneo con una grilla generada.');
        if(kind==='sync'&&(!prev?.active||prev.session!==expected||prev.key!==key))return;
        if(kind==='start'&&prev?.active)throw Error('Ya hay una grilla publicada. Detenela antes de publicar otra.');
        const record=(await tx.get(doc(db,'tournaments',key))).data();
        if(closed)throw Error('La sesión se cerró.');
        if(!record || record.status!=='current'||record.data?.id!==key){
          if(kind==='sync')return tx.delete(ref);
          throw Error('Esperá a que se sincronice el torneo e intentá de nuevo.');
        }
        const board=project(record.data);
        if(!board.zones.length&&!board.rounds.length)throw Error('Todavía no hay partidos.');
        if(kind==='sync'&&same(prev.board,board))return;
        const session=kind==='start'?Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'):expected;
        tx.set(ref,{schema:1,active:true,key,session,board,updatedAt:serverTimestamp()});
      });
    }
    function same(a,b){
      const ordered=(_,x)=>x && typeof x==='object'&&!Array.isArray(x)
        ?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x;
      return JSON.stringify(a,ordered)===JSON.stringify(b,ordered);
    }
    async function sync(){
      if(!current?.session||closed)return;
      if(busy){queued=true;return}
      busy=true;
      try{await change('sync',current.key,current.session);status()}
      catch(e){error(e)}
      finally{busy=false;if(queued){queued=false;sync()}}
    }
    function listen(){
      if(unsubscribe)unsubscribe();
      unsubscribe=onSnapshot(ref,{includeMetadataChanges:true},snap=>{
        if(closed||snap.metadata.hasPendingWrites||snap.metadata.fromCache)return;
        const data=snap.data();
        current=data?.active?data:null;
        status();
        const next=current?.session||null;
        if(next===last)return;
        last=next;
        if(stopBoard)stopBoard();
        if(next&&validKey(current.key)){
          stopBoard=onSnapshot(doc(db,'tournaments',current.key),{includeMetadataChanges:true},s=>{
            if(closed||s.metadata.hasPendingWrites||s.metadata.fromCache||current?.session!==next)return;
            try{
              const r=s.data();
              if(!r||r.status!=='current'||!same(project(r.data),current.board))sync();
            }catch(e){error(e)}
          },error);
        }
      },error);
    }
    return Object.freeze({
      listen,
      start:key=>change('start',key),
      stop:expected=>change('stop',null,expected),
      close(){closed=true;unsubscribe?.();stopBoard?.()}
    });
  };
})(globalThis);

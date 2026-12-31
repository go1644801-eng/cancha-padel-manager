// Only display commands. No tournament writes, arbitrary URLs, scripts or input simulation.
(function(root){
  'use strict';
  const T=typeof module!=='undefined' ? require('./themes.js') : root.CanchaThemes;
  const LEASE_MS=90000,COMMAND_MS=20000,HEARTBEAT_MS=30000;
  const plain=['open','close','previous','next','positions','matches','draw','award','welcome','scrollUp','scrollDown'];
  const limits={fullscreen:[0,1],paused:[0,1],controls:[0,1],speed:[5,60],zoom:[75,150],page:[1,500],theme:[0,T.palettes.length-1]};
  function command(action,value=0){
    if(plain.includes(action)&&value===0)return {action,value};
    const range=limits[action];
    if(range&&Number.isInteger(value)&&value>=range[0]&&value<=range[1])return {action,value};
    throw Error('Comando HDMI no permitido.');
  }
  const clamp=(n,a,b,fallback)=>Number.isInteger(n)?Math.max(a,Math.min(b,n)):fallback;
  function status(input={}){
    const view=['empty','positions','matches','draw','award','welcome'].includes(input.view)?input.view:'empty';
    const open=input.open===true,pages=clamp(input.pages,0,500,0);
    return {open,second:input.second===true,fullscreen:open&&input.fullscreen===true,
      page:pages?clamp(input.page,1,pages,1):0,pages,title:String(input.title??'').slice(0,90),
      paused:input.paused===true,speed:clamp(input.speed,5,60,15),zoom:clamp(input.zoom,75,150,100),
      controls:input.controls===true,theme:T.normalize(input.theme),positions:input.positions===true,matches:input.matches===true,
      draw:input.draw===true,award:input.award===true,view};
  }
  function millis(value){return typeof value?.toMillis==='function'?value.toMillis():typeof value==='number'?value:0}
  function live(data,now=Date.now()){
    const age=now-millis(data?.leaseAt);
    return !!data?.session&&age>=-10000&&age<LEASE_MS;
  }
  function fresh(cmd,now=Date.now()){
    const age=now-millis(cmd?.at);
    return !!cmd&&age>=-10000&&age<COMMAND_MS;
  }
  function pending(data,now=Date.now()){
    return !!data&&data.command?.seq>data.ack?.seq&&fresh(data.command,now);
  }
  function createBridge({transact,ref,listen,timestamp,uid,now=Date.now}){
    const read=async tx=>(await tx.get(ref)).data();
    function owner(data,session){
      if(!data||data.owner!==uid||data.session!==session||!live(data,now()))throw Error('La vinculación HDMI terminó. Habilitala nuevamente desde la PC.');
    }
    return {
      watch(onData,onError){
        return listen(ref,{includeMetadataChanges:true},snapshot=>{
          if(!snapshot.metadata.hasPendingWrites&&!snapshot.metadata.fromCache)onData(snapshot.data()??null,true);
          else if(snapshot.metadata.fromCache)onData(null,false);
        },onError);
      },
      claim(session,state){
        return transact(async tx=>{
          const data=await read(tx);
          if(live(data,now()))throw Error('Otra PC tiene el control HDMI habilitado. Desvinculala allí o esperá a que venza su conexión.');
          tx.set(ref,{owner:uid,session,leaseAt:timestamp(),state:status(state),
            command:{seq:0,action:'none',value:0,at:timestamp()},ack:{seq:0,ok:true,message:''}});
        });
      },
      update(session,state,ack){
        return transact(async tx=>{
          const data=await read(tx);owner(data,session);
          const nextAck=ack&&ack.seq===data.command.seq&&ack.seq>=data.ack.seq?
            {seq:ack.seq,ok:ack.ok===true,message:String(ack.message??'').slice(0,120)}:data.ack;
          tx.update(ref,{leaseAt:timestamp(),state:status(state),ack:nextAck});
        });
      },
      release(session){
        return transact(async tx=>{
          const data=await read(tx);
          if(data?.owner===uid&&data.session===session)tx.delete(ref);
        });
      },
      send(session,action,value=0){
        const validated=command(action,value);
        return transact(async tx=>{
          const data=await read(tx);
          if(!live(data,now())||data.session!==session)throw Error('La PC no está vinculada o perdió la conexión.');
          if(pending(data,now()))throw Error('Esperá la confirmación del comando anterior.');
          const seq=data.command.seq+1;
          tx.update(ref,{command:{seq,...validated,at:timestamp()}});
          return seq;
        });
      }
    };
  }
  const api=Object.freeze({command,status,millis,live,fresh,pending,createBridge,LEASE_MS,COMMAND_MS,HEARTBEAT_MS});
  root.CanchaHDMI=api;
  if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

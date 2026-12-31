const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
require('../app/grilla.js');
require('../app/publicacion.js');

function fixture(){
  const matches=[
    {teamA:'a1',teamB:'a2',status:'completed',winner:'a2',sets:[{a:6,b:3},{a:3,b:6}],superTieBreak:{a:8,b:10,note:'privada'}},
    {teamA:'a1',teamB:null,status:'bye',winner:'a1'},
    {teamA:null,teamB:null,status:'waiting',winner:null}
  ];
  return {id:'t1',name:'Copa',teams:[
    {id:'a1',players:['Juan Ruiz','Inés Gil'],playerIds:['privateId']},
    {id:'a2',players:['Lila Díaz','Leo Sanz'],email:'privada'}
  ],zones:[{name:'Zona A',matches}],bracket:{rounds:[{name:'Final',matches:[matches[0]]}]}};
}
test('Se muestran los sets, desempate y pase libre. Los cruces sin rivales quedan sin ganador',()=>{
  const data=canchaBoard(fixture()), [scored,bye,missing]=data.zones[0].matches;
  assert.equal(scored.a,'J. RUIZ / I. GIL');assert.equal(scored.winner,'b');
  assert.deepEqual(scored.sets,[{a:6,b:3},{a:3,b:6}]);
  assert.deepEqual(scored.superTieBreak,{a:8,b:10});
  assert.equal(bye.winner,'a');assert.equal(missing.winner,null);
  assert.doesNotMatch(JSON.stringify(data),/privada|privateId|playerIds|email|Juan|a1|a2/);
  assert.equal(canchaBoard(null),null);
});
test('La demo se ejecuta de forma aislada, pasa de cuartos a la final y permite ver las zonas',()=>{
  const page=read('../PROBAR-GRILLA.html'), els={};
  assert.doesNotMatch(page,/firebase|https?:\/\/|<script src|fetch\(|localStorage/i);
  const $=id=>els[id]??={classList:{toggle(){}},options:[],add(opt){this.options.push(opt)}};
  const attributes={};
  const sandbox={Option:function(text,value){this.text=text;this.value=value},document:{documentElement:{setAttribute(k,v){attributes[k]=v}},addEventListener(){},getElementById:$,querySelectorAll(){return []}},
    addEventListener(){},clearInterval(){},setInterval(){}};
  sandbox.window=sandbox;
  vm.createContext(sandbox);
  for(const script of page.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))vm.runInContext(script[1],sandbox);
  assert.equal($('demoTheme').options.length,8);$('demoTheme').value='3';$('demoTheme').onchange();assert.equal(attributes['data-hdmi-theme'],'rose');
  const output=()=>$('board').innerHTML;
  assert.equal((output().match(/<article/g)||[]).length,7);
  assert.equal((output().match(/class="player win"/g)||[]).length,3);
  assert.match(output(),/Por definir/);assert.doesNotMatch(output(),/Pareja campeona/);
  $('step').onclick();
  assert.equal((output().match(/C\. LUNA \/ T\. PAZ<\/span>/g)||[]).length,2);
  for(let i=0;i<3;i++)$('step').onclick();
  assert.match(output(),/Pareja campeona<\/small><strong>L\. PÉREZ \/ J\. SILVA/);
  assert.match(output(),/Pareja subcampeona<\/small><strong>M\. MOLINA \/ C\. GIL/);
  assert.match(output(),/STB 11–9/);assert.match(output(),/TB 5–7/);assert.match(output(),/metal-cup gold/);assert.match(output(),/metal-cup silver/);
  $('back').onclick();assert.doesNotMatch(output(),/Pareja campeona/);
  $('phase').onclick();assert.match(output(),/Zona A/);
  for(let i=0;i<8&&!output().includes('Zona B');i++)$('next').onclick();assert.match(output(),/Zona B/);
  const attack=fixture();attack.teams[0].players=['<script>','Rita'];
  sandbox.screenBoard.show(canchaBoard(attack));assert.doesNotMatch(output(),/<script>/);
});
test('El botón de compartir y la vista HDMI no publican. El fin de sesión cierra la ventana',async()=>{
  const els={},sent=[], $=id=>els[id]??={showModal(){this.open=true},close(){this.open=false}};
  let starts=0,stops=0,opens=0;
  const env={document:{getElementById:$},cloudReady:true,canchaBoard,state:{tournament:fixture()},
    addEventListener(){},clearInterval(){},canchaNative:{openDisplay:async data=>{opens++;assert.equal(data.name,'Copa');return true},displayFrame:v=>sent.push(v)},
    canchaFirebase:{startBoard:()=>({start:async()=>starts++,close:()=>stops++})}};
  env.window=env;
  vm.runInNewContext(read('app/compartir.js'),env);
  env.boardShare.login();$('shareBoardBtn').onclick();await $('openLocal').onclick();
  assert.equal(starts,0);assert.equal(opens,1);
  env.state.tournament.name='Cambio';env.boardShare.refresh();
  assert.equal(sent[0].name,'Cambio');
  await $('publish').onclick();assert.equal(starts,1);
  env.boardShare.logout();assert.equal(stops,1);assert.equal(sent.at(-1),null);
});
function fakeDB(){
  const docs={'tournaments/t1':{status:'current',data:fixture()}}, watch={},writes=[];
  const snap=ref=>({data:()=>docs[ref],metadata:{fromCache:false,hasPendingWrites:false}});
  const api=createPublication({
    project:canchaBoard,doc:(_,group,id)=>group+'/'+id,serverTimestamp:()=>123,
    onSnapshot(ref,_,cb){watch[ref]=cb;return ()=>delete watch[ref]},
    runTransaction:(_,fn)=>fn({
      get:async ref=>snap(ref),
      set(ref,v){docs[ref]=v;writes.push('set')},delete(ref){delete docs[ref];writes.push('delete')}
    })
  });
  const fire=async ref=>{watch[ref]?.(snap(ref));await new Promise(res=>setImmediate(res))};
  return {api,docs,fire,writes};
}
global.window=new EventTarget();
const pub='publicBoards/current',priv='tournaments/t1';
test('Solo actualiza el torneo publicado y no lo vuelve a crear si otra PC lo retiró',async()=>{
  const {api,docs,fire,writes}=fakeDB();
  api.listen();await fire(pub);await fire(priv);assert.equal(writes.length,0);
  await api.start('t1');await fire(pub);await fire(priv);
  assert.deepEqual(writes,['set']);assert.equal(docs[pub].board.name,'Copa');
  docs[priv].data.name='Copa 2';await fire(priv);assert.equal(docs[pub].board.name,'Copa 2');
  await fire(pub);
  await api.stop('vieja');assert.ok(docs[pub]);
  await api.stop(docs[pub].session);docs[priv].data.name='Copa 3';await fire(priv);
  assert.equal(docs[pub],undefined);assert.deepEqual(writes,['set','set','delete']);
  api.close();
});
test('Al archivar se retira el torneo anterior y el nuevo espera autorización',async()=>{
  const {api,docs,fire,writes}=fakeDB();
  api.listen();await api.start('t1');await fire(pub);
  docs[priv].status='history';await fire(priv);
  assert.deepEqual(writes,['set','delete']);await assert.rejects(api.start('t1'));
  await assert.rejects(api.start(null));assert.equal(docs[pub],undefined);
  api.close();
});
test('Versión, archivos y aplicación de escritorio coherentes',()=>{
  const pkg=JSON.parse(read('package.json')),lock=JSON.parse(read('package-lock.json'));
  assert.equal(pkg.version,lock.version);assert.equal(pkg.version,lock.packages[''].version);
  assert.deepEqual(pkg.dependencies,lock.packages[''].dependencies);
  assert.deepEqual(pkg.devDependencies,lock.packages[''].devDependencies);
  assert.equal(pkg.build.appId,'com.cancha.padelmanager');
  for (const file of ['app/index.html','app/pantalla.html']){
    for(const [,rel] of read(file).matchAll(/(?:src|href)="([a-z.][^":]+\.(?:js|css|svg|webmanifest|png))"/g)){
      assert.ok(read('app/'+rel).length,rel);
    }
  }
  const admin=read('app/firebase-cloud.js'),tv=read('app/conexion-tv.js');
  const config=admin.match(/const firebaseConfig = (\{[\s\S]+?\});/)[1];
  assert.ok(tv.includes(config));
  assert.doesNotMatch(admin,/publishPublicBoard/);
  const code=read('app/index.html').match(/<script>([\s\S]*?)<\/script>/)[1];
  new vm.Script(code);
});
test('El cuadro real de CANCHA corrige semifinales y final al cambiar un ganador de cuartos',()=>{
  const code=read('app/index.html'),start=code.indexOf('function refreshBracket()'),end=code.indexOf('function findMatch(',start);
  const quarter=Array.from({length:4},(_,n)=>({id:'q'+n,teamA:'a'+n,teamB:'b'+n,winner:'b'+n,status:'completed'}));
  const semi=[{id:'s0',sourceA:'q0',sourceB:'q1'},{id:'s1',sourceA:'q2',sourceB:'q3'}];
  const final={sourceA:'s0',sourceB:'s1'};
  const t={teams:quarter.flatMap(m=>[m.teamA,m.teamB]).map(id=>({id,name:id})),
    bracket:{rounds:[{matches:quarter},{matches:semi},{matches:[final]}]}};
  const ctx={state:{tournament:t}};
  vm.runInNewContext(code.slice(start,end),ctx);
  ctx.refreshBracket();
  assert.equal(semi[0].teamA,'b0');assert.equal(semi[1].teamB,'b3');
  for(const m of semi){m.winner=m.teamA;m.status='completed'}
  ctx.refreshBracket();assert.equal(final.teamA,'b0');assert.equal(final.teamB,'b2');
  final.winner=final.teamA;final.status='completed';ctx.refreshBracket();
  assert.equal(canchaBoard(t).rounds[2].matches[0].winner,'a');
  quarter[0].winner='a0';ctx.refreshBracket();
  assert.equal(semi[0].teamA,'a0');assert.equal(semi[0].winner,null);
  assert.equal(final.winner,null);assert.equal(final.teamA,null);assert.equal(final.teamB,'b2');
});
test('Electron simulado elige el segundo monitor, permite la vista previa y rechaza otras ventanas',async()=>{
  const {EventEmitter}=require('node:events');
  const calls={}, events={},display=new EventEmitter(),primary={id:1,workArea:{x:0,y:0,width:1280,height:720}};
  const secondary={id:2,workArea:{x:-1920,y:0,width:1920,height:1080}};
  let displays=[primary,secondary],current;
  display.getAllDisplays=()=>displays;display.getDisplayMatching=()=>primary;
  class Window extends EventEmitter{
    constructor(options){
      super();this.options=options;this.webContents=new EventEmitter();
      this.webContents.mainFrame={};this.webContents.setWindowOpenHandler=()=>{};
      this.webContents.send=(_,f)=>this.frame=f;
    }
    setFullScreen(v){this.full=v}isFullScreen(){return this.full}
    setMenu(){}isDestroyed(){return false}getBounds(){return primary.workArea}
    loadFile(p){assert.match(p,/pantalla\.html$/);current=this}
    isMinimized(){return false}show(){}focus(){}destroy(){this.emit('closed')}
  }
  const main=new Window();
  const env={__dirname:'desktop',module:{},require:name=>name==='electron'?{
    BrowserWindow:Window,screen:display,ipcMain:{on:(k,f)=>events[k]=f,handle:(k,f)=>calls[k]=f}
  }:require(name)};
  vm.runInNewContext(read('desktop/pantalla.cjs'),env);
  const stop=env.module.exports(()=>main);
  const event={sender:main.webContents,senderFrame:main.webContents.mainFrame};
  const open=calls['cancha-screen-open'];
  await assert.rejects(open({},{}));
  assert.equal(await open(event,{name:'Uno'}),true);
  assert.equal(current.options.x,-1920);assert.equal(current.full,true);
  assert.equal(current.options.webPreferences.nodeIntegration,false);
  assert.equal(current.options.webPreferences.partition,'cancha-tv');
  events['cancha-screen-update'](event,{name:'Dos'});assert.equal(current.frame.name,'Dos');
  display.emit('display-removed',null,secondary);displays=[primary];
  assert.equal(await open(event,{name:'Tres'}),false);assert.equal(current.full,undefined);
  stop();
});

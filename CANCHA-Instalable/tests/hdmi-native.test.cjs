const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {EventEmitter}=require('node:events');
const H=require('../app/hdmi-protocol.js');
function setup(){
  const handlers=new Map(),events=new Map(),windows=[],sent=[];
  const ipcMain={handle:(name,cb)=>handlers.set(name,cb),on:(name,cb)=>events.set(name,cb)};
  const primary={id:1,workArea:{x:0,y:0,width:1200,height:900}},other={id:2,workArea:{x:1200,y:0,width:1920,height:1080}};
  let displays=[primary,other];
  const screen=new EventEmitter();screen.getDisplayMatching=()=>primary;screen.getAllDisplays=()=>displays;
  class Win extends EventEmitter{
    constructor(options){super();this.options=options;this.full=false;this.dead=false;this.webContents=new EventEmitter();this.webContents.mainFrame={};
      this.webContents.setWindowOpenHandler=()=>{};
      this.webContents.send=(name,...args)=>{
        sent.push([name,...args]);
        if(name==='cancha-screen-command'){
          const [id,cmd]=args;
          assert.ok(H.command(cmd.action,cmd.value));
          events.get('cancha-screen-command-result')({sender:this.webContents,senderFrame:this.webContents.mainFrame},id,{ok:true});
        }
      };windows.push(this);
    }
    isDestroyed(){return this.dead}
    destroy(){this.dead=true;this.emit('closed')}
    getBounds(){return {x:0,y:0,width:1200,height:900}}
    setFullScreen(v){this.full=v;this.emit(v?'enter-full-screen':'leave-full-screen')}
    isFullScreen(){return this.full}
    isMinimized(){return false}
    show(){} showInactive(){} focus(){} setMenu(){}
    async loadFile(){}
  }
  const main=new Win(),module={exports:{}};
  const script=fs.readFileSync(path.join(__dirname,'../desktop/pantalla.cjs'),'utf8');
  vm.runInNewContext(script,{module,require:name=>name==='electron'?{BrowserWindow:Win,ipcMain,screen}:name==='../app/hdmi-protocol.js'?H:require(name),
    __dirname:path.join(__dirname,'../desktop'),setTimeout,clearTimeout,Date,Promise,Map,Error});
  module.exports(()=>main);
  const event=win=>({sender:win.webContents,senderFrame:win.webContents.mainFrame});
  return {main,windows,sent,screen,event,invoke:(name,...args)=>handlers.get(name)(event(main),...args),handlers,events,
    removeOther(){displays=[primary];screen.emit('display-removed',null,other)}};
}
test('Electron: abre en segunda pantalla, pantalla completa, reenvía comandos y cierra sin afectar la principal',async()=>{
  const f=setup();
  assert.equal(await f.invoke('cancha-screen-open',{name:'Torneo'},{remote:true}),true);
  const tv=f.windows[1];assert.equal(tv.options.x,1200);assert.equal(tv.isFullScreen(),true);
  const state=await f.invoke('cancha-screen-state');assert.equal(state.open,true);assert.equal(state.second,true);
  assert.equal((await f.invoke('cancha-screen-command','fullscreen',0)).fullscreen,false);
  assert.equal((await f.invoke('cancha-screen-command','fullscreen',1)).fullscreen,true);
  await f.invoke('cancha-screen-command','speed',25);
  assert.ok(f.sent.some(v=>v[0]==='cancha-screen-command'&&v[2].action==='speed'));
  await assert.rejects(f.invoke('cancha-screen-command','run-script',0));
  await assert.rejects(f.handlers.get('cancha-screen-command')(f.event(tv),'close',0),/Pantalla no disponible/);
  assert.equal((await f.invoke('cancha-screen-command','close',0)).open,false);
  assert.equal(f.main.isDestroyed(),false);
});
test('Electron: evita abrir pantalla completa remota en el monitor de trabajo si HDMI se desconecta',async()=>{
  const f=setup();
  await f.invoke('cancha-screen-open',{name:'Torneo'},{remote:true});
  f.removeOther();
  assert.equal((await f.invoke('cancha-screen-state')).open,false);
  await assert.rejects(f.invoke('cancha-screen-open',{name:'Torneo'},{remote:true}),/segunda pantalla/);
  assert.equal(await f.invoke('cancha-screen-open',{name:'Vista previa'}),false);
  await assert.rejects(f.invoke('cancha-screen-command','fullscreen',1),/segunda pantalla/);
});

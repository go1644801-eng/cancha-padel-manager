const test=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {configureUpdates}=require('../desktop/updates.cjs');
function setup({packaged=true,prepare,backup}={}){
  const updater=new EventEmitter(),states=[],events=[];
  updater.checkForUpdates=async()=>{events.push('check');updater.emit('checking-for-update')};
  updater.quitAndInstall=(...args)=>events.push(['install',...args]);
  const controller=configureUpdates({updater,version:'3.4.4',packaged,publish:s=>states.push(s),prepare:prepare||asyncFn('prepare'),backup:backup||asyncFn('backup'),log:{warn(){}}});
  function asyncFn(name){return async()=>events.push(name)}
  const downloaded=()=>updater.emit('update-downloaded',{version:'3.4.5'});
  return {updater,states,events,controller,downloaded};
}
test('Descarga en segundo plano sin instalar hasta que el usuario cierre o elija reiniciar',async()=>{
  const {updater,states,events,controller,downloaded}=setup();
  assert.equal(updater.autoDownload,true);assert.equal(updater.autoInstallOnAppQuit,false);
  assert.equal(updater.allowDowngrade,false);
  await controller.check();assert.equal(states.length,0);
  updater.emit('update-available',{version:'3.4.5'});updater.emit('download-progress',{percent:79.2});
  assert.equal(controller.snapshot().percent,79);
  await controller.check(true);assert.deepEqual(events,['check']);
  downloaded();assert.equal(controller.snapshot().phase,'ready');assert.deepEqual(events,['check']);
  await controller.check(true);assert.deepEqual(events,['check']);
  assert.equal(await controller.install(true),true);
  assert.deepEqual(events,['check','prepare','backup',['install',true,true]]);
});
test('Al cerrar instala silenciosamente sin volver a abrir y solo tras respaldo',async()=>{
  const {controller,events,downloaded}=setup();downloaded();
  let prevented=0;controller.onClose({preventDefault(){prevented++}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(prevented,1);assert.deepEqual(events,['prepare','backup',['install',true,false]]);
  controller.onClose({preventDefault(){prevented++}});assert.equal(prevented,1);
});
test('Fallo de sincronización impide instalar; segunda salida queda disponible',async()=>{
  const {controller,events,downloaded}=setup({prepare:async()=>{throw Error('pendiente')}});
  downloaded();let prevented=0;
  controller.onClose({preventDefault(){prevented++}});
  await new Promise(resolve=>setImmediate(resolve));assert.equal(prevented,1);
  assert.equal(controller.snapshot().phase,'blocked');assert.deepEqual(events,[]);
  controller.onClose({preventDefault(){prevented++}});assert.equal(prevented,1);
});
test('Fallo de respaldo bloquea instalación y puede reintentarse',async()=>{
  let fails=true;const {controller,events,downloaded}=setup({backup:async()=>{if(fails)throw Error('disco lleno')}});
  downloaded();assert.equal(await controller.install(true),false);assert.equal(controller.snapshot().phase,'blocked');
  fails=false;assert.equal(await controller.install(true),true);assert.deepEqual(events,['prepare','prepare',['install',true,true]]);
});
test('Error de búsqueda automática silencioso; búsqueda manual informa sin diálogo',async()=>{
  const {controller,updater}=setup();await controller.check();updater.emit('error',Error('red'));assert.equal(controller.snapshot().phase,'idle');
  await controller.check(true);updater.emit('error',Error('red'));assert.equal(controller.snapshot().phase,'error');
  await controller.check(true);updater.emit('update-not-available',{});assert.equal(controller.snapshot().phase,'current');
});
test('No instala en modo desarrollo ni antes de la descarga',async()=>{
  const {controller,events}=setup({packaged:false});await controller.check(true);assert.equal(controller.snapshot().phase,'development');assert.equal(await controller.install(true),false);assert.deepEqual(events,[]);
});

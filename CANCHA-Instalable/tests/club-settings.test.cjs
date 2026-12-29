const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const src=name=>fs.readFileSync(path.join(__dirname,'../app',name),'utf8');
function admin(){
  const nodes=new Map(),sent=[];
  const node=()=>({value:'',textContent:'',open:false,hidden:false,disabled:false,
    handlers:{},removeAttribute(key){delete this[key]},addEventListener(event,fn){this.handlers[event]=fn},
    showModal(){this.open=true},close(){this.open=false}});
  const $=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)};
  let onValue,onError,closed=0,frames=0;
  const env={document:{getElementById:$},cloudReady:true,boardShare:{refresh(){frames++}},
    canchaFirebase:{watchClub(fn,err){onValue=fn;onError=err;return ()=>closed++},
      async saveClub(v){sent.push(JSON.parse(JSON.stringify(v)))}}
  };
  env.window=env;vm.createContext(env);
  vm.runInContext(src('club-brand.js'),env);vm.runInContext(src('club-settings.js'),env);
  return {env,$,sent,get frames(){return frames},get closed(){return closed},receive(v){onValue(v)},fail(){onError()}};
}
test('Configuración permanente: carga, vista previa, guardado e identidad CANCHA',async()=>{
  const a=admin(),{$,env,sent}=a;
  env.clubSettings.login();
  $('clubSettingsBtn').onclick();assert.equal($('clubSettingsSave').disabled,true);
  a.receive({name:'Club de la nube',logo:'none'});
  assert.equal($('clubName').value,'Club de la nube');
  assert.equal($('clubSettingsSave').disabled,false);
  $('clubName').value='Mi club';$('clubName').handlers.input();
  assert.equal($('clubPreviewName').textContent,'Mi club');
  await $('clubSettingsForm').handlers.submit({preventDefault(){}});
  assert.deepEqual(sent[0],{name:'Mi club',logo:'none'});
  assert.equal(env.clubSettings.get().name,'Mi club');
  assert.equal(a.frames,2);
  $('clubUseCancha').onclick();
  assert.equal($('clubPreviewCancha').hidden,false);
  await $('clubSettingsForm').handlers.submit({preventDefault(){}});
  assert.deepEqual(sent[1],{name:'CANCHA',logo:'cancha'});
  $('clubUseDefault').onclick();
  await $('clubSettingsForm').handlers.submit({preventDefault(){}});
  assert.deepEqual(sent[2],{name:'3+1 PADEL',logo:'default'});
  env.clubSettings.logout();assert.equal(a.closed,1);
  assert.equal($('clubSettingsDialog').open,false);
});
test('Sin permisos no se permite guardar ni alterar datos',async()=>{
  const a=admin(),{$,env}=a;
  env.clubSettings.login();
  $('clubSettingsBtn').onclick();a.fail();
  await $('clubSettingsForm').handlers.submit({preventDefault(){}});
  assert.equal(a.sent.length,0);assert.match($('clubSettingsStatus').textContent,/No se pudo leer/);
});

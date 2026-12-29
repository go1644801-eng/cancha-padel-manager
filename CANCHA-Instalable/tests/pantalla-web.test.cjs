const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'..','app',name),'utf8');
const html=read('pantalla.html');
const final={a:'Pareja A',b:'Pareja B',status:'completed',winner:'b',
  sets:[{a:6,b:6,tieBreak:{a:5,b:7}},{a:6,b:4}],superTieBreak:{a:9,b:11}};
const board={name:'Torneo de prueba',category:'8va',modality:'Mixto',zones:[],
  rounds:[{name:'Final',matches:[final]}]};
const publication={active:true,schema:1,board};
function firestoreValue(v){
  if(v===null)return {nullValue:null};
  if(Array.isArray(v))return {arrayValue:{values:v.map(firestoreValue)}};
  if(typeof v==='object')return {mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,firestoreValue(x)]))}};
  if(typeof v==='number')return {integerValue:String(v)};
  if(typeof v==='boolean')return {booleanValue:v};
  return {stringValue:v};
}
function viewer(mode){
  const elements=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(([,id])=>[id,{
    innerHTML:'',textContent:'',hidden:false,classList:{toggle(){}},
    querySelector(selector){return selector==='.award-screen'&&this.innerHTML.includes('class="award-screen"')?{}:null}
  }]));
  const get=id=>elements[id];
  let local,script,request;
  class XHR{
    open(method,url){assert.equal(method,'GET');assert.match(url,/documents\/publicBoards\/current\?/);request=this}
    send(){} abort(){}
  }
  const env={document:{getElementById:get,querySelectorAll:()=>[],addEventListener(){},
    createElement:()=>({}),head:{appendChild(el){script=el}}},
    addEventListener(){},clearInterval(){},setInterval(){},clearTimeout(){},setTimeout(){},
    location:{search:'?board=current'},XMLHttpRequest:XHR};
  if(mode==='hdmi')env.canchaDisplay={watch(fn){local=fn}};
  env.window=env;
  vm.createContext(env);
  vm.runInContext(read('pantalla.js'),env);
  vm.runInContext(read('conexion-tv.js'),env);
  if(mode!=='hdmi'){assert.equal(script.src,'conexion-tv-sdk.js');if(mode==='rest')script.onerror();}
  return {get,send(data){
    if(mode==='hdmi')local(data&&data.active?data.board:null);
    else if(mode==='sdk')env.canchaTVBridge.onData(data);
    else {
      // Simular la respuesta del documento público, sin conectar con el club.
      assert.ok(request);
      request.status=data?200:404;
      request.responseText=JSON.stringify(data?{fields:firestoreValue(data).mapValue.fields}:{});
      request.onload();
    }
  }};
}
for(const mode of ['hdmi','sdk','rest']){
  test('Premiación y Ver cuadro por '+mode,()=>{
    const v=viewer(mode);v.send(publication);
    const output=()=>v.get('board').innerHTML;
    assert.match(output(),/metal-cup gold/);
    assert.match(output(),/metal-cup silver/);
    assert.match(output(),/Pareja campeona<\/small><strong>Pareja B/);
    assert.match(output(),/Pareja subcampeona<\/small><strong>Pareja A/);
    assert.match(output(),/TB 5–7/);assert.match(output(),/STB 9–11/);
    assert.equal(v.get('awardToggle').textContent,'Ver cuadro');
    v.get('awardToggle').onclick();
    assert.match(output(),/class="round final"/);
    assert.doesNotMatch(output(),/award-screen/);
    assert.equal(v.get('awardToggle').textContent,'Ver premiación');
    v.get('awardToggle').onclick();assert.match(output(),/gold-award/);
  });
}
test('La lectura web conserva decisión del organizador y no muestra podio antes de la final',()=>{
  const v=viewer('sdk');
  const pending=structuredClone(board);pending.rounds[0].matches[0]={...final,status:'pending',winner:null,sets:[],superTieBreak:null};
  v.send({...publication,board:pending});assert.equal(v.get('awardToggle').hidden,true);
  v.send(publication);assert.match(v.get('board').innerHTML,/gold-award/);
  v.get('awardToggle').onclick();v.send(publication);
  assert.match(v.get('board').innerHTML,/class="round final"/);
  const bracket=structuredClone(board);bracket.rounds[0].showBracket=true;
  v.send({...publication,board:bracket});assert.match(v.get('board').innerHTML,/class="round final"/);
  v.send(null);assert.equal(v.get('awardToggle').hidden,true);
});
test('El despliegue incluye todos los recursos de la pantalla compartida y cambia la caché',()=>{
  assert.match(html,/id="awardToggle" hidden>Ver cuadro/);
  assert.match(read('pantalla.css'),/\.gold-award|\.metal-cup/);
  const sw=read('sw.js');
  assert.match(sw,/cancha-padel-manager-v3-4-4-tv2/);
  for(const file of ['pantalla.html','pantalla.js','pantalla.css','conexion-tv.js','conexion-tv-sdk.js']){
    assert.ok(read(file).length);assert.ok(sw.includes("'"+file+"'"),file);
  }
});

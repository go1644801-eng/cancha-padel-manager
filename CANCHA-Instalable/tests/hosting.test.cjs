const test=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {gunzipSync}=require('node:zlib');
const {deploy,filesFrom,configFrom}=require('../scripts/hosting.cjs');
const root=path.join(__dirname,'..');
const tracked=execFileSync('git',['ls-files','-z','--','app/'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
test('El paquete Hosting solo contiene archivos públicos y preserva la configuración de caché',()=>{
  const data=filesFrom(root,tracked);
  for(const [url,hash] of Object.entries(data.files)){
    const gz=data.compressed.get(hash);
    assert.equal(createHash('sha256').update(gz).digest('hex'),hash);
    assert.deepEqual(gunzipSync(gz),data.originals.get(url));
    assert.ok(!url.includes('firestore.rules'));
  }
  assert.throws(()=>filesFrom(root,['app/../firebase.json']));
  assert.deepEqual(configFrom(require('../firebase.json')),{headers:[{glob:'**',headers:{'Cache-Control':'no-cache'}}]});
});
test('Secuencia Hosting autorizada: lectura, preparación, carga, finalización y publicación',async()=>{
  const version='sites/cancha-club-bb371/versions/abc123';
  const data=filesFrom(root,tracked),first=Object.values(data.files)[0];
  const calls=[];
  const response=x=>({ok:true,text:async()=>JSON.stringify(x)});
  const fetcher=async(url,req)=>{
    calls.push([url,req.method]);assert.equal(req.headers.Authorization,'Bearer fake');
    assert.equal(req.redirect,'error');
    if(url.includes('releases?pageSize'))return response({});
    if(url.endsWith('/versions'))return response({name:version});
    if(url.endsWith(':populateFiles'))return response({uploadRequiredHashes:[first],uploadUrl:'https://upload-firebasehosting.googleapis.com/upload/'+version+'/files'});
    if(url.endsWith('/files/'+first)){assert.deepEqual(req.body,data.compressed.get(first));return response({})}
    if(req.method==='PATCH')return response({status:'FINALIZED'});
    if(url.includes('/releases?versionName='))return response({name:'release',version:{name:version}});
    throw Error('Llamada inesperada');
  };
  assert.equal((await deploy({token:'fake',...data,config:{},fetcher,log(){}})).name,'release');
  assert.deepEqual(calls.map(v=>v[1]),['GET','POST','POST','POST','PATCH','POST']);
});
test('Si la autorización falla, no se crea ningún recurso',async()=>{
  let calls=0;await assert.rejects(deploy({token:'fake',config:{},files:{},compressed:new Map(),log(){},fetcher:async()=>{calls++;return {ok:false,status:403,text:async()=>'denied'}}}),/403/);
  assert.equal(calls,1);
});

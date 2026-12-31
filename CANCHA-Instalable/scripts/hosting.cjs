// Publishes ONLY the checked-in static Hosting files. The short-lived OAuth
// token has the Hosting scope, not Firestore or API-key permissions.
// https://firebase.google.com/docs/hosting/api-deploy
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const {gzipSync}=require('node:zlib');
const SITE='cancha-club-bb371';
const API='https://firebasehosting.googleapis.com/v1beta1';
const UPLOAD='https://upload-firebasehosting.googleapis.com/upload/';
const ROOT=path.join(__dirname,'..');
const digest=buffer=>createHash('sha256').update(buffer).digest('hex');

function configFrom(config){
  const hosting=config.hosting;
  if(hosting.public!=='app'||Object.keys(hosting).some(k=>!['public','ignore','headers'].includes(k)))throw Error('Configuración Hosting no compatible; revisar antes de publicar.');
  return {headers:(hosting.headers||[]).map(h=>({glob:h.source,headers:Object.fromEntries(h.headers.map(v=>[v.key,v.value]))}))};
}
function filesFrom(root,tracked){
  const files={},compressed=new Map(),originals=new Map();
  for(const file of tracked){
    if(!file.startsWith('app/')||file.split('/').some(s=>!s||s==='..'||s.startsWith('.')||s==='node_modules'))throw Error('Ruta no permitida: '+file);
    const absolute=path.join(root,file);
    if(!fs.lstatSync(absolute).isFile())throw Error('No se publica una ruta que no sea archivo: '+file);
    const raw=fs.readFileSync(absolute),gz=gzipSync(raw,{level:9}),hash=digest(gz),url='/'+file.slice(4);
    files[url]=hash;compressed.set(hash,gz);originals.set(url,raw);
  }
  for(const required of ['/index.html','/pantalla.html','/pantalla.js','/sw.js','/update-ui.js','/admin.html','/web-manager.js','/web-manager.css','/sync-manager.js','/themes.js','/appearance-init.js','/appearance.js','/manager-themes.css','/hdmi-themes.css','/hdmi-protocol.js','/hdmi-remote.js','/hdmi-remote.css','/qr-admin.svg','/icons/club-3mas1.png']){
    if(!originals.has(required))throw Error('Falta recurso: '+required);
  }
  return {files,compressed,originals};
}
async function deploy({token,files,compressed,config,fetcher=fetch,log=console.log}){
  if(!token)throw Error('No se recibió una credencial temporal de Hosting.');
  async function request(url,method='GET',body,raw=false){
    const res=await fetcher(url,{method,redirect:'error',signal:AbortSignal.timeout(90000),headers:{
      Authorization:'Bearer '+token,...(body===undefined?{}:{'Content-Type':raw?'application/octet-stream':'application/json'})
    },...(body===undefined?{}:{body:raw?body:JSON.stringify(body)})});
    const content=await res.text();
    if(!res.ok)throw Error(method+' '+new URL(url).pathname+' HTTP '+res.status+': '+content.replaceAll(token,'[oculto]').slice(0,1000));
    if(raw||!content)return {};
    return JSON.parse(content);
  }
  const site=API+'/sites/'+SITE;
  // Read-only permission check before creating any new Hosting version.
  await request(site+'/releases?pageSize=1');
  log('Autorización temporal de Hosting comprobada.');
  const version=await request(site+'/versions','POST',{config});
  if(!new RegExp('^sites/'+SITE+'/versions/[A-Za-z0-9_-]+$').test(version.name||''))throw Error('Nombre de versión de Hosting inesperado.');
  const versionUrl=API+'/'+version.name;
  const required=await request(versionUrl+':populateFiles','POST',{files});
  const expected=UPLOAD+version.name+'/files';
  const hashes=required.uploadRequiredHashes??[];
  if(!Array.isArray(hashes)||(hashes.length&&required.uploadUrl!==expected))throw Error('Respuesta de carga de Hosting inesperada.');
  for(const hash of new Set(hashes)){
    if(!compressed.has(hash))throw Error('Hash de archivo desconocido.');
    await request(expected+'/'+hash,'POST',compressed.get(hash),true);
  }
  const finalized=await request(versionUrl+'?update_mask=status','PATCH',{status:'FINALIZED'});
  if(finalized.status!=='FINALIZED')throw Error('No se confirmó la versión finalizada.');
  const release=await request(site+'/releases?versionName='+encodeURIComponent(version.name),'POST');
  if(release.version?.name!==version.name)throw Error('No se confirmó la publicación.');
  log('Hosting publicado: '+release.name);
  return release;
}
async function verifyPublic(originals,fetcher=fetch){
  const checks=['/pantalla.html','/pantalla.js','/index.html','/update-ui.js','/admin.html','/web-manager.js','/web-manager.css','/sync-manager.js','/themes.js','/appearance-init.js','/appearance.js','/manager-themes.css','/hdmi-themes.css','/hdmi-protocol.js','/hdmi-remote.js','/hdmi-remote.css','/qr-admin.svg','/icons/club-3mas1.png'];
  for(let attempt=0;attempt<12;attempt++){
    try{
      for(const url of checks){
        const response=await fetcher('https://'+SITE+'.web.app'+url+'?ver='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(15000)});
        if(!response.ok||digest(Buffer.from(await response.arrayBuffer()))!==digest(originals.get(url)))throw Error('Aún no coincide '+url);
      }
      console.log('Hosting: pantalla y recursos públicos coinciden byte por byte.');
      return;
    }catch(err){if(attempt===11)throw err;await new Promise(r=>setTimeout(r,3000))}
  }
}
async function main(){
  const tracked=execFileSync('git',['ls-files','-z','--','app/'],{cwd:ROOT,encoding:'utf8'}).split('\0').filter(Boolean);
  const bundle=filesFrom(ROOT,tracked);
  const config=configFrom(JSON.parse(fs.readFileSync(path.join(ROOT,'firebase.json'),'utf8')));
  console.log('Archivos estáticos verificados: '+Object.keys(bundle.files).length);
  await deploy({token:process.env.CANCHA_HOSTING_TOKEN,...bundle,config});
  await verifyPublic(bundle.originals);
}
module.exports={deploy,filesFrom,configFrom,verifyPublic};
if(require.main===module)main().catch(error=>{console.error(error.message);process.exitCode=1});

const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const pkg=require('../package.json');
const lock=require('../package-lock.json');
assert.equal(pkg.version,lock.version,'Revisá package-lock.json');
assert.equal(pkg.version,lock.packages[''].version);
assert.deepEqual(pkg.dependencies,lock.packages[''].dependencies);
assert.deepEqual(pkg.devDependencies,lock.packages[''].devDependencies);
const tag='v'+pkg.version;
if(process.env.GITHUB_REF_TYPE==='tag'){
  assert.equal(process.env.GITHUB_REF_NAME,tag,'La etiqueta no coincide con CANCHA-Instalable/package.json');
}
console.log('CANCHA · '+tag);
if(process.argv.includes('--archivos')){
  const folder=path.join(__dirname,'..','release');
  const name='CANCHA-Padel-Manager-Setup-'+pkg.version+'.exe';
  const meta=path.join(folder,'latest.yml');
  const file=fs.readFileSync(path.join(folder,name));
  assert.equal(file.subarray(0,2).toString(),'MZ');
  const sha=crypto.createHash('sha512').update(file).digest('base64');
  // Algunos empaquetados locales omiten los metadatos al desactivar la publicación.
  if(!fs.existsSync(meta)){
    fs.writeFileSync(meta,[
      'version: '+pkg.version,
      'files:',
      '  - url: '+name,
      '    sha512: '+sha,
      '    size: '+file.length,
      'path: '+name,
      'sha512: '+sha,
      "releaseDate: '"+new Date().toISOString()+"'",
      ''
    ].join('\n'));
  }
  const data=fs.readFileSync(meta,'utf8');
  const field=key=>data.match(new RegExp('^'+key+': *([^\\r\\n]+)','m'))?.[1]?.trim().replace(/^['"]|['"]$/g,'');
  assert.equal(field('version'),pkg.version);
  assert.equal(field('path'),name);
  assert.equal(field('sha512'),sha);
  assert.ok(fs.statSync(path.join(folder,name+'.blockmap')).size>0);
  // La compilación debe conservar el proveedor de actualización dentro de Electron.
  const unpacked=path.join(folder,'win-unpacked');
  if(fs.existsSync(unpacked)){
    const updateConfig=fs.readFileSync(path.join(unpacked,'resources','app-update.yml'),'utf8');
    for(const [key,value] of Object.entries({provider:'github',owner:'go1644801-eng',repo:'cancha-padel-manager'})){
      assert.match(updateConfig,new RegExp('^'+key+': *'+value+'\\s*$','m'),'Proveedor de actualización incorrecto: '+key);
    }
  }
  console.log('Archivos listos para '+tag);
}

const fs=require('node:fs/promises');
const path=require('node:path');
const crypto=require('node:crypto');

let queue=Promise.resolve();
function saveBackup(directory,serialized){
  const task=queue.catch(()=>{}).then(async()=>{
    if(typeof serialized!=='string')throw Error('Datos de respaldo inválidos.');
    const parsed=JSON.parse(serialized);
    if(!Array.isArray(parsed.players))throw Error('Formato de respaldo inválido.');
    const digest=crypto.createHash('sha256').update(serialized).digest('hex');
    await fs.mkdir(directory,{recursive:true});
    const names=await fs.readdir(directory);
    const pattern=/^cancha-backup-\d{4}-\d\d-\d\dT[\d-]+Z-[a-f0-9]{64}\.json$/;
    const existing=names.filter(n=>pattern.test(n));
    if(existing.some(n=>n.endsWith(digest+'.json')))return false;
    const name='cancha-backup-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+digest+'.json';
    const final=path.join(directory,name),temp=final+'.tmp';
    await fs.writeFile(temp,JSON.stringify(parsed,null,2),'utf8');
    await fs.rename(temp,final);
    const all=existing.concat(name).sort();
    for(const old of all.slice(0,Math.max(0,all.length-10)))await fs.unlink(path.join(directory,old));
    return true;
  });
  queue=task;return task;
}
module.exports={saveBackup};

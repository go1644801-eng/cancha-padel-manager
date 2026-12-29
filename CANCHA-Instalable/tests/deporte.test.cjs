const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
require('../app/deporte.js');
require('../app/grilla.js');
const {saveBackup}=require('../desktop/backups.cjs');
const D=CanchaRules;
let serial=0;
const uid=()=>String(++serial);
const row=(a,b,ta='',tb='')=>({a:String(a),b:String(b),tb:{a:String(ta),b:String(tb)}});
function tournament(n,settings={}){
  let i=0;
  const zones=D.plan(n).map((size,z)=>({id:'zone'+z,name:'Zona '+z,teams:Array.from({length:size},()=>{const id='pair'+(++i);return {id,name:id,players:[id+' A',id+' B'],playerIds:[id+'a',id+'b']}}),matches:[],generatedRounds:[],decisions:{},rests:{}}));
  return {name:'Prueba',organizer:'Guille',zones,teams:zones.flatMap(z=>z.teams),settings:{competition:{...D.defaults,...settings}},bracket:null};
}
function round(t,z,n,random){const d=D.suggestRound(t,z,n,random);D.setRound(t,z,n,d.pairs,d.rests,uid);return d;}
function win(m,side='a'){Object.assign(m,{status:'completed',winner:m[side==='a'?'teamA':'teamB'],sets:[side==='a'?{a:6,b:2}:{a:2,b:6}]});}
test('Resultados abiertos, TB aparte y desempate definitorio',()=>{
  for(const [a,b] of [[6,0],[6,4],[8,6],[13,11],[120,118]])assert.equal(D.parseResult([row(a,b)],1).side,'a');
  for(const r of [row(5,3),row(6,5),row(7,6),row(-1,6),row(6.5,4),row(6,''),row(6,6),row(6,6,6,4),row(6,6,7,6),row(6,3,7,4)])assert.throws(()=>D.parseResult([r],1));
  assert.deepEqual(D.parseResult([row(6,6,11,13)],1),{sets:[{a:6,b:6,tieBreak:{a:11,b:13}}],superTieBreak:null,side:'b'});
  assert.equal(D.parseResult([row(6,6,10,8),row(4,6)],2,{a:12,b:10}).side,'a');
  assert.throws(()=>D.parseResult([row(6,4),row(4,6)],2,{a:9,b:7}));
  assert.throws(()=>D.parseResult([row(6,4),row(6,4)],2,{a:10,b:8}));
});
test('Cruces por rendimiento, sin repetir, 2–0 / 0–2, y partido opcional sin cambiar clasificación',()=>{
  const t=tournament(8,{optionalWin:true,optionalLoss:true}),z=t.zones[0];
  round(t,z,1);z.matches.forEach(m=>win(m));
  const d=round(t,z,2);
  for(const [a,b] of d.pairs)assert.equal(D.stats(a,z).wins,D.stats(b,z).wins);
  z.matches.filter(m=>m.round===2).forEach(m=>win(m));
  const winners=z.teams.filter(x=>D.status(t,z,x.id)==='qualified'),losers=z.teams.filter(x=>D.status(t,z,x.id)==='eliminated');
  assert.equal(winners.length,2);assert.equal(losers.length,2);
  const third=round(t,z,3);assert.equal(third.pairs.length,4);
  z.matches.filter(m=>m.round===3).forEach(m=>win(m,'b'));
  winners.forEach(x=>{assert.equal(D.status(t,z,x.id),'qualified');assert.equal(D.stats(x.id,z).played,3)});
  losers.forEach(x=>{assert.equal(D.status(t,z,x.id),'eliminated');assert.equal(D.stats(x.id,z).played,3)});
  assert.equal(D.complete(t,z),true);assert.equal(D.qualified(t).length,4);
  const seen=new Set();for(const m of z.matches){const k=[m.teamA,m.teamB].sort().join('|');assert.ok(!seen.has(k));seen.add(k)}
});
test('Tercer partido opcional por pareja y validación manual',()=>{
  const t=tournament(8),z=t.zones[0];round(t,z,1);z.matches.forEach(m=>win(m));round(t,z,2);z.matches.filter(m=>m.round===2).forEach(m=>win(m));
  const q=z.teams.filter(x=>D.status(t,z,x.id)==='qualified'),l=z.teams.filter(x=>D.status(t,z,x.id)==='eliminated');
  z.decisions[q[0].id]={third:true};z.decisions[l[0].id]={third:true};
  const participants=D.eligible(t,z,3);assert.equal(participants.length,6);assert.ok(participants.includes(q[0].id));assert.ok(!participants.includes(q[1].id));
  assert.throws(()=>D.setRound(t,z,3,[[participants[0],participants[0]]],[],uid));
  assert.throws(()=>D.setRound(t,z,1,[],[],uid));round(t,z,3);
  z.matches.filter(m=>m.round===3).forEach(m=>win(m));
  z.decisions[l[0].id].qualification='qualified';assert.equal(D.status(t,z,l[0].id),'qualified');
});
for(const n of [4,6,8,9,11,12,16,24,32,64]){
  test('Torneo de '+n+' parejas, descansos y clasificación',()=>{
    for(let k=0;k<10;k++){
      const t=tournament(n);assert.equal(t.teams.length,n);
      for(const z of t.zones){
        assert.ok(z.teams.length>=4&&z.teams.length<=8);
        for(let r=1;r<=3;r++){
          const eligible=D.eligible(t,z,r);const d=round(t,z,r);
          const actual=d.pairs.flat().concat(d.rests);assert.deepEqual(actual.sort(),eligible.sort());assert.equal(new Set(actual).size,actual.length);
          z.matches.filter(m=>m.round===r).forEach(m=>win(m,Math.random()<.5?'a':'b'));
          for(const id of d.rests)assert.ok(!z.matches.some(m=>m.round===r&&[m.teamA,m.teamB].includes(id)));
        }
        for(const tm of z.teams){const s=D.stats(tm.id,z);assert.equal(s.points,s.wins*3);assert.ok(s.played<=3);if(s.wins>=2)assert.equal(D.status(t,z,tm.id),'qualified');if(s.losses>=2)assert.equal(D.status(t,z,tm.id),'eliminated');if(D.status(t,z,tm.id)==='pending')z.decisions[tm.id]={qualification:'eliminated'}}
        assert.ok(D.complete(t,z));
      }
      const q=D.qualified(t);
      if(q.length>=2){let size=2;while(size<q.length)size*=2;const p=D.bracketPairs(t,q,size);assert.equal(p.length,size/2);assert.deepEqual(p.flat().filter(Boolean).sort(),q.map(x=>x.team.id).sort());assert.ok(p.every(x=>x.some(Boolean)))}
      const publicData=canchaBoard(t);assert.equal(publicData.zones[0].organizer,'Guille');
      assert.doesNotMatch(JSON.stringify(publicData),/playerIds|decisions|competition/);
    }
  });
}
test('Los puntos de tie-break no se suman como games',()=>{
  const t=tournament(4),z=t.zones[0];round(t,z,1);
  const m=z.matches[0];Object.assign(m,{status:'completed',winner:m.teamB,sets:[{a:6,b:6,tieBreak:{a:11,b:13}}]});
  const s=D.stats(m.teamB,z);assert.equal(s.gamesFor,6);assert.equal(s.gameDiff,0);assert.equal(s.setDiff,1);assert.equal(s.points,3);
  assert.deepEqual(canchaBoard(t).zones[0].matches[0].sets[0].tieBreak,{a:11,b:13});
});
test('Respaldos silenciosos, deduplicación y retención',async()=>{
  const folder=await fs.mkdtemp(path.join(os.tmpdir(),'cancha-test-'));
  try{
    await fs.writeFile(path.join(folder,'manual.json'),'{}');
    const s=D.canonical({players:[{id:'a'}],history:[],tournament:null});
    assert.equal(await saveBackup(folder,s),true);assert.equal(await saveBackup(folder,s),false);
    for(let i=0;i<11;i++)await saveBackup(folder,D.canonical({players:[{id:String(i)}]}));
    const files=await fs.readdir(folder);assert.equal(files.length,11);assert.ok(files.includes('manual.json'));assert.ok(files.every(f=>f.endsWith('.json')));
    const sample=JSON.parse(await fs.readFile(path.join(folder,files.find(f=>f.startsWith('cancha-backup-'))),'utf8'));assert.ok(Array.isArray(sample.players));
  }finally{await fs.rm(folder,{recursive:true,force:true})}
});
test('La clasificación manual solo publica decisiones confirmadas',()=>{
  const t=tournament(4,{qualification:'manual'}),z=t.zones[0];round(t,z,1);z.matches.forEach(m=>win(m));
  round(t,z,2);z.matches.filter(m=>m.round===2).forEach(m=>win(m));
  const q=z.teams.find(x=>D.status(t,z,x.id)==='qualified');assert.ok(q);
  assert.equal(D.qualified(t).length,0);assert.equal(D.confirmedStatus(t,z,q.id),'pending');
  z.decisions[q.id]={qualification:'qualified'};assert.equal(D.qualified(t).length,1);
  assert.equal(D.confirmedStatus(t,z,q.id),'qualified');
});

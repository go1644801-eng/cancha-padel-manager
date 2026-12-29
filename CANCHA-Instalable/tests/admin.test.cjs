const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const src=name=>fs.readFileSync(path.join(__dirname,'../app',name),'utf8');
function admin(){
  const els=new Map();
  const node=()=>({value:'',innerHTML:'',textContent:'',open:false,style:{},dataset:{},classList:{toggle(){},add(){},remove(){}},addEventListener(){},querySelectorAll(){return []},querySelector(){return null},setAttribute(){},removeAttribute(){},showModal(){this.open=true},close(){this.open=false},scrollIntoView(){}});
  const $=id=>{if(!els.has(id))els.set(id,node());return els.get(id)};
  const scores=new Map(),data=new Map();
  const document={body:node(),getElementById:$,querySelectorAll:()=>[],querySelector(s){return scores.has(s)?{value:scores.get(s)}:null}};
  const sandbox={document,localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},navigator:{},location:{},console,setTimeout:()=>1,clearTimeout(){},addEventListener(){},confirm:()=>true};
  sandbox.window=sandbox;vm.createContext(sandbox);
  for(const body of ['deporte.js','torneo-ui.js'])vm.runInContext(src(body),sandbox);
  for(const match of src('index.html').matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(match[1],sandbox);
  vm.runInContext(src('grilla.js'),sandbox);
  const run=code=>vm.runInContext(code,sandbox);
  const fill=(id,a,b,ta='',tb='')=>{
    for(const [key,side,value] of [['0','a',a],['0','b',b],['tie0','a',ta],['tie0','b',tb]])scores.set('[data-score-match="'+id+'"][data-score-set="'+key+'"][data-score-side="'+side+'"]',String(value));
    run('saveScoreFromInputs('+JSON.stringify(id)+')');
  };
  return {run,$,fill,data};
}
test('El administrador real inicia, crea torneo, renderiza tarjetas y avanza hasta la final',()=>{
  const {run,$,fill}=admin();
  run(`state.players=Array.from({length:16},(_,i)=>({id:'p'+i,name:'Jugador '+i,gender:i%2?'F':'M',category:'8va',active:true}));render();
    createTournament('Copa',1,'8va','Mixto',Array.from({length:8},(_,i)=>({playerIds:['p'+i*2,'p'+(i*2+1)]})),{},'strict','Guille',{...D.defaults});render()`);
  assert.match($('zonesContent').innerHTML,/Primera ronda/);
  assert.match($('zonesContent').innerHTML,/TB 1/);
  assert.match($('welcomeBanner').innerHTML,/Organiza Guille/);
  const first=run('allZoneMatches()[0].id');
  fill(first,6,6);assert.equal(run('allZoneMatches()[0].status'),'pending');
  fill(first,6,6,11,13);assert.equal(run('allZoneMatches()[0].status'),'completed');
  for(let i=0;i<40&&!run('!!state.tournament.bracket');i++){
    const id=run('allZoneMatches().find(m=>m.status==="pending")?.id');assert.ok(id);fill(id,13,11);
  }
  assert.ok(run('!!state.tournament.bracket'));
  for(let i=0;i<30;i++){
    const id=run('state.tournament.bracket.rounds.flatMap(r=>r.matches).find(m=>m.status==="pending")?.id');if(!id)break;fill(id,6,2);
  }
  assert.equal(run('state.tournament.bracket.rounds.at(-1).matches[0].status'),'completed');
  assert.match($('playoffsContent').innerHTML,/Campeones/);
  assert.equal(run('canchaBoard(state.tournament).zones[0].organizer'),'Guille');
  assert.equal(run('state.players.reduce((n,p)=>n+getPlayerStats(p.id).titles,0)'),2);
});
test('El respaldo no se solicita por diferencias de orden de campos',()=>{
  const {run}=admin();
  assert.equal(run('stateHasLocalOnlyRecords({players:[{id:"x",name:"A"}],history:[],tournament:null},{players:[{name:"A",id:"x"}],history:[],tournament:null})'),false);
  assert.equal(run('stateHasLocalOnlyRecords({players:[{id:"x",name:"B"}],history:[],tournament:null},{players:[{name:"A",id:"x"}],history:[],tournament:null})'),true);
});

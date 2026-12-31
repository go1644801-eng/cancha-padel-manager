// Controles de organización. Las rondas antiguas conservan sus cruces.
const D=CanchaRules;
const byId=id=>document.getElementById(id);
const opt=(value,label,current)=>'<option value="'+esc(value)+'" '+(String(value)===String(current)?'selected':'')+'>'+esc(label)+'</option>';
const modeOptions=[['auto','Automático'],['assist','Semiautomático'],['manual','Manual']];
const configFields=[
  ['zoneDraw','Distribución de zonas',[['auto','Automática'],['manual','Manual']]],
  ['matchDraw','Sorteo de partidos',modeOptions],
  ['pairing','Criterio de los cruces',[['performance','Según victorias y derrotas'],['random','Aleatorio']]],
  ['qualification','Clasificación',[['auto','Por resultados'],['manual','Selección manual']]],
  ['bracketMode','Inicio de eliminatorias',[['auto','Según cantidad de clasificados'],['manual','Elegir instancia']]],
  ['bracketDraw','Cruces de eliminatorias',[['rank','Según posiciones'],['random','Aleatorios'],['manual','Manual']]]
];
const checkFields=[['avoidRepeat','Evitar cruces repetidos'],['earlyWin','Clasificar al ganar dos partidos'],['earlyLoss','Eliminar al perder dos partidos'],['optionalWin','Los clasificados juegan el tercero'],['optionalLoss','Los eliminados juegan el tercero'],['avoidZone','Evitar cruces de la misma zona']];
function configMarkup(c,editing=false){
  return '<div class="competition-grid">'+configFields.map(([k,l,opts])=>'<label>'+l+'<select class="input" data-competition="'+k+'">'+opts.map(v=>opt(v[0],v[1],c[k])).join('')+'</select></label>').join('')+
    '<label>Instancia elegida<select class="input" data-competition="bracketSize">'+[[0,'Automática'],[64,'Treintaidosavos'],[32,'Dieciseisavos'],[16,'Octavos'],[8,'Cuartos'],[4,'Semifinales'],[2,'Final']].map(v=>opt(v[0],v[1],c.bracketSize)).join('')+'</select></label></div><div class="competition-checks">'+checkFields.map(([k,l])=>'<label><input type="checkbox" data-competition="'+k+'" '+(c[k]?'checked':'')+'> '+l+'</label>').join('')+'</div><p class="subtle">Podés revisar y modificar los sorteos y las decisiones individuales durante el torneo. Los descansos no suman puntos.</p>';
}
function readConfig(container){
  const c={...D.defaults};
  container.querySelectorAll('[data-competition]').forEach(el=>{const k=el.dataset.competition;c[k]=el.type==='checkbox'?el.checked:k==='bracketSize'?Number(el.value):el.value});return c;
}
function fillNewConfig(preset='auto'){
  const c={...D.defaults};
  if(preset==='manual'){c.zoneDraw='manual';c.matchDraw='manual';c.qualification='manual';c.bracketMode='manual';c.bracketDraw='manual';}
  byId('competitionFields').innerHTML=configMarkup(c);
  byId('competitionPreset').value=preset;
}
function setupCompetitionForm(){
  fillNewConfig();
  byId('competitionPreset').onchange=e=>{if(e.target.value!=='custom')fillNewConfig(e.target.value)};
  byId('competitionFields').addEventListener('change',()=>byId('competitionPreset').value='custom');
}
function newZone(id,name,teams){return {id,name,teams,matches:[],generatedRounds:[],rests:{},decisions:{}}}
function makeModernZones(teams,count){
  const sizes=count?Array.from({length:count},(_,i)=>Math.floor(teams.length/count)+(i<teams.length%count?1:0)):D.plan(teams.length),random=shuffle(teams);let pos=0;
  return sizes.map((size,i)=>{
    const id='zone-'+(i+1),group=random.slice(pos,pos+size);pos+=size;
    group.forEach(t=>t.zoneId=id);
    return newZone(id,'Zona '+(i<26?String.fromCharCode(65+i):i+1),group);
  });
}
function maybeAdvance(t=state.tournament){
  if(!D.modern(t)||t.settings.zonesPending||t.bracket)return;
  const c=D.config(t);
  for(const z of t.zones){
    // Una ronda con descanso de todos los participantes elegibles queda igualmente registrada.
    if(c.matchDraw==='auto')for(let guard=0;guard<3;guard++){
      const n=D.nextRound(t,z);if(!n)break;
      const draw=D.suggestRound(t,z,n);D.setRound(t,z,n,draw.pairs,draw.rests,uid);
    }
  }
  if(zonesComplete()&&c.qualification==='auto'&&c.bracketMode==='auto'&&c.bracketDraw!=='manual'&&qualifiedTeams().length>=2)createBracket(false);
}
function recordDecision(z,id,key,v){
  if(!z.teams.some(x=>x.id===id))throw Error('Pareja no encontrada.');
  const t=state.tournament;
  if(t.bracket&&bracketHasPlayedMatch())throw Error('Ya hay eliminatorias disputadas. Corregí primero el cuadro si necesitás cambiar clasificados.');
  if(key==='third'&&z.matches.some(m=>m.round===3&&m.status==='completed'))throw Error('Ya hay resultados de la tercera ronda. La participación está cerrada.');
  const before=JSON.stringify(z.decisions||{});
  z.decisions=z.decisions||{};z.decisions[id]={...z.decisions[id]};
  if(v==='auto')delete z.decisions[id][key];else z.decisions[id][key]=key==='third'?v==='yes':v;
  if(key==='third'||key==='qualification'){
    if(z.generatedRounds.includes(3)&&!z.matches.some(m=>m.round===3&&m.status==='completed')){
      const expected=D.eligible(t,z,3).sort(),actual=z.matches.filter(m=>m.round===3).flatMap(m=>[m.teamA,m.teamB]).concat(z.rests?.[3]||[]).sort();
      if(JSON.stringify(expected)!==JSON.stringify(actual)){z.matches=z.matches.filter(m=>m.round!==3);z.generatedRounds=z.generatedRounds.filter(n=>n!==3);delete z.rests[3];}
    }
  }
  if(JSON.stringify(z.decisions)!==before)t.bracket=null;
  maybeAdvance(t);save();render();
}
const statusLabel={qualified:'Clasificada',eliminated:'Eliminada',pending:'En definición'};
function renderModernZones(t){
  const c=D.config(t),out=byId('zonesContent'),q=qualifiedTeams().length;
  const lock=!!t.bracket&&bracketHasPlayedMatch();
  out.innerHTML='<div class="zone-summary"><div><strong>'+q+' parejas clasificadas</strong><span>'+esc(bracketStartLabel(q))+' · '+(c.matchDraw==='auto'?'Sorteo automático':c.matchDraw==='assist'?'Sorteo con confirmación':'Sorteo manual')+'</span></div><div class="zone-actions">'+(!allZoneMatches().some(m=>m.status==='completed')&&!t.bracket?'<button class="btn btn-light" data-organize="zones">Editar zonas</button>':'')+'<button class="btn btn-light" data-organize="settings">Configuración</button>'+(!t.bracket&&zonesComplete()&&q>=2?'<button class="btn btn-primary" data-organize="bracket">Generar eliminatorias</button>':'')+'</div></div>'+
    (t.settings.zonesPending?'<div class="notice"><strong>Confirmá la distribución de zonas para comenzar.</strong> <button class="btn btn-primary" data-organize="zones">Configurar zonas</button></div>':'')+
    t.zones.map(z=>{
      const rows=D.standings(z),next=D.nextRound(t,z);
      const done=z.matches.filter(m=>m.status==='completed').length;
      const complete=D.complete(t,z);
      return '<section class="zone-card zone-wide"><div class="zone-head"><div><div class="zone-name">'+esc(z.name)+'</div><div class="zone-count">'+z.teams.length+' parejas · '+done+'/'+z.matches.length+' partidos jugados</div></div><span class="pill">'+(complete?'COMPLETA':'EN JUEGO')+'</span></div><div class="manager-zone-nav web-only"><button type="button" class="btn btn-light" data-manager-jump="positions">Posiciones ↑</button><button type="button" class="btn btn-primary" data-manager-jump="fixtures">Ir a partidos ↓</button></div><div class="zone-layout"><div class="zone-positions"><h3>Posiciones</h3><div class="table-wrap"><table class="standings"><thead><tr><th>Pareja / estado</th><th>Pts</th><th>PJ</th><th>PG</th><th>PP</th><th>Dif. S</th><th>Dif. G</th></tr></thead><tbody>'+
        rows.map((r,i)=>{
          const st=D.status(t,z,r.team.id),d=z.decisions?.[r.team.id]||{},id=esc(r.team.id),zone=esc(z.id);
          const third=r.stats.played>=2||D.roundDone(z,2);
          return '<tr><td class="team-cell"><div><span class="rank">'+(i+1)+'</span>'+esc(playerName(r.team.name))+'</div><div class="status-tag '+st+'">'+(c.qualification==='manual'&&!d.qualification&&st!=='pending'?'Sugerida: '+statusLabel[st].toLowerCase():statusLabel[st])+'</div>'+
          (!lock?'<label class="mini-control">Clasificación <select aria-label="Clasificación de '+esc(playerName(r.team.name))+'" data-decision="qualification" data-zone="'+zone+'" data-team="'+id+'">'+opt('auto',c.qualification==='manual'?'Sin confirmar':'Por resultados',d.qualification||'auto')+opt('qualified','Clasificada',d.qualification)+opt('eliminated','Eliminada',d.qualification)+'</select></label>':'')+
          (third&&st!=='pending'&&!lock?'<label class="mini-control">Tercer partido <select data-decision="third" data-zone="'+zone+'" data-team="'+id+'" '+(z.matches.some(m=>m.round===3&&m.status==='completed')?'disabled':'')+'>'+opt('auto','Según configuración',d.third===undefined?'auto':'')+opt('yes','Juega',d.third===true?'yes':'')+opt('no','Descansa',d.third===false?'no':'')+'</select></label>':'')+
          '</td><td><strong>'+r.stats.points+'</strong></td><td>'+r.stats.played+'</td><td>'+r.stats.wins+'</td><td>'+r.stats.losses+'</td><td>'+r.stats.setDiff+'</td><td>'+r.stats.gameDiff+'</td></tr>'
        }).join('')+'</tbody></table></div></div><div class="zone-fixtures"><h3>Partidos de la zona</h3><button type="button" class="btn btn-light web-only manager-back-positions" data-manager-jump="positions">Volver a posiciones ↑</button>'+
        [1,2,3].map(n=>{
          const generated=z.generatedRounds.includes(n),matches=z.matches.filter(m=>m.round===n),canEdit=!t.settings.zonesPending&&!t.bracket&&!z.matches.some(m=>m.round>=n&&m.status==='completed')&&(n===1||D.roundDone(z,n-1));
          return '<div class="fixture-round"><div class="round-heading-bar"><h4>'+['','Primera ronda','Segunda ronda','Tercera ronda'][n]+'</h4>'+(canEdit?'<button class="btn btn-light btn-small" data-organize="round" data-zone="'+esc(z.id)+'" data-round="'+n+'">'+(generated?'Editar cruces':c.matchDraw==='manual'?'Definir cruces':'Revisar sorteo')+'</button>':'')+'</div>'+
          (generated?'<div class="fixture-grid">'+matches.map((m,i)=>matchRow(m,i+1)).join('')+'</div>'+((z.rests?.[n]||[]).length?'<p class="rest-note">Descansa: '+z.rests[n].map(id=>esc(teamName(id))).join(', ')+' · Sin puntos</p>':'')+(!matches.length?'<p class="rest-note">Sin partidos en esta ronda.</p>':''):'<p class="rest-note">'+(next===n?'Ronda lista para organizar.':'Esperando resultados.')+'</p>')+'</div>';
        }).join('')+
        (D.roundDone(z,3)&&!complete?'<p class="notice">Hay parejas con clasificación pendiente. El organizador puede resolverlas en la tabla.</p>':'')+
        '</div></div></section>';
    }).join('')+(t.bracket?'<div class="notice success">El cuadro eliminatorio está generado. <button class="btn btn-light" data-view="playoffs">Ver eliminatorias</button></div>':'');
}
let editContext=null;
function editDialog(title,body,apply,extra=''){
  const dialog=byId('organizerDialog');editContext={apply,tournamentId:state.tournament.id,snapshot:D.canonical(state.tournament)};
  byId('organizerTitle').textContent=title;byId('organizerBody').innerHTML=body;byId('organizerError').textContent='';byId('organizerExtra').innerHTML=extra;
  if(!dialog.open)dialog.showModal();
}
function editZones(){
  const t=state.tournament;if(t.bracket||allZoneMatches().some(m=>m.status==='completed'))throw Error('La distribución de zonas está cerrada porque ya hay partidos disputados.');
  const max=Math.floor(t.teams.length/4), zoneName=i=>'Zona '+(i<26?String.fromCharCode(65+i):i+1);
  const countMarkup='<label>Cantidad de zonas <select class="input" id="zoneCount">'+Array.from({length:max},(_,i)=>opt(i+1,String(i+1),t.zones.length)).join('')+'</select></label>';
  const teamMarkup=(groups)=>'<div class="edit-grid">'+t.teams.map(tm=>'<label>'+esc(playerName(tm.name))+'<select class="input" data-zone-team="'+esc(tm.id)+'">'+groups.map(z=>opt(z.id,z.name,z.teams.some(x=>x.id===tm.id)?z.id:'' )).join('')+'</select></label>').join('')+'</div>';
  const initial=teamMarkup(t.zones);
  editDialog('Distribuir parejas en zonas','<p class="subtle">Elegí la cantidad de zonas y cambiá la zona de cada pareja. Cada zona necesita al menos 4 parejas. Los cruces sin resultados se volverán a generar.</p>'+countMarkup+'<div id="zoneAssignments">'+initial+'</div>',()=>{
    const count=Number(byId('zoneCount').value);
    const map=new Map([...byId('organizerBody').querySelectorAll('[data-zone-team]')].map(el=>[el.dataset.zoneTeam,el.value]));
    const groups=Array.from({length:count},(_,i)=>t.teams.filter(tm=>map.get(tm.id)==='zone-'+(i+1)));
    if(groups.some(g=>g.length<4))throw Error('Cada zona necesita al menos 4 parejas.');
    t.zones=groups.map((group,i)=>newZone('zone-'+(i+1),zoneName(i),group));t.zones.forEach(z=>z.teams.forEach(tm=>tm.zoneId=z.id));t.settings.zonesPending=false;maybeAdvance(t);
  },'<button class="btn btn-light" type="button" id="randomZones">Volver a distribuir</button>');
  const redraw=()=>{const draft=makeModernZones(D.copy(t.teams),Number(byId('zoneCount').value));byId('zoneAssignments').innerHTML=teamMarkup(draft)};
  byId('randomZones').onclick=redraw;byId('zoneCount').onchange=redraw;
}
function editRound(z,n,force=false){
  const t=state.tournament,generated=z.generatedRounds.includes(n);
  if(t.bracket||z.matches.some(m=>m.round>=n&&m.status==='completed'))throw Error('Esta ronda ya tiene resultados posteriores.');
  const draft=generated&&!force?{pairs:z.matches.filter(m=>m.round===n).map(m=>[m.teamA,m.teamB]),rests:z.rests?.[n]||[]}:D.suggestRound(t,z,n);
  const ids=D.eligible(t,z,n);
  const choices=v=>ids.map(id=>opt(id,teamName(id),v)).join('');
  const body='<p class="subtle">Podés cambiar cada cruce. Cada pareja debe figurar una sola vez. Si la cantidad es impar, el descanso no otorga puntos.</p><div class="edit-grid">'+draft.pairs.map(([a,b],i)=>'<div class="edit-pair"><strong>Partido '+(i+1)+'</strong><select class="input" data-pair="a">'+choices(a)+'</select><select class="input" data-pair="b">'+choices(b)+'</select></div>').join('')+draft.rests.map(id=>'<label>Descansa<select class="input" data-rest>'+choices(id)+'</select></label>').join('')+'</div>';
  editDialog(z.name+' · Ronda '+n,body,()=>{
    const pairs=[...byId('organizerBody').querySelectorAll('.edit-pair')].map(el=>[el.querySelector('[data-pair="a"]').value,el.querySelector('[data-pair="b"]').value]);
    const rests=[...byId('organizerBody').querySelectorAll('[data-rest]')].map(el=>el.value);
    const repeats=pairs.some(([a,b])=>z.matches.some(m=>m.round<n&&[m.teamA,m.teamB].includes(a)&&[m.teamA,m.teamB].includes(b)));
    if(repeats&&!confirm('Hay un cruce repetido. ¿Confirmás estos partidos?'))return false;
    D.setRound(t,z,n,pairs,rests,uid);maybeAdvance(t);
  },'<button type="button" id="redrawRound" class="btn btn-light">Volver a sortear</button>');
  byId('redrawRound').onclick=()=>editRound(z,n,true);
}
function editSettings(){
  const t=state.tournament;
  editDialog('Configuración del torneo',configMarkup(D.config(t),true),()=>{
    const next=readConfig(byId('organizerBody')),old=D.config(t);
    if(t.bracket&&bracketHasPlayedMatch()&&D.canonical(next)!==D.canonical(old))throw Error('Hay resultados eliminatorios. Conservá las reglas deportivas hasta terminar el torneo.');
    if(t.zones.some(z=>z.matches.some(m=>m.round===3&&m.status==='completed'))&&['optionalWin','optionalLoss','earlyWin','earlyLoss'].some(k=>next[k]!==old[k]))throw Error('No se puede cambiar la regla de terceros partidos después de disputarlos.');
    t.settings.competition=next;
    if(D.canonical(next)!==D.canonical(old)){
      t.bracket=null;
      for(const z of t.zones)if(z.generatedRounds.includes(3)&&!z.matches.some(m=>m.round===3&&m.status==='completed')){
        const expected=D.eligible(t,z,3).sort(),actual=z.matches.filter(m=>m.round===3).flatMap(m=>[m.teamA,m.teamB]).concat(z.rests[3]||[]).sort();
        if(JSON.stringify(expected)!==JSON.stringify(actual)){z.matches=z.matches.filter(m=>m.round!==3);z.generatedRounds=z.generatedRounds.filter(n=>n!==3);delete z.rests[3]}
      }
    }
    maybeAdvance(t);
  });
}
function editBracket(force=false,roundIndex=0){
  const t=state.tournament,c=D.config(t);
  if(!zonesComplete())throw Error('Completá las rondas y resolvé las clasificaciones.');
  const entries=qualifiedTeams();if(entries.length<2)throw Error('Se necesitan al menos dos parejas clasificadas.');
  let size=2;while(size<entries.length)size*=2;
  if(roundIndex===0&&c.bracketMode==='manual'&&c.bracketSize)size=c.bracketSize;
  if(roundIndex===0&&(size<entries.length||size>=entries.length*2))throw Error('Elegí una instancia que admita a los clasificados en Configuración.');
  const existing=t.bracket?.rounds?.[roundIndex];
  if(t.bracket?.rounds?.slice(roundIndex).some(r=>r.matches.some(m=>m.status==='completed')))throw Error('Esta parte del cuadro ya tiene resultados.');
  let pairs,ids,labels;
  if(roundIndex===0){
    ids=entries.map(r=>r.team.id);labels=id=>teamName(id);
    pairs=existing&&!force&&existing.matches.length===size/2?existing.matches.map(m=>[m.teamA,m.teamB]):D.bracketPairs(t,entries,size);
  }else{
    const previous=t.bracket.rounds[roundIndex-1].matches;
    if(!previous.every(m=>['completed','bye'].includes(m.status)))throw Error('Terminá la instancia anterior antes de editar los cruces.');
    ids=previous.map(m=>m.id);labels=id=>teamName(previous.find(m=>m.id===id).winner);
    pairs=existing.matches.map(m=>[m.sourceA,m.sourceB]);if(force)pairs=shuffle(ids).reduce((a,x,i)=>(i%2?a[a.length-1].push(x):a.push([x]),a),[]);
  }
  const choices=v=>(roundIndex===0?opt('','Pase libre',v||''):'')+ids.map(id=>opt(id,labels(id),v)).join('');
  editDialog('Editar '+(roundIndex?existing.name:bracketStartLabel(entries.length)),'<p class="subtle">Cada clasificado debe aparecer una sola vez. Los pases libres avanzan sin sumar victorias.</p><div class="edit-grid">'+pairs.map(([a,b],i)=>'<div class="edit-pair"><strong>Partido '+(i+1)+'</strong><select class="input" data-pair="a">'+choices(a)+'</select><select class="input" data-pair="b">'+choices(b)+'</select></div>').join('')+'</div>',()=>{
    const next=[...byId('organizerBody').querySelectorAll('.edit-pair')].map(el=>[el.querySelector('[data-pair="a"]').value||null,el.querySelector('[data-pair="b"]').value||null]);
    const actual=next.flat().filter(Boolean).sort(),expected=ids.slice().sort();
    if(JSON.stringify(actual)!==JSON.stringify(expected)||next.some(p=>!p[0]&&!p[1]))throw Error('Cada pareja debe aparecer una vez y ningún partido puede tener dos pases libres.');
    if(roundIndex===0)installBracket(next);else{existing.matches.forEach((m,i)=>{[m.sourceA,m.sourceB]=next[i]});refreshBracket()}
  },'<button type="button" id="redrawBracket" class="btn btn-light">Volver a sortear</button>');
  byId('redrawBracket').onclick=()=>editBracket(true,roundIndex);
}
function setupOrganizerUI(){
  byId('organizerCancel').onclick=()=>byId('organizerDialog').close();
  byId('organizerForm').onsubmit=e=>{e.preventDefault();try{
    if(!editContext||state.tournament?.id!==editContext.tournamentId||D.canonical(state.tournament)!==editContext.snapshot)throw Error('El torneo cambió desde otro dispositivo. Cerrá y volvé a abrir esta ventana.');
    const before=D.copy(state.tournament);
    try{if(editContext.apply()===false)return;save()}catch(err){state.tournament=before;throw err}
    byId('organizerDialog').close();render();
  }catch(err){byId('organizerError').textContent=err.message}};
  document.body.addEventListener('click',e=>{
    const btn=e.target.closest('[data-organize]');if(!btn)return;
    try{const t=state.tournament,z=t.zones.find(x=>x.id===btn.dataset.zone);switch(btn.dataset.organize){
      case 'zones':editZones();break;case 'round':editRound(z,Number(btn.dataset.round));break;case 'settings':editSettings();break;case 'bracket':editBracket(false,Number(btn.dataset.round||0));break;
      case 'awards':t.settings.showBracket=!t.settings.showBracket;save();render();break;
    }}catch(err){showToast(err.message,'error')}
  });
  document.body.addEventListener('change',e=>{const el=e.target;if(!el.dataset.decision)return;try{const z=state.tournament.zones.find(x=>x.id===el.dataset.zone);recordDecision(z,el.dataset.team,el.dataset.decision,el.value)}catch(err){render();showToast(err.message,'error')}});
}

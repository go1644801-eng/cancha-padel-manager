// La proyección pública conserva el esquema 1. Incluye solo datos visibles del torneo.
(function(root){
  'use strict';
  const clean=(s,n=70)=>String(s??'').replace(/\s+/g,' ').trim().slice(0,n);
  function player(s){const parts=clean(s,48).toLocaleUpperCase('es-AR').split(' ');return parts.length>1?parts[0][0]+'. '+parts.slice(1).join(' '):parts[0]}
  const rules=root.CanchaRules || (typeof require==='function'?(require('./deporte.js'),root.CanchaRules):null);
  function board(t){
    if(!t)return null;
    const labels=new Map(),used=new Set();
    for(const team of t.teams||[]){
      const members=team.players?.length?team.players:clean(team.name).split(' & ');
      const base=members.slice(0,2).map(player).filter(Boolean).join(' / ')||'Pareja';
      let name=base,i=1;while(used.has(name))name=base+' ('+(++i)+')';used.add(name);
      if(team.id)labels.set(team.id,name);
    }
    const score=s=>s&&[s.a,s.b].every(n=>Number.isSafeInteger(n)&&n>=0)?{a:s.a,b:s.b}:null;
    function match(m){
      const status=['completed','bye','pending'].includes(m.status)?m.status:'waiting';
      let winner=null;
      if(m.winner&&(status==='completed'||status==='bye')){if(m.winner===m.teamA)winner='a';if(m.winner===m.teamB)winner='b'}
      return {a:labels.get(m.teamA)||'',b:labels.get(m.teamB)||'',status,winner,
        sets:status==='completed'?(m.sets||[]).slice(0,2).map(s=>{const v=score(s);if(v&&score(s.tieBreak))v.tieBreak=score(s.tieBreak);return v}).filter(Boolean):[],
        superTieBreak:status==='completed'?score(m.superTieBreak):null};
    }
    const group=g=>({name:clean(g.name,40),matches:(g.matches||[]).map(match)});
    const zones=(t.zones||[]).map(z=>{
      const g=group(z);
      if(rules&&Array.isArray(z.teams))g.standings=rules.standings(z).map(r=>({name:labels.get(r.team.id)||'Pareja',points:r.stats.points,played:r.stats.played,wins:r.stats.wins,losses:r.stats.losses,setDiff:r.stats.setDiff,gameDiff:r.stats.gameDiff,status:rules.modern(t)?rules.confirmedStatus(t,z,r.team.id):'pending'}));
      return g;
    });
    const rounds=(t.bracket?.rounds||[]).map(group);
    // Metadatos en las zonas/rondas existentes para permitir lectores 3.4.3
    // y las reglas de Firestore del documento público ya instalado.
    if(t.organizer){if(zones.length)zones[0].organizer=clean(t.organizer);else if(rounds.length)rounds[0].organizer=clean(t.organizer)}
    if(rounds.length&&t.settings?.showBracket)rounds[rounds.length-1].showBracket=true;
    return {name:clean(t.name)||'Torneo de pádel',category:clean(t.category,20),modality:clean(t.modality,20),zones,rounds};
  }
  root.canchaBoard=board;
})(typeof globalThis!=='undefined'?globalThis:this);

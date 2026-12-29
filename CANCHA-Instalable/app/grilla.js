// Única conversión de la ficha privada al formato que reciben las pantallas.
(function(root){
  'use strict';
  const clean = (s,n=70) => String(s ?? '').replace(/\s+/g,' ').trim().slice(0,n);
  function player(s){
    const parts=clean(s,48).split(' ');
    return parts.length>1 ? parts[0][0]+'. '+parts.slice(1).join(' ') : parts[0];
  }
  function board(t) {
    if(!t) return null;
    const labels=new Map(), used=new Set();
    for(const team of t.teams||[]){
      const members=team.players?.length ? team.players : clean(team.name).split(' & ');
      const base=members.slice(0,2).map(player).filter(Boolean).join(' / ') || 'Pareja';
      let name=base, i=1;
      while(used.has(name)) name=base+' ('+(++i)+')';
      used.add(name);
      if(team.id) labels.set(team.id,name);
    }
    function score(s){
      return s && [s.a,s.b].every(n=>Number.isInteger(n)&&n>=0&&n<=999) ? {a:s.a,b:s.b} : null;
    }
    function match(m){
      const status=['completed','bye','pending'].includes(m.status)?m.status:'waiting';
      let winner=null;
      if(m.winner && (status==='completed'||status==='bye')){
        if(m.winner===m.teamA) winner='a';
        if(m.winner===m.teamB) winner='b';
      }
      return {a:labels.get(m.teamA)||'', b:labels.get(m.teamB)||'', status, winner,
        sets:status==='completed'?(m.sets||[]).slice(0,2).map(score).filter(Boolean):[],
        superTieBreak:status==='completed'?score(m.superTieBreak):null};
    }
    const group=g=>({name:clean(g.name,40),matches:(g.matches||[]).map(match)});
    return {name:clean(t.name)||'Torneo de pádel',category:clean(t.category,20),modality:clean(t.modality,20),
            zones:(t.zones||[]).map(group),rounds:(t.bracket?.rounds||[]).map(group)};
  }
  root.canchaBoard=board;
})(globalThis);

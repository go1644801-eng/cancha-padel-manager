// Reglas de los americanos. También se usan en la pantalla pública.
(function(root){
  'use strict';
  const defaults={zoneDraw:'auto',matchDraw:'auto',pairing:'performance',avoidRepeat:true,qualification:'auto',earlyWin:true,earlyLoss:true,optionalWin:false,optionalLoss:false,bracketMode:'auto',bracketSize:0,bracketDraw:'rank',avoidZone:true};
  const config=t=>({...defaults,...t?.settings?.competition});
  const modern=t=>!!t?.settings?.competition;
  const copy=v=>JSON.parse(JSON.stringify(v));
  function plan(n){
    if(!Number.isSafeInteger(n)||n<4)return [];
    const groups=Math.ceil(n/8),min=Math.floor(n/groups),rem=n%groups;
    return Array.from({length:groups},(_,i)=>min+(i<rem?1:0));
  }
  const number=v=>String(v).trim()!==''&&Number.isSafeInteger(Number(v))&&Number(v)>=0;
  const wonBy=(a,b,min)=>number(a)&&number(b)&&Math.max(Number(a),Number(b))>=min&&Math.abs(Number(a)-Number(b))>=2;
  function parseResult(rows,count,decider){
    let aWins=0,bWins=0;
    const sets=[];
    for(let i=0;i<count;i++){
      const r=rows[i],a=Number(r.a),b=Number(r.b),tb=r.tb||{a:'',b:''};
      if(!number(r.a)||!number(r.b))throw Error('Completá los dos números del set '+(i+1)+'.');
      let set={a,b};
      if(a===6&&b===6){
        if(!wonBy(tb.a,tb.b,7))throw Error('Set '+(i+1)+': el tie-break requiere al menos 7 puntos y una diferencia de 2.');
        set.tieBreak={a:Number(tb.a),b:Number(tb.b)};
      }else{
        if(!wonBy(a,b,6))throw Error('Set '+(i+1)+': se gana con al menos 6 games y una diferencia de 2, o con tie-break en 6–6.');
        if(tb.a!==''||tb.b!=='')throw Error('Set '+(i+1)+': el tie-break se carga cuando el set queda 6–6.');
      }
      if(setWinner(set)==='a')aWins++;else bWins++;
      sets.push(set);
    }
    let superTieBreak=null;
    if(count===2&&aWins===bWins){
      if(!wonBy(decider.a,decider.b,10))throw Error('Con un set por lado, el súper tie-break definitorio requiere 10 puntos y una diferencia de 2.');
      superTieBreak={a:Number(decider.a),b:Number(decider.b)};
      if(superTieBreak.a>superTieBreak.b)aWins++;else bWins++;
    }else if(count===2&&(decider.a!==''||decider.b!==''))throw Error('El súper tie-break definitorio solo corresponde cuando cada pareja ganó un set.');
    return {sets,superTieBreak,side:aWins>bWins?'a':'b'};
  }
  function setWinner(s){return s.a===s.b?(s.tieBreak?.a>s.tieBreak?.b?'a':'b'):(s.a>s.b?'a':'b')}
  function stats(id,z){
    const s={played:0,wins:0,losses:0,setsFor:0,setsAgainst:0,gamesFor:0,gamesAgainst:0,points:0};
    for(const m of z.matches||[]){
      if(m.status!=='completed'||!m.winner||(m.teamA!==id&&m.teamB!==id))continue;
      const side=m.teamA===id?'a':'b',other=side==='a'?'b':'a';
      s.played++;if(m.winner===id){s.wins++;s.points+=3}else s.losses++;
      for(const set of m.sets||[]){
        // El 6–6 se conserva como games. Los puntos del desempate no son games.
        s.gamesFor+=set[side];s.gamesAgainst+=set[other];
        if(setWinner(set)===side)s.setsFor++;else s.setsAgainst++;
      }
      if(m.superTieBreak){if(m.superTieBreak[side]>m.superTieBreak[other])s.setsFor++;else s.setsAgainst++;}
    }
    s.setDiff=s.setsFor-s.setsAgainst;s.gameDiff=s.gamesFor-s.gamesAgainst;return s;
  }
  function standings(z){return z.teams.map(team=>({team,stats:stats(team.id,z)})).sort((a,b)=>b.stats.points-a.stats.points||b.stats.setDiff-a.stats.setDiff||b.stats.gameDiff-a.stats.gameDiff||b.stats.wins-a.stats.wins||String(a.team.name||'').localeCompare(String(b.team.name||''),'es'))}
  function status(t,z,id){
    const manual=z.decisions?.[id]?.qualification;
    if(manual==='qualified'||manual==='eliminated')return manual;
    const s=stats(id,z),c=config(t);
    if((c.earlyWin||s.played>=3)&&s.wins>=2)return 'qualified';
    if((c.earlyLoss||s.played>=3)&&s.losses>=2)return 'eliminated';
    return 'pending';
  }
  function roundDone(z,n){return (z.generatedRounds||[]).includes(n)&&z.matches.filter(m=>m.round===n).every(m=>m.status==='completed')}
  function eligible(t,z,n){
    if(n<3)return z.teams.map(x=>x.id);
    const c=config(t);return z.teams.filter(x=>{
      const st=status(t,z,x.id);
      if(st==='pending')return true;
      return z.decisions?.[x.id]?.third??(st==='qualified'?c.optionalWin:c.optionalLoss);
    }).map(x=>x.id);
  }
  function shuffle(xs,random=Math.random){const a=xs.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
  function pairings(ids,cost,random=Math.random){
    const list=shuffle(ids,random);
    if(list.length%2)throw Error('La lista de cruces debe tener una cantidad par.');
    // Zonas automáticas pequeñas: buscamos el mínimo total, evitando cruces repetidos.
    if(list.length<=12){
      const memo=new Map();
      function solve(rest){
        if(!rest.length)return {score:0,pairs:[]};
        const key=rest.join('|');if(memo.has(key))return memo.get(key);
        let best=null;
        for(let j=1;j<rest.length;j++){
          const sub=solve(rest.slice(1,j).concat(rest.slice(j+1)));
          const score=cost(rest[0],rest[j])+sub.score;
          if(!best||score<best.score)best={score,pairs:[[rest[0],rest[j]],...sub.pairs]};
        }
        memo.set(key,best);return best;
      }
      return solve(list).pairs;
    }
    const pairs=[];
    while(list.length){const a=list.shift();let best=0;for(let i=1;i<list.length;i++)if(cost(a,list[i])<cost(a,list[best]))best=i;pairs.push([a,list.splice(best,1)[0]])}
    for(let pass=0;pass<4;pass++)for(let i=0;i<pairs.length;i++)for(let j=i+1;j<pairs.length;j++){
      const [a,b]=pairs[i],[c,d]=pairs[j],old=cost(a,b)+cost(c,d);
      if(cost(a,c)+cost(b,d)<old&&cost(a,c)+cost(b,d)<=cost(a,d)+cost(b,c)){pairs[i]=[a,c];pairs[j]=[b,d]}
      else if(cost(a,d)+cost(b,c)<old){pairs[i]=[a,d];pairs[j]=[b,c]}
    }
    return pairs;
  }
  function suggestRound(t,z,n,random=Math.random){
    const c=config(t),ids=eligible(t,z,n),st=Object.fromEntries(ids.map(id=>[id,stats(id,z)]));
    let rest=null;
    if(ids.length%2){
      const byes=id=>Object.entries(z.rests||{}).filter(([r,list])=>Number(r)<n&&list.includes(id)).length;
      // En la decisiva, primero descansan las parejas opcionales. Evitamos repetir descansos dentro de ese criterio.
      const sorted=shuffle(ids,random).sort((a,b)=>(n===3?Number(status(t,z,a)==='pending')-Number(status(t,z,b)==='pending'):0)||byes(a)-byes(b)||st[b].played-st[a].played);
      rest=sorted[0];
    }
    const pairs=pairings(ids.filter(id=>id!==rest),(a,b)=>{
      const repeat=z.matches.some(m=>m.round<n&&((m.teamA===a&&m.teamB===b)||(m.teamA===b&&m.teamB===a)));
      const different=n>1&&c.pairing==='performance'?Math.abs(st[a].wins-st[b].wins)*20+Math.abs(st[a].losses-st[b].losses)*10:0;
      return (repeat&&c.avoidRepeat?1000:0)+different;
    },random);
    return {pairs,rests:rest?[rest]:[]};
  }
  function setRound(t,z,n,pairs,rests,idFactory){
    if(n<1||n>3||!Number.isInteger(n)||n>1&&!roundDone(z,n-1))throw Error('Terminá la ronda anterior primero.');
    const expected=eligible(t,z,n).sort(),actual=pairs.flat().concat(rests).sort();
    if(actual.length!==expected.length||actual.some((x,i)=>x!==expected[i])||pairs.some(p=>p.length!==2||p[0]===p[1]))throw Error('Cada pareja habilitada debe figurar una sola vez, como participante o descanso.');
    if(rests.length>expected.length%2)throw Error('Solo puede descansar una pareja si la cantidad es impar.');
    if(z.matches.some(m=>m.round>=n&&m.status==='completed'))throw Error('Hay resultados guardados. Corregilos antes de volver a sortear.');
    z.matches=z.matches.filter(m=>m.round<n).concat(pairs.map(([teamA,teamB])=>({id:idFactory(),stage:'zone',zoneId:z.id,round:n,teamA,teamB,sets:[],superTieBreak:null,winner:null,status:'pending'})));
    z.generatedRounds=(z.generatedRounds||[]).filter(r=>r<n).concat(n);
    z.rests=Object.fromEntries(Object.entries(z.rests||{}).filter(([r])=>Number(r)<n));z.rests[n]=rests.slice();
  }
  function nextRound(t,z){
    for(let n=1;n<=3;n++){if(!(z.generatedRounds||[]).includes(n))return n;if(!roundDone(z,n))return null}
    return null;
  }
  function complete(t,z){
    if(![1,2,3].every(n=>roundDone(z,n)))return false;
    return z.teams.every(team=>status(t,z,team.id)!=='pending');
  }
  function confirmedStatus(t,z,id){
    if(config(t).qualification==='manual'&&!['qualified','eliminated'].includes(z.decisions?.[id]?.qualification))return 'pending';
    return status(t,z,id);
  }
  function qualified(t){
    return t.zones.flatMap(z=>standings(z).map((r,i)=>({...r,zoneId:z.id,zoneName:z.name,place:i+1})).filter(r=>confirmedStatus(t,z,r.team.id)==='qualified'));
  }
  function bracketPairs(t,entries,size,random=Math.random){
    const c=config(t);
    const list=c.bracketDraw==='rank'?entries.slice().sort((a,b)=>a.place-b.place||b.stats.points-a.stats.points||b.stats.setDiff-a.stats.setDiff||b.stats.gameDiff-a.stats.gameDiff):shuffle(entries,random);
    // Los pases libres se asignan a las primeras parejas; nunca se crean partidos entre dos pases libres.
    const byes=size-list.length;
    if(byes<0||byes>=list.length)throw Error('La instancia elegida debe admitir a todos los clasificados y al menos un partido real.');
    const first=list.slice(0,byes).map(x=>[x.team.id,null]),rest=list.slice(byes);
    const mapping=Object.fromEntries(rest.map((x,i)=>[x.team.id,{...x,i}]));
    const pairs=pairings(rest.map(x=>x.team.id),(a,b)=>(c.avoidZone&&mapping[a].zoneId===mapping[b].zoneId?10000:0)+(c.bracketDraw==='rank'?Math.abs(mapping[a].i+mapping[b].i-(rest.length-1)):0),random);
    return shuffle(first.concat(pairs),random);
  }
  const canonical=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
  root.CanchaRules={defaults,config,modern,copy,plan,parseResult,stats,standings,status,confirmedStatus,roundDone,eligible,pairings,suggestRound,setRound,nextRound,complete,qualified,bracketPairs,canonical,wonBy};
})(typeof globalThis!=='undefined'?globalThis:this);

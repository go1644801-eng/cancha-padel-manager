(function(){
  'use strict';
  var $=function(id){return document.getElementById(id)};
  var esc=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  var C=window.CanchaClub,defaultLogo=$('clubLogo')&&$('clubLogo').getAttribute?$('clubLogo').getAttribute('src'):null;
  function brand(value){
    if(!C||!$('clubBrandName'))return;
    var b=C.normalize(value),src=C.source(b.logo,defaultLogo),logo=$('clubLogo'),icon=$('canchaLogo');
    $('clubBrandName').textContent=b.name;
    logo.hidden=!src;icon.hidden=b.logo!=='cancha';
    if(src){if(logo.src!==src&&(!logo.getAttribute||logo.getAttribute('src')!==src))logo.src=src}
    else if(logo.removeAttribute)logo.removeAttribute('src');
  }
  var pages=[],page=0,paused=false,activeMode='',timer,board,awardKey='';
  function matchup(m,index,final){
    function side(key){
      var won=m.winner===key,name=m[key]||(m.status==='bye'?'Pase libre':'Por definir');
      var sets=(m.sets||[]).map(function(s){return '<b>'+esc(s[key])+'</b>'+(s.tieBreak?'<b class="tb" title="Tie-break">TB '+esc(s.tieBreak[key])+'</b>':'')}).join('');
      var tie=m.superTieBreak?'<b class="tb" title="Súper tie-break">'+esc(m.superTieBreak[key])+'</b>':'';
      return '<div class="player '+(won?'win':m[key]?'':'unknown')+'"><span class="name" title="'+esc(name)+'">'+esc(name)+'</span>'+sets+tie+(won?'<b aria-label="Ganador">✓</b>':sets?'<b aria-hidden="true"></b>':'')+'</div>';
    }
    var result={completed:'Finalizado',bye:'Pase libre',pending:'Por jugar',waiting:'A definir'}[m.status]||'A definir';
    return '<article class="match"><div class="meta"><span>'+(final?'Final':'Partido '+(index+1))+'</span><b>'+result+'</b></div>'+side('a')+side('b')+'</article>';
  }
  function column(group){
    var last=group.matches.length===1;
    return '<section class="round '+(last?'final':'')+'"><h2>'+esc(group.name)+'</h2><div class="slots">'+group.matches.map(function(m,i){return '<div class="slot">'+matchup(m,i,last)+'</div>'}).join('')+'</div></section>';
  }
  function trophy(tone){return '<div class="metal-cup '+tone+'" aria-hidden="true"><div class="cup-bowl"></div><div class="cup-stem"></div><div class="cup-base"></div></div>'}
  function award(m){
    var scores=(m.sets||[]).map(function(s){return esc(s.a)+'–'+esc(s.b)+(s.tieBreak?' (TB '+esc(s.tieBreak.a)+'–'+esc(s.tieBreak.b)+')':'')}).join(' · ');
    if(m.superTieBreak)scores+=' · STB '+esc(m.superTieBreak.a)+'–'+esc(m.superTieBreak.b);
    return '<section class="award-screen"><h2>¡Felicitaciones!</h2><div class="award-item gold-award">'+trophy('gold')+'<div><small>1.º puesto · Pareja campeona</small><strong>'+esc(m[m.winner])+'</strong></div></div><div class="award-item silver-award">'+trophy('silver')+'<div><small>2.º puesto · Pareja subcampeona</small><strong>'+esc(m[m.winner==='a'?'b':'a'])+'</strong></div></div><p class="award-result">Resultado de la final · '+scores+'</p></section>';
  }
  function table(p){
    return '<section class="sheet positions-sheet"><h2>'+esc(p.name)+'</h2><div class="public-table-wrap"><table class="public-table"><thead><tr><th>Pareja</th><th>Pts</th><th>PJ</th><th>PG</th><th>PP</th><th>Dif. S</th><th>Dif. G</th><th>Estado</th></tr></thead><tbody>'+p.standings.map(function(r){return '<tr><td>'+esc(r.name)+'</td><td>'+esc(r.points)+'</td><td>'+esc(r.played)+'</td><td>'+esc(r.wins)+'</td><td>'+esc(r.losses)+'</td><td>'+esc(r.setDiff)+'</td><td>'+esc(r.gameDiff)+'</td><td><span class="public-status '+(r.status==='qualified'?'qualified':r.status==='eliminated'?'eliminated':'pending')+'">'+(r.status==='qualified'?'Clasificada':r.status==='eliminated'?'Eliminada':'En definición')+'</span></td></tr>'}).join('')+'</tbody></table></div></section>';
  }
  function paint(){
    var p=pages[page];if(!p)return;var output='';
    if(p.award)output=award(p.award);
    else if(p.tree)output=p.tree.map(column).join('');
    else if(p.standings)output=table(p);
    else output='<section class="sheet"><h2>'+esc(p.name)+'</h2><div class="list">'+p.matches.map(function(m,i){return matchup(m,i+p.start,false)}).join('')+'</div></section>';
    var key=p.award?JSON.stringify(p.award):'';
    if(p.award&&awardKey!==key){output+='<div class="confetti" aria-hidden="true">'+Array.apply(null,Array(28)).map(function(_,i){return '<i style="left:'+(i*37%100)+'%;animation-delay:'+(i%7*.12)+'s;background:'+(i%2?'#e6c368':'#cbd5df')+'"></i>'}).join('')+'</div>'}
    // No reiniciar la animación cuando llega una instantánea idéntica.
    if(!p.award||awardKey!==key||!$('board').querySelector||!$('board').querySelector('.award-screen'))$('board').innerHTML=output;
    awardKey=key;
    var count=p.tree?[].concat.apply([],p.tree.map(function(r){return r.matches})):p.all||[];
    var played=count.filter(function(m){return m.status==='completed'}).length,total=count.filter(function(m){return m.status!=='bye'}).length;
    $('info').textContent=p.award?'Torneo finalizado':(pages.length>1?(page+1)+' / '+pages.length+'  ·  ':'')+played+' de '+total+' partidos jugados';
    $('pages').hidden=pages.length<2;$('rotate').textContent=paused?'Reanudar':'Pausar';
    if($('awardToggle')){$('awardToggle').hidden=!pages.some(function(x){return !!x.award});$('awardToggle').textContent=p.award?'Ver cuadro':'Ver premiación'}
    fit();
  }
  function fit(){
    var list=document.querySelectorAll('.name, .award-item strong, h1');
    for(var i=0;i<list.length;i++){var el=list[i];el.style.fontSize='';var start=parseFloat(getComputedStyle(el).fontSize);if(el.scrollWidth>el.clientWidth)el.style.fontSize=Math.max(start*.62,start*el.clientWidth/el.scrollWidth-.4)+'px'}
  }
  function cycle(){clearInterval(timer);if(pages.length>1&&!paused)timer=setInterval(function(){move(1)},12000)}
  function move(step){if(!pages.length)return;page=(page+step+pages.length)%pages.length;paint()}
  function show(data,emptyMessage){
    board=data;if(board&&board.clubBrand)brand(board.clubBrand);emptyMessage=emptyMessage||'Todavía no hay una grilla publicada.';
    $('title').textContent=board?board.name:'Grilla del torneo';
    var organizer=board&&((board.zones||[])[0]||(board.rounds||[])[0]);
    $('category').textContent=board?[board.category,board.modality].filter(Boolean).join('   ·   '):'';
    if($('organizer')){
      var person=organizer&&organizer.organizer?String(organizer.organizer).trim():'';
      $('organizer').textContent=person?'Organiza: '+person:'';
      $('organizer').hidden=!person;
    }
    pages=[];
    if(board){
      var rounds=board.rounds||[],zones=board.zones||[];
      function sheets(group,prefix){
        for(var i=0;i<group.matches.length;i+=6)pages.push({name:prefix+group.name,matches:group.matches.slice(i,i+6),start:i,all:group.matches});
      }
      if(rounds.length){
        var finalGroup=rounds[rounds.length-1],last=finalGroup.matches[0];
        if(last&&last.status==='completed'&&last.winner&&!finalGroup.showBracket)pages.push({award:last});
        rounds.slice(0,-3).forEach(function(r){if(r.matches.some(function(m){return m.status==='pending'}))sheets(r,'')});
        pages.push({tree:rounds.slice(-3)});
        if(last&&last.status==='completed'&&last.winner&&finalGroup.showBracket)pages.push({award:last});
      }else zones.forEach(function(z){
        if(z.standings&&z.standings.length)for(var i=0;i<z.standings.length;i+=8)pages.push({name:'Posiciones · '+z.name,standings:z.standings.slice(i,i+8),all:z.matches});
        sheets(z,'Fase de zonas · ');
      });
    }
    var mode=JSON.stringify([board&&board.name,board&&board.rounds.length,pages.map(function(p){return p.award?'award':p.tree?'tree':p.name})]);
    if(activeMode!==mode){activeMode=mode;page=0;paused=pages.some(function(p){return !!p.award});cycle()}
    if(!pages.length){awardKey='';$('pages').hidden=true;if($('awardToggle'))$('awardToggle').hidden=true;$('info').textContent='CANCHA · Pádel';$('board').innerHTML='<p class="empty">'+esc(board?'Esperando los primeros cruces…':emptyMessage)+'</p>'}
    else{if(page>=pages.length)page=0;paint()}
  }
  function connection(label,live){$('connection').textContent=label;$('connection').classList.toggle('live',!!live)}
  $('previous').onclick=function(){move(-1);cycle()};
  $('next').onclick=function(){move(1);cycle()};
  $('rotate').onclick=function(){paused=!paused;cycle();paint()};
  if($('awardToggle'))$('awardToggle').onclick=function(){var wantAward=!pages[page].award;for(var i=0;i<pages.length;i++)if(wantAward?pages[i].award:pages[i].tree){page=i;break}paused=true;cycle();paint()};
  $('fullscreen').onclick=function(){
    try{
      if(window.canchaDisplay)return window.canchaDisplay.toggle();
      if(document.fullscreenElement)return document.exitFullscreen();
      if(document.documentElement.requestFullscreen)return document.documentElement.requestFullscreen();
      if(document.documentElement.webkitRequestFullscreen)return document.documentElement.webkitRequestFullscreen();
      throw Error();
    }catch(e){$('fullscreen').textContent='Usá F11 o el menú del navegador'}
  };
  document.addEventListener('fullscreenchange',function(){$('fullscreen').querySelector('span').textContent=document.fullscreenElement?'Salir':'Pantalla completa'});
  addEventListener('resize',fit);window.screenBoard={show:show,connection:connection,brand:brand};
})();

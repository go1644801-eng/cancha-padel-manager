(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let pages=[],page=0,paused=false,activeMode='',timer,board;
  function matchup(m,index,final){
    function side(key){
      const won=m.winner===key;
      const name=m[key]||(m.status==='bye'?'Pase libre':'Por definir');
      const sets=m.sets.map(s=>'<b>'+escape(s[key])+'</b>').join('');
      const tie=m.superTieBreak?'<b class="tb" title="Súper tie-break">'+escape(m.superTieBreak[key])+'</b>':'';
      return '<div class="player '+(won?'win':m[key]?'':'unknown')+'"><span class="name" title="'+escape(name)+'">'+escape(name)+'</span>'+sets+tie+(won?'<b aria-label="Ganador">✓</b>':sets?'<b aria-hidden="true"></b>':'')+'</div>';
    }
    const result={completed:'Finalizado',bye:'Pase libre',pending:'Por jugar',waiting:'A definir'}[m.status]||'A definir';
    return '<article class="match"><div class="meta"><span>'+(final?'Final':'Partido '+(index+1))+'</span><b>'+result+'</b></div>'+side('a')+side('b')+'</article>';
  }
  function column(group){
    const last=group.matches.length===1,m=group.matches[0];
    const podium=last&&m.winner&&m.status==='completed'?'<div class="podium"><small>Pareja campeona</small><strong>'+escape(m[m.winner])+'</strong><small>Segundo puesto</small><strong>'+escape(m[m.winner==='a'?'b':'a'])+'</strong></div>':'';
    return '<section class="round '+(last?'final':'')+'"><h2>'+escape(group.name)+'</h2><div class="slots">'+group.matches.map((match,i)=>'<div class="slot">'+matchup(match,i,last)+'</div>').join('')+podium+'</div></section>';
  }
  function paint(){
    const p=pages[page];
    if(!p) return;
    let output='';
    if(p.tree) output=p.tree.map(column).join('');
    else output='<section class="sheet"><h2>'+escape(p.name)+'</h2><div class="list">'+p.matches.map((m,i)=>matchup(m,i+p.start,false)).join('')+'</div></section>';
    $('board').innerHTML=output;
    const count=p.tree?p.tree.flatMap(r=>r.matches):p.all;
    const played=count.filter(m=>m.status==='completed').length;
    const total=count.filter(m=>m.status!=='bye').length;
    $('info').textContent=(pages.length>1?(page+1)+' / '+pages.length+'  ·  ':'')+played+' de '+total+' partidos jugados';
    $('pages').hidden=pages.length<2;
    $('rotate').textContent=paused?'Reanudar':'Pausar';
    fit();
  }
  function fit(){
    for(const el of document.querySelectorAll('.name, .podium strong, h1')){
      el.style.fontSize='';
      const start=parseFloat(getComputedStyle(el).fontSize);
      if(el.scrollWidth>el.clientWidth) el.style.fontSize=Math.max(start*.72, start*el.clientWidth/el.scrollWidth-.4)+'px';
    }
  }
  function cycle(){
    clearInterval(timer);
    if(pages.length>1&&!paused) timer=setInterval(()=>move(1),12000);
  }
  function move(step){page=(page+step+pages.length)%pages.length;paint()}
  function show(data,emptyMessage='Todavía no hay una grilla publicada.'){
    board=data;
    $('title').textContent=board?.name||'Grilla del torneo';
    $('category').textContent=board?[board.category,board.modality].filter(Boolean).join('   ·   '):'';
    pages=[];
    if(board){
      const sheets=(group,prefix='')=>{
        for(let i=0;i<group.matches.length;i+=6) pages.push({name:prefix+group.name,matches:group.matches.slice(i,i+6),start:i,all:group.matches});
      };
      if(board.rounds.length){
        const earlier=board.rounds.slice(0,-3);
        for(const r of earlier) if(r.matches.some(m=>m.status==='pending')) sheets(r);
        pages.push({tree:board.rounds.slice(-3)});
      } else for(const z of board.zones) sheets(z,'Fase de zonas · ');
    }
    const mode=JSON.stringify([board?.name,board?.rounds.length,pages.map(p=>p.name)]);
    if(activeMode!==mode){activeMode=mode;page=0;paused=false;cycle()}
    if(!pages.length){
      $('pages').hidden=true;
      $('info').textContent='CANCHA · Pádel';
      $('board').innerHTML='<p class="empty">'+escape(board?'Esperando los primeros cruces…':emptyMessage)+'</p>';
    }else paint();
  }
  function connection(label,live=false){
    $('connection').textContent=label;
    $('connection').classList.toggle('live',live);
  }
  $('previous').onclick=()=>{move(-1);cycle()};
  $('next').onclick=()=>{move(1);cycle()};
  $('rotate').onclick=()=>{paused=!paused;cycle();paint()};
  $('fullscreen').onclick=async()=>{
    try{
      if(window.canchaDisplay) return window.canchaDisplay.toggle();
      if(document.fullscreenElement) await document.exitFullscreen();
      else if(document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else if(document.documentElement.webkitRequestFullscreen) document.documentElement.webkitRequestFullscreen();
      else throw Error();
    }catch{$('fullscreen').textContent='Usá F11 o el menú del navegador'}
  };
  document.addEventListener('fullscreenchange',()=>{$('fullscreen').querySelector('span').textContent=document.fullscreenElement?'Salir':'Pantalla completa'});
  addEventListener('resize',fit);
  window.screenBoard={show,connection};
})();

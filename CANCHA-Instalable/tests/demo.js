// Esta demostración no usa internet, no utiliza cuentas y no guarda datos.
(function(){
  const pairs=[
    ['Lucía Pérez','Juan Silva'],['Lola Díaz','Mario Vidal'],
    ['Eva Costa','Pablo Mora'],['Ana Ríos','Leo Acosta'],
    ['María Molina','Carlos Gil'],['Inés Ruiz','Hugo Alonso'],
    ['Julia Ortiz','Diego Vega'],['Carla Luna','Tomás Paz']
  ].map((players,i)=>({id:'p'+(i+1),players}));
  const results=[
    [[6,2],[6,4]], [[4,6],[6,3],[8,10]], [[6,3],[7,5]], [[2,6],[4,6]],
    [[7,5],[6,4]], [[6,4],[3,6],[10,8]], [[6,4],[6,6],[11,9]]
  ];
  const $=id=>document.getElementById(id);
  let step=3;
  let child,mode='bracket',theme=0;
  function updateTheme(){
    CanchaThemes.apply(document.documentElement,'hdmi',theme);
    if(child&&!child.closed)CanchaThemes.apply(child.document.documentElement,'hdmi',theme);
  }
  function draw(){
    let n=0;
    function match(teamA,teamB){
      const values=n<step?results[n]:null;n++;
      const last=values?.[values.length-1];
      const tb=values?.[2];
      return {teamA,teamB,winner:values?(last[0]>last[1]?teamA:teamB):null,
        status:values?'completed':teamA&&teamB?'pending':'waiting',
        sets:(values||[]).slice(0,2).map(([a,b])=>a===6&&b===6?{a,b,tieBreak:{a:5,b:7}}:{a,b}),superTieBreak:tb?{a:tb[0],b:tb[1]}:null};
    }
    let ids=pairs.map(t=>t.id);
    const rounds=['Cuartos de final','Semifinales','Final'].map(name=>{
      const matches=[];
      for(let i=0;i<ids.length;i+=2)matches.push(match(ids[i],ids[i+1]));
      ids=matches.map(m=>m.winner);
      return {name,matches};
    });
    const zones=[0,4].map(offset=>{
      n=0;
      const matches=[[0,1],[2,3],[0,2],[1,3],[0,3],[1,2]].map(([a,b])=>match(pairs[offset+a].id,pairs[offset+b].id));
      return {name:offset?'Zona B':'Zona A',matches,teams:pairs.slice(offset,offset+4)};
    });
    const raw={name:'Copa del Club',category:'Suma 12',modality:'Mixto',organizer:'Equipo del club',teams:pairs,zones,bracket:{rounds}};
    if(mode==='zones')raw.bracket=null;
    const board=canchaBoard(raw);
    window.screenBoard.show(board);
    $('step').textContent=step===7?'Reiniciar':'Siguiente resultado';
    $('phase').textContent=mode==='zones'?'Ver cuadro':'Ver zonas';
    $('back').disabled=step===0;
    if(child&&!child.closed&&child.screenBoard)child.screenBoard.show(board);
  }
  window.screenBoard.connection('Demostración');
  $('demoActions').innerHTML='<button id="phase">Ver zonas</button><button id="back" aria-label="Resultado anterior">↶</button><button id="step" class="primary">Siguiente resultado</button><button id="tv">Abrir TV</button><select id="demoTheme" aria-label="Tema de prueba"></select>';
  CanchaThemes.palettes.forEach(p=>$('demoTheme').add(new Option(p.name,String(p.id))));
  $('demoTheme').onchange=()=>{theme=Number($('demoTheme').value);updateTheme()};
  $('step').onclick=()=>{mode='bracket';step=(step+1)%8;draw()};
  $('back').onclick=()=>{mode='bracket';step=Math.max(0,step-1);draw()};
  $('phase').onclick=()=>{mode=mode==='zones'?'bracket':'zones';draw()};
  $('tv').onclick=()=>{
    if(child&&!child.closed){child.focus();return}
    child=window.open('','_blank','popup,width=1152,height=648');
    if(!child){$('info').textContent='Permití abrir ventanas para ver la TV.';return}
    child.document.open();
    child.document.write('<!doctype html><html lang="es"><head>'+document.head.innerHTML+'</head><body>'+document.querySelector('header').outerHTML+'<main id="board"></main>'+document.querySelector('footer').outerHTML+'</body></html>');
    child.document.close();
    child.document.getElementById('demoActions').replaceChildren();
    const viewer=child.document.createElement('script');
    viewer.textContent=$('viewer').textContent;
    child.document.body.append(viewer);
    child.screenBoard.connection('Demostración');
    updateTheme();draw();
  };
  addEventListener('pagehide',()=>{if(child&&!child.closed)child.close()});
  draw();
})();

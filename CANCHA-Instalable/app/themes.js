/* The numeric IDs are part of the HDMI protocol. Never reorder or reuse them. */
(function(root){
  'use strict';
  var palettes=[
    {id:0,key:'classic',name:'CANCHA clásico',manager:['#f4f6f9','#ffffff','#101a2c','#5bd6b0'],hdmi:['#0a1626','#192e44','#61efbb','#ffda7c']},
    {id:1,key:'light',name:'Claro',manager:['#f0f3f6','#ffffff','#293b50','#80b8dc'],hdmi:['#eef3f8','#ffffff','#12634f','#805b13']},
    {id:2,key:'dark',name:'Oscuro',manager:['#111820','#202b36','#101820','#8ad7c3'],hdmi:['#13171e','#252c36','#a7dfd4','#ffda7c']},
    {id:3,key:'rose',name:'Rosa suave',manager:['#f8eef2','#fffafd','#48283c','#edb5ca'],hdmi:['#301e2d','#4a3043','#ffc2dc','#ffdb8b']},
    {id:4,key:'lavender',name:'Lavanda',manager:['#f3effa','#fefcff','#383050','#c9b7eb'],hdmi:['#252039','#3d3454','#d6c3ff','#ffdb8b']},
    {id:5,key:'ocean',name:'Azul océano',manager:['#eaf3f8','#fafdff','#163c56','#91d3ee'],hdmi:['#102c40','#1c4059','#a4dfff','#ffdc86']},
    {id:6,key:'forest',name:'Verde bosque',manager:['#edf4ec','#fcfefb','#244739','#a9d6b5'],hdmi:['#142d26','#284539','#b8edbb','#ffe09a']},
    {id:7,key:'sand',name:'Arena',manager:['#f6f1e8','#fffdf8','#4d3c30','#e6cb99'],hdmi:['#33271e','#4c3d30','#f5d7a5','#ffe49b']}
  ];
  function valid(id){return Number.isInteger(id)&&id>=0&&id<palettes.length}
  function normalize(id){return valid(id)?id:0}
  function apply(element,scope,id){
    if(scope!=='manager'&&scope!=='hdmi')throw Error('Ámbito de tema no válido.');
    var theme=palettes[normalize(id)];
    if(element&&element.setAttribute)element.setAttribute('data-'+scope+'-theme',theme.key);
    return theme;
  }
  palettes.forEach(function(p){Object.freeze(p.manager);Object.freeze(p.hdmi);Object.freeze(p)});
  var api=Object.freeze({palettes:Object.freeze(palettes),valid:valid,normalize:normalize,apply:apply});
  root.CanchaThemes=api;
  if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

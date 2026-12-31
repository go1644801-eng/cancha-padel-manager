/* Restore before the manager paints. This key is never synchronized with Firebase. */
(function(){
  'use strict';
  var T=window.CanchaThemes,key='cancha-padel-manager-appearance';
  function read(){
    try{
      var raw=window.canchaNative&&window.canchaNative.get?window.canchaNative.get(key):localStorage.getItem(key);
      return T.normalize(JSON.parse(raw||'0'));
    }catch(e){return 0}
  }
  var current=read();
  function apply(id){
    current=T.normalize(id);
    T.apply(document.documentElement,'manager',current);
    var meta=document.querySelector('meta[name="theme-color"]');
    if(meta)meta.setAttribute('content',T.palettes[current].manager[2]);
  }
  apply(current);
  window.canchaAppearance={
    get:function(){return current},
    set:function(id){
      if(!T.valid(id))throw Error('Tema no válido.');
      var raw=JSON.stringify(id);
      if(window.canchaNative&&window.canchaNative.set)window.canchaNative.set(key,raw);
      else localStorage.setItem(key,raw);
      apply(id);
    }
  };
})();

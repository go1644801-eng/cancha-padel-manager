// Shared, backward-compatible identity for the public and local displays.
(function(root){
  'use strict';
  var DEFAULT={name:'3+1 PADEL',logo:'default'};
  var CANCHA={name:'CANCHA',logo:'cancha'};
  var DEFAULT_SRC='icons/club-3mas1.png';
  var MAX_LOGO=120000;
  function validLogo(v){
    return v==='default'||v==='cancha'||v==='none'||
      (typeof v==='string'&&v.length<=MAX_LOGO&&/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(v));
  }
  function normalize(v){
    if(!v||typeof v.name!=='string'||!validLogo(v.logo))return {name:DEFAULT.name,logo:DEFAULT.logo};
    var name=v.name.replace(/[\x00-\x1f\x7f]/g,' ').replace(/\s+/g,' ').trim().slice(0,60);
    return name?{name:name,logo:v.logo}:{name:DEFAULT.name,logo:DEFAULT.logo};
  }
  function source(logo,defaultSrc){
    return logo==='default'?(defaultSrc||DEFAULT_SRC):validLogo(logo)&&logo.indexOf('data:image/')===0?logo:'';
  }
  root.CanchaClub={defaults:DEFAULT,original:CANCHA,defaultSrc:DEFAULT_SRC,maxLogo:MAX_LOGO,normalize:normalize,validLogo:validLogo,source:source};
})(typeof globalThis!=='undefined'?globalThis:this);

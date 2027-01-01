const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('../app/themes.js'),H=require('../app/hdmi-protocol.js');
const app=file=>fs.readFileSync(path.join(__dirname,'../app',file),'utf8');
function luminance(hex){
  const rgb=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
}
function ratio(a,b){const values=[luminance(a),luminance(b)].sort((x,y)=>x-y);return (values[1]+.05)/(values[0]+.05)}
const extract=(file,scope,p)=>Object.fromEntries([...app(file).match(new RegExp('html\\[data-'+scope+'-theme="'+p.key+'"\\]\\{([^}]+)\\}'))[1].matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6}|#fff)(?=;|$)/gi)].map(m=>[m[1],m[2]==='#fff'?'#ffffff':m[2]]));
test('Catálogo estable: ocho temas, normalización estricta e independencia de atributos',()=>{
  assert.equal(T.palettes.length,8);
  const attrs={},target={setAttribute:(k,v)=>attrs[k]=v};
  for(const p of T.palettes){assert.equal(p.id,T.palettes.indexOf(p));assert.equal(H.command('theme',p.id).value,p.id)}
  T.apply(target,'manager',3);T.apply(target,'hdmi',5);
  assert.deepEqual(attrs,{'data-manager-theme':'rose','data-hdmi-theme':'ocean'});
  for(const id of [-1,8,'3',{},NaN,undefined]){assert.equal(T.normalize(id),0);assert.equal(T.valid(id),false)}
  assert.throws(()=>T.apply(target,'public',1));assert.throws(()=>H.command('theme',8));
});
test('Paletas con contraste de texto y estados HDMI y administrador >= 4,5:1',()=>{
  for(const p of T.palettes.slice(1)){
    const m=extract('manager-themes.css','manager',p);
    for(const [a,b] of [['--ink','--surface'],['--ink','--bg'],['--muted','--surface'],['--muted','--theme-tint'],['--mint-dark','--surface'],['--theme-accent-ink','--mint']]){
      assert.ok(ratio(m[a],m[b])>=4.5,p.key+' '+a+' '+b+' '+ratio(m[a],m[b]));
    }
    const h=extract('hdmi-themes.css','hdmi',p);
    for(const [a,b] of [['--tv-ink','--tv-bg'],['--tv-ink','--tv-card'],['--muted','--tv-meta'],['--mint','--tv-win'],['--gold','--tv-card'],['--tv-silver','--tv-card'],['--tv-bad','--tv-bg'],['--tv-button-ink','--tv-button']]){
      assert.ok(ratio(h[a],h[b])>=4.5,p.key+' '+a+' '+b+' '+ratio(h[a],h[b]));
    }
  }
});

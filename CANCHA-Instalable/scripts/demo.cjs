const fs=require('node:fs'), path=require('node:path');
const base=path.resolve(__dirname,'..');
function read(name){return fs.readFileSync(path.join(base,name),'utf8')}
const html=read('app/pantalla.html')
 .replace('<link rel="stylesheet" href="pantalla.css">',()=>'<style>'+read('app/pantalla.css')+'</style>')
 .replace('src="icons/club-3mas1.png"',()=> 'src="data:image/png;base64,'+fs.readFileSync(path.join(base,'app/icons/club-3mas1.png')).toString('base64')+'"')
 .replace('<script src="club-brand.js"></script>',()=>'<script>'+read('app/club-brand.js')+'</script>')
 .replace('<script src="pantalla.js"></script>',()=>'<script id="viewer">'+read('app/pantalla.js')+'</script>')
 .replace('<script src="conexion-tv.js"></script>',()=>'<script>'+read('app/deporte.js')+'</script><script>'+read('app/grilla.js')+'</script><script>'+read('tests/demo.js')+'</script>')
 .replace('CANCHA · Grilla del torneo','CANCHA 3.4.4 · Prueba local');
fs.writeFileSync(path.resolve(base,'../PROBAR-GRILLA.html'),html);

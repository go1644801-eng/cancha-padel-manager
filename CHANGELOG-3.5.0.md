# CANCHA 3.5.0 – Pantalla del club

## Novedades
- Nueva sección **Pantalla del club** en el menú de administración.
- Publicación manual del cuadro eliminatorio para el público.
- Vista 16:9 para pantalla grande con octavos, cuartos, semifinales, final, marcadores y campeones.
- Actualización en tiempo real cuando se guardan resultados en CANCHA.
- Ventana de pantalla independiente en Windows: al detectar un monitor/TV HDMI secundario, se abre en pantalla completa en esa pantalla.
- No requiere TV Box si la PC se conecta directamente al televisor por HDMI.
- Compatible con navegador de Smart TV/TV Box después de publicar Firebase Hosting.
- Retiro manual de la publicación al finalizar el evento.

## Seguridad
- Los dispositivos públicos solo leen `publicBoards/current`.
- El padrón, los torneos completos, las cuentas y los datos administrativos siguen protegidos.
- La escritura y eliminación del marcador se limitan a usuarios administradores autenticados.

## Antes de usar
1. Publicar en Firebase Console las nuevas reglas incluidas en `firestore.rules`.
2. Probar la publicación y actualización de resultados desde una segunda pantalla.
3. Para TV Box/Smart TV, publicar Hosting mediante `Publicar-Pantalla-Web.bat`.

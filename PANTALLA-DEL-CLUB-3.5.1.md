# Pantalla del club – CANCHA 3.5.1

## Qué hace

CANCHA incorpora una vista pública de eliminatorias. Se pueden mostrar cuartos, semifinales, final, resultados y campeones. La pantalla escucha el documento `publicBoards/current` y se actualiza en tiempo real.

## Conectar una TV directamente desde la PC (sin TV Box)

1. Conectá el televisor/pantalla a la PC por HDMI.
2. En Windows presioná `Win + P` y elegí **Extender** (también funciona Duplicar, pero Extender permite dejar la administración en el monitor y el marcador en la TV).
3. En CANCHA iniciá sesión y abrí **Pantalla del club**.
4. Presioná **Publicar torneo en pantalla**.
5. Presioná **Abrir pantalla en este equipo**. Si Windows detecta una pantalla secundaria, CANCHA abre el marcador en ella a pantalla completa. Si no hay segunda pantalla detectada, abre una ventana normal para probar o moverla manualmente.
6. Para salir de la pantalla completa, usá `Alt + F4` para cerrar la ventana del marcador.

No hace falta dejar un TV Box conectado: la propia PC entrega imagen y sonido/video por HDMI al televisor.

## Smart TV o TV Box

Si el televisor tiene navegador o hay un TV Box disponible, se puede abrir la misma página web después de publicar Firebase Hosting. Ejecutá `Publicar-Pantalla-Web.bat` (requiere iniciar sesión previamente con Firebase CLI). La URL es:

`https://cancha-club-bb371.web.app/pantalla.html?board=current`

El TV Box es opcional. La página necesita Internet porque consulta el marcador público en Firestore.

## Seguridad

El marcador público contiene solo nombre de torneo, categoría, modalidad, nombres de parejas de la llave, rondas, resultados y campeón. No se publica el padrón, estadísticas individuales privadas, correos ni usuarios.

Antes de usarlo, hay que publicar en Firebase Console el nuevo `firestore.rules`. La regla nueva es:

```javascript
match /publicBoards/{boardId} {
  allow get: if true;
  allow list: if false;
  allow create, update, delete: if isAdmin();
}
```

Mantener la lectura pública deshabilitada en `players`, `tournaments` y `admins`.

## Prueba recomendada

1. Crear un torneo de prueba.
2. Completar zonas y sortear eliminatorias.
3. Abrir Pantalla del club y publicar.
4. Abrir la pantalla en una segunda ventana/monitor.
5. Guardar un resultado de cuartos y verificar que se actualiza.
6. Terminar semifinal y final y verificar el campeón.
7. Usar **Dejar de mostrar** para retirar el documento público al cerrar el evento.

# Publicar CANCHA para celular y tablet

La carpeta `app/` es un sitio estático. Para instalar CANCHA desde Android, iPhone/iPad, Windows o tablet, publicá **el contenido de `app/`** en un alojamiento web con HTTPS. No hace falta un servidor de base de datos para la versión actual.

Una vez publicada:

- **Android:** Chrome → menú → “Instalar app” o “Agregar a pantalla principal”.
- **iPhone/iPad:** Safari → Compartir → “Agregar a pantalla de inicio”.
- **Windows:** Edge/Chrome → icono de instalación de la barra de direcciones o menú → Instalar CANCHA.

El archivo `manifest.webmanifest` define nombre, icono y modo de aplicación. `sw.js` almacena los recursos estáticos para permitir abrir la app sin conexión después de la primera visita.

La versión actual guarda su base en el almacenamiento local de cada dispositivo. Publicar la misma web no crea sincronización entre PC y celular. Para eso se necesita un backend con cuentas y una base compartida, que sería una etapa posterior.

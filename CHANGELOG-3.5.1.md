# CANCHA 3.5.1 — corrección de caché y diagnóstico Firebase

## Correcciones
- Se detectó que el Service Worker de 3.5.0 reutilizaba el mismo nombre de caché (`cancha-padel-manager-v3-5`). En una actualización de archivos, esto podía conservar una copia anterior de `firebase-cloud.js` y seguir ejecutando una configuración vieja aunque el archivo publicado ya estuviera corregido.
- Se incrementó el identificador de caché a `cancha-padel-manager-v3-5-1` para retirar la caché anterior durante la activación.
- `firebase-cloud.js` ahora se solicita con versión explícita (`?v=3.5.1`) y se actualiza con estrategia de red primero, con respaldo de caché solo si no hay conexión.
- El registro del Service Worker desactiva la caché HTTP del script y solicita una actualización al abrir la aplicación.
- Se agregó diagnóstico seguro en la consola: proyecto, dominio, appId, versión del SDK y prefijo/sufijo/longitud de la API key; nunca imprime la clave completa.
- Se mejora el mensaje visible si Firebase devuelve un error de clave API inválida.

## Qué no cambia
- No cambia el proyecto Firebase ni las credenciales, usuarios, UID de administradores o reglas de Firestore.
- No se modifican las colecciones `players`, `tournaments`, `admins` ni `publicBoards`.
- Se conserva el almacenamiento local, el actualizador de GitHub y la pantalla pública del club.

## Prueba recomendada
1. Publicar los archivos de `app/` en Firebase Hosting para que la PWA reciba el nuevo Service Worker.
2. En la PWA, cerrar todas las pestañas de CANCHA y volver a abrir el sitio. El Service Worker 3.5.1 elimina la caché anterior y descarga el módulo actualizado.
3. En escritorio, instalar la compilación 3.5.1 sobre la anterior y probar el inicio de sesión.
4. Si Authentication todavía rechaza la clave, abrir DevTools y copiar el objeto `CANCHA Firebase runtime` y el error completo de consola, sin compartir correo, contraseña ni clave completa.

# CANCHA 3.4.0 — conexión a Firebase (plan Spark)

Esta versión conecta el padrón y los torneos de CANCHA a Cloud Firestore. La configuración del proyecto corresponde a `cancha-club-bb371`.

## Qué sincroniza

- `players/{playerId}`: cada jugador individual del padrón.
- `tournaments/{tournamentId}`: cada torneo actual o del historial. Los documentos de torneo contienen zonas, parejas, partidos, resultados y cuadro eliminatorio.
- Los cambios se sincronizan entre los dispositivos autorizados mediante listeners en tiempo real.
- La aplicación conserva también una copia local para facilitar la migración y el arranque.

No se usa Firebase Storage ni Analytics. Las lecturas y escrituras de Firestore deben mantenerse dentro de las cuotas gratuitas de Spark.

## 1. Habilitar autenticación por correo y contraseña

1. Abrí Firebase Console → CANCHA Club.
2. Entrá en **Seguridad → Authentication** (o **Build → Authentication**) y presioná **Comenzar** si aparece.
3. En **Sign-in method / Método de acceso**, habilitá **Correo electrónico/Contraseña** y guardá.
4. En la pestaña **Usuarios**, elegí **Agregar usuario**.
5. Creá el usuario administrador del club con su correo y una contraseña fuerte. No pongas esta contraseña en GitHub ni en el código.
6. Abrí el usuario recién creado y copiá su **UID**.

No hay registro público dentro de CANCHA: las cuentas se crean desde Firebase Console por una persona autorizada.

## 2. Dar permiso de administrador al usuario inicial

1. Abrí Firestore → Datos.
2. Elegí **Iniciar colección** y escribí `admins`.
3. Como ID del documento, pegá exactamente el UID del usuario creado en Authentication.
4. Agregá un campo `role`, tipo **string**, valor `admin`.
5. Guardá.

Para sumar otro administrador, repetí la creación de usuario y agregá `admins/{UID}` con `role: admin`.

## 3. Publicar reglas seguras de Firestore

1. En Firestore abrí la pestaña **Reglas**.
2. Reemplazá las reglas actuales por el contenido del archivo `firestore.rules` incluido en este paquete.
3. Presioná **Publicar**.

Las reglas no permiten acceso anónimo. Solo los usuarios autenticados cuyo UID tenga un documento en `admins` pueden leer o modificar el padrón y los torneos. Las escrituras de documentos de rol quedan bloqueadas desde la app; se administran desde Firebase Console.

## 4. Configuración de la aplicación Firebase

La configuración web se incluye en `app/firebase-cloud.js` y apunta a `cancha-club-bb371`. `apiKey`, `authDomain`, `projectId`, `messagingSenderId` y `appId` son identificadores de la app web; no son una contraseña administrativa. La protección real está en Authentication y Firestore Rules.

Firebase JS SDK se carga desde el CDN oficial, versión fijada 13.5.1. Se requiere Internet para iniciar sesión y sincronizar.

## 5. Migración de datos locales

Al iniciar sesión por primera vez:

- Si Firestore está vacío, CANCHA copia a la nube el padrón, historial y torneo que ya estén guardados localmente en ese dispositivo.
- Si Firestore ya tiene datos, se descargan como fuente compartida. Los jugadores y torneos históricos locales que no existan en la nube se integran por ID.
- Si el torneo local activo es diferente del torneo activo en la nube, CANCHA conserva el archivo de respaldo local que descarga automáticamente y utiliza el torneo de la nube como activo para evitar dos torneos activos simultáneos.

**Antes de actualizar el equipo del club**, usá Exportar en CANCHA 3.3.0 y guardá el JSON en un lugar seguro. Es una precaución extra por si el equipo tiene datos locales que todavía no se copiaron a Firebase.

## 6. Publicar la web/PWA (opcional, siguiente paso)

Los archivos `firebase.json` y `.firebaserc` dejan preparado Firebase Hosting con la carpeta `app` como contenido público. Para desplegarlo desde una PC con Node.js:

```bash
npm install -g firebase-tools
firebase login
firebase use cancha-club-bb371
firebase deploy --only hosting,firestore:rules
```

Antes de usar la versión web, agregá el dominio `cancha-club-bb371.web.app` en Authentication → Settings → Authorized domains si no aparece automáticamente.

## 7. GitHub Release 3.4.0

El proyecto de Electron conserva `electron-updater` y el destino `go1644801-eng/cancha-padel-manager`. Actualizá el contenido de la carpeta `CANCHA-Instalable` en el repositorio, verificá que el workflow raíz use `working-directory: CANCHA-Instalable`, y publicá la etiqueta `v3.4.0` para compilar el instalador.

**Importante:** no publicar una compilación antes de habilitar Authentication, crear al menos un usuario y agregar su UID a `admins`. Si los permisos no están listos, la app llegará a la pantalla de inicio de sesión pero no podrá cargar datos.


## CANCHA 3.5.0 – Pantalla pública del club

La nueva colección `publicBoards` contiene exclusivamente el cuadro público (nombre del torneo, categoría, modalidad, parejas participantes en eliminatorias, rondas, marcadores y campeón). La página `pantalla.html` consulta un solo documento conocido (`publicBoards/current`) sin autenticación.

En Firestore Rules agregar:

```javascript
match /publicBoards/{boardId} {
  allow get: if true;
  allow list: if false;
  allow create, update, delete: if isAdmin();
}
```

No se debe abrir lectura pública sobre `/players`, `/tournaments` ni `/admins`.

La ventana HDMI se abre desde la app de escritorio mediante **Pantalla del club → Abrir pantalla en este equipo**. Si la PC detecta una pantalla secundaria (por HDMI y modo Extender), CANCHA abre allí la ventana en pantalla completa. Si no hay otra pantalla, abre una ventana de prueba en el monitor principal.

La URL para navegador de Smart TV/TV Box se habilita después de desplegar Firebase Hosting: `https://cancha-club-bb371.web.app/pantalla.html?board=current`.

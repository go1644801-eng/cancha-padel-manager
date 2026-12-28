# Subir CANCHA 3.5.1 a GitHub

1. Descargá y descomprimí `CANCHA-3.5.1-Pantalla-Club.zip`.
2. En GitHub abrí `go1644801-eng/cancha-padel-manager/CANCHA-Instalable`.
3. Elegí **Add file → Upload files**.
4. Arrastrá el contenido de la carpeta `CANCHA-Instalable` del ZIP (no la carpeta contenedora). Incluí los archivos ocultos `.firebaserc` y `.gitignore`.
5. Confirmá el commit en `main`. No borres ni cambies el workflow raíz `.github/workflows/release-windows.yml`.
6. En Firebase Console → Firestore → Rules, reemplazá las reglas por el archivo `firestore.rules` incluido y publicalas. Esto agrega lectura pública únicamente para `publicBoards/{boardId}`; el padrón, los torneos y los admins siguen siendo privados.
7. Después de verificar el commit y las reglas, creá la GitHub Release `v3.5.1` apuntando a `main`.
8. Cuando Actions termine en verde, instalá/actualizá CANCHA en Windows.

## Prueba local por HDMI

- Conectá el televisor a la PC con HDMI.
- En Windows usá `Win + P` → **Extender**.
- Abrí CANCHA, iniciá sesión, entrá a **Pantalla del club**, publicá el torneo y elegí **Abrir pantalla en este equipo**.
- La pantalla se abre en un segundo BrowserWindow. Si Electron detecta una pantalla secundaria, va a pantalla completa en ella. `Esc` sale de pantalla completa y `Alt + F4` cierra la ventana.

No hace falta TV Box si la PC está conectada por HDMI.

## Smart TV o TV Box

Para usar la página pública en un navegador de Smart TV/TV Box, desplegá Firebase Hosting desde la carpeta `CANCHA-Instalable`:

```bash
npx --yes firebase-tools login
npx --yes firebase-tools deploy --only hosting
```

La cuenta utilizada debe tener permisos en el proyecto `cancha-club-bb371`. El enlace será `https://cancha-club-bb371.web.app/pantalla.html?board=current`.

## Pruebas necesarias

- Publicar un torneo de prueba desde **Pantalla del club**.
- Abrir la pantalla en un segundo monitor o TV.
- Cargar un resultado de eliminatorias y verificar que se actualiza.
- Completar la final y comprobar que aparece el campeón.
- Retirar la publicación al terminar el evento.

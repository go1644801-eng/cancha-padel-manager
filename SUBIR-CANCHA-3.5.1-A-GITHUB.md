# Subir CANCHA 3.5.1 a GitHub

1. Descomprimí `CANCHA-3.5.1-Firebase-Cache-Fix.zip`.
2. En GitHub abrí `go1644801-eng/cancha-padel-manager/CANCHA-Instalable`.
3. Subí el contenido completo de la carpeta `CANCHA-Instalable`, incluidos `.firebaserc` y `.gitignore`; no subas `node_modules` ni `release`.
4. Confirmá el commit en `main`. Conservá el workflow raíz `.github/workflows/release-windows.yml`.
5. Publicá Firebase Hosting desde esta carpeta para que la PWA reciba la invalidación de caché: `npx --yes firebase-tools deploy --only hosting --project cancha-club-bb371`.
6. Creá una GitHub Release con etiqueta `v3.5.1`. La etiqueta debe coincidir con `package.json` (`3.5.1`). Esperá a que Actions termine correctamente.
7. Instalá el nuevo `CANCHA-Padel-Manager-Setup-3.5.1.exe` sobre la versión anterior. Los datos permanecen en el perfil de Windows.

## Prueba de inicio de sesión
- Cerrá todas las ventanas de CANCHA.
- En PWA/web, cerrá pestañas abiertas y volvé a abrir `https://cancha-club-bb371.web.app/`.
- En escritorio, abrí la instalación 3.5.1.
- Si falla, abrí DevTools (Ctrl+Shift+I) y copiá el objeto `CANCHA Firebase runtime` y el error de `identitytoolkit.googleapis.com`. Nunca compartas contraseña ni API key completa.

Esta versión corrige un defecto de caché hallado en 3.5.0. Si el error persiste con 3.5.1, el siguiente paso es inspeccionar la respuesta de red de Identity Toolkit; no hay que volver a cambiar la clave ni las reglas sin evidencia.

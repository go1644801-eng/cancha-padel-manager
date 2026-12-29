# Guía de CANCHA 3.4.3

## Probar sin modificar datos del club

Desde la raíz, ejecutá `npm run demo` y abrí `PROBAR-GRILLA.html`. La demo usa parejas ficticias. Permite avanzar resultados, mostrar zonas y abrir otra ventana.

La aplicación real comparte la base del club. Exportá una copia antes de actualizar. Los torneos de prueba que crees dentro de la aplicación también se sincronizan.

## Windows de 64 bits

Con Node.js 22.12 o posterior e internet, ejecutá desde la raíz:

- `Probar-CANCHA-Escritorio.bat` para abrir Electron en desarrollo.
- `Crear-Instalador-Windows.bat` para compilar en `CANCHA-Instalable/release/`.
- `Probar-CANCHA-Web.bat` para probar la web local con Python 3. Se observó un error de autenticación en localhost. Verificá también el inicio de sesión en el instalador.

## Pantalla pública

El instalador y el sitio web se actualizan por separado. Para cambiar resultados basta con cargar los marcadores en el torneo publicado. La pantalla muestra las zonas hasta que se generan las eliminatorias. Probá el enlace en un navegador actualizado antes del torneo.

Para actualizar el sitio, instalá Firebase CLI con `npm install -g firebase-tools` y ejecutá `firebase login` con una cuenta autorizada. Revisá los archivos de `CANCHA-Instalable/app` y ejecutá `Publicar-Pantalla-Web.bat` desde la raíz. Confirmá únicamente si querés reemplazar el sitio del club completo.

El BAT ejecuta el siguiente comando desde `CANCHA-Instalable`:

```sh
firebase deploy --only hosting --project cancha-club-bb371
```

Las reglas de Firestore se administran por separado. Antes de cambiar permisos, compará las reglas activas con `CANCHA-Instalable/firestore.rules` y guardá una copia. No publiques reglas para actualizar la interfaz.

## Release de Windows

1. Comprobá que la versión de `CANCHA-Instalable/package.json` y su archivo de bloqueo coincidan. Mantené también al día los dos archivos de la raíz.
2. Ejecutá `npm test` y probá el instalador en Windows.
3. Para una versión nueva, creá una etiqueta inédita con el prefijo `v` desde el commit probado. No reutilices `v3.4.3`.
4. Revisá [Actions](https://github.com/go1644801-eng/cancha-padel-manager/actions). El flujo se activa al subir una etiqueta que empieza con `v` y compila desde `CANCHA-Instalable`.
5. En Releases, comprobá que figuren el instalador, su archivo `.exe.blockmap` y `latest.yml`. Desde una instalación anterior, usá **Buscar actualizaciones** y comprobá la versión después de reiniciar.

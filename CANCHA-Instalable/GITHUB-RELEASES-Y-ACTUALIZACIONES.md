# CANCHA 3.3.0 — Actualizaciones mediante GitHub Releases

## Qué queda preparado

- Electron usa `electron-updater` y consulta GitHub Releases al abrir CANCHA.
- También vuelve a buscar cada 4 horas mientras la app está abierta.
- Cuando hay una versión nueva, la descarga en segundo plano. Al terminar pregunta si se reinicia ahora o más tarde.
- Incluye el botón **Buscar actualizaciones** en la barra lateral para hacer una consulta manual.
- Los datos de CANCHA siguen guardados fuera de la carpeta de instalación, en el perfil de Windows (`AppData`). La actualización conserva el mismo `appId` y no borra ese archivo.
- En el padrón, los jugadores con torneos asociados se pueden dar de baja sin perder su historial. Los que nunca participaron en un torneo se pueden eliminar definitivamente. Los inactivos no aparecen en futuras inscripciones y pueden reactivarse.

## Importante sobre GitHub

Para el camino simple y gratuito, el repositorio de GitHub que aloja las Releases debe ser **público**, porque las PCs instaladas descargan los paquetes sin guardar un token secreto. Cualquier persona podrá ver el código y descargar el instalador desde ese repositorio. Los datos del club NO se suben a GitHub: siguen locales en cada PC hasta que se implemente una base en la nube.

No agregues contraseñas, claves privadas, copias JSON del padrón ni datos personales al repositorio.

## Primera configuración

1. Creá una cuenta en https://github.com/ si todavía no tenés.
2. Creá un repositorio **público** llamado `cancha-padel-manager`.
3. Descomprimí todo el paquete.
4. Ejecutá `Configurar-GitHub.bat` y escribí tu nombre de usuario de GitHub. Esto configura `package.json` con el dueño y nombre correctos del repositorio.
5. Subí todo el contenido de esta carpeta al repositorio (incluyendo `.github/workflows/release-windows.yml`). No subas `node_modules`, `release` ni copias de seguridad.
6. En GitHub, abrí **Settings → Actions → General** y asegurate de que el permiso de workflow permita escribir contenido del repositorio (el YAML ya solicita `contents: write`).
7. En GitHub, abrí **Actions** y comprobá que el flujo `Publicar CANCHA para Windows` esté habilitado.

## Publicar una actualización desde casa

Para cada versión nueva:

1. Modificá la app desde tu PC.
2. En `package.json`, aumentá `version` (por ejemplo, de `3.3.0` a `3.3.1`). No reutilices un número de versión ya publicado.
3. Guardá los cambios y subilos (commit/push) al repositorio.
4. Creá y subí una etiqueta Git con el mismo número, por ejemplo `v3.3.1`. Desde GitHub Desktop también podés crear una etiqueta y hacer Push.
5. La acción de GitHub compila el instalador de Windows y publica los archivos de actualización en **Releases**. Esperá a que la acción termine correctamente.
6. La PC del club detecta la nueva versión al iniciar CANCHA o en la próxima comprobación automática (cada 4 horas). Descarga el paquete y muestra un aviso para reiniciar.

La etiqueta debe coincidir exactamente con `package.json`: `version: 3.3.1` → tag `v3.3.1`.

## Primer cambio obligatorio en la PC del club

La versión 3.2.0 anterior no tiene actualizador; no puede actualizarse sola. Hay que instalar **una sola vez** el nuevo `CANCHA-Padel-Manager-Setup-3.3.0.exe` de GitHub Releases ejecutándolo sobre la instalación existente (no hace falta desinstalar primero). La app conserva el mismo ID de aplicación y su base local en AppData. Después de ese primer puente, las futuras versiones se instalan desde GitHub Releases.

Si todavía no se había instalado la versión 3.2.0, instalá directamente la 3.3.0.

## Qué significa trabajar desde casa

Sí: podés modificar el programa desde tu casa, publicar una Release y la PC del club puede descargar esa nueva versión al conectarse a Internet. No hace falta que estés físicamente en el club.

Pero esto **no** permite ver ni cambiar desde casa los jugadores o torneos guardados en la PC del club: el actualizador distribuye el programa, no sincroniza la base de datos. Para compartir los datos entre casa y club habrá que conectar CANCHA a Firebase u otra base en la nube.

## Compilación local (opcional)

En Windows con Node.js 22 o superior, ejecutá `Crear-Instalador-Windows.bat`. Para publicar desde consola, definí `GH_TOKEN` con un token de GitHub que tenga `Contents: read/write` en el repositorio y ejecutá `npm run release:win`. No coloques el token dentro del código ni lo subas al repositorio. La forma recomendada para esta carpeta es el workflow incluido, que utiliza el token efímero `GITHUB_TOKEN` de Actions.

## Nota sobre Windows SmartScreen

El instalador no incluye certificado de firma de código. Windows puede mostrar una advertencia de editor desconocido. La publicación desde GitHub no elimina esa advertencia; para evitarla se necesitaría comprar y configurar un certificado de firma.

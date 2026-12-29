# CANCHA Padel Manager

Gestión de torneos de pádel para Windows. Organizá parejas y zonas, cargá los resultados y seguí las eliminatorias hasta la final.

[Descargar la última versión](https://github.com/go1644801-eng/cancha-padel-manager/releases/latest) · [Guía de instalación y publicación](PUBLICAR-3.4.4.md)

## En el club

1. Descargá el instalador `.exe` desde Releases. Si ya usás CANCHA, exportá una copia de los datos antes de actualizar.
2. Iniciá sesión con una cuenta autorizada. Los cambios del torneo se sincronizan con el club.
3. En **Compartir grilla**, elegí la pantalla según el público.

| Opción | Uso |
| --- | --- |
| Abrir pantalla HDMI | Extender el escritorio de Windows con Win + P y mostrar la grilla en una segunda ventana. |
| Publicar grilla en internet | Compartir partidos y resultados por enlace o QR. Cualquier persona con el enlace puede ver las publicaciones actuales y futuras. |

Al terminar, elegí **Detener publicación** y esperá la confirmación. Cerrar la aplicación deja la grilla publicada.

## Desarrollo

El código de escritorio, la web, las pruebas y la configuración de Firebase están en [CANCHA-Instalable](CANCHA-Instalable/). Los BAT y comandos npm de la raíz ejecutan las tareas de esa carpeta.

Con Node.js 22.12 o posterior, ejecutá `npm test` para probar la lógica y la grilla o `npm run demo` para generar una demostración local con datos ficticios. Consultá la [guía de la 3.4.4](PUBLICAR-3.4.4.md) para compilar o publicar.

Mantené fuera del repositorio las credenciales privadas, los respaldos del padrón y los datos de los torneos.

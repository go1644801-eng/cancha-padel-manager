# CANCHA 3.4.5 — primera etapa de Web Manager (desarrollo)

## Alcance
- Acceso `/admin.html` (redirecciona al administrador compartido con Electron, sin duplicar lógica).
- QR en el resumen de Windows. Inicio de sesión con cuenta Firebase existente y rol admin.
- Barra inferior móvil: Inicio, Jugadores, Zonas, Cuadro, Remoto y Ajustes.
- Misma lógica de inscripciones, clasificación, puntuación, resultados y publicación de la grilla que CANCHA de escritorio.
- Instalación PWA y exportación de respaldo. La importación masiva sigue en Windows.
- La solapa Remoto incorpora el control HDMI de Windows. Véase HDMI-REMOTO-3.4.5.md.
- No incluye todavía personalización de colores y temas visuales.

## Sincronización y migración
- El servidor es la fuente de datos. El navegador no importa sus respaldos locales automáticamente.
- Se introduce `managerState/revision`. Cada edición de padrón o torneo actualiza sus documentos y esa revisión en una sola transacción. Si otro administrador guardó antes, se bloquea la edición local y se ofrece descargarla para revisarla; no se sobrescribe la otra edición.
- El cliente no aplica cambios remotos sobre diálogos o marcadores sin guardar. No hay modo de edición sin conexión confirmado.
- Windows conserva una copia de datos locales distintos; la migración inicial de datos a una nube vacía requiere confirmación explícita.
- La regla de seguridad nueva rechaza escrituras que no incluyan el incremento de revisión (incluidas las de los instaladores anteriores). Hay que coordinar la actualización de todos los equipos. No desplegar estas reglas mientras haya un torneo activo o equipos 3.4.4 que todavía necesiten editar.
- La publicación de Hosting por GitHub no modifica Firestore. Antes de integrar y publicar 3.4.5, planificar el corte, probar las reglas en el emulador y en un proyecto de ensayo, respaldar datos, actualizar los equipos y publicar las reglas nuevas coordinadamente. No fusionar este borrador hasta terminar las demás mejoras y autorizar el despliegue.
- Las transacciones pueden abarcar hasta 399 documentos de datos más la revisión. Una importación muy grande se rechaza sin escribir parcialmente. El refresco consulta el padrón y el historial por revisión; medir consumo Firestore con un club de tamaño real antes de producción.

## Pruebas
- `npm test`: lógica de torneo, publicación, actualizador, transacciones y conflictos.
- `python tests/browser.py`: datos ficticios y Firebase simulado; verifica Windows y acceso móvil.
- El workflow incluye prueba de reglas de Firestore en emulador de proyecto ficticio `demo-cancha-manager`.
- Las pruebas no usan ni modifican los torneos reales del club.

## Nombres de jugadores
- Las altas normales y rápidas, las importaciones y las ediciones del padrón guardan el nombre en mayúsculas, conservando tildes y ñ y unificando espacios. La comparación de duplicados y la búsqueda ignoran la capitalización. Los nombres existentes se muestran normalizados sin una migración masiva de Firestore; los identificadores, estadísticas y datos históricos no se alteran. Los torneos nuevos guardan las etiquetas de sus parejas en mayúsculas y la proyección HDMI/web también las muestra así.

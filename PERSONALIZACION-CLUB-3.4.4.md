# Personalización de la pantalla del club · 3.4.4

- 3+1 PADEL y el escudo con fondo transparente están incorporados por defecto en la grilla pública, HDMI y la demo. La interfaz administrativa y el nombre del instalador siguen siendo CANCHA Padel Manager.
- Junto al nombre del torneo aparece «Organiza: …» a partir del campo Organizador de cada torneo. Si está vacío, se oculta.
- En la barra lateral, **Configuración del club** permite cambiar el nombre y subir una imagen PNG/JPG, ver una vista previa, quitar el escudo o restaurar 3+1 PADEL/CANCHA. Guardar confirma el cambio en Firebase; las pantallas en vivo se actualizan automáticamente (hasta un minuto en compatibilidad REST).
- La identidad es un documento independiente, `publicBoards/branding`. Solo contiene nombre y logo público. Los cambios no modifican el torneo, jugadores, historial ni sus reglas. El nombre y el escudo predeterminados funcionan aun antes de publicar las reglas de personalización.

## Probar primero
1. Abrí `PROBAR-GRILLA.html` para comprobar el nuevo encabezado sin conectar con Firebase.
2. Abrí `Probar-CANCHA-Escritorio.bat` para probar el administrador (usa la base real del club: no cargues partidos ficticios).
3. Abrí la pantalla HDMI de un torneo existente y compará la cabecera, la premiación y Ver cuadro.

## Publicar
1. Verificá que las reglas de Firestore del proyecto coincidan con las del repositorio antes de actualizarlas. La nueva sección habilita exclusivamente la lectura de `publicBoards/branding` y restringe las escrituras a administradores. Si hay cambios manuales en las reglas de producción, integrá solo la nueva sección en vez de sobrescribirlas.
2. Si son iguales, ejecutá `Publicar-Identidad-Club.bat` para desplegar Hosting y reglas. Requiere Firebase CLI con sesión del proyecto. No cambia documentos de torneos ni instala una versión nueva.
3. Comprobá que https://cancha-club-bb371.web.app/pantalla.html muestre 3+1 PADEL y que Configuración del club permita guardar. Recargá con Ctrl+F5 si se conserva la caché.
4. Para actualizar la PC del club, generá un instalador de prueba con `Crear-Instalador-Windows.bat` (o el artefacto de Actions) e instalalo manualmente encima de la versión anterior. No publiques una etiqueta duplicada: el número de versión sigue siendo 3.4.4.

El actualizador automático no detectará una versión con el mismo número ya instalado; no se ha creado otra Release.

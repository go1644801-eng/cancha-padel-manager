# CANCHA 3.4.4

## Cambios para el club

- Nuevo torneo: nombre del organizador (opcional), modo automático, manual o personalizado, distribución de zonas, tipo de sorteo, reglas de clasificación y comienzo del cuadro eliminatorio.
- Zonas: clasificación y partidos en tarjetas de mayor contraste. Los cruces se crean por rondas, dentro del mismo día. El administrador puede modificar los cruces antes de jugar y las decisiones individuales aun en modo automático.
- En modo automático, los cruces priorizan rivales nuevos y, dentro de las posibilidades, parejas con resultados similares. Dos triunfos clasifican y dos derrotas eliminan. El tercer partido es opcional para las parejas ya clasificadas o eliminadas; si se disputa, suma sus resultados a las estadísticas individuales sin revertir la clasificación automática.
- Las cantidades impares se admiten. Se asigna un descanso, sin puntos ni victorias. Una pareja que no alcance dos triunfos o dos derrotas, por ejemplo debido a un descanso, puede quedar pendiente. El organizador resuelve esa situación explícitamente. No se añade una pareja ficticia.
- La llave se adapta al número de clasificados, sin cupo fijo por zona. Puede revisarse antes de iniciar las eliminatorias. La instancia elegida debe admitir todos los clasificados y al menos un partido real; los pases libres no son victorias. El modo manual de clasificación requiere confirmar las decisiones.
- Marcadores: mínimo 6 games y diferencia de al menos 2, sin límite deportivo superior. Con 6–6 se carga un tie-break separado (mínimo 7 y diferencia de 2). En el formato de dos sets se conserva el súper tie-break definitorio a 10 si quedan 1–1. Los puntos del tie-break no son games.
- Los avisos de inscripción se muestran dentro de la ventana, con el fondo difuminado. Los errores de marcador aparecen en la tarjeta.
- Pantalla pública y HDMI: posiciones, resultados, tie-breaks y premiación con copas dorada y plateada. Tras la final se muestra la premiación hasta que el organizador elija mostrar el cuadro. El lector nuevo intenta una consulta de compatibilidad cada 20 segundos cuando la conexión en tiempo real no está disponible, sin acceso al padrón privado.
- Respaldo automático: cuando los datos locales difieren de la nube y podrían reemplazarse, se guarda una copia antes de sincronizar. En Windows, en la carpeta `respaldos` dentro de los datos de CANCHA (normalmente en %APPDATA%). Se conservan hasta 10 copias distintas. La web conserva hasta 10 en su almacenamiento local, sujeto a la cuota del navegador. La exportación e importación manual siguen disponibles. Si no se puede guardar un respaldo necesario, se detiene la sincronización inicial en lugar de perder los datos.

## Antes de actualizar

Exportá una copia de seguridad desde la versión instalada. Terminá o archivá el torneo actual si es posible. Los torneos de versiones anteriores mantienen sus reglas y sus cruces; las reglas nuevas se aplican a torneos nuevos. Actualizá todas las PC organizadoras del club antes de crear un torneo con el nuevo formato. Una aplicación antigua no entiende las rondas dinámicas.

## Prueba

- `npm test`: pruebas de reglas, tamaños, datos públicos, actualización de resultados, respaldos y Electron simulado.
- `npm run demo`: genera PROBAR-GRILLA.html, una demo aislada con datos ficticios, sin Firebase.
- En Actions, una solicitud de cambios ejecuta pruebas de navegador contra datos ficticios y prepara un instalador de prueba de Windows. Descargá **CANCHA-Windows-prueba** cuando la ejecución esté verde.
- El instalador real usa la base del club, incluso para torneos llamados “prueba”. No crear ni borrar un torneo ficticio allí sin hacer un respaldo y coordinar con el club. El BAT web local puede seguir rechazado por las restricciones del proyecto Firebase; no quitarlas como solución.
- Probar en una PC Windows: instalar encima de 3.4.3, iniciar sesión, comprobar padrón e historial, crear un torneo de prueba cuando corresponda, cargar resultados, corregirlos, revisar HDMI y la pantalla en navegador. Verificar específicamente el TV Box.

## Publicación

1. Confirmar las pruebas del instalador. Integrar la rama aprobada en main.
2. Crear la etiqueta nueva **v3.4.4** sobre el commit probado. El flujo de GitHub Actions verifica, compila y publica el instalador y metadatos de actualización.
3. El flujo de Hosting es opcional. Si querés eliminar el paso manual, configurá una credencial de servicio con permisos de despliegue de Hosting para el proyecto, como secreto **FIREBASE_SERVICE_ACCOUNT** en el entorno de GitHub **hosting-production**. Activá la variable de repositorio **CANCHA_HOSTING_AUTO=true**. Configurá protección/aprobación del entorno cuando esté disponible. Nunca subas el JSON de la credencial al repositorio ni lo compartas en el chat.
4. En adelante, una etiqueta de versión que pase las pruebas y publique Windows actualizará solamente Hosting (sin tocar reglas de Firestore). Con la variable desactivada o sin configurar, continuá usando Publicar-Pantalla-Web.bat como antes.
5. Verificá Releases, Actions y el enlace habitual de la pantalla. La grilla nueva sigue usando el esquema público 1 y el mismo enlace. Si falla Hosting, revisá el trabajo correspondiente; el instalador no se publica otra vez.

[Integración oficial de GitHub con Firebase Hosting](https://firebase.google.com/docs/hosting/github-integration?hl=es-419).

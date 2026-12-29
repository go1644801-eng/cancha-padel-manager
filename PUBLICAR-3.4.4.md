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

## Actualización del programa

La versión instalada busca actualizaciones al iniciar y cada cuatro horas. Descarga sin interrumpir el trabajo. El panel inferior de la barra lateral muestra el progreso y, al terminar, permite reiniciar ahora o posponer la instalación hasta cerrar CANCHA.

Antes de instalar, se comprueba que no haya marcadores sin guardar ni cuadros de diálogo abiertos, que Firebase haya confirmado las escrituras pendientes y que se pueda conservar un respaldo local. Si no se cumple, se pospone la instalación. El usuario puede reintentar o cerrar nuevamente sin actualizar. No hay reinicio automático durante el torneo.
La primera actualización desde 3.4.3 utiliza el actualizador anterior. Una compilación de prueba 3.4.4 instalada debe reemplazarse con el instalador oficial, porque ambos tienen el mismo número.

## Publicación automática (Windows y Hosting)

1. Aumentar la versión en los manifiestos y sus archivos de bloqueo, probar los cambios en una rama y abrir un pull request. Actions verifica el código, prueba un torneo ficticio y compila un instalador de prueba.
2. Integrar el cambio aprobado en main. El flujo comprueba si la versión ya está publicada; nunca reemplaza una Release publicada. Cuando es una versión nueva, compila el instalador y verifica sus metadatos.
3. El trabajo de Hosting usa la federación de identidades de Google Cloud, por medio de la cuenta de servicio cancha-github-hosting. La política del proveedor cancha-github/github-actions solo admite el repositorio CANCHA y la rama main. No se necesita una clave privada ni un secreto de GitHub. Solo se solicita el alcance OAuth de Hosting.
4. El flujo prepara, carga y finaliza los archivos estáticos versionados de CANCHA-Instalable/app mediante la API oficial de Hosting. Comprueba los archivos públicos desplegados antes de publicar la Release de Windows. No toca documentos, reglas de Firestore ni autenticación. Si la autorización falla, se detiene antes de publicar Windows.
5. Actions crea una Release en borrador con el instalador, latest.yml y .blockmap, verifica los archivos y la publica con su etiqueta. En caso de un fallo, revisar Actions y reintentar la ejecución correspondiente; nunca reutilizar una etiqueta para otro commit.

Si todavía no están desplegadas las reglas de personalización de la identidad, el nombre y logo predeterminados funcionan, pero guardar cambios desde Configuración del club puede requerir publicar esa sección de reglas por separado. Consultá [Personalización del club](PERSONALIZACION-CLUB-3.4.4.md).

[Documentación oficial de despliegue de Hosting mediante API](https://firebase.google.com/docs/hosting/api-deploy).

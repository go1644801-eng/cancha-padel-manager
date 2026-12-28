# Diagnóstico Firebase — CANCHA 3.5.1

La revisión del paquete 3.5.0 encontró un defecto real en la estrategia de caché: el Service Worker conservaba el nombre `cancha-padel-manager-v3-5` y podía seguir entregando un módulo `firebase-cloud.js` antiguo. La 3.5.1 invalida esa caché, versiona la URL del módulo y solicita actualización de red.

Si el error `auth/api-key-not-valid-please-pass-a-valid-api-key` continúa después de recibir la 3.5.1, no se debe regenerar la clave ni modificar reglas de Firestore a ciegas. Se debe revisar la solicitud que falla en DevTools → Network (dominio `identitytoolkit.googleapis.com`) y el objeto `CANCHA Firebase runtime` de la consola. El diagnóstico de runtime oculta la clave completa.

En una PWA ya instalada, cerrar y reabrir la app después del despliegue. Si el navegador mantiene una pestaña antigua abierta, esa pestaña puede seguir ejecutando el JavaScript que ya tenía cargado hasta que se recargue.

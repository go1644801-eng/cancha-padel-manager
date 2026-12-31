# CANCHA 3.4.5 — Apariencia (tercera etapa de desarrollo)

- Ocho temas: CANCHA clásico, Claro, Oscuro, Rosa suave, Lavanda, Azul océano, Verde bosque y Arena.
- CANCHA Windows: botón **Apariencia** en el lateral. El tema del administrador y el de HDMI se pueden cambiar por separado, incluso con la pantalla cerrada. Las preferencias se guardan en esta PC y sobreviven al cierre de la aplicación.
- CANCHA Web Manager: **Ajustes → Cambiar tema de este dispositivo** (solo este navegador); **Remoto → Apariencia de la TV** cambia el HDMI vinculado, previa confirmación de Windows. El tema seleccionado no modifica el tema de Windows ni el de otros celulares.
- Los ocho temas tienen vista previa; el modo clásico sigue siendo el predeterminado. La grilla pública de Internet continúa con sus colores originales. El oro y la plata de las copas, los iconos de estado y la identidad del club se conservan.
- El protocolo HDMI solo admite identificadores numéricos del 0 al 7. Las reglas de Firestore validan la enumeración y la autorización, sin aceptar CSS ni texto arbitrario. La versión 3.4.5 requiere desplegar las reglas coordinadas; no se modifica el Hosting ni Firestore de producción en esta etapa.
- El selector de `PROBAR-GRILLA.html` permite probar los ocho estilos con datos ficticios, sin conexión, incluidos cuadro, zonas y premiación.
- La comprobación automática de contraste cubre los pares de colores principales de las siete paletas nuevas (mínimo 4,5:1). No equivale a una auditoría integral WCAG. La prueba con una segunda pantalla física en Windows sigue pendiente.

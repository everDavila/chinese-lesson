# Renshi Design System · publicación pública

> **Pendiente (D21).** Nada de esto está publicado.

Ever quiere que el sistema de diseño forme parte de la identidad pública de Renshi, como una página consultable de branding y metodología. Se proponen dos capas a partir de un mismo sistema:
- **Interna:** showcase.html, referencias visuales, decisiones, auditoría, contratos y agente. Solo repositorio/entorno de trabajo.
- **Pública:** public-showcase.html, una presentación editorial con el manifiesto visual, tokens de marca, tipografía, ejemplos de componentes, patrones y demostración interactiva. Sin capturas de trabajo internas ni reglas, rutas de repositorio, auditorías o conflictos.

## Integración propuesta en la app
La ruta pública sugerida es /design-system (con prefijos o traducciones según routing e i18n de Renshi). Confirmar la convención real antes de crearla. Puede enlazarse discretamente desde el footer de la web pública bajo “Diseño” o “Design System”; no añadir a la navegación principal del alumno. La página debe funcionar sin iniciar sesión.

1. Considerar el HTML público un objetivo visual y demo, no un iframe permanente ni una segunda app.
2. Crear una página Next.js en la estructura actual de Renshi, usando layout público, i18n y theme toggle existentes. Derivar colores de globals.css y componentes compartidos. No duplicar tokens productivos ni CSS de la maqueta.
3. Presentar solo valores y patrones aprobados; mientras haya decisiones pendientes, mantener nota “Sistema en evolución” y distinguir demostraciones de componentes en producción.
4. Exponer branding, diseño de producto y experiencia de aprendizaje; no publicar audit, AGENTS.md, .claude, screenshots de laboratorio, IP privada, accesos, información personal, resultados internos o estado de ramas.
5. Mantener una única fuente de datos/tokens y separar el contenido público del documento de trabajo. El catálogo público no es una API de todos los tokens internos. Al evolucionar el sistema, regenerar o adaptar las muestras para que no se desincronicen.
6. Confirmar accesibilidad, móvil, claro/oscuro, navegación, títulos/SEO y que la página no requiera permisos. Solicitar aprobación visual antes de publicar.

No se ha creado ni publicado una ruta en producción; esta es la propuesta y el prototipo HTML. No mezclar este trabajo con la refactorización de Practicar ni con ramas pendientes.

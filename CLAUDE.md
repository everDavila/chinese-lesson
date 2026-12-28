# Instrucciones para Claude Code — chinese-lesson

Antes de responder, **lee y obedece [`VOZ.md`](VOZ.md)**: es la fuente única de
cómo Ever quiere que le hablen (idioma, tono, registro).

Para el contexto técnico del proyecto, lee también [`AGENTS.md`](AGENTS.md)
(fuente de verdad compartida entre agentes).

## Interfaz: el Design System es un sistema vivo

Regla de Ever (2026-12-28). Vale para toda tarea que cree, revise o cambie una pantalla, componente, flujo,
ejercicio, estado o juego:

1. **Lo primero que haces es cargar la skill `renshi-ui`**, antes de leer el código y antes de responder. También si
   solo te piden una opinión, una idea o una crítica («se ve plano», «¿qué le cambiarías?», «mejóralo»), y aunque no
   nombren el Design System. No opines y prometas consultarlo después. La skill parte de
   [`design-system/README.md`](design-system/README.md) y [`decisions.md`](design-system/decisions.md). Para una pantalla
   nueva, un cambio de jerarquía o una revisión compleja, usa además el agente `renshi-design-director`.
2. **Di el nivel de expresividad** en toda propuesta: Concentración, Acompañamiento o Inmersión, y por qué. Es
   obligatorio (D22). No autoriza a rediseñar ni a migrar pantallas.
3. **Reutiliza** los componentes y tokens que existen, y di qué oportunidades de mejora del sistema viste.
4. **No cambies el estándar por tu cuenta** para resolver una pantalla. Toda decisión visual nueva la aprueba Ever.
5. **Actualiza al aprobar:** cuando Ever apruebe un componente, patrón o decisión, la documentación y los catálogos
   HTML se actualizan en ese mismo cambio.
6. **Alcance pequeño:** la pantalla pedida y una o dos hermanas. En un ajuste menor basta la skill.

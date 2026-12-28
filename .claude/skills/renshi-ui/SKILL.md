---
name: renshi-ui
description: Dirección visual, diseño de producto y criterio pedagógico de Renshi. Cargar SIEMPRE y ANTES de responder cuando el pedido toque cómo se ve o se usa una pantalla, ejercicio, juego, ficha, lectura, feedback o componente, aunque solo pidan una opinión y no nombren el Design System («se ve plano», «¿qué le cambiarías?», «mejóralo», «haz una maqueta», «rediseña», «arregla el botón»). También antes de escribir o cambiar JSX, Tailwind o CSS de la app.
---
# Método Renshi UI

Aplica este método a la tarea actual, sin cargar todo el repositorio. Lee las secciones necesarias de:
- design-system/README.md y design-system/decisions.md, siempre: qué documento manda, qué está aprobado y qué es propuesta.
- design/practicar/elegir/prototipo.html, renderizado con el script de abajo: es la referencia visual principal de Practicar, el estilo que Ever eligió. El catálogo showcase.html es una reinterpretación; si difieren, manda el prototipo.
- design-system/editorial-direction.md: por qué funciona ese estilo; preservar retículas, líneas finas, serif, superficies planas, hanzi y feedback contextual.
- design-system/foundations.md y design-system/design-judgment.md para identidad y criterio.
- design-system/components.md y design-system/learning-patterns.md para composición y estados.
- design-system/quality-gate.md para comprobar la entrega.

## Trabajo
1. **Contexto.** Identifica quién usa la pantalla, objetivo, habilidad, nivel, soporte, estado y restricciones. Busca los extremos del contenido real en contenido/ (palabra y significado más largos y más cortos) y todas las direcciones del ejercicio: suelen cambiar el diseño. Lee referencias existentes y la implementación relevante.
   **Di el nivel de expresividad** (D22, obligatorio; design-system/foundations.md): Concentración, Acompañamiento o Inmersión, con una razón ligada a lo que hace el alumno. Se elige por la intención, no por el módulo, y puede cambiar entre la pregunta y el cierre. No cambia tokens, controles ni el significado del feedback. Medidas, variantes y composiciones por nivel siguen pendientes (D24): el nivel no autoriza a rediseñar ni a migrar.
2. **Cuestionar.** ¿Hace falta esta pantalla, este paso, esta frase? ¿El problema es visual, o la pantalla pide dos cosas a la vez? Si el encargo apunta mal, dilo antes de dibujar.
3. **Explorar.** En una pantalla nueva o un cambio de dirección, piensa dos o tres direcciones que se distingan en la idea (qué protagoniza, cómo se recorre, qué gesto pide), no en el color. Descarta primero la que harías para cualquier app. Elige una y defiéndela; las otras se cuentan en una línea.
4. **Jerarquía.** Un protagonista y tres niveles como mucho; entre el protagonista y el texto, saltos de 3 a 6 veces. Encuentra el elemento principal. Elimina ruido, reagrupa contenido, define un orden de lectura y crea contraste por tamaño, espaciado y alineación.
5. **Diseño.** Utiliza componentes y tokens del producto. La coherencia no exige que todas las pantallas tengan la misma composición. La cuadrícula editorial no se exige a todo Practicar (D28): diálogos, escritura, escucha y otros tienen composición propia. En reconocimiento de 4 alternativas, si ayuda a aprender, partir de la cuadrícula editorial 2×2 con bordes compartidos; definir excepciones por longitud, tipo y ancho. Elige la familia de layout por tarea. No inventes funciones, logros, ayudas o textos de relleno. Aporta una idea visual memorable si realmente ayuda.
6. **Estados.** Diseña la interacción completa cuando sea pertinente: inicial, selección, comprobación, respuesta, pista, error, progreso y cierre. El fallo es donde se aprende: merece la mejor composición. Lo que se toca no cambia de sitio al corregir. No adelantes la solución.
7. **Entrega.** Empieza por una línea: «Nivel: … porque …». Separa lo aprobado de lo que propones. Si el usuario solicita maqueta, entrega HTML funcional o prototipo navegable. Si solicita código, usa el stack existente, conserva la lógica y los recursos, no copies CSS de demostración.
8. **Verificación.** Renderiza en móvil y escritorio, claro y oscuro, con el script de abajo; mira las capturas con Read, pásales la crítica de design-judgment.md, corrige y vuelve a renderizar. Comprueba el flujo. Si el entorno no permite hacerlo, dilo y limita tu conclusión.
9. **Sistema vivo.** Di qué oportunidades de mejora encontraste: piezas repetidas, reglas que no alcanzan, componentes que se quedan cortos. Toda decisión visual nueva la aprueba Ever; no cambies el estándar para resolver una pantalla. Cuando Ever apruebe un componente, patrón o decisión, actualiza en ese mismo cambio la documentación y los catálogos, según «Cómo cambia el estándar» en design-system/README.md, y la bitácora. No sobreescribas archivos ni hagas merges sin permiso.

Cuando una pantalla nueva o un cambio de dirección amerite evaluación independiente, usa el agente renshi-design-director desde la sesión principal. No invoques una cadena de agentes para un cambio menor. En el subagente realiza tú la revisión, sin volverte a invocar.

## Prototipo y capturas

Desde la raíz del checkout, con la carpeta de trabajo fuera de Git (el scratchpad de la sesión):

```bash
P=.claude/skills/renshi-ui/scripts/prototipo.mjs
node $P nuevo <carpeta>/pantalla.html "Título"       # HTML con los tokens reales de globals.css
node $P ver <carpeta>/pantalla.html <carpeta>/capturas --estados inicial,acierto,fallo
node $P ver http://localhost:3000/lab <carpeta>/capturas     # una pantalla de la app
```

- `ver` saca 360×640, 390×844, 1024×768 y 1280×800, en claro y oscuro, por estado, con una hoja de contacto por tamaño y
  tema. Opciones: `--sesion <estado de Playwright>`, `--completa`.
- Avisa de desborde, recortes, botones de menos de 48 px en móvil y fuentes sin cargar. No mide contraste.
- El estado llega como `location.hash` y queda en `<html data-estado="…">`.
- Para enseñar un prototipo a Ever, la sesión principal lo sube como artefacto privado; el agente entrega la ruta.
- No levantes un servidor si ya hay uno ni pares los de otras sesiones.

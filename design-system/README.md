# Renshi Design System

Sistema vivo: se consulta en cada trabajo de interfaz y se actualiza cuando Ever aprueba algo nuevo. Llegó
como paquete v0.2 el 2026-12-28 y se reconcilió ese día con las decisiones del repositorio. Versión actual: v0.3.

**Regla obligatoria (D22):** toda propuesta de interfaz dice su nivel de expresividad: Concentración, Acompañamiento o
Inmersión. Están en [foundations.md](foundations.md).

## Qué manda, de mayor a menor

1. Lo que Ever decide, escrito en [DECISIONES.md](../DECISIONES.md).
2. [AGENTS.md](../AGENTS.md), [REGLAS-DESARROLLO.md](../REGLAS-DESARROLLO.md) y, para «¿Cómo se lee?» y el
   feedback de Practicar, [DIRECCION-VISUAL.md](../design/practicar/DIRECCION-VISUAL.md).
3. Lo marcado **Aprobado** en [decisions.md](decisions.md).
4. El resto de esta carpeta: propuestas. Orientan un prototipo; no autorizan a cambiar la app ni el estándar.

Los valores técnicos (color, radio, fuente) viven en `src/app/globals.css`. Aquí se explican, no se redefinen.

## Archivos

| Archivo | Para qué |
|---|---|
| [decisions.md](decisions.md) | Qué está aprobado y qué falta decidir. Se lee siempre |
| [editorial-direction.md](editorial-direction.md) | Paper & Ink, la dirección preferida de Practicar |
| [foundations.md](foundations.md) | Identidad, color, tipografía, espacio, anchos |
| [components.md](components.md) | Piezas que existen y piezas propuestas |
| [learning-patterns.md](learning-patterns.md) | Ejercicios, feedback, lecturas, juegos, Xiaomo |
| [design-judgment.md](design-judgment.md) | Cómo se juzga una propuesta |
| [quality-gate.md](quality-gate.md) | Comprobaciones antes de entregar |
| [showcase.html](showcase.html) | Catálogo interno, con las capturas de referencia |
| [public-showcase.html](public-showcase.html) | Catálogo para publicar algún día; hoy no está en la web |
| [publication.md](publication.md) | Propuesta para publicarlo |
| [tokens-preview.css](tokens-preview.css) | Copia legible de los tokens de los catálogos. La app no la importa |
| [CHANGELOG.md](CHANGELOG.md) | Qué cambió en el sistema y cuándo |

**Referencia visual principal de Practicar:** el [prototipo de «Elegir»](../design/practicar/elegir/prototipo.html), el estilo
que Ever eligió. Los catálogos lo reinterpretan; si difieren, manda el prototipo. El inventario del código es
[RENSHI-DESIGN-AUDIT.md](../RENSHI-DESIGN-AUDIT.md).

## Cómo cambia el estándar

1. **Detectar.** Si una pantalla no encaja con el sistema, o una pieza se repite o se queda corta, se anota en la
   entrega como oportunidad de mejora. No se arregla cambiando la regla por cuenta propia.
2. **Proponer.** Se le muestra a Ever, con prototipo si es visual, y se registra en `decisions.md` como **Pendiente**.
3. **Aprobar.** Solo Ever, de forma explícita. Un prototipo que gusta no aprueba cada una de sus medidas.
4. **Registrar.** En el mismo cambio que lo aprobado:
   - siempre: `decisions.md`, `CHANGELOG.md` y, si es una regla, `DECISIONES.md`;
   - el documento del tema (`foundations`, `components`, `learning-patterns` o `editorial-direction`);
   - los dos catálogos HTML si cambia algo que ellos muestran, y `tokens-preview.css` si cambia un token;
   - la regla anterior que quede contradicha, para que no sobrevivan dos versiones.
5. **Programar** es otro paso y necesita su propio GO. Al llegar a producción, `decisions.md` pasa de «falta código»
   a «en producción».

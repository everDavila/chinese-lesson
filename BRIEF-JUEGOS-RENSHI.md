# Brief: la sección Juegos de Renshi («El taller»)

> Marco común de los juegos: propósito, historia, sistema de sellos y reglas de enganche. Cada juego
> tiene además su propio brief (`BRIEF-<NOMBRE>.md`). Estado: **marco propuesto y aceptado por Ever**
> («adelante con tus recomendaciones», 2026-12-08); las piezas con ⚠ siguen abiertas. Se valida con
> un prototipo de vistas antes de programar nada.

## Por qué existe

Ever vio los dos primeros juegos (Cazador de tonos, Ensambla el hanzi) «planos, no enganchan, más
ejercicio que juego». Es cierto y tiene causa: se construyeron desde la mecánica pedagógica y no desde
el enganche. Auditoría con la skill [diseno-juegos-renshi](.claude/skills/diseno-juegos-renshi/SKILL.md):

| | Micro (cada acción) | Meso (la sesión) | Macro (lo que se queda) |
|---|---|---|---|
| **Cazador de tonos** (en producción) | Verbo parcial (arrastrar el eco). **Sin efectos de sonido ni tacto.** | Apuesta parcial (vidas y reloj reales, pero sin multiplicador). Gancho parcial (repaso de lo fallado, récord local). | ✗ Nada persiste salvo un récord en el navegador. ✗ Sin historia. |
| **Ensambla el hanzi** (prototipo v2) | Verbo parcial (colocar piezas). ✗ Sin sonido. | ✗ Sin apuesta. Gancho parcial (vuelve el carácter en Memoria). | ✗ Nada persiste. ✗ Sin historia. |

Conclusión: la capa macro no existe y las otras dos están a medias. Tres capas, no una: las insignias
sobre un momento a momento aburrido son pegatinas.

## Qué es la sección

- **Juegos va aparte de Practicar.** Practicar es ejercicio con repaso espaciado y puede ser sobrio.
  Juegos es otra sección con identidad propia (la llamamos **El taller**). Entrada propia en la barra
  inferior (quinta pestaña: Inicio, Aprende, Practicar, **Taller**, Perfil; ⚠ comprobar que cabe a 360 px).
- **Los juegos no alimentan el repaso espaciado.** Jugar no mueve el SRS (mezclarlos movería el
  repaso sin motivo; igual que Tonos). Se juega con caracteres que se estudian; dominarlos se
  demuestra en Practicar.

## Historia y propósito

**Premisa:** eres aprendiz de un grabador de sellos. El taller guarda **«El libro de los caracteres»**,
con las páginas en blanco. Cada vez que dominas un grupo de caracteres (una familia, la comida…),
estampas su **sello** en el libro. El propósito del jugador es uno y se entiende en una frase:
**completar tu libro.**

- Los **juegos son los capítulos** del taller: *Tonos* (Cazador), *Piezas* (Ensambla)… Cada capítulo
  es una forma de jugar con los caracteres de un sello.
- El progreso de la historia **es** el aprendizaje real: un sello solo se estampa cuando los
  caracteres están dominados de verdad. La historia nunca avanza por jugar mucho.
- **Sin Xiaomo de protagonista.** El taller y los sellos llevan la historia. Un cameo de Xiaomo al
  estampar un sello (evento `achievement.milestone`, animación `ink-reassemble`, ambos definidos y
  sin usar) es ⚠ **decisión pendiente de Ever**; la regla de la mascota no cambia mientras tanto.
- Por qué sellos: el sello 墨 ya es el emblema de Xiaomo y la marca de Renshi; el grabado de sellos
  es parte de la cultura que se enseña; y un sello es un objeto coleccionable con identidad.

## Sistema de sellos (insignias)

Reglas, para que coleccionar funcione y no sea una pegatina:

1. Ligados a **dominio real**, no a «jugaste cinco veces». La mejor motivación es sentir competencia.
2. **Huecos visibles**: lo que falta se ve como silueta; ver el hueco es el motor de completar.
3. **Varios tipos**, pocos al inicio y bien hechos.
4. El desbloqueo es **un momento** (se estampa, suena, se queda en el libro), no una notificación.
5. Un sello **te dice qué hacer ahora**: qué caracteres te faltan y cómo jugar con ellos.

| Tipo | Qué premia | De dónde sale | Primer corte |
|---|---|---|---|
| **Maestría** (por tema) | Dominar todos los caracteres de un grupo (Familia, Comida…) | Etapa «dominada» de cada palabra, ya calculada del avance (`student_events`, ver [docs/DISENO-AVANCE-ESTUDIANTE.md](docs/DISENO-AVANCE-ESTUDIANTE.md)) | **Sí**, derivado, sin migración |
| **Constancia** | Racha de días | `week-streak` y la racha que ya existen | **Sí**, derivado |
| **Habilidad** | Ronda perfecta, tono dibujado sin error | Eventos de juego (hoy no se guardan) | Después, exige migración |
| **Exploración** | Probar cada juego | Eventos de juego | Después, exige migración |
| **Marco dorado** ⚠ | Estampar un sello **y** armar sus caracteres sin error en un juego | Maestría + evento de juego | Después |

El marco dorado es la respuesta a una tensión real: si los juegos no alimentan el repaso y el sello
sale de Practicar, jugar no premia directamente. El dorado le da al juego algo propio que ganar. Si el
prototipo muestra que no basta, la salida es dejar que los juegos cuenten como repaso (⚠ decisión mayor).

## Reglas de enganche para cada juego

Resumen del checklist de la skill (versión completa allí):

- **Verbo físico**: dibujar, arrastrar con peso, lanzar. No «elegir una de cuatro».
- **Sonido y tacto** en cada acción (WebAudio; vibración solo en Android).
- **Apuesta real**: racha con multiplicador visible o recurso que se agota.
- **Gancho al terminar**: «casi» (a N de un sello), revancha en un toque, reto del día.
- **Cada juego apunta a un sello**: «Jugar con estos caracteres» desde el detalle del sello.
- Puntos pequeños y secundarios (decisión de Ever); el titular es el avance hacia el sello.

## Qué validar con el prototipo de vistas

Página con cinco vistas (Taller, Libro de sellos, detalle de un sello, estampar, final con gancho).

| Hipótesis | Señal buena |
|---|---|
| H1. Completar el libro da ganas de volver | Quien lo ve pregunta cuántos sellos hay o cuál falta |
| H2. El sello dice qué jugar | Va del detalle del sello a un juego sin buscarlo |
| H3. Estampar se siente recompensa | Quiere repetirlo; el sonido y la animación suman |
| H4. «Casi» y revancha enganchan | Toca «Revancha» sin pensar |
| H5. Una quinta pestaña cabe y se entiende | Encuentra «El taller» sin ayuda |

Los umbrales los fija Ever tras verlo.

## Decisiones tomadas y abiertas

| # | Decisión | Estado |
|---|---|---|
| 1 | Juegos aparte de Practicar y del repaso; progresión propia de sellos | Tomada (2026-12-08) |
| 2 | La historia no tiene a Xiaomo de protagonista | Tomada |
| 3 | Sellos derivados de datos existentes en el primer corte, sin migración | Tomada |
| 4 | Cameo de Xiaomo al estampar un sello | ⚠ Abierta (exige tu OK y actualizar la regla de la mascota) |
| 5 | Marco dorado y sellos de habilidad/exploración | ⚠ Abierta (exigen guardar eventos de juego) |
| 6 | ¿Los juegos cuentan alguna vez como repaso? | ⚠ Abierta, no por ahora |
| 7 | Reto del día (mismo para todos) | ⚠ Abierta (necesita servidor o semilla por fecha) |
| 8 | Nombres: «El taller», «El libro de los caracteres», «sellos» | ⚠ Provisionales |

## Contenido y datos

- Un sello de maestría es un **conjunto de caracteres curado**. Los primeros salen de la partida
  inicial de Ensambla (妈 爸 奶 孩 = Familia; 菜 饭 喝 饺 苹 = Comida…). Los temas y sus caracteres
  los revisa una persona con rol de curación (política de contenido); hasta entonces, borrador.
- Los significados que se muestren siguen la regla de aviso de `unreviewed`.
- Español neutro. Licencias y atribución: Make Me a Hanzi (LGPL-3.0-or-later), Gushi (CC BY-SA 4.0).

## Fuera de alcance del primer corte

Ranking global o por clase, reto del día, sellos de habilidad y marco dorado, que los juegos cuenten
como repaso, animación de Xiaomo, tienda o monedas, multijugador.

## Camino técnico

1. **Validar** el prototipo de vistas (este brief lo acompaña).
2. **Decidir** las preguntas abiertas 4 a 8 que bloqueen.
3. **Sección Taller** (rama propia): portada, Libro de sellos y detalle, con sellos de maestría y
   constancia **derivados** de `student_events` y las etapas (sin tabla nueva). Cuidado con el costo
   de la consulta: el progreso por temas ya tuvo un problema de rendimiento (índice por `sense_id`).
4. **Pasar los juegos a capítulos**: «Jugar con estos caracteres» y el final con gancho.
5. **Sonido y tacto** en los juegos (una utilidad común de efectos sobre WebAudio).
6. Solo si la validación lo pide: eventos de juego y migración (habilidad, exploración, dorado).

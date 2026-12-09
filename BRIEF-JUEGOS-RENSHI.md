# Brief: la sección Juegos de Renshi

> Marco común de los juegos: propósito de la sección, insignias y reglas de enganche. **La historia y el
> propósito de cada juego van en el brief de ese juego** (`BRIEF-<NOMBRE>.md`), no aquí. Estado: marco
> propuesto y aceptado por Ever («adelante con tus recomendaciones», 2026-12-08 y 2026-12-09); las piezas
> con ⚠ siguen abiertas. Se valida con un prototipo de vistas antes de programar nada.

## Por qué existe

Ever vio los dos primeros juegos (Cazador de tonos, Ensambla el hanzi) «planos, no enganchan, más
ejercicio que juego». Es cierto y tiene causa: se construyeron desde la mecánica pedagógica y no desde
el enganche. Auditoría con la skill [diseno-juegos-renshi](.claude/skills/diseno-juegos-renshi/SKILL.md):

| | Micro (cada acción) | Meso (la sesión) | Macro (lo que se queda) |
|---|---|---|---|
| **Cazador de tonos** (en producción) | Verbo parcial (arrastrar el eco). **Sin efectos de sonido ni tacto.** | Apuesta parcial (vidas y reloj reales, pero sin multiplicador). Gancho parcial (repaso de lo fallado, récord local). | ✗ Nada persiste salvo un récord en el navegador. ✗ Sin historia ni propósito propios. |
| **Ensambla el hanzi** (prototipo v2) | Verbo parcial (colocar piezas). ✗ Sin sonido. | ✗ Sin apuesta. Gancho parcial (vuelve el carácter en Memoria). | ✗ Nada persiste. ✗ Sin historia ni propósito propios. |

Conclusión: la capa macro no existe y las otras dos están a medias. Tres capas, no una: las insignias
sobre un momento a momento aburrido son pegatinas.

## Qué es la sección

- **Juegos** es una pestaña propia de la barra inferior (quinta: Inicio, Aprende, Practicar, **Juegos**,
  Perfil; ⚠ comprobar que cabe a 360 px), **aparte de Practicar**. Practicar es ejercicio con repaso
  espaciado y puede ser sobrio; Juegos tiene que enganchar.
- **Los juegos no alimentan el repaso espaciado.** Jugar no mueve el SRS (mezclarlos movería el repaso
  sin motivo; igual que Tonos). Se juega con caracteres que se estudian; dominarlos se demuestra en
  Practicar.
- **Propósito común en una frase:** *domina temas y juega para ganar insignias; completa tu colección.*

## Historia y propósito: de cada juego

La historia **no es global**. Cada juego nuevo trae la suya al planearse (paso 1 del proceso) y la
escribe en su brief, en una sección «Historia y propósito» que responde dos preguntas en una frase:
*¿por qué juega alguien esto?* y *¿qué completa o gana?* Esa historia puede apoyarse en la cultura que se
enseña, pero tiene que ser **el propósito del jugador**, no decoración, y el avance del juego debe
coincidir con el aprendizaje real.

- Cazador de tonos ya tiene la suya, como **La radio de Xiaomo**: [BRIEF-LA-RADIO.md](BRIEF-LA-RADIO.md).
  Pendiente: Ensambla el hanzi. Se escribe cuando se rediseñe.
- **Sin Xiaomo de protagonista** en la sección, salvo excepción: en La radio de Xiaomo sí lo es
  (Ever, 2026-12-09), y cada juego decide. Un cameo al conseguir una insignia (evento
  `achievement.milestone`, animación `ink-reassemble`, ambos definidos y sin usar) es ⚠ **decisión
  pendiente de Ever**; la regla de la mascota no cambia mientras tanto.

## Vocabulario (validado con Ever en el prototipo)

| Se dice | No se dice | Qué es |
|---|---|---|
| **Juegos** | El taller | La sección y la pestaña |
| **Insignia** | Sello | Un logro; conserva el aspecto de sello rojo, que fue lo que sí se entendió |
| **Mi colección** | El libro | Todas las insignias, con los huecos visibles |
| **Conseguir** una insignia | Estampar | El momento del desbloqueo, con animación y sonido |

Lección: «El taller», «sellos» y «estampar» no se entendieron. Se muestra antes de explicar y se usan las
palabras de Ever; toda palabra nueva lleva una línea de explicación donde aparece.

## Sistema de insignias

Reglas, para que coleccionar funcione y no sea una pegatina:

1. Ligadas a **dominio real**, no a «jugaste cinco veces». La mejor motivación es sentir competencia.
2. **Huecos visibles**: lo que falta se ve como silueta; ver el hueco es el motor de completar.
3. **Varios tipos**, pocos al inicio y bien hechos.
4. Conseguirla es **un momento** (la insignia se asienta, suena, se queda en la colección), no una
   notificación.
5. Una insignia **te dice qué hacer ahora**: qué caracteres te faltan y cómo jugar con ellos.

| Tipo | Qué premia | De dónde sale | Primer corte |
|---|---|---|---|
| **Maestría** (por tema) | Dominar todos los caracteres de un tema (Familia, Comida…) | Etapa «dominada» de cada palabra, ya calculada del avance (`student_events`, ver [docs/DISENO-AVANCE-ESTUDIANTE.md](docs/DISENO-AVANCE-ESTUDIANTE.md)) | **Sí**, derivado, sin migración |
| **Constancia** | Días seguidos practicando | `week-streak` y la racha que ya existen | **Sí**, derivado |
| **Habilidad** | Retos dentro de un juego (ronda perfecta, tono sin error) | Eventos de juego (hoy no se guardan) | Después, exige migración |
| **Insignia dorada** ⚠ | Conseguir la insignia **y** jugar sin ningún error con sus caracteres | Maestría + evento de juego | Después |

La insignia dorada responde a una tensión real: si los juegos no alimentan el repaso y la insignia sale
de Practicar, jugar no premia directamente. La dorada le da al juego algo propio que ganar. Si el
prototipo muestra que no basta, la salida es dejar que los juegos cuenten como repaso (⚠ decisión mayor).

## Reglas de enganche para cada juego

Resumen del checklist de la skill (versión completa allí):

- **Verbo físico**: dibujar, arrastrar con peso, lanzar. No «elegir una de cuatro».
- **Sonido y tacto** en cada acción (WebAudio; vibración solo en Android).
- **Apuesta real**: racha con multiplicador visible o recurso que se agota.
- **Gancho al terminar**: «casi» (a N de una insignia), revancha en un toque, reto del día.
- **Cada juego apunta a una insignia**: «jugar con los caracteres de esta insignia».
- **Historia y propósito propios**, en una frase.
- Puntos pequeños y secundarios (decisión de Ever); el titular es el avance hacia la insignia.

## Qué validar con el prototipo de vistas

Página con cinco vistas (Juegos, Mi colección, una insignia, conseguir una insignia, así termina una
partida). Versión 2, con el vocabulario nuevo.

| Hipótesis | Señal buena |
|---|---|
| H1. Se entiende qué es una insignia y cómo se gana | Lo explica sin ayuda |
| H2. Completar la colección da ganas de volver | Pregunta cuántas hay o cuál falta |
| H3. La insignia dice qué jugar | Va del detalle de la insignia a un juego sin buscarlo |
| H4. Conseguir una insignia se siente recompensa | Quiere repetirlo; el sonido y la animación suman |
| H5. «Casi» y «Revancha» enganchan | Toca «Revancha» sin pensar |
| H6. Una quinta pestaña, «Juegos», cabe y se entiende | La encuentra sin ayuda |

H1 y H6 ya tuvieron una primera lectura con la versión 1: el vocabulario («taller», «sello», «estampar»)
**no** se entendía; se cambió. Los umbrales los fija Ever tras verlo.

## Decisiones tomadas y abiertas

| # | Decisión | Estado |
|---|---|---|
| 1 | Juegos aparte de Practicar y del repaso; progresión propia de insignias | Tomada (2026-12-08) |
| 2 | **La historia y el propósito son de cada juego**, no globales | Tomada (2026-12-09) |
| 3 | Sin Xiaomo de protagonista en la sección | Tomada; **excepción** en La radio de Xiaomo (2026-12-09). La regla de la mascota en `AGENTS.md` sigue sin actualizar |
| 4 | Insignias derivadas de datos existentes en el primer corte, sin migración | Tomada |
| 5 | Vocabulario: Juegos, insignia, Mi colección, conseguir | Tomada (2026-12-09) |
| 6 | Cameo de Xiaomo al conseguir una insignia | ⚠ Abierta (exige tu OK y actualizar la regla de la mascota) |
| 7 | Insignia dorada y insignias de habilidad | ⚠ Abierta (exigen guardar eventos de juego) |
| 8 | ¿Los juegos cuentan alguna vez como repaso? | ⚠ Abierta, no por ahora |
| 9 | Reto del día (mismo para todos) | ⚠ Abierta (necesita servidor o semilla por fecha) |

## Contenido y datos

- Una insignia de maestría es un **conjunto de caracteres curado**. Los primeros salen de la partida
  inicial de Ensambla (妈 爸 奶 孩 = Familia; 菜 饭 喝 饺 苹 = Comida…). Los temas y sus caracteres los
  revisa una persona con rol de curación (política de contenido); hasta entonces, borrador.
- Los significados que se muestren siguen la regla de aviso de `unreviewed`.
- Español neutro. Licencias y atribución: Make Me a Hanzi (LGPL-3.0-or-later), Gushi (CC BY-SA 4.0).

## Fuera de alcance del primer corte

Ranking global o por clase, reto del día, insignias de habilidad e insignia dorada, que los juegos cuenten
como repaso, animación de Xiaomo, tienda o monedas, multijugador.

## Camino técnico

1. **Validar** el prototipo de vistas (este brief lo acompaña).
2. **Decidir** las preguntas abiertas que bloqueen.
3. **Sección Juegos** (rama propia): portada, Mi colección y detalle, con insignias de maestría y
   constancia **derivadas** de `student_events` y las etapas (sin tabla nueva). Cuidado con el costo de la
   consulta: el progreso por temas ya tuvo un problema de rendimiento (índice por `sense_id`).
4. **Pasar los juegos a la sección**: «jugar con estos caracteres» y el final con gancho; cada uno con su
   historia y propósito en su brief.
5. **Sonido y tacto** en los juegos (una utilidad común de efectos sobre WebAudio).
6. Solo si la validación lo pide: eventos de juego y migración (habilidad, dorada).

# Cambios del Design System

Una entrada por cada cambio aprobado por Ever: qué cambió, su ID en decisions.md y qué catálogos se tocaron.

## 2026-12-31 · «Clase de hoy» como hoja que se escribe
- Aprobada D55. learning-patterns al día. Catálogos: sin cambios (no muestran la clase).
- Pieza nueva: `class-sheet` (`cla-`), para Inicio, la parada entre ejercicios y `/lab/clase`. `StudentGreeting` acepta `expression` y `className`.
- Se borran `study-answer.tsx` y `dimension-art.tsx`, sin uso desde D53 y D52.

## 2026-12-30 · Fuera el piloto «Preguntar en la ficha»
- GO de Ever. Se retiran `AskWord` y `AiAnswer`, que ya solo usaba el piloto. learning-patterns al día. Catálogos: sin cambios.

## 2026-12-30 · «Repasar» es una tarjeta de dos caras
- Aprobada D53, que reemplaza D49. learning-patterns al día. Catálogos: sin cambios (no muestran «Repasar»).
- Piezas en `study-card.css` (`tar-`). El revés reutiliza `FichaEstudio`, que acepta `favorites` (corazón por frase); `ExampleSentence` acepta `action`. `study-answer.tsx` queda sin uso.
## 2026-12-30 · Practicar se empieza por el ejercicio
- Aprobada D54: salen la fila «O empieza por las palabras», «Elegir por tiempo» y «Mejor repaso con tarjetas las que ya vi». learning-patterns y DIRECCION-VISUAL.md al día. Catálogos: sin cambios (no muestran la entrada).
- Se retiran `.pra-words`, `.pal-how` y `.pal-link`; `.pal-only` ocupa su renglón.

## 2026-12-30 · La entrada de Practicar como hoja de caligrafía
- Aprobada D52. learning-patterns y DIRECCION-VISUAL.md suman el caso. Catálogos: sin cambios (no muestran la entrada).
- Piezas en `practice-hub.css`: `pra-` (la página y sus casillas) y `pal-` (la hoja para elegir). Reutiliza `RiceLines`, `Button` y `Xiaomo`. Se retiran `.dim-card` y `.dim-chip`; `dimension-art.tsx` queda sin uso.
## 2026-12-30 · La ficha y las tarjetas, sin IA
- Pedido de Ever: la IA queda para lo de gramática. Salen «Explicar» y «¿Tienes una duda…?»; el matiz vuelve a su apartado, «Matiz». learning-patterns al día. Catálogos: sin cambios (no los mostraban). Se retira `ExplainWord`.

## 2026-12-29 · Un mismo cierre para todos los ejercicios
- Aprobadas D25 (el cierre común) y D51 (ocho reacciones de Xiaomo). Catálogos: sin cambios (no muestran el resumen).
- Pieza nueva: `ResultsSheet` (`practice/results-sheet.tsx`), la hoja con sus grupos y renglones, que comparten todos los cierres. Se retira `PracticeFinished`.
- `result-mood.ts` decide la cara; `ResultsLayout` cambia `calm` por `mood`. Faltan dos dibujos: `design/xiaomo/EXPRESIONES-PENDIENTES.md`.

## 2026-12-29 · «Responde» como diálogo escrito
- Aprobada D50. learning-patterns suma el caso. Catálogos: sin cambios (no muestran «Responde»).
- Reutiliza `NotebookOption`, `VoiceDrop`, `FeedbackPanel` compacto y la hoja del resumen (`ResultsLayout` con `aside`). `Words` avisa con `data-mark` de lo marcado que no se toca. El diálogo vive en `reply-game.css`.

## 2026-12-29 · Foco de teclado visible en el anillo dorado
- Sin decisión nueva: aplica la regla de foco de la auditoría UX/UI del 2026-10-12 (3:1 como mínimo). El anillo `ring-ring/50` medía 1,8 a 1,9:1; `ring-ring` mide 3,7 a 4,2:1 en claro y oscuro. 62 usos en 42 archivos, incluidos `Button` y `Checkbox`. Rescatado del pase `unslop-practicar`, que se descarta. Catálogos: sin cambios.

## 2026-12-29 · «Repasar»: decidir en el frente
- Aprobada D49. learning-patterns suma el caso. Catálogos: sin cambios.
- Pieza nueva: `study-answer` (la respuesta corta). `CardFront` acepta el tamaño de la casilla y puede ir sin el renglón del pinyin.

## 2026-12-29 · Papel recto, controles redondeados
- Aprobada D48; D15 queda solo para las pantallas fuera de Practicar. editorial-direction y DIRECCION-VISUAL.md al día. Catálogos: sin cambios (no muestran la ficha).
- La ficha reutiliza `NotebookCells`, `NotebookSay` y `ExampleSentence` (que acepta `label`); la hoja vive en `ficha-estudio.css`.

## 2026-12-29 · «Escribir» de memoria, en una casilla grande
- Aprobada D47. learning-patterns y DIRECCION-VISUAL.md suman el caso. Catálogos: sin cambios.
- Pieza nueva: `practice/write-pad` (una casilla para un carácter). `WordSheet` y `PracticeResults` aceptan una fila de acciones en la ficha.

## 2026-12-29 · «Gramática» en papel de redacción
- Aprobada D46. learning-patterns y DIRECCION-VISUAL.md suman el caso. Catálogos: sin cambios.
- Pieza nueva: `practice/writing-paper` (作文纸: casillas, franja y marcas de corrección). `FeedbackPanel` suma el resultado `partial`, en ámbar.

## 2026-12-29 · «¿Cómo se lee?»: la tarjeta que se completa
- Aprobada D45. D01 y D07 al día; learning-patterns y DIRECCION-VISUAL.md cambian la descripción de la tarjeta. Catálogos: sin cambios.
- Reutiliza `NotebookCells`, `NotebookOption`, `NotebookSay` y `FeedbackPanel`; el marco vive en su propio CSS.

## 2026-12-29 · Votación del alumno: la palabra manda
- Aprobada D44 sobre el prototipo «Votación del alumno: prototipo» (artefacto privado). Ever pidió dejar el pinyin. Catálogos: sin cambios (no muestran la votación).

## 2026-12-29 · «Teclear» como hoja de cuaderno
- Aprobada D43. learning-patterns y DIRECCION-VISUAL.md suman el caso. Catálogos: sin cambios.
- Reutiliza las casillas (`cua-cell`), `NotebookSay` y `FeedbackPanel`; el renglón tiene la forma del de «Pinyin», en su propio CSS.

## 2026-12-29 · «Frases» como hoja de cuaderno
- Aprobada D42. learning-patterns y DIRECCION-VISUAL.md suman el caso. Catálogos: sin cambios.
- Reutiliza la forma de «Escuchar» (`listening-game.css`), `VoiceDrop` y `NotebookOption`.

## 2026-12-29 · «Parejas» como tabla de cuaderno
- Aprobada D41. learning-patterns y DIRECCION-VISUAL.md suman el caso. Catálogos: sin cambios.
- `PracticeHeader` admite un tramo por ronda con su avance (`segments`); «Parejas» deja de tener cabecera propia.

## 2026-12-29 · «Tonos» como renglón de cuaderno
- Aprobada D40. learning-patterns y DIRECCION-VISUAL.md suman el caso. Catálogos: sin cambios.
- Piezas comunes: `practice/pinyin-sheet` (la palabra, el renglón de cuatro líneas y su corrección, compartidas con «Pinyin») y `practice/voice-drop` (el botón de voz sobre las cuerdas, compartido con «Escuchar»). `FeedbackPanel compact` admite volver a la anterior.

## 2026-12-29 · «Pinyin» como renglón de cuaderno
- Aprobada D39. learning-patterns y DIRECCION-VISUAL.md suman el caso: corregir por sílaba, con la correcta justo debajo. En la corrección el pinyin va en tinta: el color por tono chocaba con el rojo de «fallaste» (D02). Catálogos: sin cambios.

## 2026-12-29 · D37: solo el título y los tramos quedan fijos
- Ajuste de Ever a D37: la lista de metas ya no va en la cabecera fija; se ve al empezar y sube con la conversación, para que con el teclado abierto en el celular quede conversación a la vista. Catálogos: sin cambios.

## 2026-12-29 · Metas y asistencia progresiva en «Conversa»
- Aprobadas D37 (metas: tres tramos y lista compacta, diseño de Ever) y D38 (asistencia conversacional progresiva y Xiaomo como tutor; matiza D05). learning-patterns suma «Conversación con IA». Prototipo: artefacto privado «Conversa: metas y ayuda progresiva».
- Catálogos: sin cambios (dicen «diálogo con patrones propios», sigue siendo cierto).

## 2026-12-28 · «Ordenar» como renglón de cuaderno
- Aprobada D36. Cambia la animación anterior de «Ordenar»: ahora viajan solo las palabras que cambian de sitio. learning-patterns y DIRECCION-VISUAL.md suman el patrón «señalar solo lo que hay que mover».
- Pieza común: `PracticeActionBar notebook`, del mismo alto que el panel de resultado, para que nada se mueva al corregir. Catálogos: sin cambios.

## 2026-12-28 · «Completar» sobre la hoja de cuaderno
- Aprobada D35. La cuadrícula 2×2 de «Elegir» suma un segundo ejercicio; learning-patterns suma su caso. Catálogos: sin cambios.

## 2026-12-28 · Parejas de solo tono desde HSK 2
- Aprobada D33. Las curvas de tono quedan pendientes como D34. Catálogos: sin cambios.

## 2026-12-28 · «Escuchar» compara sonidos
- Aprobada D32; D33 (parejas de solo tono y curvas de tono) espera a la profesora.
- learning-patterns suma el caso «Escuchar». Catálogos: cargan las letras de Google que ya nombraban; antes se veían con las del equipo.

## 2026-12-28 · Frase anotada, resumen y fallo en el juego
- Aprobadas D29 («Estructura de la frase», programada), D30 (resumen con tinta y hueco) y D31 (el fallo espera y la escena es de noche en «La última puerta»).
- Catálogos: «Practicar» menciona el texto anotado.

## v0.3 · 2026-12-28 · Tres niveles de expresividad
- Aprobadas D22 (Concentración, Acompañamiento e Inmersión, obligatorias en toda propuesta) y D23 (Paper & Ink como dirección artística).
- Aprobada D28: la cuadrícula editorial se valida en reconocimiento donde ayude a aprender, no en todo Practicar.
- Pendientes nuevas: D24 a D27. Medidas, variantes, componentes y pantallas siguen sin aprobar; no hay migración general.
- Cambian foundations, editorial-direction, learning-patterns, components, quality-gate, el agente y la skill. La skill se carga antes de responder, también si solo se pide una opinión.
- Catálogos: sección nueva «Un sistema, tres niveles».

## 2026-12-28 · Seis decisiones aprobadas
- D04 (48 y 44 px), D05 (sin Xiaomo al corregir) y D08 («clasificador»).
- D10, D11 y D12, para «Elegir»: tamaño de los hanzi, mensaje al fallar y círculo. En otros ejercicios siguen siendo propuesta.
- Catálogos: sin cambios; el prototipo de «Elegir» ya mostraba D10 a D12.

## 2026-12-28 · Integración en el repositorio
- Reconciliado con las decisiones del repositorio: D01, D02, D03, D06 y D07 pasan a aprobadas; el paquete las daba por pendientes.
- Las propuestas del paquete y las del prototipo de «Elegir» quedan como pendientes D04, D05 y D08 a D21. El D08 del paquete, sobre las capturas, pasó a la nota de estado de editorial-direction.md.
- Catálogos: aplican D01 y D02 (audio, avance, navegación y pinyin sin rojo; aciertos y fallos con los valores reales de `rating-3` y `rating-1`).
- El agente `renshi-design-director` y la skill `renshi-ui` absorben a `disenador` y `diseno-ux-renshi`, que se retiran.

- El prototipo de «Elegir» queda como referencia visual principal de Practicar, por encima de los catálogos. La skill recupera los pasos de cuestionar, explorar y componer que lo produjeron.

## v0.2 · 2026-12-28
Actualización de dirección visual a partir de las tres capturas de Practicar compartidas por Ever, que expresó que le gusta la personalidad de la propuesta, aunque necesita ajustes. La estética editorial de papel, tinta y retículas pasa a ser referencia preferida de Practicar, con ajustes pendientes; no es aprobación de cada detalle ni de una implementación.

- Se añade editorial-direction.md como documento normativo de referencia para diseñar propuestas, no como autorización para modificar código.
- Se incorpora evidencia visual original (móvil claro y oscuro, escritorio).
- Se revisan foundations, tokens de demo, componentes, patrones, criterio de diseño, decisiones y validación, incorporando cuadrícula editorial, serif, variantes de layout y corrección integrada.
- Se actualiza el agente y la skill para privilegiar identidad y evitar el estilo genérico de tarjetas.
- Se reemplaza por completo el catálogo HTML de ejemplo: demo navegable con las cuatro variantes (hanzi corto/largo, significado corto/largo), tema y feedback.
- Se conserva el inventario y todas las propuestas D01–D07 abiertas; D07 se reformula con la evidencia visual nueva. No cambia la lógica de sesión.
- Se conserva v0.1 como versión histórica. No se ha modificado el repositorio.

- Añade catálogo público separado, con identidad y ejemplos, y guía para integrarlo en la web sin publicar material interno.

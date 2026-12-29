# Ideas por contrastar

Ideas y hallazgos que todavía no son decisión. Cada una dice qué habría que
comprobar antes de hacerla. Cuando se decida, pasa a la bitácora de
[DECISIONES.md](DECISIONES.md) y sale de aquí. **No es un backlog aprobado.**
Última revisión: 2026-11-17.

## Contenido

| Idea / hallazgo | Por qué | Qué contrastar antes |
|---|---|---|
| **Nombre tradicional del radical** (讠 = 言字旁, 氵 = 三点水, 口 = 口字旁) | Desde el 2026-10-11 la fórmula muestra solo piezas y su pinyin, sin glosas (decisión de Ever); el nombre es como lo dice una profesora china. | Fuente de los nombres para los 214 radicales y sus variantes; si se muestra siempre o al pasar el cursor. `contenido/componentes.json` (13 significados) queda sin uso en la tarjeta. |
| **Significado del carácter suelto** (知 = "saber") en "Cómo se forma" | Idea de Ever: ver qué aporta cada carácter de la palabra. | La base no guarda significado por carácter; saber de dónde sacarlo (Make Me a Hanzi trae `definition` en inglés) y si recarga la tarjeta. |
| **Nota general de fuentes en cada colección HSK** | El temario procede de [Chinese Test International](https://www.chinesetest.cn/syllabus) (`cti-hsk3-2026`) y los ejemplos abiertos mezclan [Gushi](https://gushichinese.com/es/hsk-3.0/downloads) (CC BY-SA 4.0) y [Tatoeba](https://tatoeba.org/es/downloads) (CC BY 2.0 FR). Las licencias requieren atribución, pero no hace falta mostrar la fuente de cada frase. | Mostrar en cada colección HSK una nota breve con esos tres enlaces y licencias; puede enlazar a una página común de créditos. No requiere cambiar el modelo de datos. Decisión de Ever: atribución general, no individual (2026-10-17). |
| **Colección "Básico 1"** | La lista del libro de la profesora (lecciones 1–4) existe como referencia, pero no como plantilla en la base. | Confirmar que esa edición del libro sigue siendo la de la profesora y decidir si la plantilla será privada o común. |
| **Pictogramas de origen** (oracular, bronce, sello) | Forma antigua de cada carácter en el reverso. | Fuente de imágenes y licencia (Wikimedia, falta OK de Ever). |
| **Ejemplos de 本 (clasificador) que son de 日本** (hallazgo de Ever, 2026-11-18) | 本 (HSK 1, běn, «clasificador para libros y cuadernos») tiene 3 frases —我是日本人。/ 是日本菜吗？/ 这是日本。— y las tres hablan de Japón: el carácter aparece dentro de 日本, no como clasificador. Su segundo sentido (běn, «origen; original») no tiene ninguna frase. Incumple la regla de `contenido/POLITICA-DE-CONTENIDO.md`: cada ejemplo usa la palabra en el sentido al que pertenece. Las frases están en `contenido/ejemplos-hsk1-curados-codex.json` y `contenido/ejemplos-hsk1-sin-curar.json`; la causa más probable (sin confirmar) es que se asignaron por coincidencia del carácter en la frase. | Escribir frases con 本 como clasificador (一本书, 这本词典很好看, 我买了三本书) y reemplazar las actuales. Buscar el mismo patrón en otros clasificadores y palabras de un solo carácter de HSK 1–3 (个, 些, 点, 位, 块…): frases donde el carácter solo aparece dentro de otra palabra. |

## Feedback de la profesora (2026-10-24)

Puntos de la docente, afinados con Ever el 2026-10-25. Sin implementar. Los
límites y la privacidad ya son decisión (ver DECISIONES.md, 2026-10-25); el
resto sigue por contrastar.

### Quiz en vivo (reemplaza «no sé / me costó / bien / fácil»)

Una sola idea con varias piezas. La docente elige el **tipo de ronda** (por
ronda, no por palabra) y fija el **tiempo**; el alumno responde en su celular.

| Tipo de ronda | Cómo responde el alumno |
|---|---|
| hanzi → español | elige entre opciones |
| hanzi → pinyin sin tono | escribe |
| hanzi → tonos | elige entre variantes de tono de una sílaba (`zhīdào`, `zhídào`, `zhǐdào`…) |
| ortografía del pinyin | elige entre confundibles (`zhidao`, `chidao`, `xidao`) |
| español → hanzi | escribe con el teclado chino (todos lo tienen) |
| español o pinyin → hanzi | elige entre hanzi parecidos (己/已/巳) |
| **emparejar hanzi ↔ pinyin** (arrastrar y soltar) | arrastra fichas de hanzi a los huecos junto a cada pinyin; corrige al pulsar «Enviar» |

**Estado en «Practicar» del alumno** (verificado contra `master`, 2026-12-07).
La tabla de arriba es del modo clase; en la práctica individual ya existen
Pinyin, Elegir, Completar, Ordenar y Gramática además de Tarjetas, Escribir,
Emparejar, Tonos y Escuchar. Lo que cubren y lo que falta:
- **Pinyin** (拼): hecho. Se ve la palabra y se **escribe** su pinyin (con marcas
  o con números). Equivale a la fila «hanzi → pinyin sin tono: escribe».
- **Elegir** (选): hecho a medias. Alterna hanzi → significado y significado →
  hanzi. **Falta** la variante de elegir el pinyin entre confundibles (fila
  «ortografía del pinyin», con las reglas de distractores de abajo) y la de
  **hanzi parecidos**.
- **Hanzi parecidos**: sigue sin existir y sin fuente de datos (ver abajo).
- **Repaso espaciado:** Pinyin, Elegir, Escuchar, Completar y Emparejar son
  reconocimiento: acertar a la primera **no** sube el intervalo (solo marca la
  palabra como vista y suma tiempo); fallar la deja frágil (de oído, solo si apenas empieza). Ya está decidido así
  en el código; si «escribir el pinyin» debería contar como producción, como la
  tarjeta, sigue por decidir.
- **Dónde viven:** en las cinco dimensiones de la pantalla (PR #30): Pinyin y
  Tonos en Fonética; Tarjetas, Emparejar y Elegir en Vocabulario. Una variante
  nueva de Elegir iría ahí, no como botón aparte.

Qué contrastar antes:
- **Modo «emparejar»** (idea de Ever, 2026-11-17, a partir de una captura de otra plataforma). Cómo es: una tanda de ~9 palabras en pantalla, fichas de hanzi de colores en un banco y una columna de pinyin con un hueco al lado de cada uno; el alumno arrastra cada ficha a su hueco; hay varias páginas («1 de 2») y no se corrige hasta «Enviar respuestas». Qué aporta: practica muchas palabras de golpe y entrena el reconocimiento hanzi↔sonido sin teclear. Qué contrastar: **arrastrar con el dedo en celular** (alternativa de tocar ficha y tocar hueco, que además es accesible por teclado); si el hueco admite el cambio de ficha; tamaño de tanda (8–10 palabras caben, en 390 px quizá 6); **homófonos** (si dos palabras comparten pinyin, el emparejamiento es ambiguo: excluirlos de la misma tanda); corregir al final o al soltar; qué se guarda (aciertos por palabra, igual que en el resto de tipos). Variante: pinyin ↔ español. No es un juego en vivo: es de práctica individual, sin servidor de sala.
- **Mezcla de tipos en una misma ronda** (elegir, verdadero/falso, emparejar), como hace Kahoot: la pregunta es un objeto con `tipo` y un componente decide su aspecto; nunca dos del mismo tipo seguidas; los puntos varían por tipo (verdadero/falso acierta el 50 % al azar). Hoy la tabla de arriba asume un solo tipo por ronda.
- **Distractores de pinyin** por reglas, no al azar ni con IA: zh/ch/sh/z/c/s, j/q/x, n/l, f/h, an/ang, en/eng, in/ing. Tono neutro y palabras de 3+ sílabas limitan cuántas variantes mostrar.
- **Hanzi parecidos**: no hay fuente; LLM + revisión de la docente, o piezas compartidas de la tabla de radicales.
- **Temporizador**: el servidor guarda `ends_at`; los celulares restan contra eso (no se sincroniza un contador). Por defecto 20 s, ajustable. Qué pasa al vencer.
- **Coexistencia con la votación actual**: de ella sale la comprensión del grupo. Propuesta: la respuesta es la señal; «¿te costó?» opcional tras revelar.
- **Validación de lo escrito**: hanzi exacto (el teclado ayuda a elegir entre homófonos); pinyin sin tono.
- **Guardar por respuesta**: tipo de ronda, opción elegida, acierto y ms. La docente ve % de aciertos por palabra y **qué distractor eligieron**, no un podio. Podio por aciertos queda como interruptor apagado.
- **Promedio de la clase**: se calcula por sesión y sube a lección y colección sin identificar alumnos.

### Resto del feedback

| Idea | Por qué | Qué contrastar antes |
|---|---|---|
| **Explicar el tipo de carácter** (6 tipos del libro fuente) en «Cómo se forma» | La docente lo pide. Términos en español fijados (memoria del asistente `clasificacion-caracteres-liushu`). **No se muestra todavía.** Regla: docente siempre; alumno solo tras revelar. | Dónde se guarda el tipo por carácter y quién lo clasifica (Make Me a Hanzi solo separa 3 de los 6); en pictofonéticos, resaltar qué pieza da el sonido y cuál el significado. |
| **Gramática por niveles, con contexto, para tarea** | La docente quiere niveles y ejercicios que el alumno practique en casa. Es **autoestudio**, no modo clase. | Niveles HSK 3.0 del catálogo. Formato de importación: nivel, tipo (hueco, ordenar, elegir, **hueco con banco de palabras**: texto corto con varios huecos y un recuadro de palabras para rellenarlos, a veces con una palabra repetida; ejemplo de Ever, 2026-11-17: banco 八 / 能 / 外语 / 常常 sobre un párrafo de 5 huecos), contexto, enunciado, respuesta, explicación, estado borrador/aprobado. Yo escribo el formato y una plantilla de prompt para el LLM externo. Primero ejercicios cerrados (autocorregidos); los abiertos, a la docente. |
| **Corrección con LLM para alumnos habilitados** | Más adelante, solo para quienes la docente agregue o reciban un código. | Coste, privacidad y qué se envía al LLM; depende de tener identidad por código. |

## Interfaz

| Idea | Por qué | Qué contrastar antes |
|---|---|---|
| **Pinyin y significado de la cabecera un punto más chicos en celular** | Los hanzi ya bajaron; "zhīdào" (32 px) y el significado (24 px) siguen grandes. | Ver capturas en 390 px con palabras de significado largo. |
| **Renombrar "Sentido"** a "Uso" o "Significado" | "Sentido" no se entiende a la primera. | Decisión de Ever; cambia textos zh/es/en. |
| **Panda al mostrar u ocultar la contraseña** | El panda ya acompaña el ingreso del código del alumno; el acceso de la docente sigue siendo neutro. | Si aporta claridad o solo distracción; no reaccionar al contenido escrito, respetar privacidad y movimiento reducido. |
| **Fijar una frase preferida** para que salga siempre | Complemento de la rotación de frases. | Si la docente lo necesita de verdad tras probar la rotación. |
| **Pedir palabras al admin** desde "Pegar lista" | Hoy una palabra fuera del catálogo solo sale tachada. | Tabla de peticiones y bandeja en `/admin`. |
| **Pista de contexto para adivinar el hanzi** («Mostrar pista») en la vista de la docente | Idea de Ever (2026-10-22), salida del diseño de la tarjeta del alumno: cuando el grupo intenta adivinar el hanzi, la docente podría mostrar una frase en contexto como pista. Sustituye al «Consejo» del diseño del alumno («empieza por el techo 宀»), descartado. | Qué frase se usa (¿la maestra?); si la pista aparece en el anverso del profesor sin romper el modo presentación; si la pista de componentes tiene sentido para la docente (no está claro de dónde saldría el texto). |
| **Palabras para reforzar según la votación** en la lección de la docente | Desde el 2026-10-20 la comprensión del grupo sale solo de los votos de los alumnos (idea de Ever): con varias clases, la lección puede recomendar qué palabras repasar. | Cuántos votos y clases hacen falta para que la recomendación valga; si se cuenta la última clase o el acumulado; dónde se muestra (lista de la lección, inicio docente). Los votos ya se guardan por sesión y sentido. |

## Autoestudio del alumno (propuestas de Ever, 2026-10-13)

Ambas propuestas están **pendientes de evaluación y diseño**, no aprobadas
para el MVP. Pertenecen al módulo de autoestudio del alumno, separado del modo
clase de la profesora. Su integración con repetición espaciada se estudiará
posteriormente. Esta entrada conserva las ideas; no inicia su implementación.

### Evaluación de escritura de hanzi en dos modalidades

El modelo conceptual distingue:

- **Escritura guiada:** el alumno ve el hanzi como plantilla de fondo y
  reproduce sus trazos con el dedo sobre la pantalla, en el orden correcto.
- **Escritura libre:** el alumno escribe el carácter desde cero, sin plantilla
  visual, para comprobar si lo recuerda.

**Objetivo pedagógico:** diferenciar la capacidad de reproducir los trazos con
ayuda de la capacidad de recordar y escribir el carácter de memoria. Los
resultados de cada modalidad podrían servir para evaluar el dominio de
escritura y alimentar posteriormente un algoritmo de repetición espaciada,
como FSRS.

**Antecedente registrado:** la rama experimental `prueba-escritura`, anotada
en `TRABAJO-EN-CURSO.md`, explora calcar o escribir de memoria con Hanzi Writer.
La evaluación del dominio y su integración con autoestudio siguen siendo
propuestas por diseñar.

**Qué contrastar antes:** qué se considera un resultado correcto en cada
modalidad (trazos, orden, forma, ayudas y reintentos), cómo mantener separados
ambos resultados y qué señales serían apropiadas para repetición espaciada.
También queda pendiente comprobar el uso real con el dedo y la tolerancia de
la evaluación, como indica el registro del experimento.

### Producción de frases en chino a partir del español o inglés

El alumno recibe una frase en español o inglés y escribe su equivalente en
chino, mediante teclado chino o escritura manual.

Ejemplo:

- Frase presentada: «Hoy estoy muy ocupado».
- Una respuesta válida: 我今天很忙。
- Pinyin de referencia: Wǒ jīntiān hěn máng.

**Objetivo pedagógico:** evaluar la recuperación de vocabulario, la
construcción de oraciones y el uso correcto de expresiones en contexto,
además del reconocimiento. Debe decidirse cuándo mostrar el pinyin de
referencia para que la práctica permita evaluar la recuperación del alumno.

**Qué contrastar antes:** una frase puede tener varias traducciones correctas.
Hay que definir una validación que admita alternativas y no dependa solo de
coincidencias exactas, así como el tratamiento de respuestas parcialmente
correctas y la devolución al alumno. Si se permite escritura manual, también
hay que estudiar cómo interpretar lo escrito y distinguir los errores de
reconocimiento de los errores de idioma. Su posible conexión con repetición
espaciada queda pendiente de evaluación.

## Técnico

| Idea | Por qué | Qué contrastar antes |
|---|---|---|
| **Límite de peticiones en la votación** | Las funciones de voto son públicas; alguien podría inundar una clase. | Con 10–30 alumnos el riesgo es bajo; un límite por IP en la acción del servidor o en Vercel. |
| **Pasar la votación a Realtime** | El sondeo cada 2,5 s basta para 30 alumnos. | Solo si la latencia molesta en clase real. |

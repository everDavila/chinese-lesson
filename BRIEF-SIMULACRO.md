# Brief — «Simulacro HSK 3»

Última mejora de «profesor particular» (14). GO de Ever el 2026-12-28 **solo para este brief y la muestra**. Programar el
piloto, generar audios y llevarlo a Practicar piden cada uno su GO.

- Muestra: [contenido/simulacro/muestra.json](contenido/simulacro/muestra.json), 10 pantallas y 15 preguntas, una pantalla de cada tipo. En
  borrador, sin revisión de una persona que sepa bien chino.
- Prototipo para responderla: enlace en `TRABAJO-EN-CURSO.md`.

## Para qué

Los ejercicios de Renshi enseñan: ayudan, corrigen al momento y dejan repetir. El simulacro mide: con reloj, sin pinyin y
sin saber cómo vas. Sirve para acostumbrarse al formato y al tiempo, y para ver qué parte está más floja antes del examen.
La meta de Ever es HSK 3 a fines de marzo de 2027.

## El examen de verdad

Documento «考试结构与样题示例» H124169Z, del Center for Language Education and Cooperation, leído el 2026-12-28 en la
[copia de una academia](https://pandarin.net/wp-content/uploads/2025/12/HSK3%E7%BA%A7%E8%80%83%E8%AF%95%E7%BB%93%E6%9E%84%E4%B8%8E%E6%A0%B7%E9%A2%98.pdf). Son 70 preguntas en unos 83 minutos, con 8 de preparación.

| Parte | Tipo | Examen | Piloto |
|---|---|---|---|
| Escucha | Diálogo de dos turnos → una foto entre seis | 10 | 5 |
| | Diálogo de dos turnos y pregunta | 5 | 3 |
| | Diálogo de cuatro turnos y pregunta | 5 | 2 |
| | Texto corto y pregunta | 10 | 5 |
| | *Tiempo* | *unos 23 min* | *12 min* |
| Lectura | Unir cada frase con su réplica (cinco y seis opciones) | 10 | 5 |
| | Completar con un banco de palabras: frases | 5 | 3 |
| | Completar con un banco de palabras: diálogos | 5 | 2 |
| | Texto corto, una pregunta | 6 | 3 |
| | Texto más largo, dos preguntas | 4 | 2 |
| | *Tiempo* | *30 min* | *15 min* |
| Escritura | Escribir el carácter que falta, con su pinyin | 5 | 3 |
| | Escribir una frase con una foto y una palabra | 5 | 2 |
| | *Tiempo* | *20 min* | *10 min* |
| **Total** | | **70** | **35 en 37 min** |

El documento **no dice** el puntaje mínimo, cuántas veces suena cada audio ni cómo es el oral de HSK 3. No se inventa: no se dice
«aprobaste», y las dos veces del audio son una decisión nuestra, por confirmar.

## Cómo funciona

1. **Inicio:** qué trae cada parte, cuánto dura y que conviene hacerlo de corrido y con audífonos.
2. **Escucha:** el audio arranca solo al entrar en cada pregunta, suena dos veces y no se repite. No se vuelve atrás.
3. **Lectura y escritura:** se va y se vuelve dentro de la parte. Al terminar una parte, se cierra.
4. **Reloj por parte.** Entre partes hay una pausa sin tiempo. Al acabarse, lo que falta cuenta como fallo.
5. **Resultado:** aciertos por parte, sin «aprobado» ni equivalencia con el puntaje oficial. Luego cada pregunta con lo oído o leído, pinyin,
   traducción, lo que elegiste y por qué.
6. **La frase propia no suma puntos.** La corrige DeepSeek (la conexión de «Corregir mi chino») y puede equivocarse.

## Diferencias con el examen, dichas en pantalla

- **Fotos:** no hay. En su lugar, una escena descrita en español. Se pierde práctica de mirar la foto, no de entender el diálogo.
- **Carácter tecleado** (cambio al programar, 2026-12-28): como en el examen por computadora. El trazo de Renshi daba por bueno el orden de
  trazos y pedía otra pantalla; queda como idea si Ever prefiere practicar la escritura a mano.
- **Mitad de preguntas**, en las mismas proporciones.

## Qué se reutiliza y qué falta

| Pieza | Estado |
|---|---|
| Escribir un carácter | Tecleado, comparado con `answerText` |
| Corregir una frase propia | Hecho: `correctSentence` acepta una o dos palabras (la instrucción ya lo dice) |
| Elegir entre opciones y marco de prácticas | Reutilizado, sin corregir al momento |
| Reloj por parte, ida y vuelta, cierre | Hecho, tomado del mini simulacro (rama `simulacro-hsk3`, `59bee52`); el reloj guarda la hora de cierre |
| Audio de dos voces | Falta la de hombre (Yunxi, ya probada). Generar pide GO |
| 35 preguntas | Escritas, en borrador. Las 15 de la muestra no se reutilizan: Ever ya las habrá visto |

## Reglas de las preguntas

- Originales: no se copian las del documento oficial ni las de academias.
- Solo palabras de HSK 1 a 3, comprobado con las listas; nombres propios, los mínimos.
- Una sola respuesta posible. Las falsas salen de lo que se oye o se lee.
- En los bancos, la palabra que sobra no puede encajar en ningún hueco.
- Al menos un tercio no se contesta buscando la misma palabra: hay que deducir.
- La respuesta correcta se reparte entre A, B y C.
- Cada una con su porqué y la traducción de todo.

## Decisiones recomendadas

1. **Se guarda para febrero.** Una vez hecho, se recuerdan las respuestas: solo mide bien la primera vez.
2. **No guarda nada en la base** en el piloto. Si se cierra a la mitad, sigue en ese navegador. Sin migración.
3. **La misma prueba para todos.** Preguntas al vuelo con IA saldrían sin revisar, y un error en un examen confunde más.
4. **Sin cuenta se puede hacer**, menos la corrección de las dos frases.

## Etapas, cada una con su GO

1. Brief y muestra (hecho).
2. Escribir las 35 preguntas y una hoja para que las revise quien sepa chino (hecho; falta la revisión): `contenido/simulacro/piloto.json`,
   `scripts/simulacro-validar.mjs` y `contenido/revision/tanda-3.json`.
3. Programar el piloto en `/lab/simulacro`, con la voz del navegador (hecho: `src/lib/mock-exam.ts`,
   `src/components/student/mock-exam.tsx`, `tests/scripts/simulacro.mjs`). El avance se guarda en `localStorage`
   (`renshi:simulacro:piloto`) y se ofrece «Seguir donde quedé»; el reloj no se detiene.
4. Generar los audios de Azure con dos voces: `node --env-file=.env.local scripts/generar-audios-azure.mjs --simulacro
   contenido/simulacro/piloto.json` (15 mp3, Xiaoxiao y Yunxi). Hecho en producción el 2026-12-28.

Comprobar al programar: reloj con la pestaña en segundo plano, bloqueo del celular, audio que no arranca, recargar a la mitad,
tiempo agotado, 360 y 390 px en claro y oscuro, y que nada delate la respuesta antes del final.

## Dudas para quien revise la muestra

- `m-banco`: en 不习惯吃这么甜的菜, ¿suena natural 菜 con 甜?
- `m-texto-largo`: ¿记新词 o 背单词? 背 y 单词 no están en HSK 1-3.
- `m-aviso`: ¿明天的会不在上午开了 es lo que alguien escribiría?

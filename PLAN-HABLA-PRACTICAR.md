# Plan — pasar «Habla» a Practicar

Plan del 2026-12-27, pedido por Ever. **Sin GO para programar.** El ejercicio y su medición están en [BRIEF-HABLA.md](BRIEF-HABLA.md);
aquí va solo lo que cambia al sacarlo de `/lab/di-la-palabra`.

## Antes de programar: una prueba con voz real

Todo lo medido es con voces sintéticas. El brief ya puso la condición: si más del 15 % de los intentos bien dichos sale «No se
entendió» u otra palabra, no sale del laboratorio. Ever hace dos tandas en su celular (unas 20 palabras) y anota cuántas falló la app.
Con 20 palabras, 4 o más fallos paran el paso. Es una muestra chica: sirve para descartar, no para afirmar que funciona siempre.

## Qué se guarda

| Lo que pasa | Memoria de respuestas (`student_answers`) | Repaso de la palabra |
|---|---|---|
| «Me salió igual» | `habla`, acierto | No cambia |
| «Reforzar luego» tras entenderse | `habla`, fallo, tipo nuevo `self` | No cambia |
| «Reforzar luego» tras oírse otra cosa | `habla`, fallo, tipo `sound` | No cambia |
| «Repetir», saltar, silencio o error | Nada | No cambia |

- **No toca el repaso.** Es la opinión del alumno, no una prueba de que reconoce la palabra. Hoy, con sesión, el juego la marcaría como vista y la
  mandaría a mañana (`usePracticeSession` con `record: "word"`): hay que usar `record: "time"`, como Tonos. El tiempo sí cuenta para la racha.
- **No se guarda** el audio ni lo que Azure escribió que oyó.

**Tres sitios donde «Habla» se mezclaría mal con lo que ya existe:**

1. `findStruggles` (`answer-memory.ts`) da por superada una confusión entre dos palabras con aciertos de *cualquier* ejercicio. Un «me salió igual» no puede borrarla: `habla` se excluye de los pares.
2. «Mis errores» (`mistakes-practice.ts`) convertiría un fallo de `habla` en una pregunta de elegir significado. Se omite.
3. «Lo que te cuesta» enlaza a tarjetas salvo en algunos ejercicios. Para `habla` tiene que llevar a «Habla».

## Qué palabras salen

- De la fuente elegida, solo las de dos caracteres o más: 163 de 300 en HSK 1, 116 de 200 en HSK 2 y 366 de 500 en HSK 3.
- Solo HSK 1–3 (incluidas las de temas, frecuencia o mazos que estén ahí). Del resto no está comprobado que haya audio de Xiaoxiao, y sin buena referencia comparar no sirve.
- Orden: las que marcaste para reforzar, las ya vistas que nunca dijiste, las que dijiste hace más tiempo y, al final, las nuevas. Hace falta porque, como «Habla» no mueve el repaso, si no saldrían siempre las mismas.
- Tandas de 10. Si la fuente da menos, se dice: «De este tema, 6 palabras se pueden practicar en voz alta». Si no da ninguna, se ofrece otro ejercicio.

## Tope diario

El plan gratis de Azure da 5 horas de audio al mes y **atiende una sola petición a la vez**. Con unos 3 s por intento (estimación, sin medir) son
6 000 intentos al mes, unos 200 al día entre todos, incluidos los pilotos de voz del laboratorio.

- **60 grabaciones al día por alumno:** unas tres tandas con repeticiones.
- **180 al día entre todos.** Con tres alumnos al máximo se llena: alcanza para la alfa, no para abrirlo.
- La reserva se hace en la base antes de llamar a Azure, como en Gramática con IA. El contador actual vive en memoria, por instancia, y no distingue alumnos. Una reserva cuenta aunque Azure falle.
- Si Azure responde «ocupado» (dos alumnos a la vez), el servidor espera un momento y reintenta hasta dos veces antes de avisar.
- El piloto sin cuenta gasta de la misma cuota. Recomendado: la página de `/lab` se sigue viendo, pero grabar pide sesión.

## Pantallas

La tanda queda como en el piloto. Cambia el borde:

1. **Practicar → Fonética:** cuarto ejercicio, «Habla — Di la palabra y compárala con la voz de referencia». El chip «Muy pronto» del final pasa a enlace.
2. **Primera vez:** antes de que el navegador pida el micrófono, una línea: qué se graba, que va a Azure y que Renshi no lo guarda.
3. **Micrófono negado:** cómo activarlo y «Elegir otra práctica».
4. **Tope del alumno:** «Por hoy llegaste a las 60 grabaciones. Lo que ya hiciste quedó guardado.», con el resultado de lo hecho y otro ejercicio.
5. **Tope de todos o Azure sin cuota:** «Hoy no podemos escuchar más grabaciones. Vuelve mañana.» Hoy ese caso dice «Espera un minuto», que sería falso.
6. **Final:** «8 de 10 te salieron igual», sin verde y sin decir que el tono está bien.

## Cambios técnicos

- **Una migración:** admitir `habla` y `self` en `student_answers`; tablas de uso por alumno y por día, y `speech_reserve()`, que devuelve si se puede o qué tope se alcanzó. Sin acceso directo a las tablas. Primero en `hanzi-dev`, con respaldo; en producción, antes que el código y con GO aparte.
- **Código:** `practice-pick.ts`, `practice-dimensions.ts`, `next-exercises.tsx`, `/estudiante`, `speak-word-game.tsx`, `speak-word.ts`, `answer-memory.ts`, `mistakes-practice.ts`, `student-struggles.ts` y los tres idiomas.
- **Privacidad:** el texto habla de los juegos y ejercicios «del laboratorio»; pasa a «los juegos y ejercicios de hablar», y añade que se cuenta cuántas grabaciones haces al día.
- **Pruebas:** permisos y topes en la base (un alumno no gasta ni ve lo de otro), los tres cruces de arriba, el orden de las palabras y el recorrido a 360 y 390 px con micrófono simulado. En celular real: Chrome y Safari.

## Fuera de este paso

Nota de tono, palabras de una sílaba, frases, HSK 4 en adelante, «Reportar» y pagar Azure.

## Orden

1. Ever prueba con su voz. Si falla 4 de 20 o más, se para aquí.
2. Migración en `hanzi-dev` y pruebas de permisos.
3. Código, pruebas y capturas en la rama.
4. GO para la migración en producción, integrar y subir.
5. Tras una semana: cuántas tandas se terminan, cuántos segundos gasta cada intento y cuántas veces se llegó al tope.

## Decisiones de Ever (2026-12-27)

1. Tope: 60 grabaciones al día por alumno y 180 entre todos.
2. Grabar en `/lab/di-la-palabra` pasa a pedir cuenta; la página se sigue viendo.
3. Lo que se marca en «Habla» queda fuera del repaso de la palabra.

Falta el resultado de su prueba de voz y el GO para programar.

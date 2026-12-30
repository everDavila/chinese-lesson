# Brief — «Preguntar con IA» en la ficha de la palabra

**RETIRADO del todo el 2026-12-30** (rama `quitar-piloto-preguntar`, GO de Ever): también el piloto de `/lab`. El código que se
nombra abajo ya no existe; está en el historial de Git (`acedcd51`). Quedan en la base, sin uso, las tablas y funciones
`word_question_*` con sus respuestas. Este documento se conserva por lo que enseñaron los sondeos.

**GO de Ever (2026-12-27) para el piloto en `/lab/preguntar-en-la-ficha`**, programado ese día en la
rama `preguntar-ficha`. Llevarlo a la ficha real pide otro GO. Lo que cambió respecto a la propuesta:

- Va como bloque al pie de una ficha sencilla, sin pestañas. La ficha real no se toca.
- DeepSeek **razona**: sin razonar se equivocó más (2 de 22 dudas contra 1 de 22 en el primer sondeo). Si se
  le acaba el tiempo, dice que no pudo responder. Hasta el 2026-12-29 sacaba una respuesta rápida, sin razonar y marcada como
  «no está segura»: se quitó en la rama `preguntar-sin-rapida`, porque en «Explicar» traía errores.
- Tope de gasto **propio** de USD 1 al día y 40 preguntas nuevas por alumno; no comparte el de Gramática. Lo
  que sale del caché no cuenta.
- El caché va por el número de la palabra en el temario (hay hanzi repetidos), la ficha, las instrucciones y
  la pregunta sin signos ni mayúsculas. Si cambia algo de eso, se vuelve a preguntar.
- Máximo 60 palabras y dos ejemplos. El pinyin lo pone el código. Prohibido describir cómo se escribe un
  carácter: en el sondeo se lo inventó para 买 y 卖.
- Preguntas abiertas resueltas: sin historial, solo con cuenta, tres sugerencias fijas.
- Código: `src/lib/word-question.ts`, `src/actions/word-question.ts`, `src/components/student/ask-word.tsx`,
  migración `20261228030000`. Sondeo: `scripts/sondeo-preguntar.mjs`.

**Fuera de las fichas reales desde el 2026-12-30** (rama `tarjetas-sin-ia`), por pedido de Ever: la IA queda para lo de
gramática. Se fueron «Preguntar» y «Explicar»; el piloto de `/lab` siguió unas horas más.

Antes: **en las fichas reales** desde la rama `preguntar-real` (GO de Ever, 2026-12-28): plegado al pie de la ficha, al
estudiar y en los resultados, solo HSK 1 a 3. En el repaso no va.

Lo que sigue es la propuesta original.

Nace de la idea de Ever del 2026-12-26
(la vio en otra app: tres botones bajo la tarjeta, Ejemplos, Explicar y Preguntar).
Prototipo de las pantallas: artefacto «Habla y Preguntar con IA · prototipo»,
https://claude.ai/artifact/UaEsk1H6HE72LeeCvagfTj (privado de Ever), fila «Preguntar».

## Tesis

La ficha ya enseña lo que es igual para todos: significado, oraciones, cómo se forma. Lo que
no se puede prever es **la duda de cada alumno** («¿puedo decir 朋友们?»). Solo eso va con IA.
Explicar y Ejemplos siguen siendo contenido escrito y revisado, sin gastar tokens, por la
regla ya decidida: lo que se repite igual para todos se escribe una vez.

## Bucle

1. En la ficha (`WordSheet`, la que abre cualquier palabra al final de una práctica), tres
   pestañas: **Ejemplos** y **Explicar** (contenido fijo) y **Preguntar**.
2. Preguntar: un campo «Pregunta lo que quieras sobre esta tarjeta», tres sugerencias que
   rellenan el campo y el botón «Preguntar». Debajo, el aviso: responde una IA, puede
   equivocarse, solo se envían la pregunta y la palabra, y no hay que escribir datos personales.
3. Respuesta: la pregunta como burbuja y una respuesta corta en español, con los hanzi
   marcados. Al pie, «Respuesta de IA · puede equivocarse», la bandera de Reportar y
   «Preguntar otra cosa».

## Qué se manda a la IA

- La palabra (hanzi, pinyin, sentido, nivel HSK), las oraciones de su ficha y la pregunta.
  Nunca el nombre, el correo ni el id: la llamada sale del servidor, como en Gramática.
- Instrucción de sistema: responder en español latino neutro, como mucho unas 80 palabras,
  ejemplos dentro del nivel HSK de la palabra o uno más, y decir «no estoy seguro» antes que
  inventar.
- Proveedor: DeepSeek, el mismo de Gramática (`src/lib/deepseek.ts`), sin razonamiento.

## Límites

- El alumno no debe sentir un cupo (decisión de Ever del 2026-12-26). Va un techo alto por
  alumno al día contra abusos (propuesta: 40 preguntas) y el tope de gasto global que ya
  tiene Gramática (`grammar_ai_spend`), compartido.
- Caché por (sentido, pregunta normalizada): la misma duda sobre la misma palabra se responde
  una vez. Las sugerencias fijas casi siempre salen del caché.

## Hipótesis y cómo se miden

- H1. Los alumnos preguntan: al menos 1 de cada 10 fichas abiertas termina en una pregunta.
- H2. Las respuestas son buenas: menos del 5 % reportadas.
- H3. Las dudas que se repiten muestran qué falta en Explicar: las 20 preguntas más
  frecuentes por palabra se pasan al contenido escrito, y entonces dejan de ir a la IA.

## Contenido y política

Las respuestas no entran al contenido revisado: son de la IA y lo dicen. Lo que se repite y el
equipo confirma pasa a Explicar a mano (H3). Revisión del equipo en `/lab/reportes`.

## Dirección visual

Pestañas en píldora dentro de la ficha. Preguntar lleva un icono de destello, porque es la
única con IA. Respuesta en texto corrido, sin tarjeta ni «chat» largo: una pregunta, una
respuesta. Al tocar «Preguntar otra cosa» se reemplaza.

## Preguntas abiertas

1. ¿Ejemplos y Explicar existen ya como pestañas, o hoy la ficha lo muestra todo seguido?
   Si es así, ¿pestañas o solo un bloque «Preguntar» al final?
2. ¿Guardar el historial de preguntas del alumno (para él) o nada? Propuesta: nada, solo el
   caché anónimo por sentido.
3. ¿Solo con cuenta (como Gramática) o también en el laboratorio sin cuenta? Propuesta: solo
   con cuenta.
4. ¿Las sugerencias son fijas para todas las palabras o salen del tipo de palabra (verbo,
   clasificador, partícula)?

## Fuera de alcance

Conversación de varios turnos, voz, preguntas sobre otra palabra que no sea la de la ficha,
corregir la ficha con IA.

## Camino técnico

- Server action `src/actions/word-ai.ts`, con el modelo de `grammar-ai.ts` (validación,
  techo, gasto, reintento).
- Migración: tabla `word_ai_answers` (caché por sentido y pregunta normalizada) y su conteo
  por alumno, con RLS como en `grammar_ai_*`. Va primero a hanzi-dev, con respaldo.
- UI en `src/components/student/practice/word-sheet.tsx`.
- `/privacidad`: añadir «Preguntar con IA» al apartado de IA.

# Brief: Gramática por niveles

> Borrador del 2026-12-27, rama `gramatica-niveles`. Ever pidió analizar cómo mejorar los
> ejercicios de gramática. Estado: **propuesta, sin GO para programar**.
> Prototipo de vistas: lienzo privado «Gramática por niveles: prototipo de vistas» en claude.ai
> (https://claude.ai/artifact/EkG2QPyqDwSeJw7bxCFv6f).

## Qué pidió Ever

- Dificultad que sube con el nivel: HSK 1 simple, HSK 2 un poco más, HSK 3 más todavía.
- **Distractores:** al ordenar, no todas las fichas tienen que ir; alguna sobra.
- Otros tipos de ejercicio de gramática.
- Quizá **al revés**: del chino al español o al inglés.

## Cómo está hoy

- Gramática (`/estudiante?ejercicio=gramatica`) tiene **un solo tipo**, «Arma la frase»: consigna
  en español y se escribe la frase entera en chino con el teclado pinyin (`grammar-game.tsx`,
  `grammar-check.ts`).
- Contenido: **12 puntos de HSK 1, 24 consignas**, en `contenido/gramatica-hsk1-piloto.json`.
  Las consignas son `origin: ai`, `status: unreviewed`. **No hay HSK 2 ni HSK 3.**
- No hay nivel por punto, ni fichas, ni distractores. La cabecera y el prompt de la IA tienen
  «HSK 1» escrito a mano.
- Ordenar (`order.ts`, `order-game.tsx`) existe, pero es de vocabulario: usa todas las piezas
  y no tiene distractores. Gramática no lo usa.
- La validación con IA (DeepSeek) está solo en `/lab/gramatica` y sirve para la frase libre.

## La escalera

| | HSK 1 | HSK 2 | HSK 3 |
|---|---|---|---|
| Fichas | 3–5, exactas | 4–7 | 5–8 |
| Trampas | ninguna | 1, y se avisa («Sobra 1 ficha») | 2–3, sin decir cuántas («Algunas fichas sobran») |
| Pinyin | visible en cada ficha | visible | oculto; mantener la ficha la hace sonar |
| Regla | se muestra antes (chip con el punto) | se muestra | no se muestra |
| Tipos | Ordena, Elige (2 opciones), Al revés, Traza la pieza | + Encuentra el error, Transforma, Escribe en español | + Banco de palabras |

## Tipos de ejercicio

1. **Ordena con gramática.** Fichas para tocar, como Ordenar, pero con frases hechas para un
   punto de gramática. En HSK 2 y 3 lleva trampas.
2. **Elige la pieza.** Frase con un hueco y de 2 a 4 opciones que solo difieren en el punto
   (不/没, 了/过, 在/是, 的/得).
3. **Encuentra el error.** Frase en fichas con una pieza mal o de más; se toca esa pieza.
   Sale de los `avoid` que ya tiene el JSON.
4. **Transforma.** Afirmativa → negativa (不/没), → pregunta (吗, V不V). Con fichas y una trampa
   (un 吗 cuando ya hay V不V).
5. **Al revés (chino → español o inglés).** Sin IA:
   - **Elegir entre 3 traducciones** que solo cambian en el punto de gramática
     (我吃了: «Comí» / «Como» / «Voy a comer»). Mide si se entiende el punto, no solo las palabras.
   - Más adelante, **armar la traducción con fichas en español**, con una trampa.
   - La traducción escrita libre necesitaría IA para corregirse; queda fuera por ahora.
6. **Banco de palabras** (HSK 3). Un texto corto con 3 huecos y un banco de 5 palabras; sobran 2.
   Ya estaba en `IDEAS-POR-CONTRASTAR.md` (línea 76).
7. **Escribir, sin teclado pinyin.** Ever probó «Arma la frase» y escribir con el teclado pinyin
   del celular es mala experiencia (hay que instalarlo; construir uno propio es mucho trabajo).
   Se reemplaza por dos formas (decisión del 2026-12-27):
   - **Escribe en español** (HSK 2+): ves la frase en chino y la escribes con tus palabras.
     Se corrige primero contra varias traducciones guardadas (sin tildes, mayúsculas ni
     puntuación); si no coincide, la IA juzga **una vez** y el veredicto queda guardado y revisable,
     con el caché, techo y tope de gasto que ya existen en `/lab/gramatica`.
   - **Traza la pieza** (HSK 1+): solo el carácter del punto de gramática (不, 没, 了, 吗…) en el
     hueco, a mano, con el trazo de Escribir que ya tiene la app. Ni teclado ni IA.
   - «Arma la frase» con pinyin sale de Practicar y queda solo en `/lab/gramatica` (no se borra).
   - Alternativa anotada, si algún día hace falta escribir frases enteras en chino: un pinyin
     **limitado a las fichas del ejercicio** (escribes «mei» y solo salen 没 y la trampa 每), sin
     diccionario completo. Mucho menos trabajo que un teclado propio.

## Las trampas

- **No se eligen al azar.** Cada punto trae sus propias trampas, y cada trampa trae su
  explicación. Ejemplos:

  | Punto | Trampa | Por qué no va |
  |---|---|---|
  | 没 + pasado | 不 | 不 es para hábitos o lo que no quieres; lo que no pasó se niega con 没 |
  | 很 + adjetivo | 是 | con adjetivo no va 是 |
  | V不V | 吗 | V不V ya pregunta |
  | 把 | 被 | 被 es la pasiva, al revés que 把 |
  | clasificador | 本 / 个 equivocado | cada sustantivo tiene el suyo |
  | 想 / 要 | 会 | 会 es «saber hacer», no «querer» |

- **Una trampa nunca puede formar otra frase correcta.** Si con la trampa también sale una frase
  válida, se descarta esa trampa (o se acepta esa frase como respuesta).
- Si el alumno usa una trampa, el «Por qué» explica **esa** trampa, no una regla general.

## Corrección (sin IA al practicar)

- **Ordena / Transforma:** correcto si las fichas colocadas, en orden, forman una de las
  respuestas aceptadas. Las que sobran se quedan fuera. Hoy `isCorrect` exige usar todas: hay que
  cambiar esa regla solo para gramática.
- **Órdenes alternativos:** cada frase guarda todas las respuestas válidas (el análisis de Ordenar
  encontró que ~9 % de las frases aceptan otro orden, p. ej. 今天我不舒服 / 我今天不舒服).
- **Elige / Al revés / Encuentra el error / Banco:** respuesta cerrada.
- **Escribe en español:** traducciones guardadas primero; IA solo si no coincide, una vez, guardada.
- **Traza la pieza:** corrección de trazos de Escribir.

## Formato del contenido (propuesta)

Un archivo por nivel, `contenido/gramatica/hsk-<n>.json`, con los puntos y sus ejercicios:

```json
{
  "id": "mei-pasado",
  "level": 2,
  "point": "否定副词“没（有）”",
  "title": "没 niega lo que no pasó",
  "explanation": "…",
  "items": [
    {
      "id": "mei-pasado-ordena-1",
      "type": "ordena",
      "es": "Ayer no fui a trabajar.",
      "en": "I didn't go to work yesterday.",
      "pieces": ["昨天", "我", "没", "去", "上班"],
      "answers": [["昨天", "我", "没", "去", "上班"], ["我", "昨天", "没", "去", "上班"]],
      "traps": [{ "piece": "不", "why": "«ayer» ya pasó: lo que no pasó se niega con 没; 不 es para hábitos." }],
      "why": "Lo que no pasó se niega con 没.",
      "status": "draft"
    }
  ]
}
```

- `type`: `ordena` | `elige` | `error` | `transforma` | `al-reves` | `banco` | `escribe-es` | `traza`.
- Campos según el tipo: `options` (elige, al-reves), `wrongIndex` (error), `source` + `target`
  (transforma), `text` + `gaps` + `bank` (banco).
- `status`: `draft` → `reviewed` (por la profesora o Ever). Al alumno solo llega `reviewed`;
  en `/lab` se ve todo.
- Las piezas se escriben a mano (no con el `segment` voraz, que parte mal 十个人, 再见…).
- Se queda en JSON dentro del repo, como el piloto. Supabase solo si luego hace falta editar
  desde el panel.

### Formato real de HSK 1 (2026-12-27)

`contenido/gramatica/hsk-1.json`: 12 puntos, 153 ejercicios en borrador; lo valida `scripts/gramatica-validar.mjs`
(también como prueba unitaria). Cambios frente a la propuesta de arriba:

- `pieces` es la frase correcta cortada en palabras de HSK 1, y `pinyin` es una lista paralela (una entrada por
  pieza), para poder mostrar el hueco en el pinyin. `end` lleva el signo final (。？！).
- Cambio de tono: 不 → bú antes de 4.º tono; en verbo + 不 + verbo (去不去) va átono, `bu`.
- `elige`: `gap` (índice de la pieza) + `wrong: { piece, pinyin, why }`. `al-reves`: 3 `options` en español.
  `traza`: `gap` + `hint` (que no nombre la pieza). `ordena`: `answers` con todos los órdenes válidos.
- Una coma dentro de la frase va como pieza fija `，` (pinyin `,`), solo en elige, al-reves y traza.
- Vocabulario: las 300 palabras de HSK 1 (HSK 3.0), más 没 suelto y 杯 como medida. Cubre 272 (91 %).
- Hoja de revisión para Ever y la profesora: `scripts/gramatica-hoja-revision.mjs` genera las tablas por punto.

## Contenido de HSK 2 (borrador, 2026-12-27)

- `contenido/gramatica/hsk-2.json` (`metadata.level: 2`): 24 de los 48 puntos del temario de Gushi
  (lista completa y atribución en `contenido/gramatica/hsk-2-temario.md`), 12 ejercicios por punto,
  288 en total, todos `status: "draft"`.
- Elegidos los que más rinden para armar frases: 过, 着, 已经…了, 要…了, duración, 次, 得, resultado,
  dirección, 从, 往, 给, 跟, 比, 是…的, 请/叫/让, lugar + verbo + 着, 还是 (pregunta), 还是…吧, 别, 可能,
  一…就…, 虽然…但是…, 因为…所以…. Quedan para otra tanda los de vocabulario (面, 左右, 为什么, 自己, 万,
  啊, 什么的, 最, 一起, 经常…) y los que casi repiten HSK 1.
- Por punto: 3 Ordena, 2 Elige, 2 Al revés, 1 Traza, 2 Encuentra el error, 2 Transforma.
- Formato nuevo:
  - Ordena (4–7 fichas) y Transforma llevan `trap {piece, pinyin, why}`: la ficha que sobra.
  - Encuentra el error: `pieces` es la frase correcta y `error {kind, index, piece, pinyin, why}`.
    `swap` cambia la pieza en `index`; `extra` mete `piece` antes de `index`.
  - Transforma: `from {pieces, pinyin, end, es}`, `task` (la instrucción), y la frase final con
    `answers` y `trap`.
- Vocabulario de HSK 1 y 2. Usa 157 de las 198 palabras nuevas de HSK 2 (79 %).
- El validador toma el nivel de `metadata.level`. La hoja (`gramatica-hoja-revision.mjs <dir> 2`)
  tacha la pieza mala de Encuentra el error y muestra la trampa.
- Falta la revisión. El código ya está en `/lab/gramatica-niveles` (ver «Código de HSK 2 y 3»).

## Contenido de HSK 3 (borrador, 2026-12-27)

- `contenido/gramatica/hsk-3.json` (`metadata.level: 3`): 30 puntos (24 iniciales y 6 añadidos el 2026-12-28), 12 ejercicios por punto, 360 en total,
  todos `status: "draft"`. Lista en `contenido/gramatica/hsk-3-temario.md`.
- **La lista no viene de Gushi:** su página de HSK 3 devolvió 403. Claude la armó de memoria según el estándar
  oficial (GF 0025—2021, nivel 3). Se cotejó con el temario oficial el 2026-12-28: `contenido/gramatica/cotejo-oficial.md`.
- Por punto: 3 Ordena, 2 Elige, 2 Al revés, 1 Traza, 2 Encuentra el error, 1 Transforma, 1 Banco de palabras.
- Formato nuevo:
  - Ordena (5–8 fichas) y Transforma (4–8) llevan `traps`: 2 o 3 fichas que sobran, cada una con su porqué.
    El alumno no sabe cuántas («Algunas fichas sobran»).
  - Banco de palabras: `sentences` (3 frases seguidas, cada una con `gap`) y `bank` (5 palabras: las 3
    respuestas y 2 que sobran, con `why`). `es` es el texto entero en español.
- Vocabulario de HSK 1 a 3. El pinyin sigue en el contenido: ocultarlo en HSK 3 es cosa del código.
- Falta la revisión. El temario se cotejó el 2026-12-28: `contenido/gramatica/cotejo-oficial.md`.

## Código de HSK 2 y 3 (2026-12-27)

- En `/lab/gramatica-niveles`, con GO de Ever (rama `gramatica-lab-hsk23`). La escalera está en `LADDER` (`src/lib/grammar-levels.ts`); detalle en `BITACORA.md`.
- Fuera por ahora: Traza dentro de la tanda (sigue en `/lab/gramatica-trazo`), Escribe en español y pasar a Practicar (pide contenido revisado y otro GO).

## Contenido que falta

- **Puntos:** el temario de HSK 3 está armado de memoria (ver arriba); cotejado el 2026-12-28 con el oficial (`contenido/gramatica/cotejo-oficial.md`,
  con los puntos que faltan). Para HSK 1 y HSK 2 se usó Gushi (CC BY-SA 4.0).
- **Ejercicios:** Claude los genera fuera de línea, una sola vez, con el vocabulario del nivel;
  luego se revisan. Meta inicial sugerida: 4–6 ejercicios por punto, mezclando tipos.
- Las 24 consignas actuales de HSK 1 se revisan y se pasan al formato nuevo.
- Las explicaciones se alinean con el catálogo de reglas de Ordenar
  (`reports/orden/BORRADOR-catalogo-orden.md`, en el checkout principal, sin commit).

## Tandas propuestas

1. **Prototipo + brief** (esto). Ever revisa y elige.
2. **Formato + HSK 1:** pasar el piloto al formato nuevo y generar Ordena, Elige y Al revés de
   los 12 puntos. Revisión.
3. **Código, tipos de HSK 1:** fichas de gramática (reutilizando `order-game`), Elige y Al revés;
   nivel en la cabecera y en el selector.
4. **HSK 2:** puntos + trampas + Encuentra el error + Transforma.
5. **HSK 3:** puntos + Banco de palabras + sin pinyin.

## Entrada por temas (2026-12-27)

Prototipo aprobado por Ever el mismo día y programado en `/lab/gramatica-niveles` (rama `gramatica-entrada`).
Prototipo: lienzo privado «Gramática y lecturas: prototipo de vistas» (https://claude.ai/artifact/PmQKEahdVwo9xPQBizGpnL).

- **Nivel → tema → ficha → practicar.** Los 60 puntos van en 8 familias (`src/lib/grammar-topics.ts`); en cada nivel
  solo salen las que tienen temas.
- **«Sigue con…»:** el primer tema sin practicar, en el orden del contenido. Con el nivel completo, el que peor salió.
- **Ficha del tema:** regla, un ejemplo y el error típico, sacados de los propios ejercicios. Esos dos ejercicios no
  salen después en la práctica, salvo que queden menos de 8.
- **«Todo mezclado»** no dice el tema hasta responder: reconocerlo es parte del ejercicio.
- **Avance:** el último resultado de cada tema, solo en el navegador. Repasar lo fallado y «Todo mezclado» no lo cambian.
- **Atrás del navegador:** práctica → tema → lista. Cada paso tiene dirección propia (`#2-bi`).
- **Abierto:** si se entienden los nombres de las familias; guardar el avance en la cuenta (pide migración);
  que la profesora revise las 12 explicaciones de HSK 1, reescritas el 2026-12-27, y si pasan también a Practicar.

## Decisiones de Ever (2026-12-27)

1. **Escalera:** se queda como está arriba. Se ajusta después de probarla.
2. **Al revés:** solo español por ahora; inglés cuando haya alumnos en inglés.
3. **Nivel:** por defecto, el HSK que el alumno está estudiando; puede cambiarlo con un selector.
4. **Revisión:** ambos. Ever lo prueba como alumno y la profesora valida el chino; un ejercicio
   pasa a `status: "reviewed"` solo con el visto de ella.
5. **Orden:** primero el contenido de HSK 1 (tanda 2), luego el código (tanda 3) sobre contenido
   revisado.

## Fuera de alcance

- IA en tiempo real para los tipos cerrados (solo Escribe en español la usa, y con caché).
- Teclado pinyin propio.
- Puntos, vidas o cronómetro: es práctica, no juego (`design/practicar/DIRECCION-VISUAL.md`).

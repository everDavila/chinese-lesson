# Brief — «Lee un texto corto»

Propuesta del 2026-12-27, con GO de Ever solo para esto y tres textos de muestra. **Sin GO para programar.**
Textos: [contenido/lecturas/muestra.json](contenido/lecturas/muestra.json), en borrador, sin revisión de una
persona que sepa bien chino.

## Para qué

Dimensión: leer textos. En Practicar hoy se leen palabras y frases sueltas. Aquí hay que sostener una historia de
varias líneas y contestar algo que no siempre está dicho con las mismas palabras.

## Cómo funciona

1. Se ve el texto en caracteres, una oración por línea, sin pinyin, traducción ni audio.
2. Tocar una palabra muestra su pinyin y significado. Cuenta como ayuda: al final sale «Miraste 3 palabras» y esas
   palabras se pueden reforzar.
3. Tres preguntas de tres opciones, con el texto siempre a la vista. Se comprueban una por una.
4. Al corregir se resalta la línea donde está la respuesta y se explica por qué.
5. Al terminar se abre todo: pinyin, traducción y audio del texto.

Las preguntas van en español en HSK 1 y 2, y en chino en HSK 3, con la traducción al corregir.

## Reglas de los textos

- Historia mínima con un giro o una consecuencia; nada de listas de datos.
- 60 a 130 caracteres según el nivel. Solo palabras del nivel o menores.
- Al menos una pregunta que no se responda buscando la misma palabra en el texto, y opciones falsas que salgan de él.
- Una sola respuesta posible, señalada con su línea.
- `node scripts/lecturas-validar.mjs` comprueba nivel, pinyin y preguntas. No comprueba que suene natural.

## Muestra

| Texto | Nivel | Caracteres | Líneas |
|---|---|---|---|
| 买衣服 | 1 | 63 | 5 |
| 奶奶的红茶 | 2 | 88 | 7 |
| 邻居的猫 | 3 | 129 | 8 |

## Si hay GO

Piloto en `/lab`, sin guardar avance ni migración. Faltarían los audios de las 20 líneas (Xiaoxiao, escribe en
producción: GO aparte). Para Practicar harían falta más textos por nivel, ya revisados.

## Preguntas abiertas

1. ¿Se puede tocar una palabra antes de contestar? Recomendado: sí, contando la ayuda. Sin eso, una palabra
   desconocida bloquea el texto entero.
2. ¿Preguntas en chino desde HSK 3? Recomendado: sí.
3. ¿Quién revisa el chino?

# Brief — «Lee un texto corto»

Propuesta del 2026-12-27. **GO de Ever el mismo día para el piloto**, en `/lab/lee-un-texto`: un texto por nivel, sin
audio y sin guardar avance. Pasarlo a Practicar sigue sin GO.
Textos: [contenido/lecturas/muestra.json](contenido/lecturas/muestra.json), en borrador, sin revisión de una
persona que sepa bien chino.

## Para qué

Dimensión: leer textos. En Practicar hoy se leen palabras y frases sueltas. Aquí hay que sostener una historia de
varias líneas y contestar algo que no siempre está dicho con las mismas palabras.

## Cómo funciona

1. Se ve el texto en caracteres, una oración por línea, sin pinyin, traducción ni audio.
2. Tocar una palabra muestra su pinyin y significado. Cuenta como ayuda: al final sale «Miraste 3 palabras» con
   la lista. En el piloto todavía no se pueden reforzar.
3. Tres preguntas de tres opciones, con el texto siempre a la vista. Se comprueban una por una.
4. Al corregir se resalta la línea donde está la respuesta y se explica por qué.
5. Al terminar se abre todo: pinyin y traducción. El audio queda para después.

Las preguntas van en español en HSK 1 y 2, y en chino en HSK 3, con la traducción al corregir o al pedirla
(también cuenta como ayuda).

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

## Lo que falta

Faltan los audios de las 20 líneas (Xiaoxiao, escribe en
producción: GO aparte). Para Practicar harían falta más textos por nivel, ya revisados.

## Preguntas abiertas

1. ¿Quién revisa el chino?
2. `/lab` tiene descartada desde el 2026-11-14 la idea «Lectura con historias», porque escribir y mantener historias es
   producir contenido sin fin. El piloto son tres textos; antes de Practicar hay que decidir cuántos y quién los mantiene.

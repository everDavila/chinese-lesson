# Brief — «Lee un texto corto»

Propuesta del 2026-12-27. **GO de Ever el mismo día para el piloto**, en `/lab/lee-un-texto`: un texto por nivel, sin
guardar avance. Pinyin y audio, con GO de Ever el mismo día (rama `lee-textos-audio`). Pasarlo a Practicar sigue sin GO.
Textos: [contenido/lecturas/muestra.json](contenido/lecturas/muestra.json), en borrador, sin revisión de una
persona que sepa bien chino.

## Para qué

Dimensión: leer textos. En Practicar hoy se leen palabras y frases sueltas. Aquí hay que sostener una historia de
varias líneas y contestar algo que no siempre está dicho con las mismas palabras.

## Cómo funciona

1. Se ve el texto en caracteres, una oración por línea, sin pinyin ni traducción. Arriba, «Mostrar pinyin» lo pone sobre
   cada palabra; empieza apagado en cada texto. Cada oración tiene su botón de audio. Nada suena solo, salvo la palabra
   que se toca. Las dos ayudas se cuentan si se usan antes de responder la última pregunta.
2. Tocar una palabra muestra su pinyin y significado. Cuenta como ayuda: al final sale «Miraste 3 palabras» con
   la lista. En el piloto todavía no se pueden reforzar.
3. Tres preguntas de tres opciones, con el texto siempre a la vista. Se comprueban una por una.
4. Al corregir se resalta en verde el trozo que responde, no la oración entera, y se explica por qué.
5. Al terminar se abre todo: pinyin, traducción y «Escuchar todo», que resalta la oración que suena.

Idioma de las preguntas (decidido con Ever el 2026-12-27; es criterio, no un estudio): HSK 1, todo en español; HSK 2, la
pregunta en chino y las opciones en español, como puente; HSK 3 y 4, todo en chino; HSK 5 y 6, igual, y el pinyin solo
después de responder. El pinyin y el toque valen también en la pregunta. La traducción sale al corregir o al pedirla, y
pedirla cuenta como ayuda. En las opciones, tocar es elegir: ahí solo hay pinyin.

## Entrada por niveles (2026-12-27)

Prototipo aprobado y programado con GO de Ever (rama `lecturas-entrada`).
Prototipo: lienzo privado «Gramática y lecturas: prototipo de vistas» (https://claude.ai/artifact/PmQKEahdVwo9xPQBizGpnL).

- **Nivel → lista → texto.** Cada texto dice tipo, largo y caracteres, y el resultado si ya se leyó (✓ solo con todo bien).
  Tiene dirección propia (`?texto=<id>`): Atrás vuelve a la lista.
- **«Sigue con…»:** el primero sin leer del nivel; si no queda, el de los niveles de arriba; con todo leído, releer el que peor salió.
- **Avance:** el último resultado de cada texto, solo en el navegador. Salir a medias no cuenta.
- **Cinco textos por nivel** desde el 2026-12-27 (rama `lecturas-textos`): los 12 que faltaban, escritos con GO de Ever, en borrador.

## Reglas de los textos

- Historia mínima con un giro o una consecuencia; nada de listas de datos.
- 60 a 170 caracteres según el nivel. Solo palabras del nivel o menores.
- Al menos una pregunta que no se responda buscando la misma palabra en el texto, y opciones falsas que salgan de él.
- Una sola respuesta posible, con el trozo exacto que la responde.
- `node scripts/lecturas-validar.mjs` comprueba nivel, pinyin y preguntas. No comprueba que suene natural.

## Textos

| Texto | Nivel | Tipo | Caracteres | Líneas |
|---|---|---|---|---|
| 买衣服 | 1 | Relato | 63 | 5 |
| 谁的手机？ | 1 | Chiste | 73 | 6 |
| 下雨了 | 1 | Relato | 86 | 7 |
| 爸爸做饭 | 1 | Relato | 88 | 8 |
| 我的中国朋友 | 1 | Perfil | 117 | 8 |
| 奶奶的红茶 | 2 | Relato | 88 | 7 |
| 坐错车了 | 2 | Chiste | 68 | 5 |
| 生日吃面 | 2 | Cultura | 101 | 6 |
| 猫不吃东西 | 2 | Relato | 102 | 7 |
| 第一次做中国菜 | 2 | Relato | 132 | 9 |
| 邻居的猫 | 3 | Relato | 129 | 8 |
| 四楼在哪儿？ | 3 | Cultura | 95 | 6 |
| 借伞 | 3 | Relato | 125 | 8 |
| 第一次过年 | 3 | Cultura | 151 | 8 |
| 出租车司机 | 3 | Perfil | 164 | 9 |

## Lo que falta

Los 12 textos nuevos no tienen audio de Xiaoxiao: sus 87 oraciones suenan con la voz del navegador. Conviene generarlo
después de la revisión del chino, para no hacerlo dos veces. Los audios de las 20 líneas de los tres primeros (normal y lento) están en producción desde
el 2026-12-27; si se corrige una línea hay que generar la suya. Seis palabras compuestas (八百, 找不到, 忘事…) no tienen audio
propio: suenan con la voz del navegador. Un carácter que suelto se lee distinto (只, 了, 着…) no suena al tocarlo. Para Practicar harían falta más textos por nivel, ya revisados.

## Preguntas abiertas

1. ¿Quién revisa el chino?
2. `/lab` tiene descartada desde el 2026-11-14 la idea «Lectura con historias», porque escribir y mantener historias es
   producir contenido sin fin. El piloto son quince textos; antes de Practicar hay que decidir cuántos y quién los mantiene.

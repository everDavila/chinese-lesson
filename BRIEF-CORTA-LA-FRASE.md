# Brief — «Corta la frase»

GO de Ever el 2026-12-27 para el piloto en `/lab/corta-la-frase`: 24 oraciones por nivel, en tandas de ocho, sin guardar
avance. Pasarlo a Practicar sigue sin GO. Cortes: [contenido/cortes/muestra.json](contenido/cortes/muestra.json), en
borrador, sin revisión de una persona que sepa bien chino.

## Para qué

Dimensión: segmentar. El chino va sin espacios, y cortar mal lleva a buscar palabras que no existen. Es el más artificial
de los ejercicios nuevos: sirve de calentamiento corto antes de leer, no de ejercicio principal.

## Cómo funciona

1. Se ve la oración seguida, sin pinyin ni traducción. Se toca entre dos caracteres para cortar; otra vez, para quitarlo.
2. Al comprobar: verde, bien; rojo con ✗, partiste una palabra; línea dorada punteada, faltó un corte. Se dice con cuáles.
   Recién ahí salen el pinyin, la traducción y el audio.
3. Al final: cuántas bien, las palabras que partiste y las oraciones separadas en grupos. «Otras ocho oraciones» sigue sin repetir hasta agotar las 24.

## Reglas de los cortes

- `|` obligatorio, `~` vale cortar o no, sin marca es una sola palabra. Junto a un signo no se corta.
- Es opcional todo lo discutible: 了, 着, 过, 的, 得 y 们 con lo anterior; número o 这/那 con su medida; verbo con su resultado
  (买到) o con su objeto habitual (上课, 开车).
- Las oraciones salen de `contenido/gramatica/hsk-N.json` por su id. Si allí cambia una oración, el build falla hasta rehacer su corte.
- Una prueba comprueba que nada obligatorio contradiga las piezas de gramática. No comprueba que lo opcional sea justo: eso lo decide una persona.

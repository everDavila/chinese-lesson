# Brief — «Reconoce las palabras»

Piloto en `/lab/reconoce-las-palabras`: 24 oraciones por nivel, en tandas de ocho, sin guardar avance. Empezó como «Corta
la frase» (GO de Ever el 2026-12-27) y se rediseñó sobre un prototipo suyo, con otro nombre (GO el 2026-12-28). La
dirección vieja redirige. Pasarlo a Practicar sigue sin GO. Contenido: [contenido/cortes/muestra.json](contenido/cortes/muestra.json),
en borrador, sin revisión de una persona que sepa bien chino.

## Para qué

Dimensión: segmentar. El chino va sin espacios, y cortar mal lleva a buscar palabras que no existen. Sirve de calentamiento
corto antes de leer, no de ejercicio principal.

## Cómo funciona

1. La oración es un solo bloque, sin pinyin ni traducción. Se toca entre dos caracteres para separar; otra vez, para quitarlo.
   Un punto debajo marca cada lugar donde se puede tocar. Hay «Reiniciar» y una pista escrita para esa oración.
2. Al comprobar, la corrección sale justo debajo: qué palabra se partió o qué falta separar, cada palabra con pinyin y
   significado, la traducción y el audio.
3. Tres resultados: «¡Muy bien!» (verde), «Casi» (ámbar, un solo fallo) y rojo con dos o más, donde el título dice qué pasó: «Te faltaron 3 separaciones», «Separaste 2 de más» o, si hubo de las dos cosas, «No era así».
4. «Volver a intentar» oculta la respuesta y conserva lo separado. En el resumen cuenta el primer intento, y sin pista.

## Reglas de la pantalla

- Nada se mueve al separar ni al corregir: cada carácter ocupa siempre lo mismo.
- Una palabra nunca se parte entre renglones. Costo asumido: donde cambia el renglón siempre termina una palabra.
- Zona de toque de 36 × 64 px en el celular (40 en computadora).

## Reglas de los cortes

- `|` obligatorio, `~` vale separar o no, sin marca es una sola palabra. Junto a un signo no se separa.
- Es opcional todo lo discutible: 了, 着, 过, 的, 得 y 们 con lo anterior; número o 这/那 con su medida; verbo con su resultado
  (买到) o con su objeto habitual (上课, 开车). Si se separó distinto de como se muestra, se dice «También vale como lo pusiste».
- Las oraciones, su pinyin y su traducción salen de `contenido/gramatica/hsk-N.json` por su id. Si allí cambia una oración, el
  build falla hasta rehacer su corte.
- `hint` es la pista. `means`, el significado de cada pieza; si falta, sale de `contenido/gramatica/descompon-hsk-1.json`.
- Una prueba comprueba que nada obligatorio contradiga las piezas de gramática. No comprueba que lo opcional sea justo: eso lo decide una persona.

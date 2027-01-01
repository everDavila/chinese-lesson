# Brief: escribir frases de HSK 2 y 3 en Gramática

> Propuesta del 2027-01-01, rama `escribir-hsk23`. **GO de Ever el mismo día** para programarla en el
> Laboratorio y medir la IA. Hecho: pasos 1 a 3; resultados en `BITACORA.md`. Faltan la prueba de Ever en su celular y la profesora.

## Qué es

El ejercicio de Gramática que ya existe: lees una consigna en español y escribes la frase en chino. Hoy solo tiene 24 frases,
todas de HSK 1. La propuesta es sumar **54 frases: una por cada punto de gramática de HSK 2 (24) y de HSK 3 (30)**.

**Por qué ayuda con el HSK 3.** En el examen, 5 de las 70 preguntas piden escribir una frase con una foto y una palabra dada. Aquí
la foto es una consigna en español y la palabra es la pista («Usa 把»).

## De dónde salen las frases

No se escribe chino nuevo. «Ordena» y «Transforma» de `contenido/gramatica/hsk-2.json` y `hsk-3.json` ya traen 240 frases con
consigna, respuesta, pinyin y los órdenes que se aceptan. Se toma una por punto: la consigna que mejor obliga a usar la pieza.

**Nadie que sepa bien chino las ha revisado todavía**, igual que las 24 de HSK 1. Las de seis puntos ya van en la hoja 5
de la profesora; las demás no están en ninguna hoja.

## Qué hay que escribir

- **La pista y las piezas** de cada frase, para que el programa sepa si usaste el patrón.
- **Variantes de la pieza.** Con 但是 debe valer también 可是, y con 得多, 多了. Si no, la app diría «Bien dicho, pero usa 但是».
- **Errores típicos.** Uno o dos por frase, solo cuando el error es seguro. Así esas respuestas se corrigen sin IA:

| Punto | Lo que se escribe mal | Lo que diría la app |
|---|---|---|
| 比 | 今天比昨天很冷 | Con 比 no va 很 |
| 得 | 爷爷游泳得很好 | Con objeto se repite el verbo: 游泳游得很好 |
| 没 + 过 | 我不吃过鱼 | Lo que nunca pasó se niega con 没 |
| 只有…才 | 只有周末他就有时间 | 只有 va con 才; 就 va con 只要 |
| 又…又 | 又很大又很甜 | 又 va directo antes del adjetivo |

## Qué se programa

1. **Las 54 frases** en un archivo nuevo, con el mismo formato que las de HSK 1.
2. **Elegir nivel en `/lab/gramatica`:** HSK 1, 2 o 3. Nivel de expresividad: **Concentración**, porque el alumno hace una sola cosa, escribir
   una frase. Se usan los botones de nivel que ya tiene el Laboratorio; no hay ningún componente nuevo.
3. **La IA sabe de qué nivel es la frase.** Hoy sus instrucciones dicen «HSK 1» para todas.
4. **Practicar no cambia** en esta etapa. Llevarlo allí es otro GO, cuando lo hayas probado. Entonces habrá que incluir estas frases en «Mis errores»,
   que hoy solo conoce las de HSK 1.

Sin migración: la base guarda la frase por su identificador y no distingue niveles.

## Lo que puede salir mal

- **Escribir con el teclado del celular.** El 2026-12-27 lo probaste en «Arma la frase» y te pareció mala experiencia; por eso nació
  «Traza la pieza». Después aprobaste ejercicios que también se escriben («Teclea la palabra», «Corregir mi chino»), así que lo
  propongo igual, pero es lo primero que hay que comprobar en tu celular.
- **La IA con gramática más difícil.** Está probada con los puntos de HSK 1, no con 把, 被 o 才. Hay que medirla antes de confiar en ella.
- **Respuestas distintas pero buenas.** En una frase larga hay más formas de decir lo mismo, así que la IA trabajará más que en HSK 1.

## Costo

- **Probar la IA:** unas 108 frases, dos por consigna (una buena distinta de la nuestra y una mala). Calculo USD 0,05; pido un máximo de **USD 0,10**.
- **Usarla:** unos USD 0,0004 por frase nueva. La segunda vez que alguien la escribe no cuesta nada. Siguen los topes diarios de hoy.
- **Audio:** ninguno de Azure. La frase suena con la voz del navegador, como ahora.

## Orden de trabajo

1. Escribir pistas, variantes y errores típicos de las 54.
2. Programar el nivel en `/lab/gramatica` y las pruebas que comprueban cada frase.
3. Medir la IA con las 108 frases. Si juzga mal más de 5, se corrige antes de seguir.
4. Ever lo prueba en su celular.
5. Hoja para la profesora con las 48 que no están en ninguna. Se manda cuando conteste las que ya tiene.
6. Con sus correcciones y otro GO, pasa a Practicar.

## Lo que dejé fuera

- **Las 240 frases de golpe.** Muchas consignas son ambiguas sin las fichas («Camina hacia adelante y ahí está la escuela»). Primero una por punto.
- **Escribir con una foto**, como en el examen. Es un ejercicio distinto: necesita imágenes, y no hay una respuesta modelo con la que comparar.
- **Un teclado pinyin propio.** Mucho trabajo antes de saber si hace falta.

## Las 54 frases

Comprobado con un guion: hay una por punto y la pista aparece en todas las respuestas aceptadas. Las pistas son provisionales.
Dos tienen una duda abierta en la hoja 6, sobre otro orden y no sobre la frase: `guo-transforma-1` y `ci-ordena-2`.

### HSK 2

| Consigna | Pista | Respuesta modelo | Otros órdenes ya aceptados | Id |
|---|---|---|---|---|
| Nunca comí pescado. | Usa 过 | 我没吃过鱼。 | — | `guo-transforma-1` |
| Ella lleva un pantalón negro. | Usa 着 | 她穿着黑色的裤子。 | — | `zhe-ordena-1` |
| Nuestro examen ya empezó. | Usa 已经…了 | 我们的考试已经开始了。 | — | `yijing-le-ordena-3` |
| El tren está por salir. | Usa 快要…了 | 火车快要开了。 | — | `yao-le-ordena-1` |
| Dormí ocho horas. | Usa 了 | 我睡了八个小时。 | — | `shiliang-ordena-1` |
| Tómate la medicina dos veces al día. | Usa 次 | 你每天吃两次药。 | 每天你吃两次药 | `ci-ordena-2` |
| Mi abuelo nada muy bien. | Usa 得 | 爷爷游泳游得很好。 | — | `de-estado-ordena-2` |
| Terminé de leer este libro. | Usa 完 | 我看完这本书了。 | 这本书我看完了 · 我看完了这本书 · 我这本书看完了 | `resultado-ordena-1` |
| Él se puso de pie. | Usa 起来 | 他站起来了。 | — | `direccion-transforma-2` |
| Empezamos las clases a partir de mañana. | Usa 从 | 我们从明天开始上课。 | 从明天开始我们上课 | `cong-ordena-2` |
| Camina hacia la derecha, por favor. | Usa 往 | 请往右边走。 | — | `wang-ordena-1` |
| Llamo a menudo a mi abuelo. | Usa 给 | 我经常给爷爷打电话。 | 我经常打电话给爷爷 | `gei-ordena-1` |
| Él sale a correr con un amigo todos los días. | Usa 跟 | 他每天跟朋友跑步。 | 每天他跟朋友跑步 · 他跟朋友每天跑步 | `gen-ordena-2` |
| Hoy hace un poco más de frío que ayer. | Usa 比 | 今天比昨天冷一点儿。 | — | `bi-ordena-2` |
| Vine en metro. | Usa 是…的 | 我是坐地铁来的。 | — | `shi-de-ordena-1` |
| Mamá me manda a comprar pescado. | Usa 让 | 妈妈让我去买鱼。 | — | `jianyu-ordena-1` |
| En el cuaderno está escrito mi nombre. | Usa 着 | 本子上面写着我的名字。 | — | `cunxian-ordena-3` |
| ¿Tomas té verde o café? | Usa 还是 | 你喝绿茶还是咖啡？ | 你喝咖啡还是绿茶 | `haishi-pregunta-ordena-1` |
| Mejor tomemos el metro. | Usa 还是…吧 | 我们还是坐地铁吧。 | 还是我们坐地铁吧 | `haishi-ba-transforma-1` |
| No tomes tanto café. | Usa 别 | 你别喝太多咖啡。 | 咖啡你别喝太多 · 你咖啡别喝太多 | `bie-ordena-1` |
| Quizá llueva esta semana. | Usa 可能 | 这周可能会下雨。 | 可能这周会下雨 | `keneng-ordena-2` |
| En cuanto llega a casa, se duerme. | Usa 一…就 | 他一到家就睡觉。 | 一到家他就睡觉 | `yi-jiu-ordena-1` |
| Aunque el cuarto es pequeño, es muy cómodo. | Usa 虽然…但是 | 房间虽然小但是很舒服。 | 虽然房间小但是很舒服 · 虽然小但是房间很舒服 | `suiran-danshi-ordena-3` |
| Como le dolía la cabeza, no vino. | Usa 因为…所以 | 因为头疼所以他没来。 | 他因为头疼所以没来 · 因为他头疼所以没来 | `yinwei-suoyi-ordena-2` |

### HSK 3

| Consigna | Pista | Respuesta modelo | Otros órdenes ya aceptados | Id |
|---|---|---|---|---|
| Por favor, pásame el menú. | Usa 把 | 请把菜单给我。 | — | `ba-ordena-1` |
| Él se terminó mi cerveza. | Usa 被 | 我的啤酒被他喝完了。 | — | `bei-transforma-1` |
| El abrigo cuesta doscientos yuanes más que la camisa. | Usa 比 | 大衣比衬衫贵两百块。 | — | `bi-cantidad-ordena-3` |
| Yo no estoy tan ocupado como él. | Usa 没有…那么 | 我没有他那么忙。 | — | `meiyou-bi-transforma-1` |
| Mi hermano menor es tan alto como yo. | Usa 跟…一样 | 弟弟跟我一样高。 | — | `yiyang-transforma-1` |
| Hoy hace todavía más frío que ayer. | Usa 比…更 | 今天比昨天更冷。 | — | `bi-geng-ordena-1` |
| No logro entender esta conversación. | Usa 懂 | 我听不懂这段对话。 | 这段对话我听不懂 | `keneng-ordena-1` |
| El gerente entró desde afuera. | Usa 进来 | 经理从外面走进来了。 | — | `quxiang-compuesto-ordena-1` |
| No encontré mi pasaporte. | Usa 到 | 我没找到我的护照。 | 我的护照我没找到 | `resultado-2-ordena-1` |
| Todos queremos oírte seguir hablando. | Usa 下去 | 我们都想听你说下去。 | — | `qilai-xiaqu-ordena-2` |
| El invierno en el norte es friísimo. | Usa 极了 | 北方的冬天冷极了。 | 冬天的北方冷极了 | `grado-ordena-3` |
| Cada vez me gusta más este país. | Usa 越来越 | 我越来越喜欢这个国家。 | 这个国家我越来越喜欢 | `yuelaiyue-ordena-2` |
| Este libro, cuanto más lo leo, más me gusta. | Usa 越…越 | 这本书我越看越喜欢。 | 我越看这本书越喜欢 · 这本书越看我越喜欢 · 我这本书越看越喜欢 | `yue-yue-ordena-3` |
| No solo sabe cantar, sino también bailar. | Usa 不但…而且 | 她不但会唱歌而且会跳舞。 | 她不但会跳舞而且会唱歌 | `budan-erqie-transforma-1` |
| Si mañana llueve, no vamos a la cancha. | Usa 如果…就 | 如果明天下雨我们就不去球场。 | 明天如果下雨我们就不去球场 · 如果下雨我们明天就不去球场 · 我们明天如果下雨就不去球场 | `ruguo-jiu-ordena-1` |
| Siempre que hace buen tiempo, va al trabajo en bicicleta. | Usa 只要…就 | 只要天气好他就骑自行车上班。 | 他只要天气好就骑自行车上班 | `zhiyao-jiu-ordena-2` |
| Solo los fines de semana tiene tiempo de descansar. | Usa 只有…才 | 只有周末他才有时间休息。 | 他只有周末才有时间休息 | `zhiyou-cai-ordena-2` |
| Para aprender chino, ella vino a estudiar a China. | Usa 为了 | 为了学习汉语她来中国留学。 | 她为了学习汉语来中国留学 | `weile-ordena-2` |
| Él come mientras ve la tele. | Usa 一边…一边 | 他一边吃饭一边看电视。 | 他一边看电视一边吃饭 | `yibian-ordena-1` |
| El abuelo suele leer el periódico sentado. | Usa 着 | 爷爷常常坐着看报纸。 | — | `zhe-accion-ordena-1` |
| Primero comemos y luego vamos al cine. | Usa 先…再 | 我们先吃饭再去看电影。 | — | `xian-zai-ordena-1` |
| Además del café, también le gusta tomar té. | Usa 除了…以外 | 除了咖啡以外他还喜欢喝茶。 | 他除了咖啡以外还喜欢喝茶 | `chule-ordena-3` |
| Esta sandía es grande y dulce. | Usa 又…又 | 这个西瓜又大又甜。 | 这个西瓜又甜又大 | `you-you-ordena-1` |
| Mi abuelo no aprendió a usar el celular hasta el año pasado. | Usa 才 | 爷爷去年才学会用手机。 | 去年爷爷才学会用手机 | `cai-jiu-ordena-2` |
| Hace poco mi abuelo volvió a quedar internado. | Usa 又 | 爷爷最近又住院了。 | 最近爷爷又住院了 | `you-zai-transforma-1` |
| La abuela no le tiene miedo a nada. | Usa 什么都 | 奶奶什么都不怕。 | — | `renzhi-ordena-1` |
| Este pastel no está nada dulce. | Usa 一点儿也不 | 这个蛋糕一点儿也不甜。 | — | `yidianr-ye-ordena-1` |
| ¿Acaso él no salió ya del hospital? | Usa 不是…吗 | 他不是已经出院了吗？ | — | `fanwen-ordena-2` |
| Los fines de semana juego tenis o nado. | Usa 或者 | 我周末打网球或者游泳。 | 我周末游泳或者打网球 · 周末我打网球或者游泳 · 周末我游泳或者打网球 | `huozhe-ordena-1` |
| Para mí, los caracteres son demasiado difíciles. | Usa 对…来说 | 对我来说汉字太难了。 | 汉字对我来说太难了 | `dui-laishuo-ordena-1` |

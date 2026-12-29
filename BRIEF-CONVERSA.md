# Brief — «Conversa» (conversar por texto)

Propuesta del 2026-12-27. Preguntas abiertas respondidas por Ever el mismo día. **GO de Ever para el piloto en `/lab` el mismo día.** Rama `conversa`, sale de `corregir-mi-chino`. Mejora 2 de la tabla «Renshi como profesor»
(https://claude.ai/artifact/5RpFkG9VEnr2eAd6cUKSbn). Prototipo de vistas: https://claude.ai/artifact/FYvLuNv8sM1nSGmB8c7vNu

## Tesis

Renshi te enseña palabras, frases y gramática, pero nunca te pide **usarlas con alguien**. «Conversa» es una escena corta
(un café, un taxi, una tienda) con una meta concreta. La IA hace de la otra persona, habla con palabras de tu nivel y
reacciona como un nativo: si no te entiende, te lo dice. Las correcciones llegan **al final**, frase por frase, como
haría un profesor que no quiere cortarte a mitad de la conversación.

**Dimensión:** conversar (producir por escrito y entender en contexto). También lectura, porque lo que te dicen llega
en hanzi. Es el hueco «conversar del lado del alumno» del mapa de dimensiones (HOJA-DE-RUTA.md).

## Bucle

1. **Eliges una escena** del nivel (HSK 1, 2 o 3). Cada una dice qué tienes que lograr: «pide un café caliente con leche,
   sin azúcar, y pregunta el total».
2. **Antes de empezar:** quién eres, quién es el otro, las metas y 5 palabras que te sirven (con pinyin y significado).
3. **Conversas.** Ella abre. Tú escribes en hanzi (teclado chino o dictado del celular). Cada frase suya trae audio y,
   al tocarla, pinyin y traducción. Arriba, las metas se marcan cuando las cumples.
   - Si te entiende con errores, sigue la conversación y **repite tu idea bien dicha** (tú: 我要牛奶; ella: 热咖啡加牛奶).
     Así es como corrige un nativo amable, sin parar la conversación.
   - Si no te entiende, te lo dice (不好意思，我没听懂) y abajo sale una nota: dilo de otra forma o pide ayuda.
   - **«¿Cómo lo digo?»:** lo escribes en español y te da la frase en chino con pinyin y una línea de por qué.
     **No se pega sola:** la tienes que escribir tú. Cuenta como ayuda en el resumen.
4. **Termina** al cumplir las metas, al llegar a 12 turnos tuyos o con «Terminar aquí».
5. **Resumen:** metas logradas; cada frase tuya, bien o corregida (lo que cambió marcado, el pinyin de la corregida, el
   motivo en una o dos líneas y su audio); las palabras de la escena que usaste o no. Los fallos van a «Mis errores».
   Botones: «Reescribir las corregidas» (como en «Corregir mi chino», con la corrección tapada), «Repetir la escena» y
   «Otra escena».

## Práctica, no juego

Va en Practicar y sigue su dirección visual: sin puntos, vidas, rachas ni cronómetro. Lo que engancha es la propia
escena: hay algo que lograr («¿conseguiré pagar sin ayuda?») y se nota cuando lo logras. Repetir la escena es la revancha
natural: la segunda vez dices 一杯 sin pensarlo.

## Contenido

- **Las escenas se escriben a mano y se revisan; la IA no las inventa.** Cada una: id, nivel, título en chino y
  español, rol de cada lado, frase de apertura, 2–3 metas (cada una con su descripción en español y las palabras o
  estructuras que la cumplen, para que el código ayude a confirmarla), 5 palabras útiles y lo que la otra persona sabe
  (precios, tallas, el camino). Formato propuesto: `contenido/conversa/hsk-N.json`, con validador como los de diálogos.
- **Piloto:** 4 escenas por nivel, 12 en total. Las de HSK 2 y 3 primero (tu meta).
- **Nivel de la IA:** usa palabras de tu nivel y del anterior. El código lo comprueba contra el catálogo
  (`data/hsk-catalogo-1-3.json`). Si se pasa por más de 2 palabras, se vuelve a pedir una vez; si sigue, las que sobran
  salen subrayadas con su significado.
- **El pinyin lo pone el código**, nunca la IA (como en «Corregir mi chino»).

## La IA, turno por turno

- **Cada turno, una llamada** a `deepseek-flash` sin razonamiento (≈1 s): recibe la escena y la conversación, y devuelve
  JSON: `{ reply, understood, goalsMet: [...] }`. Instrucciones: frases cortas, nada de corregir en el momento (solo
  repetir bien la idea), no salir del papel ni de la escena, no hablar en español.
- **Al final, una llamada con razonamiento** que corrige todas tus frases juntas. Reusa la lógica de «Corregir mi chino»
  (`free-correction`), con una ventaja: el contexto de la conversación dice qué querías decir, sin preguntártelo.
- **Las metas:** las marca la IA y el código lo contrasta con las palabras de la meta. Si no coinciden, gana la duda:
  queda sin marcar.

## Costo (estimado, sin medir)

- Por escena: ~12 turnos de unos 1200 tokens de entrada y 80 de salida, más la corrección final: **≈ USD 0,009**.
- Una escena al día, 26 días: **≈ USD 0,23 al mes por alumno**, en hora pico. Coincide con la tabla (0,25).
- Tope propio de gasto diario, separado de Gramática y de «Corregir mi chino», y techo invisible por alumno contra abusos
  (p. ej. 20 escenas al día).
- **Audio de lo que dice ella:** no está pregrabado, porque cada frase es nueva: Azure al vuelo con Xiaoxiao (~90 caracteres por escena).

## Qué se guarda

- En la memoria de errores, igual que «Corregir mi chino»: la palabra, si acertó y el tipo de error (punto de gramática
  de la lista cerrada). **La conversación no se guarda.** Al cerrar el resumen, se pierde.
- Por escena: si se completó, cuántas metas y cuántas ayudas. Sirve para marcar «Hecha» en la lista.
- Reportar (bandera) envía la frase al equipo solo si el alumno lo pulsa.

## Privacidad

A DeepSeek va la escena, la conversación y lo que escribes en «¿Cómo lo digo?»; nunca nombre, correo ni id. El aviso
«No escribas datos personales» va junto al campo. Escena de presentarse: ojo, invita a dar datos reales (nombre,
ciudad); la escena dice «inventa un nombre». Actualizar `/privacidad`.

## Hipótesis y cómo se miden

| Hipótesis | Cómo se mide |
|---|---|
| Escribir con alguien engancha más que escribir una frase suelta | Escenas terminadas frente a abandonadas; repeticiones de la misma escena |
| La corrección al final enseña sin frustrar | Al repetir la escena, menos frases corregidas que la primera vez |
| La IA se queda en el nivel | % de turnos que se tuvieron que volver a pedir; palabras fuera de nivel por escena |
| Las correcciones son fiables | Sondeo con conversaciones escritas a propósito (como el de «Corregir mi chino»), revisado por la profesora |

## Decisiones de Ever (2026-12-27)

1. **Audio de ella: Azure al vuelo con Xiaoxiao**, la misma voz de siempre. Una llamada más por turno, dentro de la cuota gratis.
2. **Sin pinyin:** solo hanzi, como «Corregir mi chino». El teclado chino del celular ya convierte pinyin a hanzi.
3. **Piloto en `/lab/conversa`**, con su franja de laboratorio. Pasarlo a Practicar pide otro GO.
4. **Las tandas, después del piloto.** Las escenas del piloto llevan sus propias palabras útiles.

## Fuera de alcance

Voz (descartada: la practicas con nativos o con ChatGPT), conversación libre sin escena, escenas generadas por la IA,
guardar el historial de conversaciones, HSK 4 en adelante.

## Camino técnico

- **Depende de `corregir-mi-chino`**, que todavía no está en `master` (trae `free-correction`, la opción de razonar en
  `src/lib/deepseek.ts` y su migración de gasto). O se integra primero, o la rama de Conversa sale de ella.
- `src/lib/conversa.ts` (puro, con pruebas): instrucciones, lectura del JSON, chequeo de nivel, chequeo de metas.
- `src/actions/conversa.ts`: turno y corrección final, con reserva de gasto antes de llamar.
- Migración: tope y gasto propios, ejercicio `conversa` en `student_answers`, avance por escena.
- Pantalla con la carcasa de Practicar; burbujas nuevas; resumen con `practice-results`.
- Script de sondeo en `scripts/`, para repetirlo si cambia el modelo.

## Lo que cambió al programarlo (2026-12-27)

- **El avance por escena** («Hecha») se guarda solo en el navegador: sin tabla en el piloto.
- **La revisión final** guarda en la memoria el punto de gramática, si acertó y el tipo de error; como referencia, el título de la escena, nunca la frase.
- **Sin reportar con la bandera** en el piloto.
- **Migración** `20261228070000_conversa.sql` (el número `20261228030000` ya lo usaba `preguntar-ficha`).
- **En la prueba real** (café, HSK 2): turnos de 1,5 a 2,3 s y revisión de 5 a 20 s. Repite casi la misma frase si el alumno pregunta dos veces lo mismo, aun con la regla en las instrucciones.


## Metas y asistencia progresiva (2026-12-29, GO de Ever sobre el prototipo)

- **Metas (D37):** bajo el título, tres tramos que se pintan al cumplir cada meta y «N de 3 metas»; debajo, la lista
  «Metas de la conversación» visible al empezar; sube con la conversación y solo quedan fijos el título y los tramos (check de acierto, punto dorado y negrita la que sigue, gris lo que falta).
- **Escalera de ayuda (D38):** 1.º ella reacciona; 2.º la reformula más simple (regla en su instrucción); al 3.º intento,
  sin llamar a la IA, Xiaomo con qué le preguntan, un molde con hueco y «Ver un ejemplo». El molde llega en el mismo
  turno (`ayuda` en el JSON, solo cuando no entendió) y el código lo valida; si falta, se abre «¿Cómo lo digo?».
- **Sin IA:** frase repetida, un carácter repetido (侧侧侧) y letras latinas, que ofrecen «Ayúdame a decirlo en chino»
  con lo escrito ya puesto en la ayuda.
- Prototipo: artefacto privado «Conversa: metas y ayuda progresiva».

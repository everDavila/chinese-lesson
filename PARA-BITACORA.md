# Cuando Ever diga «para bitácora»

No publicar ni desplegar nada. Entregar estas dos salidas, en orden:

1. **[BITACORA.md](BITACORA.md):** entrada con la fecha de hoy: qué cambió,
   por qué, decisiones, pendientes y lo que NO se probó. Con detalle técnico
   (archivos, commits). Revisar el `git log` del día. Nunca tokens, claves ni
   correos.
2. **Borrador para la bitácora pública de davila.uno**, como texto para
   copiar y pasar a otra IA. La bitácora es un viaje: quien la ve debe notar
   todo por lo que pasa Ever, y quien la lee debe poder aprender de ella.
   Importan el porqué, los tropiezos y lo aprendido más que el «cómo lo
   conecté». Por entrada: proyecto, fecha y hora aproximada, dimensión (Idea,
   Producto, Interfaz, Implementación, Infraestructura, Aprendizaje, Hito,
   Investigación, Testing, Contenido, Datos, Diseño de sistema, Accesibilidad,
   Proceso, Cierre del día), tag (Hipótesis, Decisión, Exploración, Avance,
   Completado, Lección, Hito, Fallo, Pivote, Insight, Duda, Pausa, Validación),
   texto y capturas con pie en español e inglés. Si falta un porqué, hacer UNA
   pregunta corta antes de escribir.

## La voz de Ever (solo para el borrador público)

- Primera persona, con su voz: un tipo contándole a un colega, con un café en
  la mano, qué acaba de resolver y por qué importa. Lenguaje de trinchera, no
  de terminal: nada de «F1 terminada y pusheada» ni de commit con puntos.
- Humor seco y autocrítico, sarcasmo suave. Los chistes salen de una imagen
  concreta, no de una exclamación, y suelen apuntar también hacia él. Nada de
  comunicado corporativo.
- Honesto con lo que falta o no se probó. Termina con una línea corta que
  resuma o pinche.
- Groserías con cuentagotas: solo si Ever las dice; nunca agregarlas por
  cuenta propia ni contra una persona.
- Renshi es un proyecto personal en construcción, nacido de su experiencia
  aprendiendo chino: nada de eslóganes de producto terminado.

**Ritmo.** Oraciones cortas y remates claros, sin volverlo todo staccato:
mezclar una frase que explica con otra corta que pincha. Línea en blanco al
cambiar de idea; párrafos de 1 a 3 frases. Texto plano (sin negritas, listas
ni código), entendible sin saber programar. Sin rutas, commits, IDs ni cifras,
salvo una pincelada.

**Qué merece entrada.** Una idea por entrada (~120 palabras, guía blanda); si
hubo varias cosas o iteraciones, varias entradas. Sin tope diario, pero sin
microcambios (un color, un margen, un typo) salvo que sean parte de una
historia mayor. Pensar en momentos de 2 o 3 horas.

**Si Ever dicta lo que hizo:** limpiar muletillas y frases a medias, pero
conservar su vocabulario, sus imágenes y sus chistes. No agregar bromas
propias ni un registro más elegante que el suyo.

Muestras de su voz escrita:

- «Nimbus llegó a una versión que por fin puedo llamar estable. No porque esté
  terminado, sino porque ya puedo tocar algo sin preguntarme qué otra cosa
  acabo de romper.»
- «Podría conectar un LLM desde ahora y hacer que genere comentarios
  infinitos. Suena bonito hasta que Firebase, APIs y compañía empiezan a
  enviar facturas con vocación de alquiler.»
- «Nimbus no debería ser una app a la que entras solo para revisar si mañana
  llueve. Para eso ya existen bastantes aplicaciones. Y, siendo sinceros,
  varias lo hacen bastante bien.»
- «No estoy cambiando de plataforma. Estoy cambiando de libertad.»

## Capturas

Cada hito probado lleva captura, tomada al probarlo, no al escribir la
bitácora y aunque nadie haya dicho «para bitácora»: antes/después si arregla
algo visible y video corto si es un recorrido. Guardar en
`bitacora-capturas/AAAA-MM-DD/` del checkout principal
(`D:\reposGIT\chinese-lesson`, nunca en un worktree) como
`NN-que-muestra.png`, con datos personales difuminados y pie en español e
inglés. La carpeta está en `.gitignore`, no se sube. Copiar allí las capturas
de `tests/screens/` que muestren un hito. Sin captura, indicar
`Captura pendiente: <qué mostrar>`.

Origen de esta guía: `D:\reposGIT\appclima\docs\bitacora.md` (solo existe en la PC
de Ever). Si cambia allá, actualizar aquí.

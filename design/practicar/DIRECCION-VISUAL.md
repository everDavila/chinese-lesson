# Dirección visual: prácticas con tarjeta y opciones

> Acordada con Ever el 2026-12-13 al rediseñar «¿Cómo se lee?» (antes «Sonidos»),
> a partir de sus capturas de referencia. Implementación de referencia:
> `src/components/student/sounds-game.tsx` (piloto en `/lab/sonidos`).
> Prototipo de vistas: lienzo privado «Sonidos: rediseño de la práctica» en claude.ai.

Forma parte del [Design System](../../design-system/README.md).

**Alcance (Ever, 2026-12-28).** «Color», «Feedback», «Cierre» y «Lo que no va» valen para
toda práctica con pregunta y opciones. «Estructura» y «La tarjeta» (marco 回纹, rótulo, título)
son de «¿Cómo se lee?»: cada ejercicio puede tener su carácter. «Elegir» será una hoja de
cuaderno ([prototipo](elegir/prototipo.html)). No es para juegos (ver
`.claude/skills/diseno-juegos-renshi`).

## Regla de oro

**Los colores y las tipografías salen de los tokens de `src/app/globals.css`.** Nada de
hex inventados ni aproximados a ojo. Si falta un token, se agrega ahí (con su versión
oscura) y se usa por su nombre.

## Estructura, de arriba abajo

1. **Línea de contexto:** «PRÁCTICA · <DIMENSIÓN>» en versalitas (`text-gold`, 12 px,
   tracking 0.14em) y el contador `01 / 10` a la derecha; debajo, una barra de 4 px
   (`bg-muted`) con el avance en el color del modo. La dimensión es la que entrena
   la práctica, según el mapa de HOJA-DE-RUTA.md (p. ej. «Lectura»).
2. **Encabezado del modo:** una línea pequeña en el color del modo («LEE EL PINYIN»,
   «LEE EL HANZI») y un título en serif (`font-display`, 30 px). Sin duplicar el
   contador.
3. **Tarjeta protagonista** (ver abajo), con un rótulo mínimo («PINYIN», «HANZI») en
   `text-gold`.
4. **La pregunta** en texto pequeño justo encima de las opciones (`text-muted-foreground`,
   15 px): «¿Qué carácter se lee así?».
5. **Opciones en cuadrícula 2×2**, 80 px de alto, `bg-card`, borde `border-border`,
   esquinas `rounded-xl`. Hanzi en `font-hanzi`; pinyin en sans seminegrita.
6. **Pie tranquilo:** «Una pregunta a la vez, sin cronómetro.» Desaparece al responder.

## La tarjeta

- **Papel:** degradado de `card` a `accent` con una textura de ruido muy suave
  (filtro SVG `feTurbulence`), sombra amplia y difusa.
- **Marco chino:** un filete de `seal` al 80 % por dentro del borde y **esquinas de
  greca 回纹** en rojo sello. Nada de rayitas decorativas ni círculos de adorno.
- **Tipografía:** el hanzi con la de siempre (`font-hanzi`, Noto Serif SC). Se probó
  una de pincel (kaishu) y Ever la descartó: no ayuda a leer.
- **Al responder se compacta** (menos alto, glifo más chico) para que el feedback y
  «Siguiente» quepan a 390 px.

## Color

- **Modo de la pregunta:** cada dirección tiene su color, que tiñe la barra y la línea
  pequeña: jade (`--dim-ctx`) al leer el pinyin, rojo sello (`--seal`) al leer el hanzi.
  El cambio de color avisa del cambio de modo cuando las direcciones van mezcladas.
- **Tonos:** solo la **vocal con la marca** toma el color de su tono, con los tokens
  `--tone-1` a `--tone-4` (los pigmentos de tinta: sello, jade, índigo, ciruela). Las
  consonantes van en `hanzi-ink`. Las opciones de pinyin van en tinta hasta responder.
- **Estados:** correcta con borde `rating-3` y fondo `rating-3/15`; la tuya, si fallaste,
  con borde `rating-1` y fondo `rating-1/8` (Ever, 2026-12-28; `destructive` es solo para borrar); las demás al 40 %. Cada estado lleva
  además su icono (✓ / ✗): el color nunca informa solo.

## Feedback

> Revisado con Ever el 2026-12-14 (lienzo «Practicar: feedback unificado» en claude.ai).
> Implementado en Elegir, Ordenar, Completar, Oír y Pinyin (2026-12-23) con las piezas comunes
> `AnswerMark`, `AnswerNote` (`practice/answer-option.tsx`) y `ReplayButton` (`practice/word-result.tsx`).
> «¿Cómo se lee?» (2026-12-26): sin la caja «Elegiste / Era»; tu opción fallada dice «es 水 · agua» y la
> tarjeta muestra la palabra en una **oración de ejemplo** (maestra o primera), resaltada en hanzi, pinyin y
> traducción (`src/lib/sentence-highlight.ts`).
>
> **Regla de Ever (2026-12-26): al responder, siempre la palabra en contexto.** Hecho en Elegir, Oír, Pinyin, Tonos y Parejas
> con `practice/example-sentence.tsx`; en Completar (D35) y Ordenar (D36) la frase es la propia pregunta.

- **Al tocar**, sin paso de confirmación: cambian los estados y aparece el audio en la
  tarjeta (botón redondo, sin rojo: regla del rojo en DECISIONES.md; «Oír … otra vez»).
- **La respuesta va en el contenido, no en el panel.** La correcta en verde con ✓; la tuya,
  si fallaste, en rojo con ✗ y **lo que de verdad es** («es 朋友 péngyou», o «es "amigo"»).
  Nada se repite: lo que ya está en pantalla no vuelve a salir abajo.
- **Ordenar** (D36, 2026-12-28): tu orden se queda en el renglón y van en rojo con ✗ solo las palabras que
  hay que mover. Esas viajan a su sitio en la respuesta, que ocupa las casillas ya vacías; con movimiento
  reducido aparecen puestas. Debajo, el porqué (nota escrita antes, sin IA en vivo) o entre cuáles va.
- **Pinyin** (D39, 2026-12-29): lo que escribiste se queda en su renglón, partido en sílabas, y va en rojo con ✗ solo la
  que falló; debajo, la correcta en verde y el motivo. En tinta, sin color por tono.
- **Tonos** (D40, 2026-12-29): igual que Pinyin, en el mismo renglón. Los hanzi y el significado salen al corregir, y si el
  tono elegido da otra palabra real (买 / 卖) hay una línea más para oírla.
- **Parejas** (D41, 2026-12-29): la pareja fallada se queda en rojo con ✗ hasta el siguiente toque y debajo dice qué no es,
  sin dar la respuesta. Al acertar, el renglón se une en verde y sale la oración. El panel aparece al cerrar la ronda.
- **Frases** (D42, 2026-12-29): la que sonó y la elegida, una sobre otra, con lo que cambia en tinta y audio en las dos;
  el panel dice la palabra clave. Al acertar, la frase sola con la palabra que se practica en tinta.
- **Teclear** (D43, 2026-12-29): hueco en casillas, pinyin en su renglón y caracteres en una barra, como en un teclado
  chino; al fallar, la sílaba en rojo y cada carácter elegido con su lectura y su significado.
- **Panel de abajo:** teñido de verde (acierto) o rojo (fallo), con icono, título («¡Bien!»,
  «No era esa», «No era así») y «Siguiente» en
  `primary`. Nunca avanza solo. Sin mascota: Xiaomo queda para el cierre.
- **Reportar** (hecho 2026-12-27, `practice/report-button.tsx`): solo el icono de bandera en el
  panel, también al acertar (en «¿Cómo se lee?», junto a «Siguiente»); abre «¿Qué está mal?» con:
  la respuesta correcta está mal, mi respuesta también vale, la pregunta está mal, otro problema,
  y un comentario opcional (500). Al enviar, «Gracias, lo revisamos» y se cierra solo; la práctica
  no avanza. Se guarda en `content_reports` (máx. 30 al día por alumno); el equipo los revisa en
  `/lab/reportes`. Sin sesión, Enviar queda desactivado: «Entra con tu cuenta para reportar».
- **Audio:** si la práctica mide lectura, **nada suena antes de elegir**. El audio llega
  como confirmación.

## Cierre

**Regla de Ever (2026-12-27): 10 son 10.** En las prácticas, lo fallado nunca vuelve a la tanda
ni aumenta el total (en los juegos sí puede volver). El final lo muestra y el alumno decide.

**Un mismo final en todas** (`practice/practice-results.tsx`): Xiaomo, «¡Práctica completada!»,
«N de M a la primera», «Palabras para reforzar · N» y «Correctas · N» (recuadro con el hanzi en
una línea, pinyin, significado; al tocar se abre la ficha) y, fijos abajo, «Reforzar N palabras» y
«N palabras más». Reforzar es otra tanda aparte, con su contador; el resultado no cambia, solo
añade «Recuperaste X de N». «¿Cómo se lee?» suma **lo que más cuesta** (el par de tonos que más
se cruzó) y lo que elegiste en cada fallada. Gramática, Estudiar y Tarjetas usan el mismo armazón
con sus propios datos.

## Lo que no va

Puntos, vidas, rachas, cronómetros ni historia: es práctica, no juego. Tampoco
degradados llamativos, bordes laterales de color ni emojis.

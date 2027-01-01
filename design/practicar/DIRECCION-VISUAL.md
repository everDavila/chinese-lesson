# Dirección visual: prácticas con tarjeta y opciones

> Acordada con Ever el 2026-12-13 al rediseñar «¿Cómo se lee?» (antes «Sonidos»),
> a partir de sus capturas de referencia. Implementación de referencia:
> `src/components/student/sounds-game.tsx` (piloto en `/lab/sonidos`).
> Prototipo vigente: [como-se-lee/prototipo.html](como-se-lee/prototipo.html) (D45, 2026-12-29).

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

## Estructura de «¿Cómo se lee?» (D45, 2026-12-29)

1. **Cabecera de cuaderno**, la común de Practicar: título, contador y barra de avance, sin rojo.
2. **Tarjeta protagonista** (ver abajo).
3. **Una sola pregunta:** «¿Cómo se lee?» o «¿Cuál se lee así?». Sin rótulos ni frases de apoyo.
4. **Opciones en la cuadrícula 2×2 de «Elegir»**, con bordes compartidos; en computadora, al lado de la tarjeta.
   Nada cambia de sitio al responder.

## La tarjeta

- **Dos sitios:** arriba el pinyin y abajo el hanzi. Uno viene vacío (recuadro punteado) y es lo que se pregunta. Al
  responder sale la palabra completa, con su significado y su oración, en el mismo espacio.
- **Marco chino:** un filete y **esquinas de greca 回纹** en rojo sello. Superficie plana, sin sombra ni degradado.
- **Tipografía:** el hanzi con la de siempre (`font-hanzi`, Noto Serif SC). Se probó
  una de pincel (kaishu) y Ever la descartó: no ayuda a leer.
- **Celular bajo con oración larga:** las respuestas van más bajas desde el principio, para que quepan las cuatro.

## Color

- **Tonos:** solo la **vocal con la marca** toma el color de su tono, con los tokens
  `--tone-1` a `--tone-4` (los pigmentos de tinta: sello, jade, índigo, ciruela). Las
  consonantes van en `hanzi-ink`. En «¿Cómo se lee?» el color va solo en la
  tarjeta; las opciones, siempre en tinta (D45).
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
- **¿Cómo se lee?** (D45, 2026-12-29): la tarjeta se completa y el panel dice qué cambia entre lo elegido y lo correcto
  («Cambia el tono: jiǔ y jiù»). Tu opción fallada dice qué palabra es, si lo es.
- **Gramática** (D46, 2026-12-29): la corrección va en la franja del papel, sobre la frase del alumno; el panel dice qué
  sobra, qué falta o qué cambia de sitio.
- **Escribir** (D47, 2026-12-29): en el cuadro donde se escribió, la palabra con el trazo fallado en rojo, que se vuelve a
  dibujar, su dirección en palabras y la oración. «Reportar» trae motivos propios, sobre los trazos.
- **Panel de abajo:** teñido de verde (acierto), rojo (fallo) o ámbar (ni lo uno ni lo otro), con icono, título («¡Bien!»,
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
una línea, pinyin, significado; al tocar se abre la ficha, una hoja de líneas rectas: D48) y, fijos abajo, «Reforzar N palabras» y
«N palabras más». Reforzar es otra tanda aparte, con su contador; el resultado no cambia, solo
añade «Recuperaste X de N». «¿Cómo se lee?» suma **lo que más cuesta** (el par de tonos que más
se cruzó) y lo que elegiste en cada fallada. Gramática, Repasar, Conocer, Mis errores y Clase de hoy usan
la misma hoja (D25): Gramática con la frase y lo que escribiste; Repasar sin nota, agrupado por tu valoración.
La cara de Xiaomo sale del resultado (D51, `src/lib/result-mood.ts`).

## Entrada

Una hoja de caligrafía (D52, `practice-picker.tsx` y `practice-hub.css`): una fila por habilidad y una casilla 米字格 por
ejercicio, con su nombre debajo. Se entra siempre por el ejercicio (D54): no hay fila para empezar por las palabras. La hoja
para elegir palabras va en renglones; solo pide la fuente, la cantidad y si van palabras nuevas, y el rojo es solo de «Empezar».

## Lo que no va

Puntos, vidas, rachas, cronómetros ni historia: es práctica, no juego. Tampoco
degradados llamativos, bordes laterales de color ni emojis.

# Brief — «Habla»: di la palabra en voz alta

Propuesta del 2026-12-27. **Piloto sin nota de tono en el laboratorio**; en Practicar solo existe el chip «Habla · Muy pronto»
en la fila «Sigue con estas palabras» (`src/components/student/practice/next-exercises.tsx`).
Prototipo de las pantallas: artefacto «Habla y Preguntar con IA · prototipo»,
https://claude.ai/artifact/UaEsk1H6HE72LeeCvagfTj (privado de Ever), fila «Habla».

## Tesis

Las ocho prácticas de hoy entrenan reconocer y escribir. Ninguna te hace **decir** la palabra.
«Habla» cierra ese hueco con un ejercicio de Practicar, no con un juego: misma carcasa,
mismo panel, misma regla de «10 son 10». Lo que mide es si dices la palabra con sus tonos,
leyéndola en hanzi.

## Bucle

1. **Pregunta:** el hanzi grande y su significado. El pinyin está oculto («Ver pinyin», como
   en Elegir). **Nada suena antes de hablar**, porque mide lectura (regla de la dirección
   visual de Practicar).
2. **Hablar:** mantener pulsado el botón grande y soltar al terminar (tope de 6 s, el mismo
   de `pronunciation.ts`). «Ahora no puedo hablar» salta la palabra sin contarla como fallo.
3. **Panel:** verde «¡Bien!» o rojo «Casi: el tono de 朋». Una tarjeta por sílaba con su
   tono, marcada ✓ o ✗. Una línea dice qué se oyó («Se oyó pèng: sube la voz, como al
   preguntar»). Botones «Oír cómo suena» y «Oír mi voz» (o «Probar otra vez»). La oración
   en contexto va con su audio, porque la regla es «siempre la oración en contexto».
   La bandera de Reportar va en el panel, como en los demás ejercicios.
4. **Final:** el mismo `PracticeResults` de todos («N de M a la primera», reforzar).

## Qué cuenta como acierto

- Cuenta el primer intento. «Probar otra vez» es práctica libre: no cambia el resultado
  (regla de «10 son 10»).
- **Acierto:** el reconocimiento libre de Azure devuelve la palabra (mismos hanzi o mismo
  pinyin con tonos, como `matchHeard` en `speaking-check.ts`).
- **Tono fallado:** coincide el pinyin sin tonos, pero no los tonos (`toneOnly`). Se muestra
  qué sílaba falló.
- **No se entendió:** Azure no devuelve nada usable. No cuenta como fallo: se pide repetir
  una vez y, si vuelve a pasar, se salta.

## Lo que aprendimos con «La última puerta» (BITACORA del 12 y 13 de diciembre)

- Con una sílaba sola, Azure se va a la palabra más frecuente o a una palabra inglesa
  (四→«是», 卖→«My»). «Habla» empieza **solo con palabras de dos o más sílabas**. Las de una
  sílaba quedan fuera del primer paso, o se piden dentro de su oración (pregunta abierta 1).
- La evaluación con texto de referencia separa sílaba y tono; el reconocimiento libre decide
  el acierto. Se usan los dos, como ya hace `pronunciation.ts`.
- En zh-CN, Azure no da una nota por consonante, así que no se promete corregir la consonante.

## Medición del tono (2026-12-27)

Dieciséis palabras de dos sílabas, dichas bien y con un tono cambiado a propósito, con voces de Azure.
Scripts: `scripts/medir-habla-azure.mjs` y `scripts/medir-habla-curva.mjs`.

| Método | Bien dichas aceptadas | Mal dichas atrapadas |
|---|---|---|
| Reconocimiento libre de Azure (2 voces) | 32 de 32 | 15 de 58 |
| Curva de altura contra Xiaoxiao, referencia más cercana (4 voces) | 38 de 64 | 96 de 116 |

- Azure completa la palabra por contexto: 电影 con el tono cambiado sale «电影». La nota con referencia tampoco
  sirve: muchas mal dichas sacan 95 o más.
- En Xiaoxiao, 16 de las 29 mal dichas se apartan con claridad de la buena (1,5 semitonos o más); Azure atrapó 6.
  En otras (时间 y 中国 con una variante) el cambio es pequeño, así que el total exacto es orientativo.
- La curva atrapa más, pero rechaza 26 de 64 bien dichas. Así no puede calificar.
- Son voces sintéticas: falta medir con personas.

**Consecuencia.** «Habla» no puede prometer «tu tono está bien». Ever dio GO a un piloto **sin nota de tono** (2026-12-27).

## Piloto en `/lab/di-la-palabra` (2026-12-27)

Reemplaza el «Bucle» y «Qué cuenta como acierto» de arriba:

1. Se ven el hanzi y el significado; «Ver pinyin» es opcional. Tocar para grabar y tocar para terminar (tope de 6 s).
2. Azure dice solo **si se entendió**. Si oyó otra palabra, se muestra con su pinyin y no se puede marcar como igual.
3. El alumno oye «Tu voz», «Cómo suena» o las dos seguidas, y elige «Repetir», «Me salió igual» o «Reforzar luego».
4. El final cuenta lo que marcó el alumno: «8 de 9 te salieron igual». Las palabras saltadas no cuentan.

- Ninguna pantalla dice que el tono está bien, y el resultado no va en verde.
- Un solo envío a Azure por intento (reconocimiento), sin la evaluación con referencia.
- 629 palabras posibles de HSK 1–3. En una muestra de 90 bien dichas por una voz sintética, Azure entendió 89.
- Código: `src/lib/speak-word.ts`, `src/actions/speak-word.ts`, `src/lib/use-recorder.ts`, `src/components/student/speak-word-game.tsx`.
- Falta: voces reales y celular. Pasarlo a Practicar pide otro GO.

## Hipótesis y cómo se miden

- H1. El alumno termina la tanda sin abandonar por la fricción del micrófono. Se mide con el
  porcentaje de tandas completas frente a Elegir (evento `practice_complete`).
- H2. Los tonos fallados bajan al repetir la misma palabra otro día. Se mide con el
  `toneOnly` por sentido en los eventos.
- H3. Azure acierta lo suficiente con voces reales. Se miden los «no se entendió» por
  intento. Si pasan del 15 %, no sale del laboratorio.

## Costo

Azure Speech F0 da 5 horas de audio al mes gratis. Cada intento manda el audio dos veces
(reconocimiento libre y evaluación con referencia): con unos 3 s por intento son 6 s
facturados, unos **3 000 intentos al mes** gratis. El recurso F0 se corta solo al llegar a
la cuota y no cobra. Es una estimación: medir el promedio real antes de abrir.

## Contenido y política

Solo palabras del catálogo revisado (HSK 1–3). El audio de referencia es el ya generado
con Xiaoxiao. Sin palabras nuevas.

## Dirección visual

La de Practicar (`design/practicar/DIRECCION-VISUAL.md`): panel teñido, sin Xiaomo durante
la práctica, Xiaomo al final. Botón del micrófono en el rojo sello, 96 px, al pie (zona del
pulgar).

## Preguntas abiertas

1. ¿Palabras de una sílaba fuera, o pedirlas dentro de su oración corta?
2. ¿Mantener pulsado, o tocar para empezar y tocar para terminar? Mantener es más claro;
   tocar es más accesible.
3. ¿«Oír mi voz» (guarda el audio en el navegador, nunca en el servidor) o solo «Probar
   otra vez»?
4. ¿Entra en Practicar desde el principio, o primero como piloto en `/lab`?

**Decididas por Ever (2026-12-27):** 1, fuera las de una sílaba por ahora; 2, tocar para empezar y tocar para terminar, con corte a los 6 s; 3, sí a «Oír mi voz», y se borra al pasar de palabra; 4, primero en `/lab`.

## Fuera de alcance

Frases largas, conversación, nota por consonante, segunda voz, modo sin conexión (necesita
red para Azure).

## Camino técnico

- `src/components/student/speak-game.tsx` sobre `practice/` (sesión, panel, resultados).
- La grabación y el recorte de silencio (`trimSilence`) viven hoy en `src/components/lab/last-door-lab.tsx`
  y `speaking-lab.tsx`: se extraen a un hook común antes de usarlos aquí. La llamada es
  la server action existente `pronunciation.ts`, con una lista de palabras permitidas que
  incluya las del catálogo (hoy solo acepta las del piloto).
- `EXERCISE_IDS` en `src/lib/practice-pick.ts` y el chip de `next-exercises.tsx` pasa a enlace.
- Sin migración: el resultado viaja como cualquier evento de práctica (`kind` nuevo).
- Privacidad: el apartado «Tu voz» de `/privacidad` ya lo cubre. Hay que cambiar «en los
  juegos de hablar del laboratorio» por «en los ejercicios y juegos de hablar».

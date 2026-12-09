# Brief: Ensambla el hanzi

> Rediseño de «Ensambla el hanzi» dentro de la sección Juegos. Dirección para quien lo construya
> (Ever, Claude, Codex, Cline). Marco común: [BRIEF-JUEGOS-RENSHI.md](BRIEF-JUEGOS-RENSHI.md).
> Estado (2026-12-09): **maqueta de vistas validada a medias, sin código.** Falta el GO para programar.
> Sustituye al brief de la v1 que vive en la rama `ensambla-hanzi` (Calco y Memoria, ficha al primer hueco).
> El nombre se conserva por decisión de Ever; los nombres de las calles y los puestos son de ejemplo.
> Maqueta jugable (privada, claude.ai): https://claude.ai/artifact/4ttLbq4r3gJoYSWFT5su1E

## En una frase

Un rótulo de un mercado tiene un carácter roto; lo reparas arrastrando sus piezas, se enciende el cartel,
sube la persiana del puesto y se oye la palabra. Los puestos que abres forman un mercado que crece.

## Historia y propósito

**Historia.** Es de noche en un mercado de comida. Los rótulos de los puestos se rompieron y cada uno
perdió un carácter. Mientras quede tiempo, vas de puesto en puesto reparando carteles: cada reparación
enciende el letrero, sube la persiana y deja el puesto abierto. Si el mercado cierra antes de que
termines, las persianas bajan, el rótulo que faltó se arma solo para que veas cómo era, y los puestos
que ya abriste se quedan abiertos.

**Propósito del jugador.** *¿Por qué juega?* Para abrir los puestos de una calle y construir su mercado.
*¿Qué gana?* Una calle completa da su insignia (Comida, Familia…), y el mapa del mercado crece con
cada calle nueva. En lo aprendido: reconoce cómo se organiza un carácter y descubre qué pistas le dan
sus componentes. El avance del mapa coincide con el aprendizaje real: un puesto solo se abre si armaste
el carácter con sus piezas.

La historia es **de este juego**, no de la sección. ⚠ Decisión pendiente de Ever: La radio de Xiaomo
también ocurre en el mercado («el mercado cerró hace horas»). No se ha decidido si los dos juegos
comparten escenario o si es una coincidencia que se evita; hasta entonces se tratan como separados.

## Por qué

- **Tesis de aprendizaje:** casi todo carácter es *significado + pista de sonido* (请 = 讠 «palabra» +
  青 qīng). Quien lo ve deja de memorizar «dibujos» y empieza a reconocer piezas que se repiten. Es lo
  que ya enseñan «Cómo se forma» y el capítulo 4 de «Aprende», pero jugando.
- **Hueco que cubre:** Escritura practica el trazo, Tonos el oído, Elegir/Pinyin el reconocimiento. Nada
  practica la **estructura** del carácter.
- **Auditoría de la v2 (12-09):** verbo parcial, sin sonido, sin apuesta, sin progreso que se quede, sin
  historia. «Plano, como un ejercicio». El rediseño ataca esas cuatro cosas.
- **Cobertura** (HSK 1–2: 371 caracteres, `data/characters.json`): 322 con descomposición clara; 238 de
  dos piezas ⿰ o ⿱; **213 jugables** tras quitar los de un trazo suelto como pieza (丿 乚 一…) o de dos
  piezas iguales (二); 114 con pieza de significado *y* de sonido.

## Para quién y dónde

Alumno de HSK 1–2, hispanohablante, **móvil primero (360 px)**, un pulgar. Sesión de 1 a 3 minutos.
Complementa a Practicar y **no mueve el repaso espaciado** (decisión del marco). Vive en la pestaña
Juegos como piloto en `/lab` con franja visible mientras se valida.

## Bucle central

1. **Llegas a un puesto.** Una tarjeta dice «Puesto de fideos» y la palabra con su pinyin y significado
   (*miàntiáo · fideos*). El rótulo muestra un carácter entero (面) y, en lugar del otro, un cuadro con
   dos huecos. **El hanzi roto no se escribe en ningún texto**: ni en la tarjeta ni en las instrucciones.
2. **Bandeja de 4 fichas** bajo el tablero, al alcance del pulgar: las 2 correctas y 2 de relleno.
3. **Arrastrar** una ficha hasta su hueco: si está cerca, encaja con un clic. Alternativa siempre
   disponible: tocar la ficha y luego el hueco. Soltar lejos de los huecos devuelve la ficha **sin
   penalizar**. Soltarla en un hueco equivocado **sí cuenta**: golpe sordo, rebote y error.
4. **Error:** al primero aparece una pista de significado («una pieza significa “árbol”»). Sin vidas.
5. **Pista:** botón que muestra la silueta de la pieza del primer hueco libre. Quita el bonus de tiempo.
   La silueta no aparece sola; si ves que se atasca (dos errores) el botón late.
6. **Acierto:** clic al encajar, el carácter se funde, **sube la persiana**, el cartel se enciende y suena
   la palabra. Debajo, una tarjeta por pieza (*significado*, *pista de sonido* o *otra pieza*) y una
   línea de lo que se descubrió.
7. **Modos.** *Sin prisa*: sin reloj; llena el mapa igual. *Reloj de 90 s*: cada puesto arreglado a la
   primera (sin errores ni pista) suma **5 s**; el reloj se detiene mientras se leen los roles y se puede
   pausar. **La primera ronda de un jugador nuevo es sin reloj.**
8. **Pierdes** (se acaba el tiempo): las persianas de los puestos abiertos bajan una a una con sonido; el
   puesto que faltó queda a oscuras con borde discontinuo; el rótulo se arma solo y suena; «Los puestos
   que abriste se quedan abiertos»; botones **Revancha** (empieza por ese puesto) y **Ver mi mercado**.
9. **Cierre ganando:** «Abriste N puestos», la calle con sus puestos abiertos y cerrados, y el **casi**
   («a 2 puestos de abrir toda la calle»), con la insignia en su hueco. «Otra ronda» empieza por lo
   que se falló.
10. **Mi mercado:** un mapa con las calles (una por tema). Cada puesto abierto tiene su toldo y su
    palabra; lo que falta son **solares** discontinuos. Cada puesto tiene **siempre el mismo sitio**.
    Dos niveles: mercado entero y calle ampliada. Tocar un puesto abierto lo muestra y suena su palabra.

## Auditoría de la propuesta (checklist de enganche)

| Capa | Pregunta | Estado | Prueba |
|---|---|---|---|
| Micro | Verbo físico | ✓ | Arrastrar con encaje magnético |
| Micro | Sonido en cada acción | ✓ | Encaje, golpe sordo, persiana, palabra (sin probar en celular) |
| Micro | Error informativo | ✓ | Rebote, pista de significado, silueta bajo demanda |
| Meso | Apuesta real | ✓ | Reloj de 90 s con +5 s; perder cierra el mercado |
| Meso | Qué falta | ✓ | Puntos de progreso por puesto y solares en el mapa |
| Meso | Gancho al terminar | ✓ | «A 2 puestos de la insignia»; Revancha en un toque |
| Meso | Dura 1 a 3 min | ✓ | Ronda de 90 s |
| Macro | Progreso que persiste | ⚠ | El mapa lo exige, pero **requiere guardar puestos abiertos** (ver preguntas) |
| Macro | Historia y propósito | ✓ | Sección «Historia y propósito» |
| Macro | Apunta a una insignia | ✓ | Una insignia por calle |

## Qué enseña (y qué no)

Sí: que un carácter se arma con piezas; que la pieza de significado marca un campo (氵 agua, 饣 comer);
que **dónde** va cada pieza importa (⿰ o ⿱); y, cuando está comprobado, que otra pieza orienta el sonido.
No: trazos ni escritura; que todos los hanzi siguen la misma fórmula. La pista de sonido es
**orientativa** y solo se etiqueta cuando se comprobó que conserva la sílaba (`sy` ≥ 1). En 条 la pieza
夂 sale como «otra pieza»; en 吃 la pieza 乞 no recibe la etiqueta de sonido.

## Qué validar con la maqueta

Pensada para jugarla en el celular. Los umbrales los fija Ever tras verla jugar; sin alumnos no hay
datos, solo opiniones.

| Hipótesis | Cómo se mira | Señal buena |
|---|---|---|
| H1. Se siente juego, no ejercicio | ¿Pide otra ronda sin que se lo pidan? | Repite |
| H2. Arrastrar con el pulgar es cómodo | Dedo real a 360 px; ¿se usa tocar-tocar? | Cualquiera de los dos sin fricción |
| H3. El reloj empuja y no estresa | ¿Cambia algo que arranque solo en la segunda ronda? | Juega mejor, no se paraliza |
| H4. Sin el hanzi roto visible no atasca | ¿Cuántas veces usa la pista? ¿Se rinde? | Pide pista a veces, no siempre |
| H5. La persiana y la palabra dan ganas del siguiente | ¿Pasa al siguiente puesto sin dudar? | Sí |
| H6. El mapa da ganas de llenar calles; el solar se entiende | ¿Dice qué es un solar? ¿Abre la calle ampliada? | Lo explica y pregunta por lo que falta |
| H7. Perder da ganas de revancha y no castiga | ¿Toca «Revancha»? | Sí |
| H8. Entiende los roles | «¿Qué pieza da el significado en 饭?» | Responde sin mirar |

## Contenido y política

- **Descomposición:** Make Me a Hanzi (LGPL-3.0-or-later), ya en `data/characters.json`. Atribución
  visible. **No** se muestran sus pistas: están en inglés.
- **Palabras de los rótulos:** salen del banco de palabras que se está generando (estado al 2026-12-09:
  en preparación). No se inventan. Las de la maqueta son de ejemplo (清茶, 面条, 米饭, 饺子, 苹果, y
  喝茶, 吃饭, 牛奶, 妈妈, 爸爸 como puestos ya abiertos). Toda palabra y significado propuestos por Claude
  llevan asterisco y `status: unreviewed`; solo una persona con rol de curación los promueve.
- **Datos comprobados al diseñar:** 面 no tiene descomposición (`⿱？？`), así que no sirve como carácter
  roto (sí como carácter entero del rótulo). 茶 es anidado (`⿱艹⿱人木`), tampoco es jugable roto. 条
  es `⿱夂木` con 夂 como «otra pieza». 清 es `⿰氵青` y 青 suena igual (qīng): sirve para enseñar
  significado + sonido. ⚠ **No se comprobó si 清, 条 y 苹 están entre los 213 jugables de HSK 1–2**
  (podrían ser de nivel 3): verificar antes de fijar el primer tema.
- **Roles:** la fuente usa `semantic`, `phonetic` y `other`. «Other» no siempre es «aporta la idea»;
  se etiqueta «otra pieza» y no se promete nada.
- **Audio:** hay mp3 de Azure (voz Xiaoxiao) por carácter. ⚠ **No se comprobó que exista audio de la
  palabra completa** (清茶, 面条…); si no existe, generarlo. La maqueta usa la voz del navegador.
- Español neutro latinoamericano (`contenido/POLITICA-DE-CONTENIDO.md`).

## Dirección visual

- **Un mercado de noche:** toldo de rayas, cartel con el rótulo (que es el tablero, con retícula 米字格),
  mostrador con persiana. Al acertar sube la persiana y el cartel se ilumina.
- Tokens y tipografías de Renshi (dorado oscuro; Source Serif para pinyin y cifras; Noto Serif SC para
  hanzi). **Verde `radical` y azul `phonetic` solo después de acertar**; antes delatarían la respuesta.
- **Un color, un significado:** acierto y fallo se distinguen también por forma (✓ ✕, borde sólido o
  discontinuo, puntos rayados para «con error»), porque el rojo y el verde ya son colores de tono.
- El mapa: calles como filas con camino y arco-insignia al final; puestos abiertos con toldo; solares con
  borde discontinuo; «Calle nueva» como promesa de crecimiento. La variedad entre puestos, si se añade,
  va por **forma o patrón**, no por color.
- Movimiento reducido: sin animación de persianas ni de piezas (el estado final es el mismo).
  Tocar siempre sustituye a arrastrar. 360 px sin desborde.
- **Xiaomo:** ninguno en este juego. Un cameo al conseguir una insignia es la decisión pendiente del marco.

## Preguntas abiertas

1. **¿Dónde se guarda lo que abriste?** El mapa necesita recordar los puestos abiertos. Opciones: *(a)*
   almacenamiento del dispositivo, solo para el piloto, con aviso de que no cruza dispositivos; *(b)* una
   tabla en Supabase. **Recomendación:** (a) para validar. (b) es un modelo de datos nuevo: rama aparte,
   respaldo antes y migración probada primero en `hanzi-dev`. Ever decide.
2. ¿Cuenta como repaso espaciado? **Recomendación:** no (decisión del marco).
3. ¿Cómo se conecta **Mi mercado** con **Mi colección** (donde viven las insignias)? ¿Es una vista dentro
   del juego o la propia colección de este juego? Hoy la insignia de calle es del juego.
4. ¿Se comparte escenario con La radio de Xiaomo? (ver «Historia y propósito»).
5. ¿Insignia dorada? Una calle completa **sin ningún error** (propuesta del marco; exige guardar eventos).
6. **Segunda versión, ya diseñadas pero fuera de la primera:** *escalada* (a partir del cuarto puesto
   seguido sin error, distractores parecidos como 反 junto a 友 o caracteres más difíciles) y *«Doble o
   nada»* (antes de cada puesto, arriesgar: +10 s si va a la primera, −5 s si falla).
7. ¿Dos rótulos pendientes a la vez para elegir cuál arreglar primero? Fuera de la primera versión.
8. ¿Contorno tenue del carácter roto solo la primera vez que aparece uno nuevo? Solo si H4 falla.
9. ¿Cuántos puestos por calle y cuántas calles por nivel? (8 y 6 en la maqueta son de ejemplo.)
10. ¿Piezas cerradas (⿴ ⿵ ⿶) o anidadas (茶)? Son unos 120 caracteres más y piden otro tablero.

## Fuera de alcance de la primera versión

Trazos y escritura; piezas anidadas y encierros; escalada y «Doble o nada»; dos rótulos a la vez;
reto del día; puntuación global o ranking; multijugador; base de datos (hasta decidir la pregunta 1).

## Camino técnico

- **Ya existe, de la v1** (rama `ensambla-hanzi`, commit `37ae85b`, sin integrar): `src/lib/assemble.ts`
  con 9 pruebas. Se puede reutilizar la lógica de descomposición y el filtro de piezas; **el componente y
  la página de esa rama son del diseño anterior** (Calco/Memoria, ficha al primer hueco, keyframe `shake`
  inexistente, nunca vistos en un navegador) y se reescriben. Decidir si la rama se conserva o se retira.
- Piezas nuevas: lógica del puesto y del reloj (probada), tablero con arrastre y encaje, mapa
  (SVG para el mercado entero, HTML para la calle), vista Pierdes, y el guardado según la pregunta 1.
- Reutiliza el patrón de arrastre de Emparejar y de Cazador, `text-radical`/`text-phonetic`,
  `src/lib/tone-sound.ts` (WebAudio) y la voz Azure. Sin dependencias nuevas.
- Se registra en `src/lib/labs.ts` con franja de piloto. ⚠ Otra sesión trabaja en `La radio de Xiaomo`
  y toca ese archivo y `messages/*.json`: coordinar antes de editarlos.
- **Orden sugerido:** **1)** Ever prueba la maqueta en el celular y contesta H1–H8; **2)** decidir las
  preguntas 1, 3 y 4; **3)** verificar los 213 jugables y el banco de palabras (con su audio);
  **4)** rama propia y piloto en `/lab/ensambla` a 360 px, con franja visible; **5)** dedo y audio reales;
  **6)** guardado; **7)** integrar a Juegos con su insignia.

## Qué cambió respecto a la v2 y por qué

- **Persiana y puesto** (nuevo): para que reparar cambie algo en el mundo del juego (idea de una
  revisión externa, adoptada con cambios).
- **Reloj opcional, +5 s por racha, sin multiplicador:** el multiplicador no tenía motivo hasta que haya
  puntuación que competir. Primera ronda sin reloj.
- **Silueta oculta hasta pedir pista:** con la silueta siempre visible se gana por parecido visual.
- **Fichas bajo el tablero; soltar lejos no penaliza; hueco equivocado sí:** mantiene el aprendizaje del
  error anterior (un fallo de posición no debe ser accidental).
- **Sin el hanzi roto escrito en texto** y **sin instrucciones repetidas** (Ever, 12-09: «aquí ya me
  estás mostrando el hanzi»). Quedan solo el nombre del puesto y *pinyin · significado*.
- **Perder cierra el mercado** y se arma el rótulo fallado (Ever preguntó qué se ve al perder).
- **Mapa del mercado** (idea de Ever): reemplaza la cuadrícula de casillas; el progreso se ve crecer.
- **Se retiró** la «palabra relacionada» (Ever: sobraba) y los modos Calco y Memoria separados.

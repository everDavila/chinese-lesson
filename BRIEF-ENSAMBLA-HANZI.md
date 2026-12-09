# Brief: Ensambla el hanzi

> Dirección del juego para quien lo construya (Ever, Claude, Codex, Cline). Primero se
> **valida con el prototipo**; este documento dice qué se valida y hacia dónde va si funciona.
> Estado: idea en validación, 2026-12-08.

## En una frase

Se ve un carácter chino y se arma con sus piezas: una da el **significado** y otra da el **sonido**.
Tocar o arrastrar fichas a un marco, ver cómo se funden en el carácter y entender qué aporta cada una.

## Por qué

- **Tesis de aprendizaje:** casi todo carácter es *significado + sonido* (请 = 讠 «palabra» + 青 qīng).
  Quien lo ve deja de memorizar «dibujos» y empieza a reconocer piezas que se repiten. Es lo que
  ya enseñan «Cómo se forma» y el capítulo 4 de «Aprende» (fonético-semánticos), pero **jugando**.
- **Hueco que cubre:** Escritura practica el trazo, Tonos el oído, Elegir/Pinyin el reconocimiento.
  Nada practica la **estructura** del carácter.
- **Cobertura real** (HSK 1–2: 371 caracteres, `data/characters.json`): 322 tienen descomposición
  clara; 238 son de dos piezas colocadas ⿰ (izq.–der.) o ⿱ (arriba–abajo); **213 son jugables** tras
  quitar los que llevan un trazo suelto como pieza (丿 乚 一…) o dos piezas iguales (二); 114 tienen
  pieza de significado *y* de sonido.

## Para quién y dónde

Alumno de HSK 1–2, hispanohablante, **móvil primero (360 px)**: decisión de producto del 2026-12-08
(el docente pasa a mantenimiento). Sesiones cortas, un pulgar. Complementa las prácticas
existentes, no las sustituye.

## Bucle central

1. Aparece el pinyin (y el significado si lo hay), más el carácter de guía tenue (**Calco**) o nada (**Memoria**).
2. Una bandeja de **5 fichas**: las 2 correctas y 3 de relleno de otros caracteres.
3. Se colocan en el marco (dos huecos en la disposición del carácter): tocar = primer hueco libre,
   arrastrar = al hueco elegido, tocar un hueco = devolverla.
4. Con los dos huecos llenos se corrige solo. Si falla: sacudida, vuelve lo mal puesto, **pista**
   («una pieza significa “hierba”»). Sin vidas ni reloj.
5. Si acierta: las piezas se funden en el carácter, suena, y dos tarjetas explican cada pieza
   (*significado*, *sonido*: «suena qīng; el carácter se lee qǐng»).
6. Ronda de 8. Cierre: «N / 8 a la primera» y lo que costó.

## Qué enseña (y qué no)

Sí: que hay piezas; que la pieza de significado marca un campo (氵 agua, 讠 palabra…); que la otra
orienta el sonido; que **dónde** va cada pieza importa (⿰ / ⿱). No: trazos ni escritura; la
pista fonética es **orientativa** (a veces cambia el tono o la inicial), hay que decirlo así.

## Qué validar con el prototipo

El prototipo es una página aparte, con datos reales, pensada para jugarla en el celular.

| Hipótesis | Cómo se mira | Señal buena |
|---|---|---|
| H1. Se siente juego, no ejercicio | ¿Pide «otra ronda»? ¿Cuántas seguidas? | Repite sin que se lo pidan |
| H2. Calco vs Memoria: cuál engancha | Ofrecer los dos y observar cuál se elige | Memoria usable sin frustración, o Calco como escalón |
| H3. Entiende los roles | Después de jugar: «¿qué pieza da el sonido en 请?» | Responde sin mirar |
| H4. Cinco fichas es el nivel justo | % a la primera y tiempo por carácter | Ni 100 % ni abajo de ~50 % |
| H5. Arrastrar o tocar | Cuál usa cada quien (dedo real) | Cualquiera de los dos funciona sin fricción |

Los umbrales son una guía, no una regla: **los fija Ever** tras verlo jugar. Sin alumnos no hay
datos: solo opiniones.

## Contenido y política

- Descomposición: **Make Me a Hanzi** (LGPL-3.0-or-later), ya en `data/characters.json`. Atribución visible.
- Significados de los caracteres: borrador de Gushi (CC BY-SA 4.0), `status: unreviewed`. Se muestran
  con aviso, igual que Quiz y Cazador de tonos. **No son contenido curado**: antes de llevarlo a
  Renshi hay que revisarlos o acotar el juego a los que ya lo estén. Memoria usa solo los 120 que lo tienen.
- Significado de las piezas: tabla de 214 radicales (`data/radicals.json`, con variantes: 讠 → «palabra»).
- Español neutro latinoamericano (`contenido/POLITICA-DE-CONTENIDO.md`). **No** mostrar las pistas
  de Make Me a Hanzi: están en inglés.
- Los roles de la fuente son `semantic`, `phonetic` y `other`. «Other» no siempre es «aporta la idea»:
  revisar la etiqueta antes de integrar.

## Dirección visual

- **La mesa del impresor:** las fichas son tipos móviles (活字), bloques con relieve; el marco lleva la
  retícula **米字格** que ya usa Renshi; al acertar las piezas se funden en el carácter impreso.
- Tokens y tipografías de Renshi (dorado oscuro; Source Serif para pinyin y cifras; Noto Serif SC para
  hanzi). **Verde `radical` y azul `phonetic` solo después de acertar**: antes delatarían la respuesta.
- Un color, un significado: acierto y fallo se distinguen también por **forma** (borde, ✓/✕), porque el
  rojo y el verde ya son colores de tono.
- Movimiento reducido: sin sacudida ni fundido (el estado final es el mismo). 360 px sin desborde.
- Mascota: ninguna a medida. Al integrar, usar solo lo existente (`practice.complete` en el cierre,
  `FeedbackPanel` para correcto/incorrecto) y no inventar eventos.

## Preguntas abiertas

1. ¿Guarda avance por palabra (SRS)? **Recomendación:** no, como Tonos: armar piezas no es lo mismo
   que reconocer la palabra y movería el repaso sin motivo. Solo suma tiempo a la sesión.
2. ¿Relleno inteligente? Hoy es al azar; piezas parecidas (木/禾, 日/目) subirían la dificultad.
3. ¿Cerrados (⿴ ⿵ ⿶…) y piezas anidadas? Son unos 120 caracteres más; piden otro marco.
4. ¿Rondas por tema o por nivel HSK?
5. ¿Variante para la clase por Zoom (proyectar y votar)?

## Fuera de alcance de la primera versión

Trazos, escritura, encierros y piezas anidadas, puntos globales o ranking, base de datos, multijugador.

## Camino técnico

- Lógica pura y probada en `src/lib/assemble.ts` (9 pruebas en `tests/unit/assemble.test.ts`).
- Componente `AssembleLab` y página `/lab/ensambla` (rama `ensambla-hanzi`): **escritos pero nunca
  vistos en un navegador**, sin registrar en `src/lib/labs.ts`. Faltan: el filtro de trazos sueltos
  (hoy solo está en el prototipo), definir la animación `shake` (usa un keyframe que no existe) y probarlo.
- Reutiliza el patrón de arrastre de Emparejar y Cazador de tonos, `text-radical`/`text-phonetic` y
  `speakChinese`. Sin dependencias nuevas.
- Orden sugerido: **1)** validar el prototipo; **2)** decidir las preguntas abiertas 1 y 2;
  **3)** pasar el filtro de piezas a `assemble.ts`; **4)** verlo en el lab a 360 px; **5)** revisar los
  significados; **6)** `/lab` → Practicar.

# Panel del alumno: ideas de otras apps y qué se hizo con ellas

> Estado a 2026-11-12. Ever pasó capturas de tres apps de estudio de chino y
> se decidió qué implementar, qué guardar y qué descartar. Lo ya construido
> está en producción; lo demás espera. Diseño de fondo:
> [DISENO-AVANCE-ESTUDIANTE.md](DISENO-AVANCE-ESTUDIANTE.md).

## Hecho (en `master` y en producción desde 2026-11-12)

- Rastreador por nivel HSK (`/estudiante/progreso`), vista de palabras y de puntos.
- Progreso por nivel HSK 1–7 en el inicio (7 = banda 7–9).
- Racha (actual, mejor, 7 días) cortando el día en hora de Lima (`APP_TIME_ZONE`).
- Meta diaria en minutos activos (`student_settings`).
- Favoritas (`student_bookmarks`) y modo `?repaso=favoritas`.
- Palabras difíciles como modo de repaso (`?repaso=dificiles`) y estrellas de dominio 0–3.
- Curvas de tono bajo el pinyin; mostrar significado y pinyin mientras escribe.
- Exportar el avance en JSON (`/estudiante/exportar`).
- Valoración de 4 botones (ya existía: columna `rating`).
- **Practicar con el material del sistema** (2026-11-12): `/estudiante` elige
  ejercicio, cantidad (10, 20 o 40) y fuente (nivel HSK o tema; los temas se
  agrupan por la nota de origen y las plantillas «Temario oficial» no salen,
  porque duplican los niveles).
- **Tres ejercicios** (como el laboratorio `/lab/tarjetas`, 2026-11-18):
  - **Estudiar:** la ficha de una palabra nueva (palabra, pinyin con color de tono,
    significado, una frase y lo demás plegado), sin giro ni valoración. **No guarda
    eventos**: al pasar de palabra la marca como vista (`recognize`, etapa `seen`,
    lista para repasar ya) y suma su tiempo activo a la sesión. Solo toma palabras
    nuevas de la fuente.
  - **Repasar** (`?ejercicio=tarjeta`): el hanzi se dibuja, el alumno lo reconoce,
    muestra la respuesta y se valora. Guarda eventos `recognize`/`card`.
  - **Escribir:** trazos. Guarda eventos `write`/`strokes`.
  Cada habilidad lleva su estado y su cola. «No me la preguntes más» saca la
  palabra de las dos. La ficha vive en `components/student/ficha-estudio.tsx` y la
  comparten el ejercicio y el laboratorio.

- **Aprende (2026-11-15):** apartado en el menú del alumno y de la docente, con ruta
  pública `/aprende`. Capítulos desde `contenido/etimologia/*.md` (borradores sin
  revisar por la docente); la lista de pictogramas de HSK 1–3 solo la ve la
  docente. Falta el botón «Practicar estos caracteres» del capítulo: la colección
  «Pictogramas» ya existe y sale en Practicar > Temas, así que basta enlazarlo.
- **Velocidad del audio (0.6x, 0.8x, 1x) y colores por tono** en los ajustes de la
  tarjeta del alumno; se guardan en el dispositivo.
- **Siete colecciones nuevas** (migración `20261114000000`, en producción): Clima y
  estaciones, Ropa, Emociones, Hogar, Entretenimiento, Cultura china y
  Pictogramas. Las listas son mías, sin revisar por la docente. «Tecnología» ya
  existía.

## Guardado, para después

Orden propuesto: 1 es lo primero porque lo demás practica sobre ello.

1. **Colecciones de estudio del alumno** y lectura del catálogo (hoy difíciles,
   favoritas y repaso solo practican la lección de ejemplo). Tablas propias con
   RLS por `auth.uid()`; origen: catálogo HSK, lecciones públicas y compartidas.
   El alumno ya puede leer `words`, `senses` y `word_levels` (verificado en dev).
2. **Lista de hoy con cupo de nuevas** («40 nuevas, 0 a repasar»), conjunto del día fijo.
3. **Ficha de palabra:** radical en color, etiquetas (nivel, común, trazos), estado
   por habilidad, frases y palabras compuestas, notas propias.
4. **Ejercicios:** reconocimiento (significado o pinyin → hanzi), pinyin con
   distractores por tono, usar y oír. Ampliar la restricción `skill` de
   `student_events` y `student_word_state` (hoy solo `recognize` y `write`).
5. **Frases como tarjeta** (estado propio, tabla nueva) con filtros de largo y
   dificultad; **frases y palabras bloqueadas** hasta aprender las palabras que
   contienen. Falta comprobar si existe el índice frase→palabra.
6. **Escuchar y responder.** Falta comprobar el audio por frase.
7. Etimología (Make Me a Hanzi la trae; no sé si está cargada), curso en
   unidades de ~20 palabras, insignias por nivel (80 % dominadas), proyección
   «HSK 4 en X meses» (solo con ≥ 2 semanas de datos, como rango), días de
   gracia de la racha, caracteres parecidos (pares revisados a mano).
8. **Borrar cuenta y restablecer progreso.** Vercel no lleva la clave secreta:
   borrar el usuario de Auth pide una función de base de datos con permisos
   especiales.
9. Tutor de IA (costo por uso, clave en el servidor, privacidad) y vista de la
   docente sobre el avance (rompe el límite clase/autoestudio de 2026-10-25).
10. **Gramática ligada a las frases** (reabierta 2026-11-14, a pedido de Ever tras
    ver Hanzio): fichas de puntos como 了, 过, 的, enlazadas a las frases
    maestras, no un curso aparte. Parte del piloto `/lab/gramatica`.
11. **«Cómo funciona el chino»** (idea de Ever, 2026-11-14, tras ver ZXHanzi):
    apartado de capítulos de 3–5 min dentro de `/estudiante`. No es chat ni
    preguntas y respuestas: página de scroll con figura (forma antigua → actual),
    ejemplos tocables del catálogo y botón final «Practicar estos caracteres»
    que mete los caracteres en la cola de repaso. **El texto es el contenido
    principal** (no todos aprenden igual: hay quien lee mejor que ve video).
    Ever puede grabar un video corto por capítulo como **comentario
    complementario**, nunca como sustituto del texto. Escribir este contenido
    **no es problema** (esto lo separa del podcast descartado). **También lo ve
    la docente:** es una sección de contenido, no de avance, así que no rompe
    el límite clase/autoestudio; sirve para que explique desde ahí y diga a sus
    alumnos dónde encontrarlo. **Dónde vive (decidido 2026-11-14):**
    un solo contenido con dos entradas. Ruta **pública** para leer sin cuenta
    (curiosidad, enlace que la docente comparte) y la misma lectura **dentro del
    espacio del alumno**. El botón «Practicar estos caracteres» solo practica con
    cuenta: sin sesión invita a entrar o crear cuenta; hoy las cuentas de alumno
    las crea Ever con `db:crear-usuario`, así que por ahora el botón dice «inicia
    sesión», y el registro abierto queda para cuando exista. **Dependencia:**
    practicar «estos caracteres» pide una fuente propia de la práctica; hoy
    `/estudiante` solo elige nivel HSK o tema. Eso es «Guardado» 1 (colecciones de
    estudio del alumno), así que va antes. Falta decidir si la docente lo enlaza
    desde una lección. Orden: qué es un carácter, pictogramas,
    indicativos y compuestos, fonético-semánticos (el más útil), radicales,
    derivados y préstamos, cambio de forma. Piloto: fonético-semánticos.
    Datos: `data/characters.json` trae `etymology.type` de 3088 caracteres
    (1937 fonético-semánticos, 822 compuestos, 134 pictográficos, 195 sin dato),
    con pistas en inglés y sin revisar a mano. Faltan los tipos 指事, 转注 y 假借,
    y no se sabe si hay fuente para las formas antiguas.
12. **Colecciones por tipo de formación**, empezando por «Pictogramas»: los
    pictográficos revisados a mano que estén en HSK 1–3 (unos 40–50). La lista
    automática trae falsos pictogramas (了, 能, 再, 平, 世) y rarezas fuera de
    HSK (鼎, 豚, 卤, 丐). Va enlazada al capítulo de pictogramas.

## Descartado

Premium, límite de palabras y restaurar compras; XP total (los minutos activos
ya responden esa pregunta); comunidad (rompe el límite clase/autoestudio);
podcast (es producir contenido); «objetivo de aprendizaje: 6 veces» (lo
reemplaza la repetición espaciada); HSK 2.0 (solo 3.0); lectura con historias
(es producir contenido; ver Hanzio abajo; la etimología sí, ver «Guardado» 11).
Descartado el 2026-11-14, tras ver Hanzio: teclado de pinyin con botones de tono
y repaso «solo tonos»; búsqueda por cámara y por trazo. La biblioteca de gramática se
reabrió el 2026-11-14: ver «Guardado» 10.

## Ventaja a cuidar

Ninguna de las tres apps dice **por qué** falla una palabra. Renshi guarda qué
trazo falla, cuánto duda y cuánto cuesta cada palabra. No diluirlo.

## Límites conocidos del panel

- La zona horaria de la racha es una constante; si entra alguien fuera de
  Latinoamérica, pasa a ser un ajuste.
- Al estrenar las opciones de pinyin y significado, los ajustes de tarjeta
  guardados en el dispositivo vuelven a los valores por defecto una vez.
- Sin probar en navegador: contraste, el rastreador del nivel 7 (~5600 casillas)
  y el cableado de meta, corazón y exportar desde la interfaz.
- Las cuentas de alumno de dev (`xuesheng`) no existen en producción: se crean
  con `npm run db:crear-usuario -- --rol student` apuntando a producción.

## Cuarta app: Hanzio (2026-11-14)

Ever pasó capturas de Hanzio (perfil, audio, preferencias, plan, diccionario,
social, sesión, inicio). Contrastado con lo que ya hay en `master`. Esfuerzo y
beneficio de 1 a 5; ordenado de más fácil a más difícil. Esfuerzo estimado sin
leer el código de cada pantalla.

**Ya lo tenemos (no hacer nada):** cuenta del alumno, repetición espaciada
(`src/lib/srs.ts`), valoración de 4 botones, racha, meta diaria en minutos,
favoritas, palabras difíciles, curvas de tono, exportar avance, progreso por
nivel HSK, práctica por nivel o tema con 10/20/40 palabras.

| # | Qué | Esfuerzo | Beneficio | Nota |
|---|---|:-:|:-:|---|
| 1 | Velocidad del audio (0.6x, 0.8x, 1x) | 1 | 4 | `speakChinese` ya recibe `rate` (0.8 fijo); falta el ajuste del alumno en `student_settings`. |
| 2 | Colores por tono en el pinyin | 2 | 5 | Hay curvas de tono, no colores. Falta verificar cómo se combinan con las curvas. |
| 3 | Sonido y vibración (interruptores) | 1 | 2 | Solo si se agregan efectos. |
| 4 | «Mantener aciertos al reintentar» | 2 | 3 | Filtro sobre la cola de reintento. |
| 5 | Ordenar y filtrar (frecuencia, alfabético, precisión) | 2 | 3 | Útil con el rastreador de niveles grandes. |
| 6 | Insignia de frecuencia en la tarjeta | 2 | 3 | Datos de nivel HSK ya cargados. |
| 7 | Días de descanso que no rompen la racha | 3 | 4 | Equivale a los «días de gracia» ya guardados abajo. |
| 8 | Precisión por habilidad en el perfil | 3 | 4 | Hoy solo hay `recognize` y `write`; con más habilidades gana valor. |
| 9 | «Aprenderás ~N palabras/semana» según la meta | 3 | 3 | Aritmética sobre la meta diaria. |
| 10 | Pausar palabras nuevas (solo repaso) | 3 | 3 | Depende de la «lista de hoy con cupo» (guardado 2). |
| 11 | Sesión por minutos con nivel de esfuerzo | 3 | 4 | La meta ya está en minutos activos; falta armar la cola por tiempo. |
| 12 | Pinyin con botones de tono y repaso «solo tonos» | 3 | 4 | Encaja con el ejercicio de pinyin con distractores (guardado 4). |
| 13 | Gráfico de progreso con proyección | 4 | 3 | Ya guardado (7): solo con ≥ 2 semanas de datos. Hanzio lo muestra confuso. |
| 14 | Búsqueda por cámara o por trazo | 5 | 3 | OCR o reconocimiento de escritura. |

**Descartado de Hanzio:** XP y niveles (ya descartado), amigos y clasificación
(rompe el límite clase/autoestudio), planes de pago, HSK 2.0, tradicional.

**Qué copiar de su perfil:** un buen estado vacío. Su pantalla muestra «--» en
precisión y un gráfico ilegible cuando hay pocos datos.

**Estado al 2026-11-17** (rama `mejoras-alumno`): hechas 1 (velocidad del audio, antes), 2
(colores por tono, antes), 4 («Repasar solo las que faltan»), 5 (filtrar y ordenar el rastreador),
6 (insignia de nivel HSK), 7 (un día libre por semana, versión simple), 8 (precisión por
habilidad), 9 (cálculo de «~N palabras» ya cubierto por «Tu ritmo»), 10 («solo repaso»), 11
(práctica por tiempo, 5/10/15 min con estimación) y 13 (proyección, en «Tu ritmo»). Quedan 3
(sonido y vibración: solo si hay efectos); 12 y 14 están descartadas (teclado de tonos, búsqueda por cámara o trazo).

### Funciones premium de Hanzio (dicho por Ever; no salen en las capturas)

Gramática, historias y funciones de IA. No las verifiqué en la app.

| Función | Estado en Renshi | Esfuerzo | Beneficio | Decisión |
|---|---|:-:|:-:|---|
| Gramática | Piloto `/lab/gramatica` (12 puntos HSK 1) | 4 | 4 | Reabierta: fichas ligadas a frases, no curso (Guardado 10). |
| Historias (lectura) | No hay | 4 | 3 | Descartada: es producir contenido. Alternativa barata: mini lecturas con frases maestras. |
| IA (tutor, corrección) | Guardada (Guardado 9) | 5 | 4 | Para después. Primer paso acotado: «explícame por qué falla esta frase». |

### Daily Hanzi: onboarding y categorías (2026-11-14)

Capturas de su onboarding: nivel actual, edad, simplificado o tradicional, hábitos,
meta diaria, intereses, widget, notificación diaria y guardar progreso.

- **Onboarding de personalización en 3 pasos** (nivel, intereses, meta), guardado en
  `student_settings`, editable en el perfil, con una sugerencia al abrir Practicar.
  Es lo que daría un perfil «propio» al alumno; hoy solo hay nombre, tema e idioma.
- **Intereses:** sus 18 categorías son de uso (comida, viajes, trabajo, clima, ropa,
  emociones…); las nuestras son más gramaticales. Faltaban clima, ropa, emociones y
  hogar (ya creadas). Siguen sin existir: chengyu, jerga de internet, noticias,
  muebles aparte de «Hogar». «Navegación de la app» no aplica.
- **Descartado:** edad (pide datos sin razón), widget y notificación diaria
  (requieren app nativa o PWA con push), su gráfico de «10 veces más exposición»
  (marketing sin datos).
- **Pendiente de decidir:** simplificado o tradicional (hoy solo simplificado; el
  capítulo de pictogramas muestra formas tradicionales como ayuda).

## Rediseño del espacio del alumno (2026-12-06)

Sale de dos apps de referencia (una con Learn/Practice/Profile y otra de mazos).
Se prototipó en un artifact y se pasó al código en las ramas `menu-inferior-movil`,
`ejercicio-emparejar`, `ejercicio-tonos`, `panel-feedback` y `cierre-iteracion-1`.

**Estructura actual**
- Barra inferior de 4 pestañas (máximo cómodo: 5): Inicio, Aprende, Practicar, Perfil.
  Punto rojo en Practicar si hay repaso (`getDueCount`). En un ejercicio la barra se oculta.
- **Inicio:** racha, meta, «Continuar», repaso, sabidas / por repasar, enlace a difíciles.
- **Aprende:** «Continuar», colecciones con barra de dominio, niveles HSK y, debajo, las lecturas de «Saber más».
- **Practicar:** memoria y difíciles, seis ejercicios como fichas con hanzi, y la fuente
  (HSK, frecuencia, radicales, temas) con barra de dominio.
- **Perfil** (`/estudiante/perfil`): progreso, difíciles, favoritas, nivel HSK con proyección, exportar.

**Ejercicios:** Estudiar, Tarjetas y Escribir (ya existían); Emparejar, Tonos y Escuchar (nuevos).
Los tres nuevos usan el panel de feedback (`feedback-panel.tsx`) y repiten una vez lo fallado.
Regla de repaso: Emparejar y Escuchar son reconocimiento con apoyo, más fáciles que la tarjeta,
así que acertar NO sube el intervalo (solo marca «visto» y suma tiempo); fallar deja la palabra frágil.
De oído (Escuchar, Frases), solo si la tarjeta aún no se ganó ningún día (2026-12-28).
Tonos no toca el estado de las palabras (el tono no es reconocer): solo suma tiempo de sesión.

**Descartado a propósito:** candados Pro, Comunidad, Podcast, topes de intentos.

**Hecho después:** el avance y la dificultad de cada tema (nivel HSK 3.0 medio: básico, intermedio, avanzado) los calcula la base con `student_theme_progress()` (migración `20261208000000_progreso_temas.sql`); la app ya no trae todas las palabras para contarlas. Esa migración debe estar aplicada antes de desplegar.

**Pendiente**
- Iconos por tema (Lucide): hechos. Salen en Aprende, Inicio y el selector, deducidos del título
  (`src/lib/theme-icons.ts`) con ficha tintada por grupo; la migración
  `20261207000000_icono_colecciones.sql` ya está aplicada en producción y desarrollo. El selector
  de icono del admin está en la ficha de cada tema (`/admin/templates/<id>`).
- Hanzi ancla por colección: descartado, el icono de cada tema cumple ese papel.
- Mascota o ilustración para los estados vacíos (hoy, un icono en círculo tintado).
- Probado en navegador con sesión de alumno (2026-12-07): todo bien.

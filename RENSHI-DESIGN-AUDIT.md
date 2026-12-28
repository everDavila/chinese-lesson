# Auditoría de diseño de Renshi · fase 1

> Fotografía de lo que hay el 2026-12-28 en `master` `4a53fec`, la versión en producción.
> Describe, no rediseña. Alcance de esta fase: módulos y componentes, tokens y estilos
> globales, patrones, inconsistencias y arquitectura CSS.
> Quedan para la revisión por módulo: capturas, experiencia móvil, accesibilidad y Xiaomo a fondo.
>
> Las cifras salen de contar clases en `src/`: miden cuánto se usa algo, no si se ve bien.

## 1. Resumen

Renshi **ya tiene la base de un sistema de diseño**: tokens con versión clara y oscura, un
botón único, piezas comunes para los ejercicios y una dirección visual acordada. Lo que
falta es la capa intermedia: tarjeta, título de página, barra de avance, hoja inferior y
selector se vuelven a escribir en cada pantalla.

Lo que más pesa:

1. **Los títulos usan tres tipografías.** Inicio, Aprender y Perfil van en Source Serif;
   Practicar y Juegos, en Inter; la portada, La radio y parte del laboratorio, en Noto Serif SC,
   la fuente de los hanzi.
2. **«¿Cómo se lee?» es la referencia visual acordada y es el ejercicio que no usa las piezas
   comunes.** Los demás comparten carcasa, pero no ese aspecto.
3. **La acción principal cambia de color en oscuro según la pantalla:** roja en Inicio, dorada
   en el resto.
4. **La barra de avance se dibuja a mano en 19 archivos**, con cuatro grosores y cinco criterios
   de color.
5. **Hay reglas escritas que se contradicen** entre sí o con el código (sección 6.4). Conviene
   resolverlas antes de dárselas a un agente de UX/UI.

## 2. Módulos y rutas

Hay 76 páginas: 43 del producto y 33 bajo `/lab`. Todas están publicadas; lo que las distingue
es si forman parte de Renshi o son un piloto.

### 2.1 En producción

| Módulo | Rutas | Código principal |
|---|---|---|
| Público | `/` (sin sesión), `/alfa`, `/login`, `/creditos`, `/privacidad` | `components/landing/` |
| Inicio del alumno | `/` (con sesión) | `student/student-home.tsx` |
| Aprender | `/aprende`, `/aprende/colecciones` | `aprende/student-learn.tsx`, `collections-explorer.tsx` |
| Lecturas | `/aprende` (sin sesión), `/aprende/[slug]`, `/aprende/pictogramas-lista` | `aprende/public-learn.tsx`, `chapter-nav.tsx`, `markdown.tsx` |
| Vocabulario | `/aprende/hsk/[nivel]`, `/estudiante/palabra/[senseId]` | `student/tracker-words.tsx`, `student-card.tsx` |
| Practicar | `/estudiante` y sus parámetros `?fuente`, `?repaso`, `?ejercicio` | `student/practice-picker.tsx`, `*-game.tsx` |
| Juegos | `/juegos`, `/juegos/radio`, `/juegos/radio/[nivel]`, `/juegos/coleccion` | `juegos/`, `lab/radio-lab.tsx` |
| Perfil | `/estudiante/perfil`, `/estudiante/perfil/diagnostico`, `/estudiante/frases` | `student/profile-blocks.tsx` |
| Clase en vivo | `/live`, `/live/[code]`, `/present`, `/present/session/[id]` | `vote/`, `present/` |
| Docente | `/collections/…`, `/lessons/…`, `/library/…`, `/archived`, `/l/[code]` | `manage/` |
| Administración | `/admin/…` | `manage/admin.tsx` |

«Lecturas» nombra dos cosas: los capítulos sobre el idioma (producción) y «Lee un texto corto»
(laboratorio).

**Practicar** agrupa 13 ejercicios en cinco dimensiones, definidas en
[practice-dimensions.ts](src/lib/practice-dimensions.ts). «Estudiar» se abre desde Aprender.

| Dimensión | Ejercicios |
|---|---|
| Vocabulario | Tarjeta, Emparejar, Elegir |
| Oído | Escuchar, Frases |
| Fonética | Pinyin, ¿Cómo se lee?, Tonos |
| Escritura | Escribir, Teclear |
| Contexto | Completar, Ordenar, Gramática |

### 2.2 Laboratorio

El registro es [labs.ts](src/lib/labs.ts): 28 experimentos. Las otras cinco páginas de `/lab` son el
índice, dos de revisión, el banco de pruebas de Xiaomo y una redirección.

- **Pilotos (16):** `lee-un-texto`, `responde`, `reconoce-las-palabras`, `corregir-mi-chino`,
  `resumen-semanal`, `di-la-palabra`, `hablar`, `gramatica-niveles`, `gramatica-trazo`,
  `la-ultima-puerta`, `la-radio`, `cazador-tonos`, `radicales`, `frases`, `arte-temas`, `xiaomo`.
- **Ya implementados, conservados como historia (12):** `sonidos`, `escucha-la-frase`,
  `teclea-la-palabra`, `emparejar`, `quiz`, `tarjetas`, `estudiante`, `escritura`, `gramatica`,
  `portada`, `tinta`, `votacion`.

La frontera con Juegos es difusa: La radio está en `/juegos/radio`, pero el registro la da por
piloto; y Juegos enlaza al Cazador de tonos dentro de `/lab`.

### 2.3 En desarrollo (ramas sin integrar)

| Rama | Qué añade | Estado |
|---|---|---|
| `clase-de-hoy` | `/lab/clase`; toca la carcasa y el final de Practicar | Lista para integrar |
| `prueba-de-nivel` | `/lab/prueba-de-nivel`; incluye `clase-de-hoy` | Lista para integrar |
| `tandas-hsk3` | Contenido; incluye `clase-de-hoy` | Lista para integrar |
| `preguntar-ficha` | `/lab/preguntar-en-la-ficha` | Lista para integrar |
| `conversa` | `/lab/conversa` | Lista para integrar |
| `simulacro`, `simulacro-hsk3`, `habla-practicar` | Solo propuestas | Sin código |
| `ux-voto-alumno`, `voto-preview` | Rediseño de la votación | Frenadas: Ever las ve antes |
| `trazos-sobre-caracter`, `ensambla-mercado` | Trazo en verde; maqueta de juego | Esperan a Ever |

**Cuidado:** la carpeta de `unslop-practicar` tiene 13 archivos sin confirmar, casi todos piezas
comunes de Practicar (`feedback-panel`, `answer-option`, `practice-shell`, `sounds-game`…). Hay que
decidir qué se hace con ellos antes de tocar esas piezas.

## 3. Componentes

### 3.1 Los que sí se reutilizan

El número es la cantidad aproximada de archivos que lo importan.

| Componente | Archivos | Qué resuelve |
|---|---|---|
| [`ui/button`](src/components/ui/button.tsx) | 86 | Botón: 7 variantes, 8 tamaños |
| [`practice/answer-tone`](src/components/student/practice/answer-tone.ts) | 25 | Colores de acierto, parcial y fallo |
| [`practice/practice-shell`](src/components/student/practice/practice-shell.tsx) | 24 | Cabecera, cuerpo, barra de acciones y vacío |
| [`practice/practice-results`](src/components/student/practice/practice-results.tsx) | 19 | Final único de las prácticas |
| [`tone-text`](src/components/student/tone-text.tsx) | 18 | Pinyin con color por tono |
| [`feedback-panel`](src/components/student/feedback-panel.tsx) | 15 | Panel de resultado |
| `student-shell` | 12 | Marco del alumno |
| `mascot` (Xiaomo) | 10 | Mascota, implementación única |
| `practice/use-practice-session` | 10 | Cola, registro y refuerzo |
| `theme-toggle`, `language-switcher` | 10 | Tema e idioma |
| `practice/answer-option` | 8 | Respuesta elegible y sus estados |
| `ui/confirm-dialog` | 8 | Confirmaciones |
| `practice/audio-controls`, `practice/word-result` | 7 | Audio automático, velocidad, volver a oír |
| `back-button`, `practice/example-sentence`, `calligraphy-grid` | 6 | Volver, oración de ejemplo, retícula |

`components/ui/` solo tiene siete piezas: botón, casilla, confirmación, selección múltiple,
paginación, tabla y ayuda emergente. **No hay** tarjeta, hoja inferior, campo de texto, insignia,
pestañas, barra de avance ni título de página.

### 3.2 Qué usa cada ejercicio

| Ejercicio | Carcasa | `AnswerOption` | `FeedbackPanel` | Final común | Oración al responder |
|---|---|---|---|---|---|
| Elegir | Sí | Sí | Sí | Sí | Sí |
| Escuchar | Sí | Sí | Sí | Sí | Sí |
| Frases | Sí | Sí | Sí | Sí | Sí |
| Completar | Sí | Sí | Sí | Sí | Es una frase |
| Ordenar | Sí | Fichas propias | Sí | Sí | Es una frase |
| Pinyin | Sí | Campo de texto | Sí | Sí | Sí |
| Teclear | Sí | Campo de texto | Sí | Sí | Es una frase |
| Tonos | Sí | Sí | Sí | Sí | No |
| Gramática | Sí | Propias | Sí | Armazón común | Es una frase |
| Emparejar | En parte | Fichas propias | No | Sí | No |
| **¿Cómo se lee?** | **No** | **No** | **No** | Sí | Sí |
| Tarjeta y Escribir | Propia | No aplica | No (se valora) | Tarjeta usa el armazón común; Escribir, cierre propio | La tarjeta la trae |
| Estudiar | Sí | No aplica | No | Sí | La ficha la trae |

En el laboratorio, los pilotos recientes (Lee un texto, Responde, Reconoce las palabras, Corregir mi
chino, Di la palabra) parten de estas piezas. Los más antiguos (Quiz, Emparejar, Hablar) y los
juegos tienen interfaz propia; en los juegos es una decisión.

### 3.3 Duplicados

| Patrón | Dónde se repite | Diferencias |
|---|---|---|
| **Barra de avance** | 19 archivos | Grosor de 4, 6, 8 o 10 px; color primario, del modo, del bloque, dorado o verde/ámbar |
| **Hoja inferior / diálogo** | 6: selector de Practicar, ficha del vocabulario, ficha de palabra, guardar mazo, mis mazos, reportar. El índice de Lecturas hace la suya sin la biblioteca | Fondo oscuro al 40, 45 o 50 % |
| **Rótulo en versalitas** (`eyebrow`) | 5 constantes con ese nombre, más usos sueltos | 5 separaciones de letra; `text-xs` o `text-sm`; gris, dorado o primario |
| **Título de sección** | 3 constantes `sectionTitle` | `text-xl` en Inicio, `text-2xl` en Aprender y Perfil |
| **Anillo de foco** (`focusRing`) | 7 copias idénticas | Ninguna |
| **Píldoras y selectores** | `pill` y `segment` en vocabulario, perfil, selector y ficha | Alto de 40 o 44 px; relleno primario o fondo de tarjeta |
| **Tarjeta** (borde, fondo, relleno) | En casi todas las pantallas | `rounded-xl`, `2xl` o `3xl` sin criterio escrito |
| **Tarjeta punteada de «vacío»** | `EmptyState` y párrafos sueltos | Con o sin Xiaomo |
| **Esqueleto de carga** | Inicio, Aprender, Practicar | El de Practicar no respeta el movimiento reducido |
| **Botón de audio** | `ReplayButton`, uno propio en «¿Cómo se lee?» y otros en fichas | Tamaño, color y posición |
| **Nombres y curvas de tono** | `tone-curves`, `sounds-game`, `tone-practice`, `radio-lab` | «1.er tono» / «plano y alto» |

**Botones a mano:** en `student/` hay 36 `<button>` propios frente a 105 `<Button>`. Muchos se
justifican (opciones, fichas, mosaicos). La portada tiene 14 y no usa `<Button>` ni una vez.

**Sin nadie que los importe:** `collections-list`, `continue-card`, `level-progress` y
`projection-card`, en `components/student/`. Candidatos a retirar, por confirmar.

## 4. Tokens y estilos globales

La fuente es [globals.css](src/app/globals.css).

### 4.1 Color

| Papel | Token | Claro | Oscuro |
|---|---|---|---|
| Fondo | `background` | `#F5F1E8` papel | `#101416` carbón |
| Texto | `foreground` | `#25221E` tinta | `#F5E9D6` crema |
| Superficie | `card` | `#FFFCF5` | `#191F23` |
| Acción principal | `primary` | `#A7352B` rojo sello | `#D6AC69` dorado |
| Identidad | `seal` | `#A7352B` | `#C34B3D` |
| Estructura | `gold` | dorado oscurecido por contraste | `#D6AC69` |
| Borrar, peligro | `destructive` | rojo | `#C34B3D`, igual a `seal` |

Familias con significado propio:

- **Dimensiones de Practicar** (`--dim-*`): ocre vocabulario, índigo oído, ciruela fonética, rojo
  escritura, jade contexto. Aprender y Perfil las reutilizan a través de la variable `--a`.
- **Valoración** (`rating-1` a `4`): también pintan acierto (3), parcial (2) y fallo (1).
- **Tonos** (`tone-1` a `4`): alias de las dimensiones. Solo los usa «¿Cómo se lee?».
- **Gramática** (`--grammar-*`): también alias. No deben convivir con los tonos.
- **Hanzi**: `hanzi-ink`, `radical`, `phonetic`, `keyword`, `keyword-text`, `stroke-ghost`, `grid-line`.

**Sin uso en los componentes:** `chart-1` a `5`, `sidebar-primary`, `sidebar-ring`, `no-data` y
`--font-heading`.

**Fuera de los tokens:** `ToneText` usa rojo, verde, azul y violeta de Tailwind; `quiz-lab` y
`matching-lab`, paletas completas; `stroke-cells` repite ocho colores fijos que también están en
`writing-lab`; y el texto claro sobre rojo sello está escrito a mano en cuatro sitios porque no
existe `seal-foreground`. «La última puerta» usa colores fijos a propósito: es una escena nocturna.

### 4.2 Tipografía

| Clase | Fuente | Uso previsto |
|---|---|---|
| `font-sans` | Inter + Noto Sans SC | Interfaz |
| `font-display` | Source Serif 4 + Noto Serif SC | Títulos |
| `font-hanzi` | Noto Serif SC | Caracteres chinos |

- **No hay escala definida.** `text-sm` domina (666 usos), seguido de `text-xs` (212). Hay unos 25
  tamaños sueltos entre corchetes; varios casi repiten la escala: 28 px y `1.75rem` son lo mismo, y
  conviven 13, 13,5 y 15 px.
- Pesos dominantes: 500 y 600.

### 4.3 Espaciado, bordes y sombras

- **Espaciado:** escala de Tailwind, con predominio de 4, 8, 12 y 16 px. Es lo más consistente.
- **Radio:** base de 12 px. `rounded-xl` (191 usos), `full` (141), `lg` (116), `2xl` (106), `md` (49),
  `3xl` (25). Con esa base, `lg` son 12 px, `xl` casi 17, `2xl` casi 22 y `3xl` más de 26.
- **Sombra:** poca. `lg` y `xl` para lo flotante, y once sombras escritas a mano, casi todas del laboratorio.
- **Anchos:** el alumno usa `max-w-5xl` en Inicio, Aprender, Practicar y Juegos; `6xl` en vocabulario
  y lecturas; `3xl` en diagnóstico y frases; `2xl` en ejercicios y `md` en «¿Cómo se lee?».

### 4.4 Claro y oscuro

- `next-themes` pone la clase `dark`. Por defecto **sigue al dispositivo** (decisión del 2026-12-10);
  el botón de tema recuerda la elección.
- Casi todo se resuelve con tokens: solo hay 54 usos de `dark:`, y 24 son del laboratorio.
- `color-scheme: only light` evita que Chrome en Android oscurezca a la fuerza el tema claro.
- Xiaomo usa las mismas imágenes en ambos temas; en oscuro lleva un halo por CSS.

## 5. Patrones de diseño

### 5.1 Marco

- **Alumno:** cinco pestañas (Inicio, Aprender, Practicar, Juegos, Perfil). Barra inferior en móvil y
  tableta; lateral de 256 px desde 1024 px. Dentro de un ejercicio la barra inferior desaparece.
- **Docente:** la misma estructura con otras secciones, buscador y botón «Crear». La pestaña activa
  va en rojo sello; la del alumno, en el color primario.
- **Laboratorio:** franja fija que dice si es piloto o ya forma parte de Renshi. No se quita.
- **Administración:** una barra superior simple, distinta de las demás.

### 5.2 Por módulo

| Módulo | Patrón dominante | Rasgo propio |
|---|---|---|
| Inicio | Bloques: hoy, continuar, ritmo, avance, refuerzo | Panel dorado tenue con botón rojo sello |
| Aprender | Biblioteca por secciones | Paneles con degradado del color del bloque, hanzi de marca de agua, arte por tema |
| Lecturas | Artículo editorial | Hanzi enorme, serif, entradilla en cursiva, índice lateral u hoja |
| Vocabulario | Panel de avance y mapa de palabras | Mapa, lista o puntos; selección múltiple; ficha en hoja |
| Practicar | Una tarjeta por dimensión y hoja para configurar | Color por dimensión, un hanzi por ejercicio |
| Juegos | Cuadrícula de carátulas | Sellos rojos como insignias; cada juego tiene su arte |
| Perfil | Los paneles de Aprender | Ocre y cobre derivados del dorado y el sello |
| Clase | Pantalla completa para proyectar | Trazo liso o de tinta, código grande, panda al entrar |

### 5.3 Preguntas, respuestas y resultados

Flujo de los ejercicios con opciones:

1. **Pregunta:** cabecera con Salir, título, barra y contador; enunciado; tarjeta con el contenido.
2. **Respuesta:** opciones en dos columnas. Se corrige al tocar. Tonos pide «Comprobar» si hay varias sílabas.
3. **Corrección en el contenido:** la correcta en verde con ✓; la fallada en rojo con ✗ y lo que de
   verdad es. El color nunca informa solo.
4. **Panel inferior:** resultado, reportar y «Siguiente». Nunca avanza solo.
5. **Final:** Xiaomo, «N de M a la primera», lo que hay que reforzar, lo correcto y dos botones.
   Lo fallado no vuelve a la tanda: 10 son 10.

**Ayudas:** no hay un patrón común de pista. Según el ejercicio, la ayuda es mostrar el pinyin, volver
a oír, bajar la velocidad o una pista propia (Emparejar).

**Autoevaluación:** Tarjeta y Escribir usan «No la sé · Me costó · Bien · Fácil» en vez de corregir; Escribir sugiere una según los errores de trazo.

### 5.4 Xiaomo

Un solo componente. Aparece en el saludo, Aprender, la franja de repaso, los vacíos, la carga larga,
la nota cultural, el final de práctica y La radio. Dentro de los ejercicios no está. En la entrada a la
clase en vivo sigue el panda anterior.

## 6. Inconsistencias principales

### 6.1 Alta: se notan al pasar de una pantalla a otra

| # | Qué pasa | Dónde |
|---|---|---|
| A1 | Título de página en tres tipografías | Serif: Inicio, Aprender, Perfil, vocabulario. Inter: Practicar, Juegos, frases guardadas, login. Noto Serif SC: portada, alfa, créditos, privacidad, La radio, parte de `/lab` |
| A2 | Dos familias visuales de ejercicio | «¿Cómo se lee?» (tarjeta de papel, marco chino, título serif de 30 px) frente al resto (tarjeta lisa, enunciado Inter de 18 px) |
| A3 | Botón principal rojo o dorado en oscuro | Inicio usa `seal`; el resto, `primary`. En claro coinciden, por eso no se ve |
| A4 | Dos rojos para «fallaste» y dos verdes para «bien» | «¿Cómo se lee?» usa `destructive` y `tone-2`; las demás, `rating-1` y `rating-3` |
| A5 | Dos paletas de tonos | `--tone-*` en «¿Cómo se lee?»; Tailwind en `ToneText`, que usan las demás |

### 6.2 Media: suman ruido

| # | Qué pasa |
|---|---|
| M1 | Barra de avance con cuatro grosores y cinco criterios de color |
| M2 | Radio de tarjeta sin regla: `xl`, `2xl` o `3xl` para el mismo papel |
| M3 | Altura del botón: `lg` mide 36 px con ratón y 44 en pantalla táctil; muchas pantallas lo fuerzan a 48 y otras no |
| M4 | Rótulos en versalitas con cinco separaciones de letra y tres colores |
| M5 | El mismo color significa cosas distintas: el jade es contexto, tono 2, acción gramatical y nivel HSK en Aprender |
| M6 | Los ejercicios tienen textos fijos en español; el marco y el selector sí se traducen |
| M7 | El avance «dominado» es verde en vocabulario, primario en Inicio y del color del bloque en Aprender |

### 6.3 Baja

- Mensaje de acierto distinto: «¡Bien!» frente a «Bien leído.»; botón «Siguiente» frente a «Siguiente palabra».
- Opciones apagadas al 40 o al 50 %; borde de 1 o 2 px.
- Tokens sin uso y cuatro componentes sin importar.

### 6.4 Reglas documentadas que se contradicen

Un agente de UX/UI leería estas reglas como verdad, así que cada una necesita una respuesta de Ever.

| Tema | Una fuente dice | Otra dice o hace |
|---|---|---|
| Rojo de «fallaste» · **resuelto 2026-12-28: `rating-1`; falta cambiarlo en «¿Cómo se lee?»** | [REGLAS-DESARROLLO.md](REGLAS-DESARROLLO.md): solo `rating-1`; `destructive` es para borrar | [DIRECCION-VISUAL.md](design/practicar/DIRECCION-VISUAL.md): borde `destructive` |
| Rojo en la interfaz · **resuelto 2026-12-28: «Regla del rojo» en [DECISIONES.md](DECISIONES.md); falta aplicarla** | [BRIEF-DISENO.md](BRIEF-DISENO.md) (octubre): solo la palabra clave va en rojo | `globals.css`: el rojo sello es la acción principal en claro |
| Ancho del alumno · **resuelto 2026-12-28: según la tarea, en REGLAS-DESARROLLO.md** | REGLAS: columna de unos 480 px también en escritorio | Las pantallas principales llegan a 1024 px o más, varias con dos columnas |
| Zona táctil | REGLAS: 48 px como mínimo | El botón común garantiza 44 px |
| Xiaomo al corregir | [AGENTS.md](AGENTS.md): aparece en `FeedbackPanel` | DIRECCION-VISUAL: sin mascota en el panel. El código sigue esta |
| Lo fallado · **resuelto: 10 son 10 (Ever, 2026-12-27); REGLAS corregida el 2026-12-28** | REGLAS: «la fallada vuelve una vez» | DIRECCION-VISUAL: «10 son 10». El código sigue esta |
| Alcance de la tarjeta de papel · **resuelto 2026-12-28: solo «¿Cómo se lee?»** | DIRECCION-VISUAL: vale para toda práctica con tarjeta y opciones | Solo la tiene «¿Cómo se lee?» |

## 7. Arquitectura CSS

- **Tailwind v4 sin archivo de configuración.** El tema se declara en `globals.css` con
  `@theme inline`, que convierte las variables en clases (`--gold` → `text-gold`).
- **Tres archivos CSS:**

| Archivo | Líneas | Contenido |
|---|---|---|
| `src/app/globals.css` | 377 | Tokens, base, animaciones y clases de tres módulos |
| `src/components/lab/last-door.css` | 68 | Escena de «La última puerta», prefijo `ld-` |
| `src/components/mascot/Xiaomo.css` | 25 | Halo y movimientos de Xiaomo, prefijo `xiaomo-` |

- **Orden de `globals.css`:** tema → claro → oscuro → base (borde, cuerpo, foco) → animaciones de trazo
  y del panda → tarjetas de Practicar (`.dim-*`) → barra de navegación → Aprender y Perfil
  (`.learn-*`, `.profile-*`) → pie en móvil.
- **No se usan CSS Modules.** El cargador de `next.config.ts` trata todo `.css` como global y un
  `.module.css` no genera clases. Por eso los prefijos.
- **Variantes:** solo `button.tsx` usa `cva`. El resto combina clases con `cn` o constantes locales.
- **Color por contexto:** la variable `--a`, puesta en el elemento, tiñe panel, barra e icono. Es el
  mecanismo más reutilizable que ya existe.
- **Foco:** hay un contorno global; los componentes que lo quitan ponen su propio anillo de 3 px.

Puntos débiles:

- `globals.css` mezcla tokens del sistema con estilos de módulos concretos.
- `.learn-*` y `.profile-*` son casi la misma pieza con dos nombres.
- Los valores repetidos viven en constantes dentro de cada pantalla, no en componentes.
- Algunos comentarios quedaron viejos: el de `layout.tsx` aún dice «Claro por defecto».

## 8. Decisiones que el estándar debe respetar

- **Un color, un significado**, con el mismo papel en claro y oscuro.
- Papel, tinta y rojo sello en claro; carbón, crema y dorado en oscuro. Los hanzi conservan sus colores.
- Alumno: primero el móvil. Docente: primero el escritorio.
- El color nunca informa solo: siempre con icono o texto.
- La respuesta va en el contenido; el panel solo da el resultado.
- Practicar es ejercicio: sin puntos, vidas ni cronómetro. Los juegos tienen arte propio.
- Hanzi en Noto Serif SC. La letra de pincel se probó y se descartó.
- Xiaomo: gota negra, collar rojo y sello 墨. No se recolorea ni compite con los hanzi.
- Todo piloto vive en `/lab` con su franja.

## 9. Orden sugerido para la revisión por módulo

1. **Resolver las contradicciones de 6.4.** Son decisiones, no código.
2. **Practicar.** Tiene más piezas comunes y la mayor diferencia (A2, A4, A5).
3. **Inicio, Aprender y Perfil.** Comparten lenguaje; de ahí salen tarjeta, título y barra de avance.
4. **Vocabulario y Lecturas.**
5. **Juegos:** solo el marco; el arte de cada juego queda fuera.
6. **Clase, docente y público.**

## 10. Límites de esta fase

- Se basa en leer el código y la documentación, no en una revisión visual de cada pantalla.
- No se midieron contraste, lectores de pantalla ni uso en un celular real.
- De las ramas en desarrollo se revisó qué archivos cambian, no su diseño.
- Los conteos pueden variar unas unidades: buscan clases escritas en el código, no las que se arman al vuelo.

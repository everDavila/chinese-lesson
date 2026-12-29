# Xiaomo v0.9 · inventario de integración (etapa 1)

Contraste de la matriz de comportamiento (`xiaomo-behaviors.json`) con el código de la rama `xiaomo-lab`
(v0.8.1). **Es un inventario, no una orden de implementar**: lo que no existe queda como «no aplica» y no se
crea para justificar la mascota. Aún no se integró nada en pantallas reales.

## Estado actual de Xiaomo en pantallas
| Pantalla | Uso hoy |
|---|---|
| `student-home.tsx` | `greeting` + `greet`, 96 px, `eager`, **en cada visita** (no solo la primera) |
| `empty-state.tsx` → `student-profile.tsx` | `happy` («sin difíciles») y `encouraging` («sin progreso»), 96 px, estático |
| `vote/*` (`PandaCodeMascot`) | Mascota **panda** anterior, ajena a Xiaomo; no se tocó |
| Presentación, docente, ficha, práctica | ninguno |

## Los 17 comportamientos frente al código real
Leyenda: **Hay** = existe el evento y la pantalla · **Parcial** = existe algo cercano con diferencias · **No existe** = no aplica todavía.

| Evento | Dónde encajaría | Estado |
|---|---|---|
| `welcome.first` | Inicio del alumno | **Parcial.** No hay onboarding ni marca de «primera visita». La persistencia existente es `localStorage` por dispositivo (`student-store.ts`), no por cuenta; el inicio ya saluda siempre con `greet`. Sin persistencia por cuenta, el contrato manda omitir o degradar a sesión |
| `home.return` | Inicio del alumno | **Hay** (la instancia actual); hoy anima siempre, el contrato pide estático al volver |
| `practice.start` | Al abrir `StudyCard` / otros ejercicios | **Parcial.** No hay pantalla de arranque; habría que elegir el primer fotograma de la práctica. `practiceId` existe: `sessionId` en `study-card.tsx` (se crea con la primera valoración, no al abrir) |
| `practice.hint` | — | **No existe.** No hay «pista» solicitada: solo ayudas (ver trazo otra vez, mostrar pinyin) que marcan `usedHelp`. No se crea |
| `practice.rating.*` (×4) | Barra de valoración de `study-card.tsx` | **Parcial.** Las cuatro valoraciones existen (1–4) pero la tarjeta **avanza al instante** (`rate()` → `next()`): no hay espacio ni tiempo para feedback. El contrato lo prevé (estático o suprimido). Además `recordPracticeEvent` hoy traduce ≥3 → `correct` y <3 → `wrong`, justo la equivalencia que el pack prohíbe mostrar |
| `practice.correct` / `.incorrect` | `FeedbackPanel` de `listening-game`, `pairing-game`, `tone-practice` | **Hay** (ejercicios objetivos, opcional). `FeedbackPanel` ya tiene título, icono y `role="status"`: Xiaomo sería redundante ahí. El texto de `incorrect` («revisa la pista e inténtalo otra vez») **no cuadra**: no hay pista ni reintento |
| `word.culture` | `DetailDisclosure` «Nota cultural» de `card-back.tsx` (abierta por el usuario) | **Hay** el evento de apertura (`detail === "culture"`); `landing` también muestra la nota |
| `practice.complete` | Pantallas «¡Listo!» de `study-card`, `study-sheet`, `pairing-game`, `listening-game`, `tone-practice` | **Hay** (cinco pantallas). Falta decidir si son «una práctica terminada» a efectos de `once_practice` (cada una tiene su propio estado `finished`) |
| `achievement.milestone` | — | **No existe.** No hay logros. Hay racha semanal y meta diaria (`week-streak`, `daily-goal`), pero el pack prohíbe inventar logros. `ink-reassemble` queda sin uso en pantallas |
| `empty.student` | `EmptyState` en el perfil | **Hay**, ya con Xiaomo (`happy`/`encouraging`, no `neutral` 128 px) |
| `empty.teacher` | Textos «Aún no tienes lecciones…» del panel docente | **Parcial.** Hay estados vacíos sin mascota; el pack pide `Mínima` y no duplicar |
| `loading.long` | — | **No existe.** No hay `loading.tsx` ni `error.tsx`; solo spinners sueltos en `manage/loading.tsx` |
| `error.recoverable` | — | **No existe** un límite de error de ruta; los errores son locales |

Contextos donde Xiaomo debe ocultarse: **presentación** (`/present`, `/live`) existe; **audio** existe (`speakChinese`, y `study-sheet.tsx` lo reproduce solo a los 300 ms); **trazos** existe (`CardFront` con `playing`). Ninguno expone hoy una señal reutilizable: el motor recibe `blocked` por contexto y cada pantalla tendría que informarlo.

## Compatibilidad con el componente y el manifest (v0.8.1)
- Las 11 poses, las animaciones `appear`/`jump`/`greet`/`celebrate`/`loading` y `ink-reassemble` existen en el manifest; `ink-reassemble` sigue `usage: "specific"` con `cssFallback: null`, así que sin `allowHeavy` queda estática (lo que el contrato quiere). Un test unitario lo verifica.
- Los 17 tamaños son ≥ 64 px (mínimo 48): se usa WebP, nunca el SVG.
- **Menor:** `practice.start` y `word.culture` combinan `appear` con una pose distinta de la propia (`default`); el componente lo admite (la pose explícita manda). No es incompatible.
- **Hueco real del componente:** `loading` es CSS infinito y el pack pide detenerlo a los 5 s. `<Xiaomo>` no tiene tope de duración; hoy lo corta quien lo usa (el Lab lo hace con un temporizador cuyo efecto limpia al desmontar). Cabría una prop, pero no se añade sin tu visto bueno.
- **Hueco de datos:** no hay `once_account`. Se prueba con persistencia en memoria y degradación a sesión.
- **Textos:** el `study-card` rotula las valoraciones «Aún no la sé / Difícil / Bien / Lo sé» (español fijo, sin i18n) y la votación de clase «No la sé / Me costó / Bien / Fácil» (`student-labels.ts`, solo es/en). El pack usa la segunda. Hay que unificar antes de piloto.

## Actualización tras la validación de Ever
Decisiones aplicadas en `CONSOLIDACION.md`: etiquetas de valoración unificadas, `practice.correct/incorrect` solo con
resultado objetivo, prop `maxDuration`, saludo solo en la primera visita, `practice.incorrect` sin pistas. Se resolvieron
así tres de los choques de arriba (etiquetas, saludo en cada visita, duración de `loading`) y se corrigió el texto de
`incorrect`. Siguen pendientes: persistencia por cuenta, avance automático sin sitio para feedback, y los cuatro
eventos que no existen.

## Piloto (primera tanda)
`practice.complete` en las cinco pantallas «¡Listo!» y el saludo del inicio. Sin mensaje de Xiaomo en pantalla (el
título «¡Listo!» ya lo dice; evita duplicar el anuncio). Tamaño 128 px en vez de 192 del contrato, para que el botón de
seguir quede a la vista en pantallas bajas. Siguen sin tocarse: valoración, correcto/incorrecto, cultura, vacíos
docentes, carga y error.

## Piloto (segunda tanda)
`word.culture` (nota cultural abierta por el alumno), `practice.correct/incorrect` (solo ejercicios objetivos) y estados
vacíos del alumno (`neutral`) y del docente (`explaining`). Vacíos con Xiaomo: perfil del alumno (2), «no hay nada que
practicar» de `/estudiante`, tonos sin palabras; docente: inicio, lecciones, colección y lección sin palabras.
Se dejaron sin mascota los vacíos de una sola línea dentro de una tarjeta (`reviewNone` del inicio y de memoria) y los de
administración. Estados de carga y error: sin tocar.

## Qué se hizo en la etapa 2
Sección **Experience** en Xiaomo Lab (`/lab/xiaomo`). Reglas en `src/components/mascot/experience.ts`, que importa el contrato de este directorio sin copiarlo; mensajes en `messages/{es,en,zh}.json` → `XiaomoExperience`; de `xiaomo-messages.json` solo se toma la frase en chino (hanzi + pinyin). Los textos en esos JSON del pack ya no son la fuente: lo es `messages/*.json`.

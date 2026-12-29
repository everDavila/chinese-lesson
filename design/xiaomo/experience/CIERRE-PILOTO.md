# Xiaomo v0.9 · cierre del piloto

Decisión de Ever (2026-12-07): el piloto se da por cerrado en dos tandas. No se integra nada más.

## Los 17 comportamientos, estado final
| Evento | Estado | Dónde |
|---|---|---|
| `welcome.first` / `home.return` | **Integrado** | `StudentGreeting` en el inicio del alumno (localStorage por usuario) |
| `practice.complete` | **Integrado** | cinco pantallas «¡Listo!» con `XiaomoMoment`, 128 px, sin mensaje, celebra con o sin errores |
| `word.culture` | **Integrado** | nota cultural de `CardBack` (solo alumno), `discovering` 64 px, una vez por tarjeta |
| `practice.correct` / `.incorrect` | **Integrado** (solo ejercicios objetivos) | `FeedbackPanel` de Escuchar, Emparejar, Tonos, Pinyin, Ordenar, Completar y Elegir, 64 px. Gramática (se autocorrige con respuesta modelo) y las autoevaluaciones no reaccionan |
| `empty.student` / `empty.teacher` | **Integrado** | `EmptyState` único (neutral / explaining) y `Empty mascot` |
| `practice.start` | **Descartado** | choca con «anverso: ninguna» y con audio/trazos; no hay pantalla de inicio |
| `practice.rating.*` (×4) | **No integrado** (decisión de Ever) | sin pasos extra entre tarjetas; solo en el Lab |
| `practice.hint` | **No existe** | no hay pista en la app |
| `achievement.milestone` | **No existe** | no hay logros; `ink-reassemble` sin uso en pantallas |
| `loading.long` / `error.recoverable` | **Pospuesto** | exigen `loading.tsx` / `error.tsx` nuevos; requiere aprobación explícita |

Banco de pruebas (se conserva): `/lab/xiaomo` (sección Experience) y `/lab/xiaomo/pilot?p=…`
(`tarjeta | ficha | parejas | oir | tonos | cultura | vacio-alumno | vacio-docente | pinyin | ordenar | completar | elegir`).

## Ampliación: Pinyin, Ordenar, Completar y Elegir (2026-12-07)
Decisión de Ever: Xiaomo también en los cuatro ejercicios objetivos que llegaron con `master`.
- **Reglas:** acierto → `practice.correct` (`happy`, salto CSS, una vez cada 15 s); fallo → `practice.incorrect`
  (`encouraging`, quieto). **«Casi: el tono» en Pinyin es `practice.incorrect` con `encouraging`**: la evaluación
  (`judgePinyin`) y la puntuación no cambian, sigue contando como fallo y la palabra vuelve al final.
- **Banco:** componentes reales con datos de ejemplo fijos (`src/lib/xiaomo-bench-sample.ts`, sin base de datos ni sesión,
  `signedIn = false`: no se guarda nada). Los cuatro casos de `/lab/xiaomo/pilot` no necesitan la lección de la base.
- **Probado (Playwright, Chromium y WebKit, 68 + 68):** fallo y acierto en cada uno de los cuatro; «Casi: el tono»; modo
  claro y oscuro; movimiento reducido (pose quieta); panel y botón de seguir sin moverse cuando la imagen termina de cargar
  y a 320 px sin desborde; una sola mascota a la vez; responder no dispara voz, no hay `<audio>` ni descargas de audio, y
  «Oír la palabra/frase» habla una vez sin retirar ni reiniciar a Xiaomo.
- **Sin probar:** sesiones reales con cuenta, audio real del navegador (la síntesis se sustituyó por un espía), lector de
  pantalla, Safari y celular reales.

## Mejoras futuras (no implementadas)
- **Error parcial de tono en Pinyin: ámbar.** Hoy «Casi: el tono» se ve igual que un fallo total (borde rojo,
  `encouraging`). Distinguirlo en ámbar (borde, icono y quizá otra pose) exigiría cambiar la evaluación visible y el
  `FeedbackPanel` (hoy solo `right | wrong | neutral`). Decisión de Ever: registrado, no se hace en esta rama.

## Estado del repositorio
- (Histórico) rama `xiaomo-lab`, **solo local** (sin upstream), 5 commits propios del piloto sobre v0.8/v0.8.1 y los de v0.5–v0.7
  que ya viajan en el PR #22 (abierto, base `xiaomo-v05`).
- Para publicar: subir `xiaomo-lab` y abrir PR con base `xiaomo-v07` (o esperar a que #22 se fusione y rebasar sobre
  `master`). **No se hizo push ni PR.**
- Antes de fusionar: `design/xiaomo/experience/` está sin seguimiento en el worktree `chinese-lessons`; ver
  `CONSOLIDACION.md` §7 (copias idénticas verificadas; no borrar hasta que la rama esté subida).

## Pendiente (no bloquea el cierre)
- Sin probar: pantallas reales con sesión (alumno y docente), Emparejar y Tonos respondiendo, Firefox (no arranca en
  esta máquina), Safari y celular reales, lector de pantalla, contraste con herramienta, traducciones chinas con revisión
  docente.
- Decisiones abiertas de datos (no tocadas): rotulado de «Acierto al reconocer» (mezcla autoevaluación y fallos
  objetivos) y persistencia del saludo por cuenta (hoy por dispositivo).
- Servidores de prueba de esta instancia: 3030 (Next dev) y, si sigue, 3040 (estático); se apagan al terminar.

# Xiaomo v0.9 · cierre del piloto

Decisión de Ever (2026-12-07): el piloto se da por cerrado en dos tandas. No se integra nada más.

## Los 17 comportamientos, estado final
| Evento | Estado | Dónde |
|---|---|---|
| `welcome.first` / `home.return` | **Integrado** | `StudentGreeting` en el inicio del alumno (localStorage por usuario) |
| `practice.complete` | **Integrado** | cinco pantallas «¡Listo!» con `XiaomoMoment`, 128 px, sin mensaje, celebra con o sin errores |
| `word.culture` | **Integrado** | nota cultural de `CardBack` (solo alumno), `discovering` 64 px, una vez por tarjeta |
| `practice.correct` / `.incorrect` | **Integrado** (solo ejercicios objetivos) | `FeedbackPanel` de Escuchar, Emparejar y Tonos, 64 px |
| `empty.student` / `empty.teacher` | **Integrado** | `EmptyState` único (neutral / explaining) y `Empty mascot` |
| `practice.start` | **Descartado** | choca con «anverso: ninguna» y con audio/trazos; no hay pantalla de inicio |
| `practice.rating.*` (×4) | **No integrado** (decisión de Ever) | sin pasos extra entre tarjetas; solo en el Lab |
| `practice.hint` | **No existe** | no hay pista en la app |
| `achievement.milestone` | **No existe** | no hay logros; `ink-reassemble` sin uso en pantallas |
| `loading.long` / `error.recoverable` | **Pospuesto** | exigen `loading.tsx` / `error.tsx` nuevos; requiere aprobación explícita |

Banco de pruebas (se conserva): `/lab/xiaomo` (sección Experience) y `/lab/xiaomo/pilot?p=…`.

## Estado del repositorio
- Rama `xiaomo-lab`, **solo local** (sin upstream), 5 commits propios del piloto sobre v0.8/v0.8.1 y los de v0.5–v0.7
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

# Chart

Stack: Next.js 16 (App Router), React, TypeScript, Tailwind v4, shadcn/ui, Supabase
Platforms: web (móvil primero, 390 px; también escritorio), claro y oscuro
Visits: on

## Top tasks
1. Practicar las palabras de una lección: Elegir, Ordenar, Completar, Escuchar, Pinyin, Tonos, Parejas (`/estudiante`, banco de pruebas sin sesión en `/es/lab/xiaomo/pilot?p=<ejercicio>`)
2. Repasar con tarjetas (`StudyCard`, `/estudiante?repaso=1`)
3. Leer y explorar contenido (Aprende, Lecturas)

## Users and context
Alumnos hispanohablantes de chino de una profesora (alfa cerrada), casi siempre en el celular con una mano, en ratos cortos. La profesora usa el lado docente en escritorio.

## Brand
- Color: tokens en `src/app/globals.css`. Claro: papel `--background` #F5F1E8, tinta #25221E, rojo sello `--primary`/`--seal` #A7352B, `--gold`. Oscuro: fondo #101416, crema #F5E9D6, dorado principal #D6AC69. Tonos del chino `--tone-1..4` (sello, jade, índigo, ciruela). Acierto/fallo: `--rating-3` / `--rating-1` vía `ANSWER_TONE` (`src/components/student/practice/answer-tone.ts`).
- Type: Inter + Noto Sans SC (sans), Source Serif 4 (`font-display`, títulos), Noto Serif SC (`font-hanzi`, todo hanzi).
- Keep: el papel crema, la serif en títulos y el rojo sello son decisión de Ever, no plantilla. Las casillas 米字格 del hanzi, el marco con grecas 回纹 de la tarjeta, el pinyin coloreado por tono. Regla: colores y tipos solo desde tokens. Dirección de prácticas con tarjeta y opciones: `design/practicar/DIRECCION-VISUAL.md`.
- Style: none

## Accepted
- tracked-caps-label: la línea de contexto («PRÁCTICA · LECTURA») y los rótulos «TU ORDEN» / «ERA ASÍ» en versalitas son de la dirección visual acordada con Ever (2026-12-13 y 2026-12-14). Revisable si Ever lo pide.
- template-punctuation (punto medio) en la línea de contexto «PRÁCTICA · DIMENSIÓN»: misma decisión.
- Sin puntos, vidas, rachas ni cronómetro en Practicar: es práctica, no juego (decisión de Ever).

## Off limits
- Xiaomo (mascota): su comportamiento lo fija AGENTS.md («Xiaomo»); no se cambia en una revisión.
- `StudyCard`: la rediseña la rama `repaso-movil`, sin integrar.
- Contenido lingüístico (palabras, frases, pinyin): lo valida la profesora.

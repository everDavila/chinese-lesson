# Trabajo en curso

> Qué está haciendo cada agente, en qué rama y en qué carpeta. **Viaja con el
> repo**: al cambiar de PC, cada agente busca aquí su fila y sigue donde quedó.
> Las carpetas (worktrees) no viajan con git; las ramas sí, si están subidas.

## Aviso de producto (2026-12-08): el foco es el alumno

Renshi pivotó: **el alumno es el foco, mobile first** (360 px, PWA hoy; Capacitor
posible, sin decidir). El **docente** es desktop first y pasa a mantenimiento. Antes
de proponer o construir, lee la decisión del 2026-12-08 en
[DECISIONES.md](DECISIONES.md) y «Diseño por rol» en
[REGLAS-DESARROLLO.md](REGLAS-DESARROLLO.md). Las filas de esta tabla anteriores al
2026-12 son del enfoque docente: desconfía de ellas.

## Aviso para la otra PC (2026-11-23)

**`git pull` en `chinese-lesson`.** Llegó a `master` y se despliega solo:

- **Escritura en clase** (rama `escritura-en-clase`, integrada el 2026-11-18). La
  migración `20261118000000` **figura aplicada en producción** (`migration list`,
  2026-11-20); no consta quién ni con qué respaldo. No la reapliques ni retomes esa
  rama. **Sin probar:** dedo real, muchos dispositivos a la vez y una clase real. La
  clase simulada se repite con `npm run test:clase:dev` (con `npm run dev:base-dev`
  en marcha). Diseño: [docs/DISENO-ESCRITURA-EN-CLASE.md](docs/DISENO-ESCRITURA-EN-CLASE.md).
- **Clase de escritura** (rama `escritura-desde-busqueda`, sin migración): «Escribir
  selección» en el catálogo HSK abre una clase que nace en modo escribir, sin selector.
  **Siguiente (fase B):** añadir palabras a una clase ya iniciada.
- **«Saber más», capítulo 7 «Los trazos»** (ramas `saber-mas-trazos` y
  `trazos-dibujados`, ya en `master`): 25 trazos dibujados como esquemas SVG propios
  (`src/components/aprende/stroke-icons.tsx`, token `{{trazo:nombre}}` en el markdown).
  Borrador sin fuente: las formas son aproximadas y los ejemplos no se cotejaron con la
  animación de la tarjeta.
  **Sin integrar:** rama `trazos-sobre-caracter` (subida): la columna «Ejemplo» marca en
  verde el trazo sobre el carácter (`{{ej:口:1}}`, contornos de `hanzi-writer-data` en
  `contenido/etimologia/trazos-ejemplos.json`, script `scripts/build-trazos-ejemplos.mjs`).
  Ever aún no la ha visto en su pantalla; integrar con `git merge origin/trazos-sobre-caracter`.
- **Colección «Quehaceres del hogar»** (en `master`, solo contenido): 57 palabras en 4
  lecciones; 22 son expresiones nuevas fuera del temario, con frases generadas y sin
  revisar. **Cargada solo en `hanzi-dev`; producción pendiente** (la corre Ever, con
  respaldo antes): `npm run db:backup`, luego `scripts/cargar-palabras-extra.mjs
  contenido/palabras-extra-2026-11-23-quehaceres.json --apply` y
  `scripts/crear-coleccion.mjs contenido/colecciones/quehaceres-hogar.json --apply`
  (con `node --env-file=.env.local`; sin `--apply` solo simula).
- **Fase 2 de Escritura en clase** (sin empezar): el trazo que más falla el grupo,
  marcado sobre el carácter; «necesita ayuda»; resumen al terminar. Fase 3: ejercicio
  a su ritmo.

**No integrar `ux-voto-alumno`** (4 commits, rediseño de la votación del alumno, del
2026-10-12): Ever quiere verla con sus ojos antes de decidir. Choca con 4 archivos
(`student-vote.tsx`, `hsk-note.tsx`, textos) y `master` va 207 commits por delante, así
que integrarla es **portar el diseño**, no un merge. Cambia el pinyin, el tamaño del
hanzi, el verde al confirmar y los textos de los alumnos. La rama se conserva.

## Pendiente de Ever (en casa): revisar las ramas sin integrar

Ever pidió (2026-11-20) revisar **todas las ramas que no se integraron por algún
motivo**. Revisión del día: de todas las ramas de GitHub, solo dos tienen commits que
`master` no tiene:

| Rama | Commits | Por qué no se integró |
|---|---|---|
| `ux-voto-alumno` | 4 (2026-10-12) | Rediseño de la votación del alumno. Choca con 4 archivos y `master` va 207 commits por delante: integrarla es portar el diseño. Ever quiere verla en pantalla antes de decidir (capturas en `reports/design-qa-voto/` de la propia rama) |
| `documentacion-producto` | 1 (2026-10-15) | «Consolida la especificación operativa de Renshi en seis documentos». **No revisé por qué quedó fuera**; hay que ver si sigue vigente o ya está recogida en `docs/especificacion-2026-10-15/` |

El resto de las ramas, locales y remotas, ya está dentro de `master`. Al revisar, decidir
por rama: integrar, portar, archivar (conservarla) o borrarla; **nunca borrar sin
preguntar**.

**No viajan con git:** `.env.local` (producción) y `.env.dev.local` (dev), los
respaldos de `backups/` y las carpetas de trabajo. Recrea los `.env` a mano; nunca
los pegues en un chat.

**Otras ideas guardadas del alumno** (colecciones de estudio, ficha de palabra,
ejercicios nuevos…): [docs/PANEL-ALUMNO-IDEAS.md](docs/PANEL-ALUMNO-IDEAS.md).

## Al empezar en una PC

1. `git pull` en la carpeta principal (`chinese-lesson`).
2. `npm run worktrees`: crea las carpetas de la tabla que falten en esta PC, a
   partir de las ramas de GitHub, y copia los `.env` y las sesiones de prueba
   de la carpeta principal. `npm run worktrees -- --instalar` además corre
   `npm ci` en las nuevas. (En PowerShell el `--` se pierde: usa
   `node scripts/worktrees.mjs --instalar`.)
3. Cada agente se abre en **su** carpeta, lee su fila y sigue.

## Antes de que Ever cambie de PC (o al cerrar una tarea)

Cada agente, en su carpeta:
1. Commitea lo que tenga (aunque esté a medias, con un mensaje que lo diga) y
   **sube su rama**: `git push -u origin <rama>`.
2. Actualiza **solo su fila** de la tabla: en qué quedó y qué falta. Commitea
   este archivo en `master` con ruta explícita.

`npm run worktrees -- --estado` solo inspecciona: no hace `fetch`, no crea
carpetas ni copia archivos. Lista cambios pendientes y commits por subir o
traer según las referencias locales (pueden estar desactualizadas). Comprueba
que cada carpeta sea de este repositorio y tenga la rama indicada; los fallos
se muestran como errores, nunca como una carpeta limpia.

Sin `--estado`, hace `fetch` y crea las carpetas faltantes; solo en las nuevas
copia los `.env` y las sesiones, y con `--instalar` instala dependencias. Si
falla una comprobación o preparación, devuelve un código de salida de error.
Prueba del script: `node --test tests/scripts/worktrees.test.mjs`.

## Tabla

Una fila por tarea activa. La rama va entre comillas invertidas. Para una
tarea nueva, deja `—` en Carpeta: el script calcula el nombre y puedes anotarlo
después de crearla. Las carpetas antiguas van entre comillas invertidas. Al
unir una tarea a `master`, su fila sale de la tabla (queda en la bitácora).

**La carpeta nueva no se elige a mano: la deriva el script como
`<agente>-chinese-lesson-<rama>`**, con el agente en minúsculas y espacios
convertidos en guiones (`Claude Code` → `claude-code`); las barras de la rama
también se convierten en guiones. Así `ls` agrupa por dueño. Una carpeta antigua
existente se conserva y se marca con ⚠ «nombre fuera de convenio»: avisa, no
la renombres si otro agente está trabajando ahí. Si no existe, se crea con el
nombre derivado, aunque la tabla todavía indique el antiguo.

El script consulta siempre el registro de la carpeta principal, también al
ejecutarse desde un worktree. Actualiza allí tu fila para evitar usar copias
antiguas del registro.

**Es identificación, no candado:** cualquiera puede retomar la tarea de otro
agente. Lo único que frena el script es duplicar la *misma rama* en dos
carpetas; no impide que otro la continúe. Cada worktree tiene sus propias
dependencias: un `npm ci` en carpetas separadas no afecta al otro. Compartir
carpeta sí permite pisarse archivos, dependencias y cambios de rama.

| Agente | Rama | Carpeta | Puerto | Tarea | Estado (fecha) |
|---|---|---|---|---|---|
| Codex | `ux-voto-alumno` | `codex-chinese-lesson-ux-voto-alumno` | — | Rediseño de la votación del alumno (4 commits: responder sin interrupciones, nota HSK ocultada, verde al confirmar) con `design-qa.md` y capturas | No integrar (2026-11-20): Ever la revisa en pantalla antes de decidir; integrarla exige portar el diseño al componente actual (2026-10-17 ya chocaba con el aviso de conexión) |
| Codex | `landing-publica` | — | 3006 | Portada pública de Renshi basada en la propuesta visual elegida, con una sección 3 menos densa | En construcción desde `master` (2026-10-18) |
| Codex | `rediseno-tarjeta-profesor` | `codex-chinese-lesson-rediseno-tarjeta-profesor` | 3009 | Rediseño visual del reverso en modo profesor: cabecera palabra/composición, ejemplos con frase maestra y panel docente; comprensión del grupo solo con votos | Integrado a `master` (2026-10-20): suite visual y recorridos en verde. Pendiente de Ever: barra que se oculta a los 3 s y «frase maestra» = primera frase |
| Claude Code | `admin-editor-frases` | `claude-code-chinese-lesson-admin-editor-frases` | 3011 | Editor de palabra del admin: frase maestra con estrella (respetada por la rotación), reordenar frases, nombres iguales a la tarjeta y rediseño del formulario | Integrado a `master` y desplegado (2026-10-20): migración en producción, recorridos y suite visual en verde contra `hanzi-dev` |
| Cline | `inicio-profesor` | `cline-chinese-lesson-inicio-profesor` | 3003 | Home del profesor previo a clase: pantalla donde ve sus recursos (colecciones, plantillas, lecciones) antes de presentar | Creado el worktree desde `master` (f79a28a), `.env`/sesiones copiados, `npm ci` OK (2026-10-16) |
| Claude Code | `lab-gramatica` | `claude-code-chinese-lesson-lab-gramatica` | 3008 | Piloto `/lab/gramatica`: armar frases con 12 puntos de gramática HSK 1 (Gushi + consignas IA), revisión mínima y modo proyectar; sin base | Rama subida (`9e4be29`): piloto, franja de laboratorio para todo `/lab`, regla en `REGLAS-DESARROLLO.md` y bitácora. Consignas sin revisar; falta probarlo en celular y en clase (2026-10-19) |
| Claude Code | `escritura-en-clase` | `claude-code-chinese-lesson-estudiante-tarjeta` | 3001 | Escritura en clase: cada alumno escribe en su dispositivo y la profesora ve el resultado en vivo (cuenta o apodo, límites por carácter configurables, % de trazos acertados a la primera, mediana) | Integrada a `master` (2026-11-18); migración `20261118000000` figura aplicada en producción (2026-11-20). Sin probar con dedo ni clase real. Fase 2 sin empezar |
| Claude Code | `escritura-desde-busqueda` | — | — | Clase de escritura: «Escribir selección» abre una clase en modo escribir, sin selector | Integrada a `master` (2026-11-20). Fase B (añadir palabras a una clase en marcha) sin empezar |
| Claude Code | `saber-mas-trazos`, `trazos-dibujados` | — | — | «Saber más», capítulo 7 sobre los trazos, con los 25 trazos dibujados | Integradas a `master` (2026-11-20) como borrador; dibujos aproximados y ejemplos sin cotejar |
| Claude Code | `trazos-sobre-caracter` | — | — | Capítulo 7: el trazo de cada ejemplo, marcado en verde sobre el carácter | Subida (`0679afb`), **sin integrar**: Ever aún no la ve en pantalla (2026-11-20) |
| Claude Code | `coleccion-quehaceres` | — | — | Colección «Quehaceres del hogar» (57 palabras, 22 nuevas) | Integrada a `master` (2026-11-23). Cargada solo en `hanzi-dev`; producción pendiente |
| Claude Code | `practicar-visual-limpio` | `claude-code-chinese-lesson-practicar-visual-limpio` | 3014 | Practicar del alumno, repaso visual: tinte plano, ilustraciones pequeñas por dimensión, chips solo con glifo y nombre, y franja «Hoy te toca» con Xiaomo grande | Subida con PR #34, **sin mergear** (2026-12-07). Sin probar: estado «al día», móvil dark, contraste en light. Falta revisar `tests/emparejar-touch.mjs` (flujo antiguo) |
| Claude Code | `ensambla-mercado` | `chinese-lesson-ensambla` (⚠ nombre fuera de convenio) | — | Rediseño de «Ensambla el hanzi» como un mercado nocturno: maqueta de vistas (artefacto privado de claude.ai, código en `design/juegos/ensambla-hanzi/maqueta-mercado.html`), `BRIEF-ENSAMBLA-HANZI.md` y la carpeta del juego. **Sin código del juego** | Subida (`b800d04`), **sin integrar** (2026-12-09). Falta: Ever juega la maqueta y contesta H1–H8; decidir dónde se guarda lo abierto, cómo se conecta Mi mercado con Mi colección y si comparte escenario con La radio; Ever deja la carátula y la explicación en `design/juegos/ensambla-hanzi/`. **Sin GO para programar.** La rama `ensambla-hanzi` (v1, subida de respaldo) está obsoleta: la sustituye esta |
| Claude Code | `repaso-movil` | `claude-code-chinese-lesson-repaso-movil` | 3015 | Repaso del alumno (`StudyCard`) pensado para móvil: cabecera mínima, reverso compacto con «Cómo se forma» plegado, barra inferior única, i18n completo del repaso | Fases 0–2 hechas en local (2026-12-09), sin integrar. Falta probar con sesión real y dedo; sin intervalos bajo los botones ni pantalla de entrada ni pista (fuera de alcance) |
| Claude Code | `aprende-rediseno` | — | — | Rediseño de Aprende del alumno (biblioteca editorial: sigue aprendiendo, colecciones, HSK, fundamentos, mi biblioteca) | Terminado en local, sin integrar ni subir (2026-12-09) |
| Claude Code | `practicar-componentes` | `claude-code-chinese-lesson-practicar-componentes` | — | Practicar: sesión, carcasa y opción de respuesta comunes a los 8 ejercicios (cola, reintento, pantalla final, registro, colores de acierto/fallo); cada ejercicio solo pone su pregunta y sus respuestas | Integrada a master (50aaa0d), subida y desplegada en producción el 2026-12-14; test:xiaomo 68 en verde. Captura pendiente: vacíos de /estudiante (requiere sesión) |

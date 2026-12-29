# Trabajo en curso

> Qué está haciendo cada agente, en qué rama y en qué carpeta. **Viaja con el
> repo**: al cambiar de PC, cada agente busca aquí su fila y sigue donde quedó.
> Las carpetas (worktrees) no viajan con git; las ramas sí, si están subidas.

## Resumen de la integradora (2026-12-28)

La integradora revisa GitHub cada 30 minutos, por orden de Ever, y pone al día este bloque.

- **Subido a producción:** `precision-emparejar`, `regla-proactividad`, `clase-en-inicio`, `cotejo-temario`, `preguntar-real`,
  `nivel-en-inicio`, `gramatica-hsk3-seis`, `elegir-cuaderno`, `clasificador`, `auditoria-diseno`,
  `semana-en-inicio`, `hoja-gramatica-seis`, `estructura-frase`, `puerta-espera`, `ci-pruebas`, `recorrido-frases`,
  `repaso-por-dia`, `resumen-cuaderno`, `conversa` (con su migración),
  `segunda-lectura-hsk3`, `segunda-lectura-hsk2`, `hoja-dudas-hsk1`,
  `ejemplos-hsk1`, `escuchar-parecidas`, `segunda-lectura-resto`, `escuchar-tonos`,
  `palabras-ya-sabidas` (con su migración), `oido-por-dia` y `completar-cuaderno`.
- **Falló:** nada.
- **Espera a Ever (GO):**
  - `responde-practicar` (48813b0): lista y probada por la integradora sobre `6a41c2b`, todo bien. Trae la migración `20261228090000_responde.sql`, que solo añade `responde` a los ejercicios admitidos y falta aplicar en producción: respaldo, migración y luego la subida.
- **Base de producción:** 64 significados pasaron a «clasificador» el 2026-12-28, con GO de Ever y respaldo previo.
  El mismo día se cargaron el español y el pinyin de 120 frases de ejemplo de HSK 1 a 3, también con GO y respaldo.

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
motivo**. Revisado de nuevo el 2026-12-27: `documentacion-producto` ya está en `master`
(commit `a370371`, en `docs/especificacion-2026-10-15/`) y la rama ya no existe en GitHub. Siguen
fuera `ux-voto-alumno`, `voto-preview`, `trazos-sobre-caracter` y `ensambla-mercado` (ver la tabla):

| Rama | Commits | Por qué no se integró |
|---|---|---|
| `ux-voto-alumno` | 4 (2026-10-12) | Rediseño de la votación del alumno. Choca con 4 archivos y `master` va 207 commits por delante: integrarla es portar el diseño. Ever quiere verla en pantalla antes de decidir (capturas en `reports/design-qa-voto/` de la propia rama) |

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
| Claude Code | `elegir-cuaderno` | `claude-code-chinese-lesson-elegir-cuaderno` | 3091 | «Elegir» como hoja de cuaderno | **Integrada y en producción** (2026-12-28, `36789f2`). Sin migración, variables ni dependencias. **Tras unir:** `tsc`, `test:unit`, `next build`, `test:xiaomo` y `node tests/scripts/elegir-cuaderno.mjs <puerto>`. **Sin probar:** celular real y lector de pantalla. |
| Claude Code | `arreglos-interfaz` | `claude-code-chinese-lesson-arreglos-interfaz` | 3082 | Arreglos de interfaz. Primero, «Estructura de la frase» y «Recuerda» en las 129 frases de `/lab/gramatica-niveles` | **Integrada y en producción** (2026-12-27, `64d1ba0`). Sin migración ni variables nuevas. **Tras unir:** `tsc`, `test:unit`, `next build`, `node scripts/capturas-descompon.mjs <puerto> <carpeta>` y `capturas-estructura.mjs despues <puerto> <carpeta>`; y un vistazo a otra práctica, porque `FeedbackPanel` gana `secondary` y `note` admite nodos. Se borra `practice/sentence-breakdown.tsx`: si otra rama lo usa, `Mixed` está ahora en `sentence-structure.tsx`. **Sin probar:** celular real y sonido. Bloques y 7 ✗ de «Recuerda» en borrador, sin revisión de chino; en esta rama, solo en `/lab`. **Ojo con `clase-de-hoy`:** choca en `grammar-levels-lab.tsx` (allí se conservan `ToneText` y `ClassGrammar`; de aquí, `Ordena` y `OrdenaResult`) y lleva estos ejercicios a «Clase de hoy», fuera de `/lab`: unidas las dos, los alumnos verían este borrador. Lo decide Ever |
| Claude Code | `memoria-errores` | `claude-code-chinese-lesson-memoria-errores` | 3061 | Memoria de respuestas y «Lo que te cuesta» en Perfil → Diagnóstico | **Integrada y en producción** (2026-12-27, `e02999f`, push `3b2495f`). Sus dos migraciones se aplicaron antes (2026-12-27, respaldo `backups/supabase-2026-12-28T0017.json`). Tras unir: `tsc`, `test:unit`, `test:db` y fallar una pregunta en Practicar para verla en Perfil → Diagnóstico. Lleva **dos migraciones** (`20261227030000`, `20261227040000`), aplicadas en `hanzi-dev` y en producción. Sin variables nuevas. Corregido el fallo de los pares de tonos que avisó la integradora. Ya incluye `master` local hasta `beba7cf`. Sin probar: celular real, Safari. Detalle: última entrada de `BITACORA.md` |
| Claude Code | `inicio-60min` | `claude-code-chinese-lesson-inicio-60min` | 3090 | El navegador recuerda el inicio 60 minutos en vez de 5 | **Integrada y en producción** (2026-12-27, `4bd98d2`). Sin migración ni variables nuevas. Tras unir: `tsc`, `next build` y, desplegado, volver al inicio después de una práctica de más de 5 minutos. **Sin probar:** Vercel, celular real y Safari. |
| Claude Code | `inicio-pedidos-repetidos` | `claude-code-chinese-lesson-inicio-60min` | 3090 | Investigación de los pedidos repetidos al volver al inicio: solo en `localhost` | **Integrada y en producción** (2026-12-27, `273bb93`). Solo bitácora, esta fila y `scripts/ver-pedidos-inicio.mjs`; no toca la app. Sin migración ni variables nuevas. Tras unir: nada que comprobar en la app. **Sin probar:** producción con sesión y celular real. |
| Claude Code | `mis-errores` | `claude-code-chinese-lesson-mis-errores` | 3081 | «Mis errores»: tanda mezclada con lo que el alumno falla, cada error con su ejercicio y el par confundido siempre entre las opciones (`?repaso=errores`) | **Integrada y en producción** (2026-12-27, `f736dca`). La integradora la frenó porque podía mostrar dos opciones con el mismo significado (他们/它们, «ellos; los») y dar solo una por buena: corregido, con prueba. Ya incluye `master` local hasta `9892ce1`. Depende de las dos migraciones de `memoria-errores`, que ya están en producción. **Sin migración ni variables nuevas.** Arregla de paso la cola de envío (`outbox-core`: lo que llega mientras envía sale en la misma vuelta). Tras unir: `tsc`, `test:unit` y `node --env-file=.env.dev.local tests/scripts/mis-errores.mjs <puerto>` con `npm run dev:base-dev` en marcha. Sin probar: celular real, Safari, historial largo. Detalle: última entrada de `BITACORA.md` |
| Claude Code | `ejercicios-nuevos` | `claude-code-chinese-lesson-ejercicios-nuevos` | 3057 | «Frases» y «Teclear» en Practicar, con avance, y sus demos `/lab/escucha-la-frase` y `/lab/teclea-la-palabra` (BRIEF-EJERCICIOS-NUEVOS.md) | **Integrada y en producción** (2026-12-27, `e138e5d`; subida en `2eeda07`). Sin migración ni variables nuevas. Sin probar: celular real, teclado chino, Safari. Detalle: última entrada de `BITACORA.md` |
| Claude Code | `tandas-que-combinan` | `claude-code-chinese-lesson-tandas` | 3062 | HSK 1 en tandas de 10 que forman frases, y cada ejercicio elige la frase que más reutiliza lo que el alumno estudia | **Integrada y en producción** (2026-12-27, `57ee4a9`). Sin migración ni variables. Tras unir: `tsc`, `test:unit` y abrir Practicar → Estudiar → HSK 1 con una cuenta sin avance: la primera tanda es 你好, 我, 你, 叫… Las 60 frases de `contenido/borradores/frases-tandas-hsk1.json` **no se cargan**: están en revisión. Sin probar: celular real, Safari. Detalle: última entrada de `BITACORA.md` |
| Claude Code | `corregir-mi-chino` | `claude-code-chinese-lesson-corregir-mi-chino` | 3063 | Piloto «Corregir mi chino» en `/lab/corregir-mi-chino` (frase propia corregida por DeepSeek) | **Integrada y en producción** (2026-12-27, `d8018ca`). Tras unir: `tsc`, `test:unit`, `test:db` y revisar una frase en `/lab/corregir-mi-chino` con sesión. Sigue siendo piloto: pasarlo a Practicar pide otro GO. Sin probar: celular real, teclado chino, Safari, enviar un reporte. Ya incluye `master` hasta `163f750`, con el cruce con «Mis errores» resuelto y probado. Correr también `tests/scripts/mis-errores.mjs`. Migración `20261227050000`, en `hanzi-dev` y en producción (respaldo `backups/supabase-2026-12-28T0451.json`). Sin variables nuevas. Detalle: última entrada de `BITACORA.md` |
| Claude Code | `tandas-hsk2` | `claude-code-chinese-lesson-tandas-hsk2` | 3064 | HSK 2 en 20 tandas de 10 palabras que se usan juntas | **Integrada y en producción** (2026-12-27, `8dcef0a`). Sin migración ni variables. Sale de `master` `beba7cf`. Detalle: última entrada de `BITACORA.md` |
| Claude Code | `clase-de-hoy` | `claude-code-chinese-lesson-clase-de-hoy` | 3065 | Piloto «Clase de hoy» en `/lab/clase`: arma y conduce la sesión del día (15, 30 o 60 min) | **Integrada y en producción** (2026-12-28, `80125ad`). Ya incluye `master` hasta `4a53fec`, probado sobre lo unido. Tras unir: `tsc`, `test:unit`, `test:db`, `next build` y, con `npm run dev:base-dev`, `node --env-file=.env.dev.local tests/scripts/clase-de-hoy.mjs <puerto> 15` y `mis-errores.mjs`. La gramática en borrador (solo HSK 1) **no sale de `/lab`**: la clase vive en `/lab/clase`, con la franja, y ahí dice «en borrador, sin revisar». Sigue siendo piloto: reemplazar «Hoy te toca» pide otro GO. Migraciones `20261228010000` y `20261228020000`, en `hanzi-dev` y en producción (respaldo `backups/supabase-2026-12-28T0608.json`). Sin variables nuevas. Sin probar: celular real, Safari, «Tu frase» con IA real dentro de la clase. Detalle: última entrada de `BITACORA.md` |
| Claude Code | `tandas-hsk3` | `claude-code-chinese-lesson-tandas-hsk3` | 3066 | HSK 3 en 50 tandas de 10 palabras que se usan juntas | **Integrada y en producción** (2026-12-28, `2fc530b`). Ya incluye `clase-de-hoy` (`fb4a7f1`) y `master` hasta `4a53fec`, probado sobre lo unido. Tras unir: `tsc`, `test:unit`, `next build` y, con `npm run dev:base-dev`, `node --env-file=.env.dev.local tests/scripts/tandas-hsk3.mjs <puerto>`. Sin migración ni variables propias. Sale de `clase-de-hoy`, que va antes. Sin probar: celular real, Safari. Detalle: última entrada de `BITACORA.md` |
| Claude Code | `preguntar-ficha` | `claude-code-chinese-lesson-preguntar-ficha` | 3068 | Piloto «Preguntar en la ficha» en `/lab/preguntar-en-la-ficha` (una duda sobre una palabra, respondida por DeepSeek) | **Integrada y en producción** (2026-12-28, `4200db2`). Ya incluye `master` hasta `355b3a8` (con `corregir-mi-chino`), probado sobre lo unido. Tras unir: `tsc`, `test:unit`, `test:db`, `next build` y, con `npm run dev:base-dev`, `node --env-file=.env.dev.local tests/scripts/preguntar-ficha.mjs <puerto>` y `mis-errores.mjs`. Sigue siendo piloto: llevarlo a la ficha real pide otro GO. Sin probar: celular real, Safari, audio de los ejemplos, respuesta rápida de reserva. Migración `20261228030000`, en `hanzi-dev` y en producción (respaldo `backups/supabase-2026-12-28T0608.json`) |
| Claude Code | `prueba-de-nivel` | `claude-code-chinese-lesson-prueba-de-nivel` | 3093 | Piloto «Prueba de nivel» en `/lab/prueba-de-nivel`: escalera de HSK 1 a 3 con palabras, guarda el nivel de partida de «Clase de hoy» (BRIEF-PRUEBA-DE-NIVEL.md) | **Integrada y en producción** (2026-12-28, `cbf988a`). Sale de `clase-de-hoy`: integrarla trae esa rama (y sus dos migraciones). Sin migración ni variables propias. Tras unir: `tsc`, `test:unit`, `next build` y `node --env-file=.env.dev.local tests/scripts/prueba-de-nivel.mjs <puerto>`. Sin probar: celular real y Safari |
| Claude Code | `clase-en-inicio` | `claude-code-chinese-lesson-clase-en-inicio` | 3070 | «Tu clase de hoy» en Inicio en lugar de «Hoy te toca», con la clase en `/estudiante/clase` (BRIEF-CLASE-EN-INICIO.md) | **Integrada y en producción** (2026-12-28, `6a8247a`). Ya incluye `master` hasta `26c0004`. Sin migración ni variables. Tras unir: `tsc`, `test:unit`, `next build` y, contra ese build con las variables de `.env.dev.local`, `node --env-file=.env.dev.local tests/scripts/clase-en-inicio.mjs <puerto>` y `clase-de-hoy.mjs <puerto> 15` |
| Claude Code | `preguntar-real` | `claude-code-chinese-lesson-preguntar-real` | 3073 | «Preguntar» dentro de las fichas de estudio y de los resultados | **Integrada y en producción** (2026-12-28, `a8e15af`). Contiene `clase-en-inicio`: va después de ella. Incluye `master` hasta `7f0d9f9`. Sin migración ni variables. Tras unir: `tsc`, `test:unit`, `next build` y, con `npm run dev:base-dev`, `node --env-file=.env.dev.local tests/scripts/preguntar-real.mjs <puerto>` y `preguntar-ficha.mjs <puerto>` (llaman a DeepSeek, menos de USD 0,01) |
| Claude Code | `nivel-en-inicio` | `claude-code-chinese-lesson-nivel-en-inicio` | 3074 | La prueba de nivel, ofrecida en «¿Por dónde empezamos?» | **Integrada y en producción** (2026-12-28, `4d6f701`). Ya incluye `master` hasta `0122759` (con `clase-en-inicio` y `preguntar-real`). Sin migración ni variables. Tras unir: `tsc`, `test:unit`, `next build` y, contra ese build con las variables de `.env.dev.local`, `node --env-file=.env.dev.local tests/scripts/nivel-en-inicio.mjs <puerto>` y `clase-en-inicio.mjs <puerto>` |
| Claude Code | `semana-en-inicio` | `claude-code-chinese-lesson-semana-en-inicio` | 3075 | «Tu semana pasada» en «Tu ritmo» de Inicio y el resumen en `/estudiante/semana` | **Integrada y en producción** (2026-12-28, `e523d2f`). Al día con `master` `1d14978`. Sin migración ni variables. Tras unir: `tsc`, `test:unit`, `next build` y, contra ese build con las variables de `.env.dev.local`, `node --env-file=.env.dev.local tests/scripts/resumen-semanal.mjs <puerto>` y `clase-en-inicio.mjs <puerto>` |
| Claude Code | `repaso-por-dia` | `claude-code-chinese-lesson-semana-en-inicio` | 3075 | La clase usa el rato de las palabras nuevas que no van en más repaso | **Integrada y en producción** (2026-12-28, `d5572cc`). Al día con `master` `5596e5f`. Sin migración ni variables. Tras unir: `tsc`, `test:unit`, `next build` y, contra ese build con las variables de `.env.dev.local`, `node --env-file=.env.dev.local tests/scripts/clase-en-inicio.mjs <puerto>` y `clase-de-hoy.mjs <puerto> 15` |
| Claude Code | `palabras-ya-sabidas` | `claude-code-chinese-lesson-semana-en-inicio` | 3075 | Preguntar si ya se sabe una palabra antes de enseñarla (BRIEF-PALABRAS-YA-SABIDAS.md) | **Integrada en `master`** (2026-12-28, `2a2b898`, con GO de Ever). Su migración (`20261228080000_comprobar.sql`) ya está aplicada en producción |
| Claude Code | `oido-por-dia` | `claude-code-chinese-lesson-semana-en-inicio` | 3075 | En la clase, «Escuchar» y «Frases» traen primero lo que toca volver a oír (regla 8 de BRIEF-CLASE-DE-HOY.md) | **Integrada en `master`** (2026-12-28, `2200cf7`). Sin migración, variables ni dependencias. Tras unir: `tsc`, `test:unit`, `next build` y, contra `hanzi-dev`, `volver-a-oir.mjs <puerto>` y `clase-en-inicio.mjs <puerto>` |
| Claude Code | `conversa` | `claude-code-chinese-lesson-conversa` | 3092 | Piloto «Conversa» en `/lab/conversa`: escenas con metas, la IA hace de la otra persona con la voz de Xiaoxiao y corrige al final (BRIEF-CONVERSA.md) | **Integrada y en producción** (2026-12-28, `871a16b`). Sale de `corregir-mi-chino`: integrarla trae esa rama. Lleva **migración** `20261228070000_conversa.sql`, aplicada también en producción (2026-12-28). Sin variables nuevas (usa `DEEPSEEK_API_KEY`, `GRAMMAR_AI_SECRET` y las de Azure). Tras unir: `npx next typegen`, `tsc`, `test:unit`, `next build` y `node --env-file=.env.dev.local tests/scripts/conversa.mjs <puerto>` con `npm run dev:base-dev` en marcha. Sin probar: celular real, Safari, 11 de las 12 escenas. Detalle: última entrada de `BITACORA.md` |
| Codex | `ux-voto-alumno`, `voto-preview` | `codex-chinese-lesson-ux-voto-alumno` | — | Rediseño de la votación del alumno (4 + 2 commits, con laboratorio y capturas de QA) | No integrar (2026-11-20): Ever la revisa en pantalla antes de decidir; integrarla exige portar el diseño al componente actual |
| Claude Code | `trazos-sobre-caracter` | — | — | Capítulo 7 de «Saber más»: el trazo de cada ejemplo, marcado en verde sobre el carácter | Subida (1 commit), **sin integrar**: Ever aún no la ve en pantalla (2026-11-20) |
| Claude Code | `ensambla-mercado` | `chinese-lesson-ensambla` (⚠ nombre fuera de convenio) | — | Rediseño de «Ensambla el hanzi» como un mercado nocturno: maqueta, `BRIEF-ENSAMBLA-HANZI.md` y la carpeta del juego. **Sin código del juego** | Subida (2 commits), **sin integrar** (2026-12-09). Falta: Ever juega la maqueta y contesta H1–H8. **Sin GO para programar** |
| Claude Code | `gramatica-niveles` | `chinese-lesson-gramatica` | 3001 | Gramática por niveles: brief, pilotos «Traza la pieza» (`/lab/gramatica-trazo`) y «Gramática por niveles» (`/lab/gramatica-niveles`, Ordena, Elige y Al revés), contenido de HSK 1 en borrador (`contenido/gramatica/hsk-1.json`, 153 ejercicios, 91 % del vocabulario) y su validador | **Integrada y en producción** (2026-12-27, `235009c`). Sin migración ni variables nuevas; no toca la base. Sin probar: celular real con el dedo. El contenido no tiene revisión de la profesora (hoja de revisión en un documento de Claude); por eso solo está en `/lab` |
| Claude Code | `descompon` | `claude-code-chinese-lesson-descompon` | 3077 | «Descompón» en `/lab/gramatica-niveles`: 10 frases de muestra explicadas pieza por pieza | **Integrada y en producción** (2026-12-27, `2b8e4b8`). Sin migración ni variables nuevas; los audios ya estaban en producción. Contenido en borrador, sin revisión: no sale de `/lab`. Sin probar: celular real |
| Claude Code | `habla` | `claude-code-chinese-lesson-habla` | 3078 | Ejercicio «Habla», sin nota de tono: piloto en `/lab/di-la-palabra` | **Integrada y en producción** (2026-12-27, `1a65e83`). Ever la prueba en el celular. Sin migración ni variables nuevas (usa las de Azure). Lleva `master` `3b2495f` unido. Tras unir: `npx next typegen`, `tsc`, `test:unit`, y en `/lab/di-la-palabra` decir una palabra; también grabar una en `/lab/hablar`, que ahora comparte grabadora. Sin probar: voz humana, celular real, Safari. Se queda en `/lab` |
| Claude Code | `ordenar-ordenes` | `claude-code-chinese-lesson-ordenar-ordenes` | 3002 | «Ordenar» acepta otros órdenes válidos (98 frases) y usa el corte revisado de 42 frases mal partidas (`contenido/ordenar-ajustes.json`) | **Integrada y en producción** (2026-12-27, `495bb4c`). Sin migración ni variables. Tras integrar: `npm run test:unit` y una frase de Ordenar en el celular (p. ej. 我今天不舒服 puesta como 今天我不舒服). Sin probar en celular real; los órdenes y cortes son del borrador de Claude, sin revisar por la profesora |
| Claude Code | `responde` | `claude-code-chinese-lesson-lee-textos` | — | Piloto «Responde» en `/lab/responde`: oír lo que te dicen y elegir la respuesta. Doce diálogos en borrador. Mueve piezas de la lectura a `practice/chinese-words.tsx` y `practice/use-line-audio.ts` | **Integrada y en producción** (2026-12-27, `1b36a35`). Ever la prueba en el celular. Al día con master `72179ef`; 432 unitarias, `tsc`, eslint, build y los recorridos de «Responde» y «Lee un texto corto» bien. Sin migración, variables ni dependencias; sin audios nuevos. Tras subir, abrir `/es/lab/responde?nivel=1`, `2` y `3` |
| Claude Code | `hoja-profesora` | `claude-code-chinese-lesson-lee-textos` | — | Hoja de revisión para la profesora: 20 frases en borrador (`contenido/revision/tanda-1.json`) y el script que arma la página | **Integrada a `master` y subida** (2026-12-27, `1e41fe5`). Al día con master `c026362`; 405 unitarias, `tsc` y eslint bien; no se corrió el build porque no toca la app. Sin migración, variables ni dependencias. La página ya existe como artefacto privado de Ever: integrar no la envía ni la cambia |
| Claude Code | `reconoce-las-palabras` | `claude-code-chinese-lesson-lee-textos` | — | Rediseño de «Corta la frase», ahora «Reconoce las palabras» en `/lab/reconoce-las-palabras` (la dirección vieja redirige). Añade `steps` a `PracticeHeader` | **Integrada y en producción** (2026-12-28, `3c55e65`). Al día con master `b4a5741`. Tras unir: `npx next typegen`, `tsc`, `test:unit`, `next build` y `node scripts/capturas-reconoce-las-palabras.mjs <puerto> <carpeta>`. Tras subir, abrir `/es/lab/reconoce-las-palabras?nivel=1`, `2` y `3`, y que `/es/lab/corta-la-frase` redirija. 461 unitarias, `tsc`, eslint, build y su recorrido bien. Sin migración, variables ni dependencias. Contenido en borrador |
| Claude Code | `reconoce-titulos` | `claude-code-chinese-lesson-lee-textos` | — | Títulos de la corrección en «Reconoce las palabras» | **Integrada y en producción** (2026-12-28, `d95085e`). Sale de `4a53fec`. Tras unir: `tsc`, `test:unit`, `next build` y `node scripts/capturas-reconoce-titulos.mjs <puerto> despues <carpeta>`. Sin migración, variables ni dependencias |
| Claude Code | `precision-emparejar` | `claude-code-chinese-lesson-lee-textos` | — | «Acierto al reconocer» (Perfil y Diagnóstico) sin los fallos sueltos de Emparejar | **Integrada y en producción** (2026-12-28, `79b15f2`). Sale de `355b3a8`. Tras unir: `tsc`, `test:unit`, `next build` y, con un servidor contra `hanzi-dev`, `node --env-file=.env.dev.local tests/scripts/precision-emparejar.mjs <puerto> despues <carpeta>`. Sin migración, variables ni dependencias |
| Claude Code | `cotejo-temario` | `claude-code-chinese-lesson-lee-textos` | — | Cotejo del vocabulario y la gramática con el temario oficial. Solo documentos y un script | **Integrada y en producción** (2026-12-28, `9d727cb`). Sale de `7f0d9f9`. No toca código de la app, contenido de ejercicios ni base |
| Claude Code | `recorrido-frases` | `claude-code-chinese-lesson-lee-textos` | 3082 | Arreglo del recorrido `probar-ejercicios-frases-sesion.mjs` | **Integrada en `master`** (2026-12-28, `b93edd0`). Sale de `8db2947`. Solo un script y documentos: no toca la app ni la base. Tras unir: `node --env-file=.env.dev.local scripts/probar-ejercicios-frases-sesion.mjs <puerto>` con `npm run dev:base-dev` en marcha |
| Claude Code | `segunda-lectura-hsk2` | `claude-code-chinese-lesson-lee-textos` | 3081 | Correcciones en los 288 ejercicios de gramática HSK 2, seis con el hueco corrido | **Integrada y en producción** (2026-12-28, `ee2284c`). Ya incluye `master` hasta `a0645a0`. Solo contenido, una prueba unitaria y documentos. Sin migración, variables ni dependencias. Tras unir: `test:unit`, `next build` y `node tests/scripts/gramatica-temas.mjs <puerto>` |
| Claude Code | `hoja-dudas-hsk1` | `claude-code-chinese-lesson-lee-textos` | 3081 | Correcciones en gramática HSK 1 y hoja 6 para la profesora | **Integrada y en producción** (2026-12-28, `3a6b238`). Sale de `segunda-lectura-hsk2` y la incluye. Sin migración, variables ni dependencias. Tras unir: `test:unit`, `next build`, `node tests/scripts/gramatica-temas.mjs <puerto>` y `node scripts/hoja-profesora.mjs <salida.html> contenido/revision/tanda-6.json` con `node tests/scripts/hoja-dudas.mjs <salida.html>` |
| Claude Code | `ejemplos-hsk1` | `claude-code-chinese-lesson-lee-textos` | 3081 | Español y pinyin de las frases de ejemplo de HSK 1 (87), HSK 2 (11) y HSK 3 (22), sin tocar el chino | **Integrada en `master`** (2026-12-28, `6d3f54d`). Solo contenido y documentos; sin migración, variables ni dependencias. Tras unir: `npm run validate:content` y `test:unit`. **La base va aparte:** ya está en `hanzi-dev`; cargada en producción el 2026-12-28, con GO de Ever y respaldo previo |
| Claude Code | `segunda-lectura-resto` | `claude-code-chinese-lesson-lee-textos` | 3081 | Correcciones de español en «Descompón», lecturas y diálogos, sin tocar el chino | **Integrada en `master`** (2026-12-28, `6d1c825`). Sale de `ejemplos-hsk1` y la incluye. Solo contenido y documentos; sin migración, variables ni dependencias. Tras unir: `test:unit`, `next build`, `node scripts/lecturas-validar.mjs` y `node scripts/dialogos-validar.mjs` |
| Claude Code | `segunda-lectura-hsk3` | `claude-code-chinese-lesson-lee-textos` | 3081 | Correcciones en los 288 ejercicios anteriores de gramática HSK 3 | **Integrada y en producción** (2026-12-28, `b43386c`). Solo `contenido/gramatica/hsk-3.json` y documentos. Sin migración, variables ni dependencias. Tras unir: `node scripts/gramatica-validar.mjs contenido/gramatica/hsk-3.json`, `test:unit`, `next build` y `node tests/scripts/gramatica-temas.mjs <puerto>` |
| Claude Code | `hoja-gramatica-seis` | `claude-code-chinese-lesson-lee-textos` | — | Hoja 5 para la profesora: los 72 ejercicios de los seis puntos de HSK 3 | **Integrada y en producción** (2026-12-28, `3fdb95d`). Sale de `1d14978`. Solo scripts, `contenido/revision/tanda-5.json` y documentos: no toca la app ni la base. Tras unir: `node scripts/hoja-profesora.mjs <salida.html> contenido/revision/tanda-5.json` y `node tests/scripts/hoja-gramatica.mjs <salida.html>` |
| Claude Code | `gramatica-hsk3-seis` | `claude-code-chinese-lesson-lee-textos` | — | Seis puntos más de gramática HSK 3 (72 ejercicios en borrador) en `/lab/gramatica-niveles` | **Integrada y en producción** (2026-12-28, `1ca34b8`). Sale de `cotejo-temario` (`a189b6d`) y la trae consigo. Tras unir: `npx next typegen`, `tsc`, `test:unit`, `next build`, `node scripts/gramatica-validar.mjs contenido/gramatica/hsk-3.json` y, con la app levantada, `node tests/scripts/gramatica-seis-puntos.mjs <puerto>`. Sin migración, variables ni dependencias |
| Claude Code | `corta-la-frase` | `claude-code-chinese-lesson-lee-textos` | — | Piloto «Corta la frase» en `/lab/corta-la-frase`: separar en palabras 72 oraciones de gramática. Añade a la historia de «Responde» que ya suena con Xiaoxiao | **Integrada y en producción** (2026-12-27, `39e30e4`). Ever la prueba en el celular. Al día con master `40595e0`; 441 unitarias, `tsc`, eslint, build y su recorrido bien. Sin migración, variables ni dependencias. Tras subir, abrir `/es/lab/corta-la-frase?nivel=1`, `2` y `3` |
| Claude Code | `lee-textos` | `claude-code-chinese-lesson-lee-textos` | 3079 | «Lee un texto corto»: piloto en `/lab/lee-un-texto` con un texto por nivel (BRIEF-LEE-TEXTOS.md) | **Integrada y en producción** (2026-12-27, `8fceb40`). Sin migración ni variables nuevas. Tras unir: `npx next typegen`, `tsc`, `test:unit`, `next build` y `node scripts/capturas-lee-textos.mjs <puerto> <carpeta>`; abrir también `/lab/escucha-la-frase`, que comparte la barra de niveles. Contenido en borrador: se queda en `/lab`. Sin probar: celular real, Safari |
| Claude Code | `lee-textos-audio` | `claude-code-chinese-lesson-lee-textos` | 3079 | «Lee un texto corto» en `/lab/lee-un-texto`: textos, preguntas, pinyin a pedido y audio (BRIEF-LEE-TEXTOS.md) | **Integrada y en producción** (2026-12-27, `f5e3e3e`). Sin migración ni variables; los 40 audios ya están en producción. Tras unir: `npx next typegen`, `tsc`, `test:unit`, `next build` y `node scripts/capturas-lee-textos.mjs <puerto> <carpeta>`; abrir también `/lab/escucha-la-frase`. Contenido en borrador: se queda en `/lab`. Sin probar: celular real, Safari |
| Claude Code | `descompon-resto` | `claude-code-chinese-lesson-descompon` | 3077 | «Descompón» en las 129 frases de `/lab/gramatica-niveles` | **Integrada y en producción** (2026-12-27, `db4bb20`). Sale de `master` (`26634b1`). Sin migración ni variables nuevas. Unir con `merge --no-ff`; si hay conflicto fuera de `BITACORA.md` y esta tabla, parar y avisar a Ever. Después de unir: `tsc`, `eslint`, `npm run test:unit`, `next build` y `scripts/capturas-descompon.mjs <puerto> <carpeta temporal>`. **Subir `master` o desplegar pide GO de Ever.** Contenido en borrador, sin revisión: no sale de `/lab`. Sin probar: celular real |
| Claude Code | `corregir-hsk2-3` | `claude-code-chinese-lesson-corregir-hsk2-3` | 3067 | Correcciones de HSK 2 y 3: 170 significados, 156 frases y 51 traducciones (`contenido/borradores/correcciones-hsk2-3.json`) | **Contenido y audios ya en `hanzi-dev` y en producción, con GO de Ever.** **Integrada y en producción** (2026-12-27, `cde231d`). Sin migraciones. `master` ya tiene las correcciones: sincronizar desde ahí es seguro. Las frases nuevas no las ha revisado un nativo. Página privada: https://claude.ai/artifact/2Bd4X1C2R5399QLZMNSuSW |
| Claude Code | `gramatica-hsk3` | `claude-code-chinese-lesson-gramatica-hsk3` | — | Contenido de gramática HSK 3: 288 ejercicios en borrador de 24 puntos (`contenido/gramatica/hsk-3.json`) con 2–3 trampas y Banco de palabras; validador y hoja para HSK 3 | **Integrada y en producción** (2026-12-27, `b03a0a9`). Sale de `gramatica-hsk2`: integrar esa antes, o esta la trae consigo. Solo contenido y scripts: sin migración ni variables, no toca la app ni la base. **Temario armado de memoria, sin cotejar con Gushi (403).** Tras unir: `node scripts/gramatica-validar.mjs contenido/gramatica/hsk-3.json` en 0 errores y `npm run test:unit`. Sin revisión humana; hoja en `reports/gramatica-hsk3-hoja/` |
| Claude Code | `gramatica-hsk2` | `claude-code-chinese-lesson-gramatica-hsk2` | — | Contenido de gramática HSK 2: temario de Gushi (48 puntos), 288 ejercicios en borrador de 24 puntos (`contenido/gramatica/hsk-2.json`) con trampas, Encuentra el error y Transforma; validador y hoja de revisión por nivel | **Integrada y en producción** (2026-12-27, `b03a0a9`). Solo contenido y scripts: sin migración ni variables, no toca la app ni la base. Tras unir: `node scripts/gramatica-validar.mjs contenido/gramatica/hsk-2.json` en 0 errores y `npm run test:unit`. Sin revisión de la profesora (hoja en un documento de Claude); el código que lo muestra en `/lab` es otra tanda |
| Claude Code | `mazos-alumno` | `claude-code-chinese-lesson-mazos-alumno` | 3002 | Mazos del alumno (tanda 3 del rastreador): «Guardar» en la selección del rastreador, «Mis mazos» en Mi biblioteca de Aprende, práctica con el nombre del mazo | **Integrada y en producción** (2026-12-27, `588852d`), **con migración**: `20261228000000_mazos_alumno.sql`, **aplicada en hanzi-dev y en producción** (2026-12-27, respaldo `backups/supabase-2026-12-27T2241.json`); ya se puede subir master. Sin variables nuevas. Tras integrar: `npm run test:unit`, `next build`, y en el celular guardar un mazo desde HSK 1 y practicarlo. Sin probar en celular real |
| Claude Code | `lecturas-entrada` | `claude-code-chinese-lesson-lecturas-entrada` | 3084 | Entrada por niveles en `/lab/lee-un-texto`: nivel, «Sigue con…», lista de textos y avance en el navegador (BRIEF-LEE-TEXTOS.md, «Entrada por niveles») | **Integrada y en producción** (2026-12-27, `2290b39`). Sale de `master` `163f750`; no depende de `gramatica-entrada`. Sin migración, variables ni dependencias. Tras unir: `npx next typegen`, `tsc`, `test:unit`, `next build` y, con el servidor de desarrollo, `node tests/scripts/lecturas-niveles.mjs <puerto>` y `node scripts/capturas-lee-textos.mjs <puerto> <carpeta>`. Sin probar: celular real, Safari |
| Claude Code | `lecturas-textos` | `claude-code-chinese-lesson-lecturas-entrada` | 3084 | Doce textos más para `/lab/lee-un-texto`, cinco por nivel (BRIEF-LEE-TEXTOS.md) | **Integrada y subida dentro de `hoja-textos`** (2026-12-28, `7f81939`). Sale de `lecturas-entrada` y la trae completa. Sin migración, variables ni dependencias. Contenido en borrador: se queda en `/lab`. Sin audio pregenerado (87 oraciones): pide GO. Tras unir: `node scripts/lecturas-validar.mjs` y las mismas comprobaciones de `lecturas-entrada` |
| Claude Code | `hoja-textos` | `claude-code-chinese-lesson-lecturas-entrada` | — | Hoja de revisión para la profesora con los 12 textos de lecturas (`contenido/revision/tanda-2.json`) | **Integrada a `master` y subida** (2026-12-28, `7f81939`). Traía completas `lecturas-textos` y `lecturas-entrada`: basta con unir esta, con las comprobaciones de esas dos filas. No toca la app: solo datos, scripts y su recorrido (`node tests/scripts/hoja-textos.mjs <hoja.html>`). La página ya existe como artefacto privado: integrar no la envía ni la cambia |
| Claude Code | `resumen-semanal` | `claude-code-chinese-lesson-resumen-semanal` | 3069 | Piloto «Resumen semanal» en `/lab/resumen-semanal` (qué cambió en la semana, sin IA) | **Integrada y en producción** (2026-12-28, `c7d6108`). Sale de `master` `163f750`, sin migración ni variables nuevas. Tras unir: `tsc`, `test:unit`, `next build` y `node --env-file=.env.dev.local tests/scripts/resumen-semanal.mjs <puerto>`. Choca con `corregir-mi-chino` en `src/lib/student-struggles.ts`: de aquí se conservan `loadAnswers(until)`, `loadWords`, `withWords` y `describeStruggles`; de allí, `pointTitle` y `practiceHref` con `grammar-points`. Sigue siendo piloto: el aviso en el inicio pide otro GO. Sin probar: celular real, Safari, historial de un alumno de verdad |
| Claude Code | `simulacro` | `claude-code-chinese-lesson-simulacro` | — | Simulacro HSK 3 en /lab/simulacro: brief (BRIEF-SIMULACRO.md), muestra, las 35 preguntas del piloto en borrador, hoja de revisión y el piloto programado (código del mini simulacro de `simulacro-hsk3` adaptado) | **Integrada y en producción** (2026-12-28, `1475e13`). Sin migración, variables ni dependencias; `simulacro-hsk3` no se integra (queda superada). Prototipo: https://claude.ai/artifact/EXt8SmBeyaSgUXtLqukafk. Hoja para la profesora: https://claude.ai/artifact/HNaq682x6WA8rbzynoeN8A. Los 15 audios de Azure ya están generados. Falta la revisión del chino |
| Claude Code | `regla-subir-ramas` | `claude-code-chinese-lesson-lecturas-entrada` | — | Regla en `AGENTS.md`: cada sesión sube su rama; solo la integradora une y despliega | **Integrada y en GitHub** (2026-12-28, `27d12d1`). Sale de `master` `b4a5741`. Solo documentación: sin código, migración ni variables; nada que probar tras unir |
| Claude Code | `ci-pruebas` | `claude-code-chinese-lesson-ci-pruebas` | — | Pruebas automáticas en GitHub Actions (`.github/workflows/pruebas.yml`) en cada rama que se sube; eslint ignora `.claude/` | **Integrada en `master`** (2026-12-28, `92bc7ce`). Sin código de la app, migración ni variables. Su propia corrida ya pasó en verde (3 min). Tras unir: que master también salga en verde |
| Claude Code | `regla-proactividad` | `claude-code-chinese-lesson-regla-proactividad` | — | Regla de proactividad en AGENTS.md (copia de la del CLAUDE.md global de Ever): seguir solo al cerrar, decisiones juntas al final, la sesión marca su rama si pasa las pruebas, la integradora sube sola lo listo sin migración | **Integrada y en producción** (2026-12-28, `c77555c`). Solo documentación: sin código, migración ni variables; nada que probar tras unir |
| Claude Code | `gramatica-lab-hsk23` | `claude-code-chinese-lesson-gramatica-lab` | 3082 | Código de HSK 2 y 3 en `/lab/gramatica-niveles`: fichas que sobran, Encuentra el error, Transforma, Banco de palabras y pinyin oculto en HSK 3 | **Integrada y en producción** (2026-12-28, dentro de `gramatica-entrada`, `e9bdbe0`). Sale de `master` local `9892ce1`. **Sin migración ni variables nuevas**; solo `/lab`, no guarda nada. Tras unir: `tsc`, `test:unit`, `next build` y, con `npx next dev -p <puerto>`, `node tests/scripts/gramatica-niveles.mjs despues <puerto>`. Sin probar: celular real (mantener para oír), Safari. Detalle: última entrada de `BITACORA.md` |
| Claude Code | `gramatica-entrada` | `claude-code-chinese-lesson-gramatica-entrada` | 3083 | Entrada por temas en `/lab/gramatica-niveles`: nivel, «Sigue con…», 8 familias, ficha del tema, avance en el navegador, botón Atrás por pasos y explicaciones de HSK 1 reescritas (BRIEF-GRAMATICA-NIVELES.md, «Entrada por temas») | **Integrada y en producción** (2026-12-28, `e9bdbe0`). Sale de `gramatica-lab-hsk23` (`1984513`): integrar esa antes, o esta la trae consigo. Al día con `master` `b4a5741` (2026-12-28). Sin migración ni variables; no toca la base. Tras unir: `tsc`, `test:unit`, `next build` y, con el servidor de desarrollo, `node tests/scripts/gramatica-temas.mjs <puerto>` y `node tests/scripts/gramatica-niveles.mjs despues <puerto>`. Sin probar: celular real, Safari |
| Claude Code | `responde-conversacion` | `claude-code-chinese-lesson-lecturas-entrada` | 3084 | «Responde» como conversación de dos turnos en `/lab/responde` (BRIEF-RESPONDE.md) | **Integrada y en producción** (2026-12-28, `93419e8`). Sale de `master` `f5bee88`. Sin migración, variables ni dependencias. Tras unir: `test:unit`, `node scripts/dialogos-validar.mjs`, `node scripts/lecturas-validar.mjs` y `node --experimental-strip-types scripts/capturas-responde.mjs <puerto>`. Faltan 24 audios (otro GO) y la revisión del chino |
| Claude Code | `hoja-responde` | `claude-code-chinese-lesson-lecturas-entrada` | — | Hoja 4 para la profesora: las 12 conversaciones de «Responde» (`contenido/revision/tanda-4.json`) | **Integrada** (2026-12-28, `998e092`). Sale de `responde-conversacion` y la trae completa. No toca la app: solo datos, scripts y su recorrido. Tras unir: `node scripts/hoja-dialogos.mjs <salida.html>` y `node tests/scripts/hoja-dialogos.mjs <salida.html>` |
| Claude Code | `clasificador` | `claude-code-chinese-lesson-clasificador` | 3092 | «Clasificador» en vez de «palabra de medida» en contenido y gramática | **Integrada y en producción** (2026-12-28, `06a6f93`). Sin migración, variables ni dependencias. `next build` pasa. Los 64 significados de la base de producción ya se cambiaron (2026-12-28, con GO de Ever) |
| Claude Code | `auditoria-diseno` | `claude-code-chinese-lesson-auditoria-diseno` | — | Design System vivo: `design-system/`, agente `renshi-design-director`, skill `renshi-ui`, auditoría y prototipo de «Elegir» | **Integrada y en producción** (2026-12-28, `9608add`). Solo documentos, catálogos, maquetas y configuración de agentes; no toca `src/`. Sin migración, variables ni dependencias. Las maquetas de `design/` son propuestas: no autorizan cambiar pantallas |
| Claude Code | `estructura-frase` | `claude-code-chinese-lesson-estructura-frase` | 3093 | «Estructura de la frase» como texto anotado (D29), en `/lab/gramatica-niveles` y en «Clase de hoy» | **Integrada y en producción** (2026-12-28, `c025d99`). Sin migración, variables ni dependencias. **Tras unir:** `node scripts/capturas-descompon.mjs [puerto] [carpeta] 360` |
| Claude Code | `puerta-espera` | `claude-code-chinese-lesson-puerta-espera` | 3095 | «La última puerta»: tras un fallo espera el toque (D31) | **Integrada y en producción** (2026-12-28, `999534d`). Sale de `estructura-frase`: unir esa antes. Sin migración, variables ni dependencias. **Tras unir:** `node tests/scripts/puerta-espera.mjs [url]` |
| Claude Code | `resumen-cuaderno` | `claude-code-chinese-lesson-resumen-cuaderno` | 3094 | Resumen de práctica como página de cuaderno (D30), en los ejercicios que corrigen | **Integrada y en producción** (2026-12-28, `632e62d`). Ya trae `master` 8db2947. Sin migración, variables ni dependencias. **Tras unir:** `node --experimental-strip-types tests/scripts/resumen-cuaderno.mjs despues [puerto]` y `npm run test:xiaomo` |
| Claude Code | `escuchar-parecidas` | `claude-code-chinese-lesson-escuchar` | 3096 | «Escuchar»: opciones que suenan parecido y comparación al fallar (D32), en Practicar, «Clase de hoy» y «Mis errores» | **Integrada en `master`** (2026-12-28, `8c07a48`), con GO de Ever. Sin migración, variables ni dependencias. **Tras unir:** `node --experimental-strip-types tests/scripts/escuchar-parecidas.mjs [puerto]` y `npm run test:xiaomo` |
| Claude Code | `escuchar-tonos` | `claude-code-chinese-lesson-escuchar` | 3096 | «Escuchar»: desde HSK 2, una opción puede cambiar solo de tono (D33) | **Integrada en `master`** (2026-12-28, `03cb3a4`). Sin migración, variables ni dependencias. **Tras unir:** `node --experimental-strip-types tests/scripts/escuchar-parecidas.mjs [puerto]` y `npm run test:xiaomo` |
| Claude Code | `completar-cuaderno` | `claude-code-chinese-lesson-escuchar` | 3096 | «Completar» como hoja de cuaderno, con cuatro opciones del mismo tipo de palabra (D35), en Practicar y «Clase de hoy» | **Integrada en `master`** (2026-12-28, `be1970a`), con GO de Ever. Sin migración, variables ni dependencias. **Tras unir:** `node tests/scripts/completar-cuaderno.mjs [puerto]`, `npm run test:xiaomo` y, contra `hanzi-dev`, `completar-con-sesion.mjs` y `escuchar-con-sesion.mjs` (comparten consulta) |
| Claude Code | `ejemplos-que-ensenan` | `claude-code-chinese-lesson-lee-textos` | 3081 | 22 traducciones y un pinyin de ejemplos de HSK 1 a 3 que perdían la palabra que enseñan, sin tocar el chino | **LISTA PARA INTEGRAR** (2026-12-28). Solo contenido y documentos; sin migración, variables ni dependencias. Tras unir: `npm run validate:content` y `test:unit`. **La base va aparte:** ya está en `hanzi-dev`; producción espera GO de Ever, con respaldo previo |

### Pendientes de tareas ya integradas

**Tanda del 2026-12-27 (rama `pendientes-2026-12-27`): en producción.** Respaldo
`backups/supabase-2026-12-27T1613.json`, migración `20261227020000_reportes_de_contenido.sql` aplicada en
hanzi-dev y producción, master `1550751` subido y desplegado. Los audios de Xiaoxiao de las 14 palabras y frases nuevas de «La última puerta», generados en producción. «Habla» y «Preguntar con IA»: brief y prototipo, sin GO para programar.

Revisado el 2026-12-27 contra `origin/master`: estas ramas ya no tienen commits fuera de `master`,
así que salen de la tabla. Lo que les faltaba sigue pendiente:

- **Prácticas: 10 son 10 y un solo final** (`dimensiones-aprendizaje`, integrada a `master` el
  2026-12-27): sin probar en celular real. «Ya la sé» en la última palabra de Escribir ya muestra
  «Sigue con estas palabras» (2026-12-27); el orden de opciones cambia por visita.
- **Gramática con IA** (`gramatica-ia`, `gramatica-ia-practicar`): en producción desde el 2026-12-27,
  en `/lab/gramatica` y en el ejercicio de gramática de Practicar. Falta probarla en el celular.
- **Piloto de gramática** (`lab-gramatica`): consignas sin revisar; falta probarlo en el celular y en clase.
- **Practicar, repaso visual** (`practicar-visual-limpio`, PR #34 mergeado): sin probar el estado
  «al día», el modo oscuro en el celular ni el contraste en claro. `tests/emparejar-touch.mjs` revisado y
  pasando (2026-12-27).
- **Repaso móvil** (`repaso-movil`): falta probar con sesión real y dedo.
- **Practicar, componentes comunes** (`practicar-componentes`): captura pendiente de los vacíos de
  `/estudiante` (requiere sesión).
- **Tarjeta en modo profesor** (`rediseno-tarjeta-profesor`): Ever decide la barra que se oculta a
  los 3 s y si la «frase maestra» es la primera frase.
- Escritura en clase, clase de escritura y «Quehaceres del hogar»: ver «Aviso para la otra PC» arriba.

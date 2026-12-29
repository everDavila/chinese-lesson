# AGENTS.md

> Instrucciones compartidas para cualquier agente del repositorio. Este archivo
> se carga siempre: deja aquí solo reglas universales. El contexto extenso vive
> en documentos enlazados y se lee únicamente cuando la tarea lo requiere.

## Proyecto

- **Renshi (认识)** — demo web para enseñar vocabulario chino en contexto por
  Zoom. Repositorio: https://github.com/everDavila/chinese-lesson (Ever Dávila,
  `everDavila`). Producción: https://renshi.davila.uno desde `master`.
- Stack: Next.js 16.4 (Cache Components), React 19.3, TypeScript, Tailwind v4,
  shadcn/ui (Base UI), next-intl, next-themes, Hanzi Writer, Supabase y Vercel.
  Node ≥ 20.9.
- Antes de una propuesta grande, lee [IDEA.md](IDEA.md) y
  [ARQUITECTURA.md](ARQUITECTURA.md).

## Contexto bajo demanda

No leas todos estos archivos por defecto:

- Estado vigente: [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).
- Prioridades pendientes: [HOJA-DE-RUTA.md](HOJA-DE-RUTA.md).
- Ruta del proyecto (qué dimensiones del idioma entrena cada cosa): [docs/DIMENSIONES-DEL-APRENDIZAJE.md](docs/DIMENSIONES-DEL-APRENDIZAJE.md).
- Cómo llegó el proyecto aquí: [EVOLUCION.md](EVOLUCION.md).
- Trabajo y ramas activas: [TRABAJO-EN-CURSO.md](TRABAJO-EN-CURSO.md).
- Historial de decisiones: [DECISIONES.md](DECISIONES.md).
- Historial técnico: [BITACORA.md](BITACORA.md).
- Voz para hablar con Ever: [VOZ.md](VOZ.md).
- Notas de trabajo y estado entre sesiones y PCs: [docs/NOTAS-ASISTENTE.md](docs/NOTAS-ASISTENTE.md).
- Lecciones técnicas: [LECCIONES.md](LECCIONES.md).
- Ideas aún no decididas: [IDEAS-POR-CONTRASTAR.md](IDEAS-POR-CONTRASTAR.md).
- Política lingüística: [contenido/POLITICA-DE-CONTENIDO.md](contenido/POLITICA-DE-CONTENIDO.md).

## Xiaomo (mascota de Renshi)

Xiaomo (小墨) es una **gota de tinta** negra (no es un animal) con collar rojo y
sello 墨.

- Identidad: conservar la gota original, el collar rojo y el sello 墨. El
  rojo del personaje no se toca ni se recolorea con los acentos de la UI. El
  acento primario sigue siendo el dorado, y cada tema conserva sus colores.
- Biblioteca única: **un solo juego de imágenes transparentes sirve a ambos
  temas**. No hay variantes light/dark ni se generan imágenes alternativas. No
  se modifica el personaje maestro.
- Ubicaciones: PNG maestros en `design/xiaomo/masters/`, referencias en
  `design/xiaomo/reference/`, documentación en `design/xiaomo/README.md` y
  CSS del halo en `design/xiaomo/xiaomo.css`. Producción en
  `public/mascot/xiaomo/256/` y `public/mascot/xiaomo/512/` (WebP), más
  `vector/` y `motion/`. Nombres de archivo: `{pose}.png` / `{pose}.webp`
  (ej. `512/thinking.webp`). El inventario de lo disponible es
  `public/mascot/xiaomo/manifest.json`: consultarlo antes de referenciar una
  pose.
- Modo oscuro: halo cálido solo con CSS `drop-shadow()` (respeta la silueta y
  la transparencia; `box-shadow` no sirve). Nada de halo en modo claro.
- Componente único (v0.8.1): `import { Xiaomo } from "@/components/mascot"` →
  `<Xiaomo expression="thinking" animation="breathe" size={96} />`. Es la **única**
  implementación (el v0.4, `src/components/xiaomo.tsx`, se migró y se borró). La
  única fuente de verdad es `public/mascot/xiaomo/manifest.json`: poses, animaciones,
  iconos y peso; `xiaomo.config.ts` solo lo lee, no lo copia. Por defecto es estático,
  decorativo (`alt` vacío) y de carga diferida; `eager` solo si hace falta ya.
  - Tamaños: bajo 48 px usa el SVG (favicon a 16 px; sin expresiones ni movimiento);
    de 48 a 128, WebP de 256; por encima, el de 512.
  - Animaciones: 8 CSS (cualquier pose) y 9 WebP por fotogramas (pose fija: `blink`
    usa `neutral`, el resto `default`; con otra pose se ve estática). No mezclar dos.
  - **Política de peso.** Los movimientos continuos van en **CSS** (`float`,
    `breathe`, `loading`, `rest`). Los WebP que originalmente pesaban más de 600 KB
    (`usage: "specific"`: `ink-reassemble`, `organic-idle` e `ink-transform`; en
    producción van comprimidos a q75, ~0,5–1 MB, y su peso original queda en
    `originalBytes`) son para usos puntuales: sin `allowHeavy` el componente no los carga y
    usa su `cssFallback` (`organic-idle` → `float`; los otros dos, la pose estática).
    Un WebP animado solo se descarga cuando se reproduce, nunca de forma anticipada.
    Un test comprueba que `bytes` y `usage` del manifest coincidan con los archivos.
  - **Pausa manual ≠ movimiento reducido.** `paused`: en CSS congela el movimiento
    donde está y se reanuda; en WebP vuelve a la pose estática. Movimiento reducido
    (preferencia del sistema o `reducedMotion="reduce"`, que sirve para simularlo):
    no hay animación y nunca se descargan WebP animados. `data-xiaomo-state` dice
    cuál es: `static`, `playing`, `paused` o `reduced`. `replayKey` reinicia.
  - Tema: con `theme="auto"` lee la clase `dark` de `html` (next-themes). El halo es
    solo para WebP; el SVG oscuro ya trae su contraste.
  - Fallo de carga: recurso estático de respaldo; si también falla, un hueco del
    mismo tamaño con texto accesible si hay `alt`.
  - **Estilos: CSS global, no CSS Modules.** `next.config.ts` pasa todo `*.css` por el
    loader de Tailwind y un `.module.css` no genera clases (el pack traía
    `Xiaomo.module.css`; el componente recibía `undefined` y no se aplicaban ni el
    halo ni los movimientos). Se usa `Xiaomo.css`, importado por el componente, con
    clases `xiaomo-root` y `xiaomo-image`. Los keyframes viven solo ahí.
  - Banco de pruebas: **Xiaomo Lab**, `/lab/xiaomo`. Pruebas automáticas:
    `PLAYWRIGHT_PORT=<puerto> npm run test:xiaomo` (servidor de desarrollo ya
    levantado; Chromium; sin base de datos ni sesión) y `npm run test:unit`.
  - **Experience (v0.9, solo en Xiaomo Lab por ahora).** Reglas de cuándo y cómo aparece
    Xiaomo por evento: `src/components/mascot/experience.ts` (lógica pura, reloj y
    persistencia inyectados). Importa el contrato `design/xiaomo/experience/xiaomo-behaviors.json`
    sin copiarlo; los textos viven en `messages/*.json` → `XiaomoExperience`. Ninguna pantalla
    real lo usa todavía; el inventario de qué existe y qué no está en
    `design/xiaomo/experience/INVENTARIO.md`. No crear eventos, logros ni flujos solo para
    justificar a Xiaomo.
  - **`maxDuration`** (ms, opcional): al cumplirse, la mascota queda estática; no cancela
    nada de la pantalla; corre solo mientras se mueve (ni con movimiento reducido ni en pausa).
    **Valoraciones:** etiquetas «No la sé · Me costó · Bien · Fácil» en `messages/*.json` →
    `Ratings` (hook `useRatingLabel`); los valores 1–4 y el SRS no cambian. Una autoevaluación
    nunca dispara `practice.correct/incorrect` (exigen `objectiveResult`). **Saludo del inicio:**
    animado solo en la primera visita registrada (localStorage por usuario, sin Supabase);
    después `neutral` quieta. Informe: `design/xiaomo/experience/CONSOLIDACION.md`.
  - **Piloto v0.9 (en pantallas reales):** (1) saludo del inicio (`StudentGreeting`); (2) `practice.complete`
    en el final de todas las prácticas, que es uno solo desde 2026-12-27 (`ResultsLayout` en
    `practice/practice-results.tsx`; Escribir no tiene pantalla final), a 96 px: decorativo, sin texto
    extra, motor compartido por pestaña (cooldown de 15 s). Banco de pruebas sin sesión:
    `/lab/xiaomo/pilot?p=tarjeta|ficha|parejas|oir|tonos`. No hay más comportamientos en pantallas.
  - **Piloto, segunda tanda:** `word.culture` dentro de la nota cultural de `CardBack` (prop
    `mascot`, solo pantallas del alumno; nunca en la presentación): `discovering` 64 px, `appear`,
    una vez por tarjeta. **Al corregir no aparece** (Ever, 2026-12-28; se quitó de `FeedbackPanel` en `128feb0`).
    Estados vacíos: un solo `EmptyState` (`src/components/empty-state.tsx`; `role` alumno → `neutral`,
    docente → `explaining`, quietos, sin mensaje propio) y `Empty mascot` en el panel docente. Banco
    de pruebas: `?p=cultura|vacio-alumno|vacio-docente` y los `FeedbackPanel` de `parejas|oir|tonos|pinyin|ordenar|ordenar-largas|completar|elegir|sonidos|gramatica` (`gramatica`: 5 consignas con semilla fija; los de ejemplo, con
    datos fijos de `src/lib/xiaomo-bench-sample.ts`, sin base de datos).
  - Otros motores: `npx playwright install firefox webkit` (una vez), luego
    `npm run test:xiaomo:webkit` / `:firefox`. WebKit pasa las 38. En esta máquina
    (macOS Darwin 27, Firefox 157 de Playwright) Firefox no arranca: «Could not find
    profile folder», también sin sandbox y con perfil propio; no es un fallo de las pruebas.
  - Originales de los tres WebP pesados: `design/xiaomo/motion-originals/` (no se
    editan); `public/` lleva la versión q75. Reproducir: `node scripts/xiaomo-webp-eval.mjs
    --publish` (parte siempre del original; aborta si cambia resolución, fotogramas,
    duraciones, bucle, alfa o PSNR mín. < 40 dB). Sin `--publish` solo evalúa variantes.
    Detalle en `design/xiaomo/OPTIMIZACION.md`.
- No alterar pantallas existentes ni el logo/favicon principal sin autorización
  de Ever.
- Implementación: WebP optimizado; respetar proporción y transparencia (sin
  estirar, recortar ni más filtros que el halo anterior); un único componente
  `Xiaomo` centralizado y reutilizable (el oficial); respetar `prefers-reduced-motion`;
  **nada de mascotas provisionales ni emojis en su lugar**.
- UX: onboarding, estados vacíos, feedback de aprendizaje, ayuda contextual y
  logros. Sin uso decorativo gratuito. Nunca compite con los caracteres chinos
  ni con el contenido educativo.

## Antes de editar

1. Ejecuta `git status` y `git log`. No pises cambios que no reconoces.
2. Busca tu tarea en [TRABAJO-EN-CURSO.md](TRABAJO-EN-CURSO.md). Si hay varias
   sesiones o agentes, cada uno usa su worktree y puerto. `npm run worktrees`
   deriva la carpeta `<agente>-chinese-lesson-<rama>`; no la inventes a mano.
3. Verifica cualquier documento previo contra el código actual.
4. Para Next.js, lee la guía relevante de `node_modules/next/dist/docs/` antes
   de escribir código; esta versión tiene cambios incompatibles.
5. **Antes de implementar una funcionalidad, lee
   [REGLAS-DESARROLLO.md](REGLAS-DESARROLLO.md):** reutiliza lo que ya existe
   (componentes del proyecto, shadcn/ui, dependencias instaladas) antes de
   construir desde cero, y explica a Ever cualquier dependencia nueva
   importante antes de añadirla.

Lo grande o riesgoso —auth, modelo de datos o cambios globales— va en una rama
o worktree aparte. Lo pequeño (un texto, un color) puede ir directo: commit en
`master` local, sin push. Si toca lógica, datos o varias pantallas, va en rama.
Antes de cambiar de PC o cerrar una tarea, commitea y actualiza solo tu fila de
trabajo, y sube tu rama a GitHub.

### Cerrar una rama: «LISTA PARA INTEGRAR» (Ever, 2026-12-27)

Cada sesión trabaja en su rama y worktree, y **sube su propia rama a GitHub**
(Ever, 2026-12-28). Unir a `master`, subir `master` y desplegar es solo de la
sesión integradora, que lo hace sola con lo marcado y probado (ver «Proactividad»). Si Ever le dice «GO, integra» a otra sesión,
esa sesión no integra: le pasa el GO a la integradora. Única excepción:
`construir` con `integrar: master`, que Ever autoriza de forma explícita. Al
terminar, con las pruebas hechas:

1. En tu rama, pon al día `BITACORA.md` y marca tu fila de
   [TRABAJO-EN-CURSO.md](TRABAJO-EN-CURSO.md) con «LISTA PARA INTEGRAR»: fecha, si
   lleva migración o variables nuevas, qué comprobar después de unir y qué quedó
   sin probar. Commit con rutas explícitas.
2. Revisa que no lleve secretos y súbela: `git push -u origin <rama>`. Sin GO
   aparte. Nunca `master`: subirlo despliega.
3. No toques más la rama. Si pasa las pruebas, márcala tú, sin esperar a Ever.
   Si no está terminada o no pasa las pruebas, no la marques: escribe qué falta.
   Subirla sí puedes.
4. Avisa a la integradora (o a Ever, si no puedes escribirle) con la rama, el
   commit, los choques y qué comprobar: la marca no se ve desde `master`.
   Avisar es parte de cerrar, siempre: no esperes a que Ever lo pida.
5. Cada push corre `.github/workflows/pruebas.yml` en GitHub (tipos, eslint,
   unitarias, contenido y compilación, unos 3 min). Antes de unir, la integradora
   mira que el último check de la rama esté en verde: `gh run list --branch <rama> -L 1`.
   En rojo no se une.

### Proactividad: no esperar a que Ever pregunte (Ever, 2026-12-28)

Ever no quiere tener que preguntar «¿qué hay pendiente?» ni dar cada paso. Vale para
toda sesión y todo agente (copia de la regla de su `CLAUDE.md` global):

- **Al cerrar una tarea, pasa sola a la siguiente** que puedas hacer. No termines con
  «¿pasamos a otra?»: termina diciendo qué hiciste y qué sigues haciendo.
- **Si algo necesita una decisión de Ever, no te quedes esperando.** Déjalo aparte, sigue
  con lo que no la necesita y, al final, lista juntas las decisiones pendientes con tu
  recomendación para cada una.
- **Sin preguntar:** programar lo ya aprobado en su rama y worktree, probar, capturas,
  bitácora, commit, subir la rama propia, marcarla «LISTA PARA INTEGRAR» si pasa las
  pruebas y avisar a la integradora.
- **Sigue pidiendo GO:** borrar cosas o datos, escrituras en producción que gastan dinero
  (audios de Azure, APIs pagas), juegos o ejercicios nuevos (propuesta y prototipo
  primero) y cambios que Ever no ha visto en temas que él decide (diseño de marca, textos
  públicos). Un mensaje ambiguo o cortado por el dictado sigue sin ser un GO.
- **Integradora:** une, prueba y sube a producción sola lo que esté marcado como listo y
  pase las pruebas. Si una rama trae migración, la deja para que Ever la vea a la mañana
  y sigue con las demás. Si algo falla, no sube y deja escrito qué falló.

## Equipo de agentes y modelos

Regla de Ever (2026-12-26): el trabajo de código lo hace un equipo de agentes con el modelo justo para cada
parte, y lo más automatizado posible. Los roles están en `.claude/agents/`; el flujo, en
`.claude/workflows/construir.js`. Con «corre construir <tarea>» se programa, se revisa (código, seguridad y
privacidad en paralelo), se corrige, se prueba y queda el commit en la rama.

| Modelo | Cuándo (Ever lo autoriza de forma permanente) |
|---|---|
| **Fable** | Lo más fuerte: diseño difícil, migraciones, permisos y RLS, sesión, seguridad de cambios sensibles, bugs que nadie entiende. Rol `arquitecto`; `seguridad` cuando el cambio toca sesión, base o `src/actions/`. |
| **Opus** | Programar, revisar y diseñar pantallas: `programador`, `revisor`, `renshi-design-director`, `seguridad` en lo normal. Es el modelo por defecto de la sesión. |
| **Sonnet** | Lo mecánico con criterio: `privacidad` (lista fija), `pruebas` (comandos y capturas), `integrador` (bitácora y commit). |
| **Haiku** | Búsquedas baratas: `buscador`. |

- Siguen valiendo las reglas de siempre: nada nuevo sin propuesta y GO. Correr `construir` con una tarea es el GO
  para el commit en la rama. Integrar a `master` y subirlo, solo con `integrar: master`; si no,
  la rama se sube y se cierra como «LISTA PARA INTEGRAR» (ver «Antes de editar»).
  Producción: la integradora sube sola lo listo y probado sin migración; lo demás, con GO (ver «Proactividad»).
- Para un cambio chico (un texto, un color) no hace falta el equipo: lo hace la sesión directo.
- El flujo se detiene sin integrar si las pruebas fallan, si queda un hallazgo bloqueante tras dos rondas o si
  un revisor no respondió, y lo dice.

## Seguridad, datos y despliegue

- Nunca subas secretos ni `.env*`, `input-externo/`, `backups/` o
  `tests/.auth*`. Usa placeholders en `.env.example`.
- Ever escribe claves y contraseñas; un agente nunca las pide ni las pega en
  el chat.
- Pide confirmación antes de una operación destructiva. El push y despliegue a
  `master` es de la integradora: lo hace sola con lo marcado y probado que no
  trae migración (ver «Proactividad»); con migración, espera a Ever.
- Toda migración se prueba primero en `hanzi-dev`, con respaldo previo mediante
  `npm run db:backup`. Vercel no lleva la clave secreta de Supabase.
- El respaldo (`db:backup`, `db:dev:backup`) toma todas las tablas que crean las
  migraciones y las cuentas de Auth sin contraseñas; no toma Storage. Se
  restaura con `scripts/restaurar-db.mjs` (upsert por llave primaria; no borra
  filas nuevas; para producción exige `--produccion`). Probado en `hanzi-dev`.
- **Si un commit trae una migración, se aplica en producción antes de subirlo a
  `master`** (respaldo → `db push` → push), porque `master` se despliega solo:
  si el código llega primero, pide columnas o funciones que aún no existen. El
  2026-10-17 el editor de lecciones falló ~2 h por eso. Antes de subir:
  `node --env-file=.env.local scripts/db.mjs migration list` sin pendientes.
- Vercel y Supabase están en São Paulo (`gru1` / `sa-east-1`). Los despliegues
  se gestionan solo por CLI; `master` despliega a producción.

## Comandos y pruebas

- Los comandos viven en `package.json`.
- Sesiones: `npm run test:sesion admin` / `laoshi`; Ever escribe la clave. Los
  recorridos marcan y eliminan sus datos de prueba.
- Base dev: `npm run dev:base-dev` (puerto 3001), `test:sesion:dev`,
  `test:recorridos:dev`, `db:dev:copiar`. En PowerShell usa los scripts `:dev`:
  `npm run x -- y --dev` pierde `--dev`.
- Playwright usa `PLAYWRIGHT_PORT` (3000 por defecto); cada agente toma un
  puerto distinto.
- Xiaomo Lab: `PLAYWRIGHT_PORT=3030 npm run test:xiaomo` (proyecto `xiaomo`, un
  solo escritorio; las capturas salen como adjuntos del informe).

## Convenciones

- Código e identificadores en inglés; commits en español, pequeños y atómicos.
  El mensaje explica qué cambió, por qué y la decisión detrás.
- Commitea con rutas explícitas (`git commit <archivos> -m …`); no hagas un
  `git add` general separado del commit.
- Si cambia una decisión de arquitectura, actualiza [DECISIONES.md](DECISIONES.md)
  y la bitácora. Si termina algo relevante, actualiza
  [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).
- **Interfaz: el Design System es un sistema vivo** (Ever, 2026-12-28). Antes de opinar sobre una pantalla, crearla o cambiarla lee
  [design-system/README.md](design-system/README.md) y [decisions.md](design-system/decisions.md), reutiliza lo que hay, di el nivel de
  expresividad (Concentración, Acompañamiento o Inmersión; obligatorio, D22) y
  anota mejoras. Ninguna decisión visual nueva entra sin la aprobación de Ever; al aprobarse, documentación y catálogos se
  actualizan en el mismo cambio. En Claude Code: skill `renshi-ui` y agente `renshi-design-director`, que propone y no toca
  `src/`; con el GO de Ever implementa `programador`.
- Diseño visual: la skill `frontend-design` (Anthropic, en `.claude/skills/`)
  se usa para piezas **sin dirección fijada** (portadas, juegos, carátulas).
  Donde ya hay dirección mandan los tokens de `src/app/globals.css` y
  [design/practicar/DIRECCION-VISUAL.md](design/practicar/DIRECCION-VISUAL.md):
  el fondo crema, la serif y el rojo sello de Renshi son decisión, no «sello de
  IA» como dice la skill. Diseña desde capturas de Ever y revisa con
  `design:design-critique`.
- Cuando Ever diga **«para bitácora»**, lee y sigue
  [PARA-BITACORA.md](PARA-BITACORA.md). No publiques ni despliegues.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

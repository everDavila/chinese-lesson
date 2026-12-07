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
- Cómo llegó el proyecto aquí: [EVOLUCION.md](EVOLUCION.md).
- Trabajo y ramas activas: [TRABAJO-EN-CURSO.md](TRABAJO-EN-CURSO.md).
- Historial de decisiones: [DECISIONES.md](DECISIONES.md).
- Historial técnico: [BITACORA.md](BITACORA.md).
- Voz para hablar con Ever: [VOZ.md](VOZ.md).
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
- Componente oficial (v0.8): `import { Xiaomo } from "@/components/mascot"` →
  `<Xiaomo expression="thinking" animation="breathe" size={96} />`. Poses y
  animaciones tipadas desde `xiaomo.config.ts` (generado del manifest; un test
  vigila que no se desincronicen). Por defecto es estático, decorativo
  (`alt` vacío) y de carga diferida; `eager` solo si se necesita ya.
  - Tamaños: por debajo de 48 px usa el SVG (favicon a 16 px; no muestra
    expresiones ni movimiento); de 48 a 128, WebP de 256; por encima, el de 512.
  - Animaciones: 8 CSS (cualquier pose) y 9 WebP por fotogramas (pose fija:
    `blink` usa `neutral`, el resto `default`; con otra pose se ve estática).
    No mezclar dos. Los WebP animados solo se descargan al reproducirse.
  - Tema: con `theme="auto"` lee la clase `dark` de `html` (next-themes). El
    halo es solo para WebP; el SVG oscuro ya trae su contraste.
  - Movimiento reducido: arranca estático y se queda estático. `paused` lo
    detiene (el WebP vuelve a la pose estática, no congela un fotograma);
    `replayKey` lo reinicia.
  - Fallo de carga: recurso estático de respaldo; si también falla, un hueco
    del mismo tamaño con texto accesible si hay `alt`.
  - **Estilos: CSS global**, no CSS Modules. `next.config.ts` pasa todo `*.css`
    por el loader de Tailwind y un `.module.css` no genera clases (el pack
    traía `Xiaomo.module.css`; se convirtió a `Xiaomo.css` con clases
    `xiaomo-root` y `xiaomo-image`).
  - Banco de pruebas: **Xiaomo Lab**, `/lab/xiaomo`.
- Componente anterior `src/components/xiaomo.tsx` (v0.4, props `pose`/`motion`):
  sigue en el inicio del alumno y en los estados vacíos del perfil. Migrarlo al
  oficial y borrar el anterior (y `motion/xiaomo.css` de `globals.css`) queda
  **pendiente de autorización de Ever**; no se tocaron esas pantallas. Mientras
  coexistan, las claves de `@keyframes xiaomo-*` están duplicadas con
  definiciones idénticas.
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
o worktree aparte. Lo pequeño puede ir directo. Antes de cambiar de PC o cerrar
una tarea, commitea, sube la rama y actualiza solo tu fila de trabajo.

## Seguridad, datos y despliegue

- Nunca subas secretos ni `.env*`, `input-externo/`, `backups/` o
  `tests/.auth*`. Usa placeholders en `.env.example`.
- Ever escribe claves y contraseñas; un agente nunca las pide ni las pega en
  el chat.
- Pide confirmación antes de una operación destructiva y antes de push o
  despliegue a `master`, salvo petición explícita de Ever.
- Toda migración se prueba primero en `hanzi-dev`, con respaldo previo mediante
  `npm run db:backup`. Vercel no lleva la clave secreta de Supabase.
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

## Convenciones

- Código e identificadores en inglés; commits en español, pequeños y atómicos.
  El mensaje explica qué cambió, por qué y la decisión detrás.
- Commitea con rutas explícitas (`git commit <archivos> -m …`); no hagas un
  `git add` general separado del commit.
- Si cambia una decisión de arquitectura, actualiza [DECISIONES.md](DECISIONES.md)
  y la bitácora. Si termina algo relevante, actualiza
  [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).
- Cuando Ever diga **«para bitácora»**, lee y sigue
  [PARA-BITACORA.md](PARA-BITACORA.md). No publiques ni despliegues.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

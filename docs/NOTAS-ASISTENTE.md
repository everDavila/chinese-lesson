# Notas de trabajo para asistentes (Claude y otros)

Copia en el repo de las notas que el asistente guardaba en su memoria local, para que viajen entre PCs. Se quitó todo dato personal (apellido, correo, rutas de usuario, claves, URLs privadas). La fuente de verdad del proyecto sigue siendo `AGENTS.md`, `BITACORA.md` y `TRABAJO-EN-CURSO.md`: ante cualquier duda, verifica aquí contra el código y `git log`.

## Cómo trabaja Ever

- **Idioma y trato:** todo en español (respuestas, notas entre herramientas, descripciones de comandos). Tuteo estándar, nunca voseo. Solo los identificadores de código van en inglés. Ver `VOZ.md`.
- **Dicta por voz:** los mensajes llegan cortados o con palabras mal transcritas («subagent» = Supabase, «HCK» = HSK). Ante la duda, pregunta.
- **Estado real:** dile siempre qué es commit local y qué está subido, qué es build local y qué está desplegado.
- **Deliberar hasta el GO:** antes de editar, cargar datos, commitear o renombrar, expón «esto entendí / esto haré / esto tocaría» y espera un GO explícito. Un mensaje ambiguo, cortado u opinión («creo que…») no es GO; un «dale» vale solo para lo que acabas de proponer. Leer e investigar no necesita permiso.
- **«Construye todo, voy a descansar»** sí es un GO amplio: rama, commits chicos, integrar a `master`, y **sin push ni despliegue** si hay migraciones o funciones sin probar. Verifica qué de la lista ya existe y deja todo en `BITACORA.md`.
- **«Descarta X» no es «borra X»:** puede ser «sácalo del foco de este chat». Confirma antes de destruir y comprueba que el respaldo exista (en Git Bash no uses `tar` con rutas `C:/`).
- **Limpiar contexto:** al cerrar una tarea commiteada y documentada, recomienda `/clear`; si sigue lo mismo, `/compact`. Una línea al final, sin insistir.
- **Despliegues:** por CLI de Vercel, sin pasos manuales en el panel. URL pública `<proyecto>.vercel.app` o, si está tomada, `davila-<proyecto>.vercel.app`; nunca las URLs aleatorias.
- **Varias sesiones a la vez:** cada agente en su propio worktree (`npm run worktrees`, `TRABAJO-EN-CURSO.md`). No cambies de rama ni reinstales `node_modules` en una carpeta que otra sesión usa.

## Reglas de juegos

- **Todo piloto va en `/lab/<nombre>`** con la franja visible «Laboratorio · Piloto en prueba» (el layout de `lab` la pone sola). Ever graba pantalla y quien vea el video debe saber que no es la versión final.
- **Juego nuevo = validar antes de programar** (`REGLAS-DESARROLLO.md` → «Juegos nuevos»): 1) propuesta corta en el chat con nombre, cómo se juega, qué enseña, de dónde salen los datos, y la historia y el propósito *de ese juego*; 2) prototipo de las vistas como artefacto HTML a 360 px con datos reales y tokens de Renshi (no código en el repo); 3) `BRIEF-<NOMBRE>.md` en la raíz (modelo: `BRIEF-ENSAMBLA-HANZI.md`); 4) feedback de Ever; 5) solo con GO explícito: rama propia y piloto en `/lab`. Skill: `.claude/skills/diseno-juegos-renshi`.
- **Los juegos deben enganchar.** Ever los ve planos, «como un ejercicio». Cada propuesta debe decir cómo engancha: verbo central físico, sonido y tacto en cada acción, una apuesta clara, progreso que se queda y un gancho al terminar. Decide y di qué es ejercicio a propósito (Practicar) y qué debe ser juego.
- **Vocabulario validado con Ever:** sección **Juegos**, **insignias** (aspecto de sello rojo), **Mi colección**, **conseguir** una insignia. «El taller», «sellos» y «estampar» no se entendieron. Explica toda palabra nueva en una línea.

## Estado de los proyectos (al 2026-12-10; verifica antes de afirmar)

- **La radio de Xiaomo** (rediseño de Cazador de tonos): en producción. `/juegos`, `/juegos/coleccion` y el camino de 9 niveles en `/juegos/radio` (`src/lib/radio-levels.ts`, tabla `game_level_results`). Cazador se queda en `/lab/cazador-tonos`. Pendiente: probar con dedo y audio reales en el celular, calibrar umbrales (0,17 / 0,30) y dificultad, pantalla al ganar el sello, camino para Ensambla y Cazador, insignia dorada, episodios nuevos. Brief: `BRIEF-LA-RADIO.md`.
- **Ensambla el hanzi, rediseño «El mercado»:** rama `ensambla-mercado`. Maqueta, brief y carpeta `design/juegos/ensambla-hanzi/` hechos; **sin GO para programar**. Pendientes y decisiones abiertas en `TRABAJO-EN-CURSO.md` (fila de esa rama) y `BRIEF-ENSAMBLA-HANZI.md`. La rama `ensambla-hanzi` es un borrador viejo (v1).
- **Audios con Azure Speech:** una sola voz por ahora (`zh-CN-XiaoxiaoNeural`), con el diseño listo para una segunda (candidata `zh-CN-YunxiNeural`) y selector del alumno. Se pregeneran una vez y se guardan en Supabase Storage con la voz en la ruta o columna. Reproductor: grabación docente > Azure > voz del navegador. La clave vive en `.env.local` (no está en el repo; recréala a mano). Prueba: `scripts/prueba-voces-azure.mjs`.
- **Auditoría de ejemplos HSK 1-3:** plan en `contenido/PLAN-CORRECCION-EJEMPLOS.md` (§10 = estado real), reglas para HSK 4-9 en `contenido/POLITICA-DE-CONTENIDO.md`, script de solo lectura `scripts/auditar-ejemplos.mjs`. Cada frase nueva exige pinyin, es, en, sync (`node --env-file=.env.dev.local|.env.local scripts/sync-curated-hsk-examples.mjs <json> --borrar-sobrantes --apply`) y audio con `generar-audios-azure.mjs --aplicar --texto "a|b" [--dev]` (**nunca sin `--texto`**: genera todo el catálogo). Muestra las frases antes de editar.
- **Colección «Básico 1»** (clase de la profesora): `contenido/colecciones/basico-1.json` (lecciones 1–4, 58 palabras). Cuando Ever diga que HSK 3 ya está poblado y pida armarla, crear la colección enlazando cada palabra al sentido curado y avisar de las que falten (记者/语言 son HSK 4; hay 10 fuera de las listas HSK y nombres propios que no van como tarjetas). Mientras tanto no generes contenido desde el libro.
- **Supabase `hanzi-dev` se pausa por inactividad** pese al keep-alive diario (`.github/workflows/keep-alive.yml`), que solo llama a una función `stable` de lectura. Hipótesis sin verificar: hace falta una escritura. Propuesta pendiente: tabla `keep_alive` + función `keep_alive_ping()`; dev primero, luego prod. No asumas que está hecho.

## Herramientas

- **Archify en Windows** falla con `output/target-changed`: en Node 22 de Windows `lstatSync`/`statSync` con `bigint` devuelven `dev = 0n`. Se evita precargando un shim con `NODE_OPTIONS="--require <ruta>/archify-win-fix.cjs"`. El shim vive en la carpeta `.claude` del usuario de cada PC, no en el repo; si falta, recréalo o prueba sin él tras actualizar Node o la skill.

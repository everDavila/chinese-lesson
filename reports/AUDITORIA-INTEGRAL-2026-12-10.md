# Auditoría integral de Renshi — 2026-12-10

> Revisión de integridad del producto antes de soltarlo a alumnos reales: uso real,
> rendimiento, recorrido del alumno, código, base de datos, contenido, documentación y
> ramas. Seis frentes en paralelo, todos en solo lectura. Las cifras de rendimiento
> salen de un **build de producción del código actual** (rama `perfil-rediseno`,
> commit `4a550ae`) servido en local contra `hanzi-dev`, Chromium a 360×640, más GET
> anónimos a `renshi.davila.uno`. Capturas: `bitacora-capturas/2026-12-10/auditoria/`
> (77 archivos, fuera de git). Un anexo corto de mercado al final.
>
> Lo que no se verificó está en §12. Nada de lo que sigue se ha corregido: es diagnóstico.

---

## 0. Veredicto en diez líneas

1. **La app no la ha usado nadie más que tú.** Producción tiene 1 admin, 1 docente, 1 alumno (tú), 63 eventos de práctica, 42 sesiones, 10 votos, 0 escrituras en clase. No hay analítica ni telemetría. No existe un «análisis de uso» que hacer: existe un producto sin usuarios todavía.
2. **Nadie puede entrar sin que tú lo crees a mano.** Login por correo y contraseña; «Pedir acceso» es un `mailto`. El enlace mágico decidido el 2026-11-09 no existe. La portada dice «Tus alumnos pueden crear una cuenta»: falso.
3. **Compila limpio, 217 pruebas unitarias pasan, 0 errores de consola, 0 enlaces rotos** en 157 enlaces del área del alumno, esquema de base idéntico en prod, dev y master. La base técnica es sana.
4. **Pero hay cinco cosas que romperían la primera semana con alumnos reales**: la barra inferior queda bajo el indicador de iOS (`viewportFit` ausente), los 9 capítulos de Aprende muestran al alumno «BORRADOR para revisar… no tenemos licencia todavía», la ficha de Estudiar/Escribir se corta a la derecha en 360 px, el rastreador HSK 7–9 pesa 6,6 MB y tarda 35 s en 4G lento, y la única prueba automática de permisos (`test:db`) está rota desde el 8 de diciembre.
5. **El contenido HSK 1 está casi listo; HSK 2–3 no.** Una de cada 4–5 frases de HSK 2–3 tiene un defecto que un nativo o un latinoamericano nota al instante (traducción rota, palabra que no se enseña, pinyin que contradice lo que la app enseña sobre 一 y 不). 26 palabras de un carácter siguen sin ningún uso libre.
6. **Las cifras del alumno se vuelven falsas con el uso**: estadísticas sobre los últimos 1000 eventos (PostgREST corta ahí, el código pide 2000), racha sobre las últimas 1000 sesiones, y Perfil lee **todo** el historial en cada visita.
7. **Operación frágil**: el respaldo omite 13 tablas (todo lo del alumno, audios, juegos), no hay restore, y el keep-alive no evitó que `hanzi-dev` se pausara 9 días (28-nov → 6-dic). Si le pasa a producción, la app cae.
8. **Privacidad sin resolver antes de alumnos reales**: no hay borrar cuenta, no hay página de privacidad, y los votos «anónimos» se pueden cruzar con la cuenta del alumno (`voter_hash` compartido).
9. **La documentación no describe el producto actual**: tres identidades de producto conviven; `ESTADO-ACTUAL.md` ignora todo diciembre; 10 de 15 filas de `TRABAJO-EN-CURSO.md` están muertas; 13 ramas sin integrar, la mayoría zombis.
10. **Soltarlo es posible en ~2 semanas de trabajo enfocado** si se hace lo de §2 y §3 y se posterga todo lo nuevo. El plan está en §10.

---

## 1. Uso real: lo que dicen las bases

Conteos en producción | `hanzi-dev` (2026-12-10):

| Dato | Producción | hanzi-dev |
|---|---|---|
| Perfiles | admin 1 · teacher 1 · **student 1** | admin 1 · teacher 15 · student 2 |
| `student_events` / `student_sessions` | 63 / 42 | 75 / 44 |
| Votos / escrituras en clase | 10 / **0** | 1 / 41 |
| `class_sessions` (activas hace >4 h, nunca cerradas) | 45 (**21**) | 19 (16) |
| Palabras / sentidos / frases | 11 023 / 11 132 / 3 398 | iguales |
| Frases `is_master` / `reviewed` | **0 / 0** | 0 / 0 |
| `characters` | **719** | **3 099** |
| Audios Azure (Storage) | 3 356 (38,9 MB) | 608 (7,2 MB) |
| Frases HSK 1–3 sin audio | **428** de 3 022 | 2 662 |
| Audios huérfanos (texto ya no existe) | 167 (~2 MB) | — |
| Colecciones sin dueño | 47 | 47 |
| Ítems de plantilla sin ninguna frase | 542 de 3 591 | — |

Lecturas:

- **No hay ninguna medición de uso** en el código: ni analítica, ni eventos de navegación, ni errores capturados (grep de analytics/sentry/plausible/posthog: 0 resultados en `src/`). Lo único que se guarda es la práctica del alumno (`student_events`). Antes de soltarlo hace falta, como mínimo, saber cuántas personas abren la app y en qué pantalla se van.
- **Las frases maestras no existen** (0 marcadas) y **nada está `reviewed`**: toda la maquinaria editorial (estrella, publicar, revisiones) está sin estrenar. Y `setWordPublishedAction` marca en bloque todas las frases de la palabra como revisadas por quien pulsa, sin mirar origen: `reviewed` significa «Ever pulsó publicar», no «lo revisó alguien competente».
- **Dev no representa prod**: 4× más caracteres y 5× menos audios. Lo que se prueba en dev (descomposición, audio) no es lo que verá el alumno.
- **«Quehaceres del hogar» no está en ninguna base**, aunque `ESTADO-ACTUAL.md` y `TRABAJO-EN-CURSO.md` dicen «cargada en dev». Causa probable: `copiar-contenido.mjs` borra en dev lo que no está en prod. Vive solo en dos JSON del repo.
- Las 428 frases HSK 1–3 sin audio en prod son, casi seguro, las 428 nuevas del §6 del 2026-12-10 cuyo audio aún no se generó (el commit dice «con audio»; los números no cuadran). Verificar con `generar-audios-azure.mjs` en modo simular.

---

## 2. Bloqueantes antes de soltarlo (ordenados, con esfuerzo)

«Soltarlo» = beta cerrada con 5–10 alumnos de la profesora en sus celulares. Esto es lo que rompe esa semana si no se arregla.

| # | Qué | Evidencia | Arreglo | Esfuerzo |
|---|---|---|---|---|
| 1 | **Integrar `perfil-rediseno` a `master`** y desplegar. Producción corre con 582 frases cuya fuente (JSON, scripts, plan) solo está en esta rama. | `git log master..HEAD` = 10 commits; `HEAD..master` = 18 | `git merge master` aquí, resolver, PR, merge. Correr `db:migrate` para `20261209000000` ya aplicada. | 30–60 min |
| 2 | **`viewportFit: "cover"` ausente** → en iPhone y PWA instalada los `safe-area-inset` valen 0; la barra inferior queda bajo el indicador de inicio. | `src/app/[locale]/layout.tsx:48-53`; `appleWebApp.capable: true` agrava | Añadir `viewportFit: "cover"` al `viewport`. Tratar el inset superior del header `sticky` (`student-shell-client.tsx:60`). | 5 min + 15 min |
| 3 | **Notas de autor visibles al alumno** en los 9 capítulos de Aprende: «BORRADOR para revisar… `pictogramas-hsk1-3.json`» y «## Pendiente de verificar antes de publicar: no tenemos licencia todavía». | `contenido/etimologia/*.md` línea 3 y sección final; `src/lib/aprende.ts:41-48` solo quita el `#` | Filtrar el blockquote inicial y todo desde ese encabezado en `getChapter`, o moverlos a `.notas.md`. | 20 min |
| 4 | **Scroll horizontal (374 px) en Estudiar/Escribir** a 360 px; tarjetas cortadas por la derecha. | `student-card.tsx:282` botón `w-full p-4` dentro de `ul.grid`; captura `12-escribir-build-claro.png` | `min-w-0`/`overflow-hidden` en el `li` o contenedor. | 10 min |
| 5 | **Rastreador HSK 7–9: 6,6 MB, 111 peticiones, 82 tramos de fuente, 35 s de `load` en 4G lento, página de 83 785 px.** | `progreso/page.tsx:130-150`; `getLevelWords` pagina 5 600 filas sin memo | En niveles >1000 palabras abrir en `vista=puntos` por defecto y paginar la vista de palabras en bloques de ~500; memoizar el catálogo del nivel. | 1–2 h |
| 6 | **`npm run test:db` roto** desde la migración de audios: `relation "storage.buckets" does not exist` en PGlite y el script sale antes de probar nada. La única prueba de RLS no corre. | `20261208020000_audios_voz.sql`; `tests/db/permisos.mjs` | Envolver el `insert into storage.buckets` en `do $$ if to_regclass('storage.buckets') is not null …` o crear un stub en la prueba. | 30 min |
| 7 | **Sin forma de entrar.** Cuentas solo con `db:crear-usuario`; sin registro, sin enlace mágico. | `login-form.tsx` (email+password); `login/page.tsx:34` `mailto` | Decisión tuya: (a) para la beta, crear tú las 10 cuentas y mandar contraseña: 0 código; (b) enlace mágico de Supabase (`signInWithOtp`) + pantalla «revisa tu correo»: 2–4 h. Corregir el texto de la portada (`Landing.studySub`). | 0 o 2–4 h |
| 8 | **Respaldo incompleto y sin restore.** `backup-db.mjs` exporta 17 tablas y omite 13: las 7 `student_*`, `session_participants`, `evaluation_writes`, `audios_voz`, `game_level_results`, `session_sentences`, `teacher_pins`. No respalda Auth ni Storage. | `scripts/backup-db.mjs:8-26` | Lista de tablas completa (o derivada de `information_schema`) + `pg_dump` del pooler con `SUPABASE_DB_URL` + un restore probado en dev. | 2 h |
| 9 | **Keep-alive insuficiente.** `hanzi-dev` estuvo pausada del 28-nov al 6-dic con el ping diario fallando (`Could not resolve host`). Un RPC `stable` como anon no garantiza contar como actividad. | `.github/workflows/keep-alive.yml`; `gh run list` | Ping con escritura (tabla `keepalive` + función SD con `upsert`) y alerta; o Supabase Pro para prod (25 USD/mes, sin pausa). | 1 h |
| 10 | **Privacidad mínima**: sin borrar cuenta, sin página de privacidad, retención indefinida de apodos y escrituras de clase. | grep `deleteUser|deleted_at`: 0; `LECCIONES.md:51` lo advierte desde octubre | Página `/privacidad` (texto) + botón «Borrar mi cuenta» que llame a una función SD que borre en `auth.users` (las cascadas ya existen). | 2–3 h |
| 11 | **Contenido HSK 2–3** (ver §6): 26 palabras sin uso libre, traducciones rotas visibles, pinyin de 一/不 inconsistente. | §6 | Pasada de corrección dirigida (lista en §6) + ampliar el control C del script a compuestos HSK 1–9. | 1 día |

Total sin el contenido ni el enlace mágico: **~1 día de trabajo**. Con contenido y enlace mágico: ~3 días.

---

## 3. Rendimiento: medido, no supuesto

### 3.1 Pantallas del alumno (build de producción local, red sin acelerar; «Slow 4G» = 400 ms RTT / 1,6 Mbps)

| Página | TTFB | load | LCP | CLS | Pet. | KB | Fuentes KB | Slow 4G load |
|---|---|---|---|---|---|---|---|---|
| Inicio `/es` | **662** | 2029 | 2000 | **0,163** | 51 | 1277 | 679 | 7,1 s |
| Aprende | 339 | 1208 | 748 | 0 | 45 | 1337 | 813 | 6,8 s |
| Colecciones | 354 | 1221 | 448 | 0,163 | 50 | 1362 | 852 | 7,5 s |
| Practicar | 136 | 1229 | 1260 | 0,094 | 47 | 1570 | 932 | 9,0 s |
| Perfil | 131 | 873 | 860 | 0,063 | 43 | 1258 | 754 | 6,9 s |
| Progreso | 213 | 862 | 288 | 0 | 59 | 1867 | 1326 | 10,2 s |
| **Progreso nivel 7–9** | 152 | **2328** | 244 | 0,163 | **111** | **6590** | **5434** | **34,8 s** |
| Capítulo (Pictogramas) | 167 | 1183 | 1096 | 0,163 | 54 | 1928 | 1421 | 10,9 s |
| Tarjeta (repaso) | 209 | 1282 | 1212 | 0 | 48 | 1375 | 737 | 6,9 s |
| Escribir | 298 | 1216 | 1112 | 0 | 43 | 1451 | 828 | 8,5 s |

Portada pública en producción (CDN real, visita fría): **LCP 4,6 s, CLS 0,165**, 1,6 MB, 987 KB de fuentes. Sin errores de consola ni 4xx en ninguna página, local o producción.

**Diagnóstico en una frase:** el problema de peso no es JS (190–290 KB) ni Xiaomo (≤53 KB por pantalla) sino **las fuentes CJK**: el 50–80 % de cada página. Google parte cada peso de Noto en 101 tramos `unicode-range`; el CSS lleva 629 `@font-face`; cada hanzi distinto en pantalla trae otro tramo de ~70 KB. Todo el chino va en Noto **Serif** (`--font-hanzi`), incluido el pequeño de interfaz, y eso dispara tramos.

### 3.2 Mejoras rápidas de rendimiento (impacto ÷ esfuerzo)

| # | Qué | Dónde | Hacer | Esfuerzo | Ganancia |
|---|---|---|---|---|---|
| 1 | Rastreador 7–9 (ver §2.5) | `progreso/page.tsx:130-150` | Vista puntos por defecto + paginar | 1–2 h | 6,6 MB → <1 MB |
| 2 | **CLS 0,163 en 5 pantallas**: el pie `HskNote` se pinta arriba mientras el `Suspense` de página tiene fallback vacío y luego baja 1100 px | `page.tsx:20`, `progreso:18`, `colecciones`, `aprende/[slug]`, `palabra` | Fallback con alto reservado (`min-h-dvh` o `PracticeSkeleton`) | 20 min | CLS → ~0 |
| 3 | **Pesos CJK que nadie usa**: Noto Sans SC 500/700 y Noto Serif SC 600/700 declarados y nunca descargados | `layout.tsx:28-38` | Quitarlos | 10 min | −404 `@font-face`, −45 KB brotli de CSS |
| 4 | **Lista de audios en 4 viajes en serie** (129 KB) en cada visita nueva | `speech.ts:49-72` | Archivo estático `/audios/<voz>.json` generado al sincronizar, o RPC con los hashes de la lección | 30–60 min | −4 peticiones, −130 KB |
| 5 | **`getStars` dentro de `getStudentStats`**: un salto en serie que solo usa Diagnóstico; lo pagan Inicio, Practicar y Perfil | `student-stats.ts:80` | Parámetro `withStars` | 10 min | −100–200 ms TTFB en Inicio |
| 6 | **7 conteos por nivel** ya memoizados en `hskLevelCounts()` | `student-progress.ts:44-46` | Reutilizar el memo | 10 min | −7 consultas en 3 páginas |
| 7 | **Favoritos por filas para contar** | `student-progress.ts:167-182` | `count: "exact", head: true` | 15 min | Deja de traer 2 tablas enteras en 3 páginas |
| 8 | **Cascada en Practicar**: `MemoryStrip` arranca tras el `Promise.all` del selector | `estudiante/page.tsx:52-55,125` | Crear la promesa antes | 15 min | Stats en paralelo |
| 9 | **`planPractice` HSK pagina de 200 en 200 en serie** | `student-practice.ts:144-161` | Páginas de 1000 | 5 min | 28 viajes → 6 en 7–9 |
| 10 | **Xiaomo de Practicar a 512 px para pintar 80** | `practice-memory.tsx:22` | `size={96}` | 5 min | −34 KB |
| 11 | **`getFirstSeenDays` lee todo el historial** en cada visita a Perfil | `student-progress.ts:233-241` | RPC `select sense_id, min(at) group by sense_id` | 1 h | Perfil deja de crecer con el uso |
| 12 | **`getStudentStats` sobre los últimos 1000 eventos sin fecha** (pide 2000; PostgREST corta en 1000): contadores y «difíciles» falsos con el uso | `student-stats.ts:44-48` | RPC agregado por `sense_id` (intentos, fallos, últimos 2 resultados), como `student_theme_progress()` | 2 h | Cifras correctas para siempre |
| 13 | **`getStreak` sobre las últimas 1000 sesiones sin fecha** | `student-progress.ts:143` | Filtrar por fecha o RPC «días con práctica» | 30 min | Racha correcta pasadas 1000 sesiones |
| 14 | **`getStars` con hasta 500 UUID en un `.in()`** sin trocear (URL ~18 000 caracteres) | `student-progress.ts:216-223` | `inChunks` | 5 min | Diagnóstico no falla con >300 difíciles |
| 15 | **Prefetch de 12 rutas RSC (174 KB)** en la portada anónima | `landing.tsx:61,76,170-185`, `hsk-note.tsx` | `prefetch={false}` en secundarios | 10 min | −47 KB |
| 16 | **`recordPracticeEvent`: 4 viajes por intento** (upsert sesión → insert evento → select estado → upsert estado) | `actions/student.ts:98-129` | Un RPC | 1 h | Respuesta más rápida por acierto |
| 17 | **Cache Components sin usar**: `cacheComponents: true` pero el único `"use cache"` es `demo-lesson.ts:15`; el catálogo compartido va por `memo.ts` (memoria de proceso, no se comparte entre instancias de Vercel) | `next.config.ts:6`, `src/lib/memo.ts` | `"use cache"` + `cacheTag` para `hskLevelCounts`, temas, bloques, léxico | 2 h | Menos consultas repetidas entre instancias frías |

Las 10 primeras suman **~5 horas** y quitan lo que un alumno nota (saltos, lentitud en 4G, rastreador inusable). Las 12–13 son las que evitan que las cifras del alumno sean mentira dentro de dos meses.

---

## 4. Integridad del recorrido del alumno

**Lo que está bien**: 157/157 enlaces con 200; cero redirecciones inesperadas al login; cero claves i18n crudas en pantalla (es, en, zh); todas las pantallas interiores tienen vuelta y barra inferior (los ejercicios tienen «Salir»); Practicar deja empezar a repasar sin scroll a 640 px (botón en y=362); barra inferior 90×64, valoraciones 76×84, chips 143×64.

**Lo que no:**

| Hallazgo | Evidencia | Arreglo | Esfuerzo |
|---|---|---|---|
| **Ninguna variante de `Button` llega a 44 px** (default 32, lg 36, icon 32). ~60 controles del alumno miden 28–36 px, incluidos «Siguiente/Terminar» tras cada respuesta (36), «Comprobar» en Tonos (36), audio/anterior/siguiente en la tarjeta (32), favorita (32), pinyin de frases (28). | `ui/button.tsx:22-34`; `feedback-panel.tsx:63`; `tone-practice.tsx:239`; `student-card.tsx:337,531,543` | Subir `lg`→h-11 e `icon`→size-11 (afecta al docente, revisar) o `min-h-11` caso por caso | 30–45 min |
| Cabecera: tema 32×32, idioma 73×19, «Salir» 162×32. Progreso: 23 pills de 32–34 px. Perfil «7/30 días» 36. Capítulo «anterior/siguiente» 20 px de alto. | Medidas `getBoundingClientRect` a 360 px | Idem | incluido arriba |
| **«Practicar las difíciles» en Diagnóstico queda bajo la barra inferior** (y=611–655; barra desde 575) | captura `06-diagnostico-build-claro.png` | Padding inferior o mover el enlace | 10 min |
| **Vista «puntos» del rastreador: cada palabra es un `<li>` de 16 px** cuyo hanzi solo está en `title`/`aria-label` → en táctil no hay forma de saber qué es | `progreso/page.tsx:132` | Popover al tocar o quitar la vista en móvil | 30 min |
| **~165 textos en español fijos en los 10 ejercicios reales** («Texto en español mientras sea piloto»; ninguno importa `useTranslations`) + `meaning.es` fijo en 9 archivos. En en/zh la cabecera cambia y el ejercicio no. | `student-card.tsx:30,40-63,252`, `tone-practice.tsx:70-72`, `order-game.tsx:47-49`, `choose-game.tsx:22,28`… | Namespace `Practice` con ~50 claves; `ContentLanguage` de `student-labels.ts` en los juegos | 3–4 h |
| 10 `metadata.title` en español fijo en `/estudiante/*` y `/aprende/*` | `estudiante/page.tsx:39`, `perfil/page.tsx:12`… | `generateMetadata` con `getTranslations` | 30 min |
| **Sin conexión solo funciona Parejas**: los otros 9 ejercicios llaman a la acción con `void` y pierden el intento con red mala, aunque `recordPracticeEvent` ya es idempotente (`eventId`) y la cola existe | `outbox.ts` vs `choose-game.tsx:73-75`, `study-card.tsx:89,110`, `student-card.tsx:145,164`… | Sustituir las 10 llamadas por `enqueueEvent/enqueueStudied`; añadir jobs `known` y `time` | 1–2 h |
| **El service worker no cachea páginas**: sin red, nada abre, ni lo ya visitado. `sw.js` solo guarda `/_next/static`, `/mascot`, `/hanzi-writer`, sin versión ni purga. | `public/sw.js:1-5`; `register-sw.tsx` solo en producción | Decidir qué significa «offline» (§11). Mínimo: página `offline.html` y versión del caché por despliegue | 1 h (mínimo) |
| **`/estudiante/*` acepta cualquier rol**: docente y admin entran y generan `student_events` propios | `guard.ts:10-14`; 6 páginas con `requireProfile()` | `requireStudent()` o aceptar y documentar | 15 min |
| `requireTeacher` de `actions/class.ts:9-13` solo mira sesión, no rol; `manage.ts` depende al 90 % de RLS. Hoy RLS lo frena (error 500 sin mensaje). | `class.ts:9-13`, `manage.ts:12-23` | Usar el `requireTeacher` de `guard.ts` | 20 min |
| **Dos mascotas**: el panda sigue en `/live` (`vote/panda-code-mascot.tsx`, 2 WebP, keyframes en `globals.css:238-258`) pese a «un solo componente `mascot/`». | `student-vote.tsx:18,267` | Decidir (§11) | — |

---

## 5. Base de datos y operación

**Sano**: RLS habilitado en las 30 tablas; `UPDATE` siempre con `WITH CHECK`; todas las `security definer` con `search_path = ''`; la base común cerrada a no-admin desde el 11-oct (`ARQUITECTURA.md §4.1` dice lo contrario, actualizar); `anon` solo ejecuta lo público por diseño; 45 migraciones aplicadas igual en prod, dev y master; 0 ítems/frases huérfanos; las 1000 entradas HSK 1–3 con ≥3 frases en ambas bases; el código no referencia nada que no exista.

**Hallazgos** (además de §2.6, §2.8, §2.9, §2.10):

| Severidad | Hallazgo | Evidencia | Arreglo |
|---|---|---|---|
| Alta | **Votos des-anonimizables**: `votes.voter_hash` = `session_participants.voter_hash`, y esta última guarda `student_id` y nombre si entró con cuenta. La docente puede cruzarlos. Contradice `DISENO-AVANCE-ESTUDIANTE.md:23`. | `src/lib/voter.ts:11-12`; `20261118000000:119-137` | Derivar un hash distinto para votar (`sha256(token || 'vote')`) o documentar que ya no es anónimo |
| Media | **Privilegios por defecto a `anon`** sobre 20 tablas anteriores a noviembre y ~9 funciones (`is_admin`, `is_student`, `copy_collection`, `save_word`, `sentence_history`…). Hoy frenados por RLS y chequeos internos; es el mismo patrón que causó el incidente del 2026-10-19. | sondeo en vivo: `200 []` | Migración con `revoke all … from anon` + `alter default privileges … revoke execute on functions from anon` |
| Media | **Plantilla vacía «Libro de la profesora: salud y cuerpo»** (0 lecciones) visible a toda docente y alumno en ambas bases. `crear-coleccion.mjs` inserta la colección antes que las lecciones sin transacción. | `scripts/crear-coleccion.mjs:32-47` | Borrarla o completarla; hacer el script atómico |
| Media | **Migraciones que dependen de pasos manuales previos** (palabras extra antes de `20261029020000` y `20261116000000`; admin existente para `20261018000000`): una base nueva queda incompleta en silencio y `db push` no lo reproduce. | cabeceras de esas migraciones | `scripts/bootstrap-base.mjs` que encadene todo, o seeds de palabras extra como migración |
| Baja | 21 `class_sessions` activas eternas en prod bloquean sus `join_code`. | conteo | Trigger o job que cierre a las 4 h |
| Baja | `teacher_ratings` + `rateSenseAction` + `setTeacherRating` + vista `session_results`: código vivo sin UI (5 filas). `revisions`: nadie la lee (0 filas). `reviewer`: rol sin tratamiento. `clearKnown`, `votingLiveAction`: exportadas sin llamador. | `sessions.ts:43-67`, `class.ts:35` | Borrar o revivir |
| Baja | 328 textos `zh` repetidos entre frases de sentidos distintos. | conteo | Revisar en la pasada de contenido |
| Baja | Exportación del alumno omite `student_sentence_bookmarks` y `game_level_results`. | `estudiante/exportar/route.ts` | Añadir |
| Baja | Storage: 38,9 MB de 1 GB. Con HSK 4–9 y segunda voz se multiplica ×10–20: entra en juego el límite del plan gratis. | — | Vigilar; Pro si se generan |

---

## 6. Contenido

### 6.1 Ejemplos HSK 1–3 (3022 frases: 907 + 605 + 1510; todo `unreviewed`)

El plan del 2026-12-09 cumplió sus objetivos medibles (controles A, B, H en 0; ninguna entrada con <3 frases). Pero:

- **El control C del script está ciego**: solo reconoce compuestos que son entradas HSK 1–3. Recalculado con HSK 1–9, **26 entradas de un carácter no tienen ningún uso libre**: HSK 1 店 后 回 里 们 男 女 些 雨; HSK 2 班 出 打 时 题 右 正 左; HSK 3 得 (dé) 季 接 节 可 室 园 中 总. Algunos son morfemas ligados aceptables (们, 些, 正, 总). Otros rompen la regla 1 igual que 受/发 antes de corregirse: **接** (solo 接受/接近, dos negadas), **时** (solo 时间), **题** (solo 问题), **打** (打电话 ×2, 打开), **左/右** (左右 ×2 cada una), **地 dì** (地点, 草地), **间** (时间 en 2 de 4).
- **20 frases con vocabulario por encima del nivel sin marcar como apoyo** (`validate-content.mjs`): 6 en HSK 1 (每, 走, 门, 位, 北京, 等), 2 en HSK 2, 12 en HSK 3.
- **Pinyin que contradice la doctrina de la app**: 一 con sandhi marcado 105 veces y **sin marcar 132** (yī gè, yīdiǎn, yībǎi…); 不 escrito «bù» ante cuarto tono **62 veces** (Bù duì, bù yào, bù huì). `paso-02-tonos.md` y el matiz de 不 enseñan lo contrario. Crítico para La radio y Tonos. 48 tokens de pinyin pegados («Míngtiānjiàn», «Shénmeshíhou»); «nǎér», «nǚér».
- **Español de España por registro, no por léxico**: 56 traducciones en pretérito perfecto compuesto («¿Has cenado ya?», «¡Me lo ha comprado el abuelo!») y 39 con léxico que `validate-spanish` no vigila: **conducir** ×8, **piso** (=planta) ×9, **camarero** ×4, **afición** ×4, **bolígrafo** ×3, **tarta** ×3, **date prisa** ×2, billete.
- **Traducciones rotas o erróneas visibles** (muestreo + barrido): 外地人 → «extranjero» (es «de otra provincia»); 搬家 → «me muevo»; 前年 → «anteayer... hace dos años»; **他不但会说汉语，还会说中文** (sin sentido: 汉语 = 中文); 身体 con español ilegible («Últimamente ¿Tu cuerpo ha estado en malas condiciones o no?»); 一些 → «pocos»; 被 con las tres traducciones en activa (la pasiva no se ve); 换一下 → «cambiemos un momento»; 路上 y 快 pierden la palabra; 这句句子 (agramatical); 游戏 como verbo (我们一起游戏吧).
- **Flecos del §3**: 对 y 跟 siguen empezando por la frase negada; 受 sigue sin uso libre; 日 conserva 他回日本了; 只 zhī tiene 我是只猫吗？.
- **Tasa estimada de defecto grave** (palabra no enseñada, traducción errónea, chino raro): HSK 1 ≈ 10–15 %, **HSK 2 ≈ 25–30 %, HSK 3 ≈ 20 %**. Con defectos menores (pinyin, orden, registro): 40–50 % de las entradas.

### 6.2 Glosas

- HSK 1–3: ≈10 % con error claro en muestra de 60: **季节** sin «estación», **矮** «corto», **认真** glosada como verbo, **女** «hija», **零** «cero; pedacitos», 丈夫 «marido; hombre», 鱼 sin «pescado», 6 con partes duplicadas («hablar; hablar»).
- HSK 4–9: **414 glosas cortadas con «…»** a 120 caracteres (277 en 7–9); 442 sin categoría gramatical en 7–9; ≈20 % con ruido de CC-CEDICT: «(Taiwán)», «radical Kangxi 86», «variante de», **蒙 «Mongolia»** (otra lectura), **皆大欢喜 «Como gustéis, comedia de Shakespeare»**, 树林 «ciudad de Shulin en Nuevo Taipéi». 49 peninsulares.

### 6.3 Colecciones (46)

- **Sentido equivocado por `position = 1`**: 点 en Comer fuera cae en «hora», no «pedir»; 成 en Trabajo es el clasificador de HSK 6; 得 en Básico 3 cae en la partícula; 角/页 en Pictogramas caen en clasificadores.
- **556 palabras en colecciones sin ninguna frase**: todas las lecciones «Ampliación», Alta frecuencia 1000 (317/1000; ya en la lección 1–50 faltan 与 而 于 并 将), Radicales 37/50, Básico 3 13/103, Quehaceres 22/57.
- **Básico 1 no es cargable**: referencia 6 nombres propios inexistentes (陆雨平, 力波, 林娜…), formato distinto al que espera `crear-coleccion.mjs`, 7 duplicados internos.
- Notas de 5 colecciones por función **en inglés** («Adverbs of frequency: …») en `20261029000000`.
- Iconos que no cuadran: Países → `#` (el de Números); Animales → hoja (existe `paw-print`); Tiempo → bocadillo (existe `clock`). Familias e iconos por título exacto en español (`collection-families.ts`, `theme-icons.ts`): frágil.
- Solape: Básico 3 ∩ Libro salud 65 %; 46 palabras en 3+ colecciones.

### 6.4 Matices, notas culturales, etimología

- 113 matices y 45 notas culturales: calidad **alta**, prudentes, sin inventos detectados; error de hecho <5 %. El matiz de 一 es correcto, pero el 56 % de las frases no lo aplica.
- Capítulos de Aprende: todos «BORRADOR», ninguno con fuente primaria. Errores: cap-04 usa 歌/哥 como ejemplo de piezas que «ya casi no se parecen» cuando suenan igual; cap-01 traduce 六书 como «seis libros»; cap-05 «艹 reducción de 草» (es de 艸). El cap-07 (trazos) es **correcto** contra la norma moderna pese a no citar fuente.

### 6.5 Audio

- Clave = voz + hash del texto exacto: si cambia una letra, la frase vuelve a la voz del navegador **sin aviso** y el mp3 viejo queda huérfano (167 en prod). No hay inventario local ni limpieza. El script hashea `trim()`; el cliente no.
- Nadie ha oído los 3356 audios (bitácora 12-09). Riesgo: 行, 了, 好 con lectura equivocada.

### 6.6 Procedencia y licencias

- La base no guarda fuente ni licencia por frase (solo `origin`): no se puede distinguir Gushi (CC BY-SA) de Tatoeba (CC BY) ni de IA en producción. 615 frases `ai/codex-editorial` con `license: null` sin declarar si reescriben algo abierto.
- 7 `palabras-extra-*.json` y 3 `frases-extra-*.json` sin `origin` ni `status`.
- Créditos: correctos y enlazados desde el pie; aviso BY-SA presente. Falta `LICENSE`/`NOTICE` en la raíz.
- **Ningún nativo tiene rol de revisión ni figura como revisor en ningún sitio.**

---

## 7. Código: deuda que frena

| Hallazgo | Evidencia | Arreglo |
|---|---|---|
| **Cascarón de ejercicio copiado ×10** (cabecera «Salir» + progreso + pantalla «¡Listo!» + estado vacío + `sessionId.current ??= crypto.randomUUID()` en 11 sitios). Master ya añadió `exit-button.tsx` y `return-to-review.tsx`: va en esa dirección. | `study-sheet.tsx:87-109`, `choose-game.tsx:134-140`, `tone-practice.tsx:152-158`… | `PracticeShell` + `PracticeDone` + `usePracticeSession()`: ~300 líneas menos |
| **Reloj de tiempo activo duplicado**: `use-practice-clock.ts` vs copia literal en `student-card.tsx:66-72,125-132,174-186` | — | Usar el hook |
| **4 componentes muertos** en `student/`: `collections-list`, `continue-card`, `level-progress`, `projection-card` | nadie los importa (ni master) | Borrar |
| `muteStore` vive dentro de `ficha-estudio.tsx:112-134` y lo importan 7 archivos; botón «Auto» copiado ×4; 3 fábricas de store distintas (`student-store.ts`, `muteStore`, `soundPrefStore`) | — | Un `lib/prefs.ts` |
| ~14 copias del botón de altavoz; `AudioContext` singleton duplicado (`tone-sound.ts:26-36`, `radio-sound.ts:9-21`); `RATINGS` ×3 | — | `SpeakButton` compartido |
| `ficha-estudio.tsx:18-109` reimplementa cabecera y secciones de `CardBack` | — | Reutilizar |
| **Laboratorio**: ~1260 líneas de pilotos «implementados» (`matching-lab`, `quiz-lab`, `writing-lab`, `tarjetas-prototipo`) + 4 libs mantienen copias de lo que ya está en producción; sus tests prueban código que solo usa el lab. En master, **producción importa desde `components/lab/`** (`juegos/radio/[nivel]/page.tsx:5` → `RadioLab`). | `labs.ts`; `components/lab/` | Mover `RadioLab`/`TonePad` a `components/juegos/`; borrar o marcar históricos los 4 pilotos |
| **Cero pruebas del alumno con cuenta**: ni rutas `/estudiante/*`, ni server actions, ni flujo practicar → progreso; `global-setup.ts` no tiene sesión de alumno; visuales a 390, no 360 | `tests/` | Sesión `alumno` en setup + `flows/alumno.spec.ts` (3 palabras → Progreso) + `/es/estudiante` en `access.spec.ts` |
| `tsc --noEmit` da 10 errores por `.next/types` de un build de master (rutas `/juegos`). Ruido, pero inutiliza `tsc` como semáforo entre ramas. | `tsconfig.json:30` | Excluir `.next/types` o limpiar `.next` |
| `defaultLocale: "en"`: la URL sin prefijo es inglés. Capítulos solo en español. | `i18n/routing.ts:8-11` | Decisión |

---

## 8. Documentación y ramas

**Tres identidades de producto conviven**: «demo, no es un negocio» (`IDEA.md:91`), «reemplaza Quizlet + PowerPoint para profesoras» (`README.md:21-23`, decisión 2026-10-18) y «app de estudio para alumnos» (decisión 2026-12-08). El README vende la segunda. La decisión 2026-10-18 («no compite con apps de estudio individual») está contradicha de frente por la del 12-08 y no está marcada como reemplazada.

| Documento | Estado real |
|---|---|
| `ESTADO-ACTUAL.md` | Última fecha 2026-11-23. **0 menciones** a pivote, Juegos, Xiaomo, Azure, PWA, Perfil, Emparejar, Tonos. Es el que `AGENTS.md` declara «estado vigente». |
| `TRABAJO-EN-CURSO.md` | **10 de 15 filas muertas** (integradas hace semanas; PR #34 figura «sin mergear» y está merged desde 12-07). Sin fila para la rama activa ni para `sonidos`, `sesion-alumno`, `voto-preview`… |
| `ARQUITECTURA.md` | «Borrador, stack sin confirmar» (decidido hace 2 meses); §3.4 «audio futuro» (en producción); §4.1 «base común abierta» (cerrada el 11-oct); `sentences.owner_id` y `suggestions` nunca existieron. |
| `HOJA-DE-RUTA.md` | Prioridades docentes todas ✅ con nota de pivote encima. Sin ruta del alumno. |
| `DECISIONES.md` | Faltan: escalera «ya la sé» 30/60/retirada (GO del 12-09), Azure, 5 pestañas, panda vs Xiaomo, identidad visual 12-06. Año «2025-10-25» en la línea 74. |
| `docs/DISENO-AVANCE-ESTUDIANTE.md`, `DISENO-ESCRITURA-EN-CLASE.md` | Cabecera «sin implementar» para cosas en producción desde noviembre. |
| `IDEAS-POR-CONTRASTAR.md` | «Última revisión 11-17» con contenido del 12-07; lista 本/日本 como pendiente cuando ya se corrigió. |
| `BITACORA.md` | 1872 líneas; 15 entradas el 12-07. Ya no es lectura, es log. |
| Cifras | Palabras: «10 896» (README) vs «11 000» (política). Frases: «~2700» (README), «2637» (ESTADO), 3022 reales HSK 1–3, 3398 en la base. Colecciones: sin total en ningún sitio (41 temas en código, 47 en la base). |

**Ramas** (`git branch --no-merged master`, 13):

| Rama | Delante/detrás | Recomendación |
|---|---|---|
| `perfil-rediseno` (actual) | 10 / 18 | **Integrar ya** (§2.1). El nombre engaña: no tiene el rediseño de Perfil (ya en master), tiene las correcciones de ejemplos. |
| `ya-la-se-escalera` (local) | 1 / 4 | Borrar: ya está en master como `73cacf8` |
| `sesion-alumno` | 1 / 53 | **Integrar** (barato: sesión de alumno para capturas y pruebas) |
| `sonidos` | 1 / 53 | Decisión: ejercicio «Sonidos» sin brief ni mención en docs |
| `ux/practicar-movil` | 1 / 65 | 25 líneas (pista en Parejas): integrar o borrar |
| `voto-preview`, `ux-voto-alumno` | 2 / 416, 4 / 416 | Archivar con tag (`archivo/…`) y borrar: rediseño docente de octubre; portarlo es trabajo docente |
| `landing-publica` | 1 / 336 | Borrar: la portada 12-07 la superó |
| `documentacion-producto` | 1 / 398 | Borrar: su contenido ya está en `docs/especificacion-2026-10-15/` |
| `archify-arquitectura` | 1 / 49 | Decisión: es documentación |
| `ensambla-hanzi` | 1 / 41 | Borrar (tag si quieres el brief v1); obsoleta según TRABAJO |
| `ensambla-mercado` | 2 / 30 | Mantener: la única legítimamente «esperando GO» |
| `origin/trazos-sobre-caracter` | 1 / 199 | 20 días esperando que la veas |
| `origin/wip/sesion-viva-20261208` | 1 / 49 | Revisar y borrar |

**Sin seguimiento**: `.archify/` y `.continue/` deberían ir al `.gitignore`; `scripts/_tmp-cache.mjs` es basura de otra sesión (referencia a `tests/.auth-dev/`), borrar.

**Propuesta de reestructuración** (seis documentos vivos, el resto a `docs/historia/` con nota «fotografía de octubre»): `AGENTS.md` (reglas; fusiona `REGLAS-DESARROLLO.md`), `PRODUCTO.md` (nuevo: qué es Renshi hoy, para quién, cifras leídas de la base con fecha, ruta Ahora/Luego/Después del alumno; reemplaza IDEA, HOJA-DE-RUTA y el README largo), `ESTADO.md` (qué hay en producción y qué está probado en móvil real, sí/no con fecha; ramas vivas **generadas por script**), `DECISIONES.md` (con regla dura: todo GO entra el mismo día), `contenido/POLITICA-DE-CONTENIDO.md` + plan, `BITACORA.md` partida por mes con índice. Briefs a `docs/briefs/` con una línea de estado arriba.

---

## 9. Proceso: lo que se repite

- **45 ocurrencias de «sin probar / no se comprobó / sin verificar»** en la bitácora desde noviembre; casi toda entrada de diciembre tiene «móvil real» dentro. El pivote dice mobile first; lo que tú probaste con el dedo falló (radio muda, zona sin señal).
- **Checkout compartido entre sesiones** pese a la regla de un worktree por agente: commits que caen en la rama equivocada (12-08, 12-09), `next build` no corrido antes de pushear «para no pisar el `.next` de otra sesión» (×4). Hoy mismo el 3070 corre `next dev` desde la carpeta principal y bloquea cualquier otro `next dev` o build ahí.
- **Contenido aplicado a producción desde ramas no integradas** (`sync --apply`, audios, migración `20261209000000` antes que su código en esta rama).
- **Decisiones que viven en el chat y la bitácora** y no llegan a `DECISIONES.md`.
- **Documentos que nadie actualiza y documentos nuevos cada sesión** (`NOTAS-ASISTENTE.md` en master es el más actualizado del repo y duplica AGENTS/VOZ/REGLAS).
- **Ramas «esperando a Ever» sin plazo**: 59, 56 y 20 días.
- **Más de 40 decisiones abiertas**, la mitad con más de un mes (lista completa en el informe del frente de documentación; resumen en §11).

---

## 10. Plan sugerido para soltarlo

Objetivo: beta cerrada con 5–10 alumnos de la profesora, en sus celulares, con lo que ya existe. Nada nuevo hasta que haya datos de uso.

**Día 1 — orden y red de seguridad (6–7 h)**
1. Integrar `perfil-rediseno` a master; `db:migrate`; desplegar. Borrar ramas zombi (`ya-la-se-escalera`, `landing-publica`, `documentacion-producto`, `ensambla-hanzi`); tag a las dos de votación. Integrar `sesion-alumno`.
2. Arreglar `test:db` y correrlo. `.gitignore` para `.archify/`, `.continue/`.
3. Respaldo completo + restore probado en dev. Keep-alive con escritura.
4. `viewportFit`, notas de autor ocultas, overflow de Estudiar, `getStars` fuera de stats, pesos CJK, Xiaomo a 96, `inChunks` en `getStars`, `planPractice` a 1000.

**Día 2 — rendimiento y recorrido (6–7 h)**
5. Rastreador 7–9 (puntos por defecto + paginar). Fallbacks con alto reservado (CLS). Lista de audios en un archivo. Conteos de favoritos y niveles. Cascada de Practicar.
6. Botones a 44–48 px. «Practicar las difíciles» sobre la barra. Hash distinto para votar.
7. Analítica mínima: Vercel Web Analytics o Plausible (una línea) + `error.tsx` en el área del alumno que registre el error.

**Día 3 — contenido HSK 1–3 (1 día)**
8. Ampliar el control C a compuestos HSK 1–9 y correrlo. Reescribir las ~12 entradas sin uso libre que importan (接, 时, 题, 打, 左, 右, 地 dì, 间, 受, 对, 跟, 日). Corregir las traducciones rotas listadas en §6.1. Normalizar 一/不 en pinyin (script determinista con revisión) y los 48 tokens pegados. Añadir al validador de español los 56 perfectos compuestos y el léxico de §6.1. Generar los 428 audios faltantes. Borrar los 167 huérfanos.
9. Arreglar los 5 sentidos equivocados de colecciones (点, 成, 得, 角, 页). Pasar al español las 5 notas en inglés. Borrar la plantilla vacía «Libro de la profesora».

**Día 4 — acceso y privacidad (4–6 h)**
10. Decidir §11.1. Si es enlace mágico: `signInWithOtp` + pantalla «revisa tu correo». Si no: crear las 10 cuentas y corregir el texto de la portada.
11. `/privacidad` (texto) + «Borrar mi cuenta» (función SD) + cerrar sesiones de clase a las 4 h.

**Día 5 — probar en el celular y documentar (medio día)**
12. Recorrido completo en **tu** Android y, si puedes, un iPhone prestado: Inicio → Aprende → Practicar (tarjeta, escribir, tonos, parejas) → Perfil → un capítulo → La radio. Oír 20 audios al azar. Anotar en `ESTADO.md` qué está probado en móvil real.
13. Reescribir `ESTADO-ACTUAL.md` (o crear `ESTADO.md`) y purgar `TRABAJO-EN-CURSO.md`. Registrar en `DECISIONES.md` las decisiones del 12-09 que faltan.

**Semana 2 — beta.** Mandar el acceso a 5–10 alumnos. Medir: cuántos entran, cuántos vuelven al tercer día, en qué pantalla se van, qué ejercicios usan, qué audios suenan mal. Nada nuevo hasta leer eso.

**Después, y solo después**: i18n de los ejercicios (3–4 h), outbox en los 10 ejercicios (1–2 h), `PracticeShell` (medio día), stats como RPC (2 h), HSK 2–3 con un nativo, Juegos.

---

## 11. Decisiones que necesito de ti

1. **Acceso para la beta**: ¿creas tú las cuentas (0 código) o se hace el enlace mágico (2–4 h)?
2. **Qué significa «offline»**: solo no perder intentos (outbox en los 10 ejercicios, 1–2 h) o abrir la app sin red (service worker con shell y datos, varios días, y es lo que la decisión del 12-08 llamó «la decisión cara»).
3. **Panda vs Xiaomo** en `/live`: ¿se queda el panda, se cambia por Xiaomo o se quita?
4. **Ramas**: confirmas borrar `ya-la-se-escalera`, `landing-publica`, `documentacion-producto`, `ensambla-hanzi` y archivar con tag `ux-voto-alumno` y `voto-preview`. ¿`sonidos`, `archify-arquitectura`, `trazos-sobre-caracter`: integrar o archivar?
5. **Fuente del chino pequeño**: ¿Noto Sans para interfaz y Serif solo para tarjeta y títulos? Es el mayor ahorro de bytes posible y cambia el aspecto.
6. **`/estudiante` para docentes**: ¿se permite (y se documenta) o se bloquea?
7. **Reestructuración documental** (§8): ¿GO para hacerla en un día, o solo `ESTADO` y `TRABAJO-EN-CURSO`?
8. **Revisión nativa**: ¿la profesora revisa HSK 1 (300 entradas, ~2 h de su tiempo con una pantalla de revisión por palabra) antes de la beta, o la beta sale con contenido `unreviewed` como hasta ahora?

---

## 12. Lo que no se verificó

- Páginas del alumno **en producción** (requieren sesión; se midió un build local idéntico en código contra `hanzi-dev`, sin CDN ni cold start de Vercel).
- Un **móvil real**: todo es emulación de Chromium a 360×640; iOS/Safari, Firefox y el teclado real no se probaron.
- El service worker en ejecución (bloqueado a propósito para ver la red real).
- Estados vacíos del alumno (la cuenta de pruebas tiene datos): estudiante nuevo, sin difíciles, sin favoritas.
- Hanzi Writer trazando (habría escrito eventos).
- Que los **3356 audios suenen bien** (nadie los ha oído).
- `pg_policies`/`pg_proc` reales en las bases (reconstruidas de migraciones; solo se sondeó el comportamiento de `anon`); `auth.users`; políticas de `storage.objects`.
- Por qué se pausó `hanzi-dev` pese al ping del 27-nov.
- Las correcciones de contenido propuestas son de un hablante no nativo (yo); la naturalidad del chino la juzgué yo.
- Qué plan de Vercel tiene el proyecto (Hobby prohíbe uso comercial).
- El estado real de `reviewed_by` en la base (0 filas `reviewed` en los JSON; en la base no se contó).

---

## Anexo A — Mercado y costos (corto; fuentes en el informe del frente de mercado)

- **HSK 3.0**: temario publicado el 15-nov-2025; primera convocatoria regular del examen 3.0 (niveles 1–6) el **13-dic-2026**. Las cifras 300/500/1000/2000/3600/5400 acumuladas son correctas; la «banda 7–9 de 5600» no aparece en ninguna fuente oficial (se deduce por diferencia de ~11 000). Pleco, Chinesimple y Gushi ya tienen listas 3.0; HelloChinese dice que su curso 3.0 «está en desarrollo»; SuperChinese, Skritter y HSKLord no han migrado. La ventaja de temario dura meses.
- **Competencia con español real**: HelloChinese y SuperChinese (interfaz en español, traducciones con errores reportados), Duolingo chino desde español (desde abr-2025, A1–A2, hecho con IA, criticado), ChineseSkill, LingoDeer. Nadie combina frases trilingües en contexto + audio neural + trazos + SRS + modo clase en español.
- **Precios ancla**: 12–15 USD/mes o 70–120 USD/año en el nicho; Duolingo en LatAm cobra 5–8 USD/mes. Un precio regional defendible: 3–6 USD/mes. Quizlet Plus para profesores: 35,99 USD/año; Kahoot para docentes: 36–228 USD/año.
- **Distribución**: Android 75–86 % en LatAm (Perú 84 %). PWA + TWA en Google Play: 25 USD una vez + 12 testers durante 14 días (cuenta personal). iOS: 99 USD/año.
- **Costos fijos para cobrar**: Vercel Pro 20 USD/mes (Hobby prohíbe uso comercial) + Supabase Pro 25 USD/mes (sin pausa, backups diarios) = **45 USD/mes**. Azure TTS: 0,5 M caracteres/mes gratis (≈8 000 frases). Claude Haiku 5.5: centavos por 10 000 frases.
- **Mercado**: 68 Institutos/Aulas Confucio en 26 países de LatAm, >300 000 alumnos acumulados; HSK mundial pasó de 719 000 (2024) a >1 M candidatos (2026). Nicho, creciendo, sin comunidad hispanohablante propia.
- **Conclusión**: la vía de ingreso más corta es un plan docente (la profesora ya paga Quizlet); la validación real son 20–30 alumnos de pago antes de invertir en tiendas. Pero nada de esto importa hasta que §2 esté hecho y haya datos de uso.

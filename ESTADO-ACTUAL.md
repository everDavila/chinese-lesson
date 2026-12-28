# Estado actual

> Contexto operativo detallado. Se lee solo cuando una tarea depende del
> estado del producto o del contenido. Verifica las afirmaciones contra el
> código y la base antes de actuar.

- **Portada pública (2026-12-10):** `/` tiene tres botones que cambian la página entera:
  estudiantes (por defecto), profesores y Laboratorio (`src/components/landing/landing-audiences.tsx`).
  «Empieza a estudiar» lleva a `/alfa` (alfa cerrada, acceso por correo a renshi@davila.uno); `/login`
  no deja crear cuenta. El tema sigue al del dispositivo.
- **Producción:** https://renshi.davila.uno (el producto se llama Renshi, 认识;
  https://hanzi.davila.uno redirige ahí y https://davila-hanzi.vercel.app sigue),
  desde `master`. Última versión estable etiquetada: `estable-2026-10-12`.
- **En producción desde el 2026-11-12** (respaldo
  `backups/supabase-2026-11-12T0446.json`; migraciones `20261109000000`–`20261109030000`
  aplicadas antes del push): cuenta opcional del alumno (rol `student`, que ahora
  es el rol por defecto: las docentes se crean con
  `npm run db:crear-usuario -- --rol teacher`), restricciones RLS para que el alumno
  no escriba en nada de docente, panel del alumno en `/` (racha, meta diaria, «Para
  repasar», palabras difíciles, favoritas, progreso por nivel HSK), rastreador en
  `/estudiante/progreso`, práctica con eventos y repetición espaciada, y exportar el
  avance en JSON. Ideas guardadas y descartadas: `docs/PANEL-ALUMNO-IDEAS.md`. Sin
  probar en navegador; el repaso solo cubre la lección de ejemplo hasta que existan
  las colecciones de estudio.
- **Práctica del alumno (2026-11-12):** el alumno practica con el material del
  sistema (niveles HSK 1–7 y temas) eligiendo ejercicio, cantidad y fuente. Tres
  ejercicios: «Estudiar» (la ficha de palabras nuevas, sin eventos: las marca como
  vistas), «Repasar» (tarjeta: ve dibujarse el hanzi, reconoce, ve sus frases y se
  valora; habilidad `recognize`) y «Escribir» (trazos; habilidad `write`). Sin
  migración nueva. El rastreador y el progreso por nivel se leen por habilidad
  (por defecto reconocer). Probado en un navegador contra `hanzi-dev` con un
  alumno temporal; sin probar en un celular real.
- **«Frases» y «Teclear» (2026-12-27, en producción):** dos ejercicios
  más en Practicar que guardan avance (`recognize`): oír una frase y elegir su significado, y
  escribir en pinyin la palabra que falta. Detalle en `BITACORA.md`.
- **Practicar (2026-12-27, en producción):** «Ordenar» acepta otros órdenes válidos (98 frases)
  y corrige 42 cortes; HSK 1 y 2 se estudian en tandas de 10 que forman frases, y cada ejercicio elige la frase
  que más reutiliza lo que el alumno estudia. Contenido sin revisar por la profesora. Detalle en `BITACORA.md`.
- **Memoria de respuestas (2026-12-27, en producción):** Practicar guarda cada respuesta en
  `student_answers` y Perfil → Diagnóstico muestra «Lo que te cuesta». Sus migraciones (`20261227030000` y
  `20261227040000`) también. Sin probar allí con una cuenta real. Detalle en `BITACORA.md`.
- **Correcciones de HSK 2 y 3 (2026-12-27, en producción):** 170 significados, 156 frases y 51 traducciones,
  en la base y en el repo. Sin revisión de un nativo. Detalle en `BITACORA.md`.
- **«Lee un texto corto» (2026-12-27, en producción, solo en `/lab/lee-un-texto`):** tres textos de muestra (HSK 1 a 3)
  con preguntas (en chino desde HSK 2), pinyin a pedido y audio. Se entra por una lista
  por niveles; el avance queda solo en el navegador. Textos sin revisar. Detalle en `BRIEF-LEE-TEXTOS.md`.
- **«Simulacro de HSK 3» (2026-12-28, en producción, solo en `/lab/simulacro`):** 35 preguntas con el formato y el reloj del examen nuevo, a la
  mitad. El avance queda en el navegador; chino sin revisar. Detalle en `BRIEF-SIMULACRO.md`.
- **«Prueba de nivel» (2026-12-28, en producción, solo en `/lab/prueba-de-nivel`):** escalera de palabras de HSK 1 a 3, sin IA. Con cuenta guarda
  el nivel de partida de «Clase de hoy». Detalle en `BRIEF-PRUEBA-DE-NIVEL.md`.
- **«Clase de hoy» (2026-12-28, en producción: en Inicio, en lugar de «Hoy te toca», y en `/lab/clase`):** arma y conduce la sesión del día (15, 30 o 60 min) con los
  ejercicios de siempre. HSK 3 va en 50 tandas de palabras que se usan juntas. Pide cuenta; gramática solo de HSK 1, en borrador. Detalle en `BRIEF-CLASE-DE-HOY.md`.
- **«Preguntar en la ficha» (2026-12-28, en producción: en las fichas de estudio y de resultados, y en `/lab/preguntar-en-la-ficha`):** una duda sobre una palabra, respondida
  por DeepSeek. Pide cuenta; tope de USD 1 al día y 40 preguntas por alumno. Detalle en `BRIEF-PREGUNTAR-IA.md`.
- **«Resumen semanal» (2026-12-28, en producción, solo en `/lab/resumen-semanal`):** qué cambió en la última semana cerrada,
  sin IA y sin guardar nada. Sin cuenta se ve un ejemplo rotulado. Detalle en `BRIEF-RESUMEN-SEMANAL.md`.
- **«Reconoce las palabras», antes «Corta la frase» (2026-12-28, en producción, solo en `/lab/reconoce-las-palabras`; la dirección vieja redirige):** se separan en palabras 72 oraciones de HSK 1 a 3.
  No guarda nada; cortes sin revisar. Detalle en `BRIEF-RECONOCE-LAS-PALABRAS.md`.
- **«Corregir mi chino» (2026-12-27, en producción, solo en `/lab/corregir-mi-chino`):** el alumno escribe una frase y
  DeepSeek la corrige; la frase no se guarda. Pide cuenta; tope de USD 1 al día y 100 frases por alumno. Detalle en `BRIEF-CORREGIR-MI-CHINO.md`.
- **«Responde» (2026-12-28, en producción, solo en `/lab/responde`):** conversación de dos turnos: se oye lo que dice otra persona y se elige la respuesta;
  doce diálogos de HSK 1 a 3, en borrador. No guarda nada. Faltan 24 audios de Xiaoxiao; esos textos suenan con la voz del dispositivo. Detalle en `BRIEF-RESPONDE.md`.
- **«Habla» (2026-12-27, en producción, solo en `/lab/di-la-palabra`):** se dice la palabra, Azure indica si se
  entendió y el alumno compara su voz con la de referencia. No califica el tono ni guarda nada. Detalle en `BRIEF-HABLA.md`.
- **Gramática por temas, HSK 1 a 3 (2026-12-28, en producción, solo en `/lab/gramatica-niveles`):** 60 puntos en 8 familias, ficha por tema y
  528 ejercicios nuevos de HSK 2 y 3, en borrador. La rama `gramatica-hsk3-seis` (lista, sin integrar) sube HSK 3 a 30 puntos. El avance se guarda solo en el navegador. Detalle en `BRIEF-GRAMATICA-NIVELES.md`.
- **Pilotos de gramática de HSK 1 (2026-12-27, en producción):** `/lab/gramatica-niveles`
  (Ordena, Elige y Al revés, con «Estructura de la frase» y «Recuerda» en las 129 frases) y `/lab/gramatica-trazo` («Traza la pieza»). No guardan nada; contenido
  en borrador, sin revisión de la profesora. Detalle en `BITACORA.md`.
- **Mazos del alumno (2026-12-27, en producción):** en el rastreador HSK se guardan palabras en mazos con nombre (hasta 30 mazos de
  60 palabras) y se practican desde Aprende → «Mis mazos». Sin probar en celular real ni Safari. Detalle en `BITACORA.md`.
- **«Mis errores» (2026-12-27, en producción):** «Practicar mis errores» en Practicar arma una tanda de hasta 10 preguntas con lo que
  el alumno falla, con el par confundido entre las opciones. Sin probar en celular real ni Safari. Detalle en `BITACORA.md`.
- **Contenido de gramática de HSK 2 y 3 (2026-12-27, en `master`):** 288 ejercicios por nivel en
  `contenido/gramatica/`, todos en borrador. La app todavía no los usa. Sin revisión humana, y el temario de HSK 3 se cotejó con el oficial el 2026-12-28 (`contenido/gramatica/cotejo-oficial.md`).
- **Escritura en clase (en `master` desde 2026-11-18):** en la clase en vivo cada
  alumno escribe en su dispositivo y la profesora ve el resultado; el alumno entra con
  su cuenta o con un apodo. La migración `20261118000000` **figura aplicada en
  producción** (`migration list`, 2026-11-20); no consta quién la aplicó ni su
  respaldo. Probada con alumnos simulados contra `hanzi-dev`; **sin probar con dedo
  real, muchos dispositivos ni una clase real**. Diseño:
  `docs/DISENO-ESCRITURA-EN-CLASE.md`.
- **Clase de escritura (2026-11-20, en `master`, sin migración):** en el catálogo HSK,
  «Escribir selección (N)» crea una lección rápida y abre una clase que nace en modo
  escribir (`?modo=escritura`): sin selector Votar/Escribir y con la barra hablando de
  escribir. «Presentar selección» conserva el selector y permite mezclar. Probada solo
  en `hanzi-dev` con una profesora temporal; sin probar el lado del alumno en esa
  clase. Pendiente (fase B): añadir palabras a una clase ya iniciada.
- **«Saber más», capítulo 7 «Los trazos» (2026-11-20, en `master`, borrador):** 5 trazos
  básicos, los 3 extra de 永 y 17 compuestos con ejemplo, y reglas de orden. Escrito
  sin fuente; ejemplos sin cotejar con la animación de la tarjeta. La cifra de «18
  trazos» que se mencionó no se pudo respaldar. Cada trazo lleva un **esquema SVG propio**
  (aproximado, no es el trazo de una fuente). **Sin integrar:** la rama
  `trazos-sobre-caracter` marca en verde el trazo sobre el carácter del ejemplo
  (contornos de `hanzi-writer-data`); Ever aún no la ha visto en pantalla.
- **Colección «Quehaceres del hogar» (2026-11-23, archivos en `master`):** 57 palabras en 4
  lecciones (tareas, cocina, cosas y lugares de la casa, limpio y ordenado); 22 son
  expresiones fuera del temario (洗碗, 倒垃圾, 吸尘器…) con 66 frases generadas, **sin
  revisar**. **Cargada solo en `hanzi-dev`; no consta que exista en producción** (no se
  comprobó): los pasos están en `TRABAJO-EN-CURSO.md`. No lleva migración.
- **Funciona:** inicio docente en `/` para preparar la clase (lecciones y
  colecciones fijadas, lecciones recientes y acceso a edición; migración
  probada solo en `hanzi-dev`, pendiente de producción); docente en
  `/collections` (colecciones, plantillas HSK 1–3,
  lecciones, frases propias, copias editadas, sugerencias, rotación de frases,
  clase en vivo con valoración y votación anónima de alumnos en `/live` (antes `/v`, que redirige); el panda
  guía y valida el código de acceso del alumno); admin en
  `/admin` (base común, editor de palabra, vista previa, plantillas, bandeja de
  sugerencias). Cuentas: Ever (`admin`) y la profesora (`teacher`).
- **En producción desde el 2026-10-19** (respaldo `backups/supabase-2026-10-19T0555.json`, migración
  `20261018000000` antes del push): Lección de ejemplo en la base (demo pública
  de `/present` y la portada; copia suelta para cada docente, una vez), citas de
  matices y notas partidas en palabras con ayuda, estilo tinta china opcional en
  el anverso, portada pública para profesoras (solo en español), «Guardar
  lección» desde la selección del catálogo, modo claro por defecto con botón de
  tema en toda la web, `/creditos` y «Pedir acceso» (correo) en el login.
- **En producción desde el 2026-10-17** (rama `integrar-inicio`, autorizada por
  Ever; respaldo `backups/supabase-2026-10-17T2337.json`; migraciones
  `20261017000000`–`20261017030000` aplicadas antes del push): inicio docente
  con fijados y recientes; biblioteca HSK por nivel completo con paginación
  (`hsk_catalog`, los 7 niveles validados en producción con
  `scripts/validar-catalogo-hsk.mjs`); lecciones sin colección y mover entre
  colecciones; selección en el catálogo y presentar nivel o selección como
  lección rápida (`lessons.quick`, confirma por encima de 100 palabras);
  «Quitar» = archivar (`archived_at`, página `/archived`) o borrar; selección
  en bloque en el editor; ayudas por frase (audio, pinyin, traducción) y
  palabras citadas en notas; aviso de conexión perdida en la votación; español
  latinoamericano en las frases. `/lab/escritura` está publicada pero sin
  probar con el dedo en celular.
- **Descripciones opcionales (2026-10-16):** colecciones y lecciones admiten
  descripción editable (detalle, alta y copia desde plantillas; la búsqueda de
  la lista la tiene en cuenta; las tarjetas no la muestran). La migración
  `20261016000000_lesson_description.sql` (añade `lessons.description` y hace
  que `copy_collection` la copie) está aplicada en `hanzi-dev` y en producción
  (2026-10-17, respaldo `backups/supabase-2026-10-17T1634.json`). El código
  llegó a producción unas 2 h antes que la migración: en ese rato el editor de
  lecciones fallaba al pedir la columna.
- **Plantillas de vocabulario por contexto:** 10 colecciones curadas (Comer
  fuera, Vida diaria, Trabajo, Viajes, Transporte, Compras, Salud y cuerpo,
  Tecnología, Medio ambiente, Sociedad y cultura) sobre el temario HSK 3.0
  1–3, aplicadas en producción el 2026-10-13 (317 ítems, 287 sentidos
  distintos: unos se repiten entre temas). **Los 317 ítems tienen frases**:
  231 de la curación HSK 1–3 (3 por palabra) y 86 apariciones cubiertas por
  85 frases originales nuevas (una por sentido, `政府` está en dos temas).
  Todas `unreviewed`, sin etiqueta visible en clase.
- **Plantillas por categoría, función y tema (2026-10-29):** 21 colecciones
  nuevas en producción y `hanzi-dev` (migraciones `20261028000000` a
  `20261029020000`, respaldo `backups/supabase-2026-10-29T0528.json`).
  Por categoría del temario: Pronombres, Números, Clasificadores, Partículas y
  conectores, Adverbios, Adjetivos, Verbos. Por lista manual: Palabras
  interrogativas, Verbos modales, Lugar y dirección, y por función a la manera
  del inglés: Frecuencia, Grado, Gustos y preferencias, Opiniones y acuerdo,
  Tiempo. Por tema: Animales, Deportes, Profesiones, Comidas, Familia y Países
  y ciudades. Las lecciones «Ampliación» (HSK 4+) **no tienen frases**.
  Los 19 países y 16 ciudades son palabras extra sin nivel
  (`contenido/palabras-extra-2026-10-29.json`), con 70 frases generadas
  `unreviewed`. Orden obligatorio en una base nueva: cargar las palabras extra
  antes de la migración `20261029020000`, o las lecciones Países y Ciudades
  quedan vacías.
- **Frases de temas:** integradas en `master` desde `contenido-frases-temas` y
  cargadas en `hanzi-dev` y producción el 2026-10-13, con respaldo previo en
  cada base. Son 43 HSK 4, 37 HSK 5 y 5 HSK 6; una por sentido solo para esta
  tarea. Verificadas las 85 frases sin modificar ninguna anterior; siguen
  `unreviewed`, pendientes de revisión humana. Seguimiento en
  [contenido/FRASES-TEMAS-PENDIENTES.md](contenido/FRASES-TEMAS-PENDIENTES.md).
- **Contenido HSK 1–3:** los 1000 sentidos oficiales tienen significado en
  español y 2637 frases (840 + 530 + 1267) con primera curación lingüística.
  Significados, matices y frases ya están en `hanzi-dev` y producción; siguen
  `unreviewed` hasta aprobación humana. La curación conservó UUID y corrigió
  178 filas HSK 1, 86 HSK 2 y 273 HSK 3.
- **Español latinoamericano (2026-10-17):** las 36 frases de producción que
  conservaban `vosotros` o vocabulario peninsular fueron corregidas también en
  `hanzi-dev` y en los seis lotes fuente HSK 1–3. Conservan UUID, origen
  `open_data` y estado `unreviewed`; inventario y criterio en
  [contenido/REVISION-ESPANOL-LATINOAMERICANO-2026-10-17.md](contenido/REVISION-ESPANOL-LATINOAMERICANO-2026-10-17.md).
  La política y `npm run validate:spanish` evitan reintroducir esas formas.
- **Catálogo HSK 4–9:** el temario oficial 2025/2026 añade 1000 entradas en
  HSK 4, 1600 en HSK 5, 1800 en HSK 6 y 5600 en la banda conjunta HSK 7–9.
  Está en `master` (`44b7185`, `c0759d7`) y la bitácora registra su carga en
  producción el 2026-10-12, tras el respaldo
  `backups/supabase-2026-10-12T0723.json`. Tiene pinyin, categoría, glosa
  española básica y descomposición; la mayoría de sentidos no tiene frases,
  matices ni notas culturales todavía.
- **Descomposición y cultura:** preparados 655 caracteres y sus trazos; 574
  fórmulas completas, 545 componentes semánticos coloreables, 267 fonéticos y
  81 descomposiciones incompletas que la interfaz oculta. Hay 45 notas
  culturales bilingües. Todo fue probado en `hanzi-dev` y sincronizado con
  producción el 2026-10-12 después del respaldo
  `backups/supabase-2026-10-12T0513.json`: `characters` quedó en 655 filas y
  las 45 notas existentes o cargadas quedaron preservadas como `unreviewed`.
- **Pendiente:** auditorías en
  [AUDITORIA-UX-CONTENIDO-2026-10-10.md](AUDITORIA-UX-CONTENIDO-2026-10-10.md) y
  [reports/AUDITORIA-UX-UI-2026-10-12.md](reports/AUDITORIA-UX-UI-2026-10-12.md)
  (cada una con su seguimiento); ideas sin decidir en
  [IDEAS-POR-CONTRASTAR.md](IDEAS-POR-CONTRASTAR.md).

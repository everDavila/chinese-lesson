# Brief: Prueba de nivel (mejora 13 de «Renshi como profesor»)

Estado: **piloto programado** en `/lab/prueba-de-nivel` (GO de Ever, 2026-12-28, con las cuatro recomendaciones de abajo), rama `prueba-de-nivel`. Prototipo de vistas:
https://claude.ai/artifact/KuHEEoKByqmdRa5F8qxMwg

## Para qué

Que alguien que ya sabe algo no empiece en 你好. Hoy no hay nada que mida el punto de partida:
`profiles` y `student_settings` no guardan nivel, no hay onboarding y «Diagnóstico» solo resume lo ya
practicado. «Clase de hoy» (rama `clase-de-hoy`) pregunta «¿Por dónde empezamos?» y guarda la respuesta en
`student_settings.start_level` (1 a 3), pero eso es lo que el alumno cree, no lo que sabe. La prueba llena esa
columna con un dato medido.

Después de unas semanas, el historial de respuestas reemplaza a la prueba. No es un examen ni un simulacro
(eso es la mejora 14).

## Cómo funciona

- **Escalera de 6 peldaños:** HSK 1, 2 y 3, con dos rondas de 6 preguntas por nivel.
- **Regla por ronda:**
  - Con 5 o 6 aciertos, salta la segunda ronda y sube de nivel.
  - Con 0 o 1, para: ese nivel es el punto de partida.
  - Con 2 a 4, juega la segunda ronda y decide con las 12: 9 o más sube, menos de 9 para ahí.
- **Duración:** de 6 a 36 preguntas, unas 20 en un caso típico, en menos de 10 minutos.
- **Tipos de pregunta, por ronda:**
  - 4 de **leer:** se muestra el hanzi sin pinyin y hay que elegir el significado entre 4 opciones.
  - 2 de **escuchar:** suena la palabra con Xiaoxiao y hay que elegir el hanzi entre 4.
- **«No lo sé» siempre visible.** Cuenta como fallo, pero evita que adivinar suba el nivel. Con 4 opciones, adivinar da
  25 % de aciertos; la regla de 9 de 12 lo absorbe.
- **Sin corrección durante la prueba:** se avanza al tocar. Las palabras falladas se ven al final.
- **Palabras al azar dentro del nivel**, sin repetir entre rondas. Distractores del mismo nivel y la misma clase
  de palabra, con `src/lib/choose.ts` y `src/lib/listening.ts`.

## Resultado

- **Lo que se muestra:**
  - «Empiezas en HSK n».
  - Aciertos por nivel y por habilidad (lees y oyes).
  - Las palabras que no supiste, que serán las primeras.
- **«Empezar en HSK n»:** guarda `start_level`, y Clase de hoy y Practicar arrancan ahí.
- **«Prefiero empezar en HSK n−1»:** siempre disponible. Se puede cambiar en Perfil.
- **«No sé nada de chino»** en la entrada salta la prueba y pone HSK 1.

## Lo que hay para armarla

- **Palabras:** 1000 palabras HSK 3.0 en `contenido/hsk3-level{1,2,3}.json` (300, 200 y 500), con sus
  significados (`significados-hsk{n}-sin-curar.json`, los mismos que ya usa Practicar).
- **Audio:** pregenerado con Azure (`audios_voz`, `speakChinese()`). Si falta un mp3, se usa la voz del navegador.
- **Interfaz:** se reutiliza `practice-shell`, `answer-option` y `ResultsLayout`.
- **Lo que no sirve para medir:** la gramática (729 ítems), los diálogos y las lecturas, porque todo está en borrador.
  Por eso la prueba **mide vocabulario, no gramática**, y lo dice en pantalla.

## Decisiones para Ever

1. **¿Qué pasa con las palabras de los niveles aprobados?**
   - (a) Solo cambia el nivel de partida.
   - (b) Además, entran como «Ya la sé» en bloque: no salen como nuevas y vuelven en repaso a los 30 días.

   Recomiendo **(a) en el piloto** y (b) cuando Clase de hoy salga de `/lab`. (b) pide una acción nueva de
   marcado en bloque sobre `student_known_flags` y `student_word_state`, porque hoy `markKnown` marca de a una.
2. **¿Dónde vive?** Recomiendo un piloto en `/lab/prueba-de-nivel`. Con sesión, «Empezar en HSK n» guarda
   `start_level`; sin sesión, solo muestra el resultado. Ofrecerla en la primera visita del alumno pide otro GO.
3. **¿Se guardan las respuestas?** Recomiendo que **no**, salvo el nivel elegido: así no hace falta migración. Si
   se quisiera que las falladas alimenten «Mis errores», haría falta añadir `nivel` a la restricción de
   `student_answers` (una migración pequeña).
4. **¿Se puede repetir?** Recomiendo que sí, cuando quieras, desde Perfil. No sobrescribe nada hasta que aceptas.

## Rama y dependencias

La rama `prueba-de-nivel` saldría de `clase-de-hoy`, porque trae `start_level`. Integrarla trae esa rama. Con
(a) y sin guardar respuestas, **no lleva migración propia** ni gasta IA ni Azure en vivo.

## Riesgos

- **Significados sin curar:** una mala traducción hace parecer error un acierto. Para mitigarlo, en los distractores no
  se repiten significados que se parezcan, y habrá un botón «reportar» por pregunta, que ya existe en
  `content_reports`.
- **Muestra chica:** 6 o 12 palabras de 500 en HSK 3 dan un estimado grueso. Sirve para elegir el punto de
  partida, no para decir «sabes 312 palabras». Por eso no se muestran cifras así.
- **HSK 3 tiene 500 palabras:** dos rondas pueden quedarse cortas. Si los datos lo piden, se agrega una tercera.

## Cómo se prueba

- Unitarias de la regla de la escalera (subir, parar, saltar ronda, cortar).
- Un script Playwright contra `hanzi-dev` con un alumno temporal que responde siempre bien, siempre mal y a medias.
- Capturas en claro y oscuro a 390 px.

## Lo que cambió al programarlo

- **Con 2 aciertos en la primera ronda no hay segunda:** aunque acertara las 6, no llegaría a 9 de 12. En la
  práctica, la primera ronda para con 0 a 2 aciertos. Las rondas se cortan en cuanto el resultado ya no puede
  cambiar, así que todo «No lo sé» termina en 5 preguntas, y todo bien, en 15.
- **Distractores:** al leer, primero los de la misma clase de palabra; al escuchar, primero los del mismo largo
  (si solo una opción tiene dos caracteres, se adivina sin oír). No hay opciones que suenen igual sin tonos.
- **Lo que dice el resultado es honesto con el piloto:** «Clase de hoy saca las palabras nuevas de HSK n en
  adelante». Practicar todavía no usa `start_level`.
- **Reportar:** cada palabra fallada lleva la bandera de siempre (`elegir` u `oir`, ítem `nivel:<hanzi>`), sin
  migración.
- **Sin sesión** se puede hacer la prueba; para guardar, pide entrar.
- Lógica en `src/lib/placement.ts`, palabras en `placement-data.ts`, pantalla en
  `src/components/lab/placement-test.tsx`. Pruebas: `tests/unit/placement.test.ts` y
  `tests/scripts/prueba-de-nivel.mjs`.
- **En la app real** desde la rama `nivel-en-inicio` (GO de Ever, 2026-12-28): se ofrece en «¿Por dónde empezamos?» y vive en
  `/estudiante/prueba-de-nivel`. Sigue la opción (a): no marca palabras de los niveles aprobados.

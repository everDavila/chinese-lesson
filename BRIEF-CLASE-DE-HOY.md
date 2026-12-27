# Brief — «Clase de hoy» y la memoria de errores

Propuesta del 2026-12-27. GO de Ever para el brief y el prototipo; **sin GO para programar**.
Prototipo jugable (privado de Ever): https://claude.ai/artifact/1VkN65YgAqf5QuxmSCKFmk

**Decidido por Ever (2026-12-27):** sin conversación por voz (la practica con nativos o ChatGPT). Evaluar el audio del alumno («Habla») sí sigue en pie.

**Estado:** «Memoria de errores» está hecha en la rama `memoria-errores`, en tabla propia (`student_answers`) y no en `student_events`; el porqué, en `BITACORA.md`. «Clase de hoy» sigue sin GO para programar.
Análisis del que sale: https://claude.ai/artifact/5RpFkG9VEnr2eAd6cUKSbn

## Tesis

Hoy Renshi es un buen gimnasio sin entrenador: hay 11 ejercicios y el alumno decide cuál, con qué
palabras y cuántas. Un profesor hace dos cosas que faltan: **recuerda en qué te equivocas** y **decide
qué toca hoy**. Las dos se hacen con reglas. No llaman a la IA, salvo la validación que Gramática ya usa.

Son dos piezas y van en este orden, porque la segunda se alimenta de la primera:

1. **Memoria:** cada respuesta guarda qué se preguntó, qué se eligió y qué tipo de error fue.
2. **Clase de hoy:** un botón que arma y conduce la sesión completa.

## Pieza 1: la memoria

### Qué pasa hoy

- Los ejercicios con respuesta (Escuchar, Elegir, Completar, Pinyin, ¿Cómo se lee?, Ordenar) solo dejan
  evento al fallar, y todos con el nombre `card` (`use-practice-session.ts`, `EXERCISE` en
  `src/actions/student.ts`). No se sabe si el fallo fue de oído o de lectura.
- Tonos y Gramática solo guardan el tiempo.
- `student_events` tiene columnas `chosen` y `correct`, pero nadie las llena.

### Por qué una tabla nueva y no `student_events`

La primera idea era llenar esas dos columnas y guardar también los aciertos. **Rompería cifras que el
alumno ya ve:** el inicio y el perfil dan por dominada una palabra cuando sus dos últimos eventos son
`correct` (`student_home_stats`, `getStudentStats`). Acertar dos veces entre tres opciones la contaría
como dominada, y sacaría palabras de «te cuestan». Además, Gramática no parte de una palabra y
`sense_id` es obligatorio ahí.

Propuesta: `student_answers`, aparte. El repaso espaciado, la racha y las cifras actuales no cambian.

| Columna | Contenido |
|---|---|
| `id` | Lo genera el dispositivo: un reintento no duplica |
| `student_id`, `session_id`, `at` | Quién, en qué sesión y cuándo |
| `class_id` | La clase, si la respuesta fue dentro de una |
| `exercise` | El nombre real: `escuchar`, `tonos`, `gramatica`… |
| `sense_id` o `item` | La palabra, o el id de la consigna de gramática. Uno de los dos es obligatorio |
| `hit` | Si acertó a la primera |
| `error_kind` | Tipo de error (tabla de abajo); vacío si acertó |
| `chosen_sense`, `chosen`, `expected` | Lo elegido y lo correcto, 80 caracteres como máximo |
| `ms_total` | Cuánto tardó |

Solo se inserta y se lee lo propio (RLS), igual que `student_events`. Reforzar no se guarda: cuenta la
primera respuesta, como hoy.

### Tipos de error: los decide el código

| Ejercicio | `error_kind` | De dónde sale |
|---|---|---|
| Escuchar, Elegir, Completar, Emparejar | `palabra`: confundió A con B | La opción elegida |
| ¿Cómo se lee? | `lectura`, con el par de tonos si solo cambia el tono | `tonePair` |
| Tonos | `tono`, con el esperado y el marcado | `gradeTones` |
| Pinyin | `tono` o `silaba` | `judgePinyin` ya distingue `tones` de `wrong` |
| Ordenar | `orden`: dos piezas cambiadas, una fuera de sitio u otro | `checkOrder` |
| Gramática | `falta_pieza`, `error_tipico`, `sentido` o `incorrecta` | `checkSentence` y el veredicto guardado |

Tarjetas y Escribir no cambian: su valoración y sus trazos ya quedan en `student_events`.

En Gramática **no se guarda la frase** en la memoria del alumno, solo la consigna y el tipo de error.
Hoy las frases revisadas se guardan sin cuenta, y así debe seguir.

### Cuándo algo «te cuesta»

- **Entra** con 3 fallos del mismo tipo en al menos 2 días distintos. Un mal día no es un diagnóstico.
- **Sale** con 3 aciertos seguidos sobre lo mismo.
- Siempre con su evidencia: «买 y 卖: 3 fallos en 5 intentos».
- Sin datos suficientes, lo dice: «Todavía te estoy conociendo». No se inventa un perfil.

Se ve en Perfil → Diagnóstico, arriba de lo que ya hay, con un botón «Practicar esto».

## Pieza 2: Clase de hoy

### Bucle

1. **Inicio:** la tarjeta «Hoy te toca» pasa a ser «Tu clase de hoy». Muestra los bloques, los minutos y
   un botón. Se elige 15, 30 o 60 minutos, y se recuerda.
2. **La clase:** los bloques van seguidos, con los ejercicios que ya existen. Entre uno y otro, una
   pantalla corta dice qué viene y por qué. No hay pantalla de resultados en medio.
3. **Cierre:** qué aprendiste, qué falló y qué vuelve mañana, con cifras reales. Un solo final.

Se puede salir en cualquier momento: la clase se retoma en el mismo bloque hasta que acabe el día. La de
ayer no se arrastra ni se reclama. «Elegir qué practicar» sigue a la vista: la clase propone, no encierra.

### Qué trae cada clase

Minutos calculados con los segundos por palabra que ya usa el selector (`SECONDS_PER_WORD`).

| Bloque | 15 min | 30 min | 60 min |
|---|---|---|---|
| 1. Repasar lo vencido (Tarjetas) | hasta 12 | hasta 24 | hasta 40 |
| 2. Palabras nuevas (Estudiar) | 5 | 8 | 12 |
| 3. Escuchar | 5 | 12 | 20 |
| 4. Usarlas en frases (Completar; Ordenar desde 30) | 5 | 8 + 6 | 12 + 10 |
| 5. Gramática: un solo punto | 3 | 5 | 8 |
| 6. Escribir a mano | — | — | 12 |
| 7. Lo que falló | unas 5 | unas 8 | unas 12 |
| **Total estimado** | **14 min** | **27 min** | **53 min** |

Los bloques 3 y 4 usan las palabras nuevas de hoy y completan con las vistas esta semana.

**La cuenta para HSK 3:** son 500 palabras. En 12 semanas de 6 clases hay que ver unas 7 por clase: alcanza
con la de 30 minutos si HSK 2 ya está firme. Si también hay que ver las 200 de HSK 2, son unas 10 por clase.

### Reglas para decidir

1. **Lo vencido va primero**, lo más atrasado antes (`pickForPractice`).
2. **Las nuevas se ajustan solas:**
   - Si lo vencido no cabe en el bloque 1, van la mitad. Si pasa del doble, ninguna: hoy solo se repasa.
   - Si en la última clase acertó menos del 60 % de las nuevas en los bloques 3 y 4, van la mitad.
   - Si pasó del 90 % en dos clases seguidas, van 2 más, con tope de 12.
3. **De dónde salen las nuevas:** del nivel que eligió al empezar, en el orden oficial. Al terminarlo, sigue
   el siguiente. Lo de niveles anteriores se da por sabido y no se marca como dominado.
4. **Gramática:** el punto con más fallos; si no hay, uno sin practicar. Un punto por clase.
5. **Lo que falló:** primero lo de hoy, preguntado de otra forma (si falló al oírla, ahora la lee). Después,
   lo que «te cuesta» de la memoria.
6. **Un bloque sin material se salta** y no se rellena con más palabras nuevas: la clase dura menos.
7. **Toda decisión se explica en una línea:** «Hoy van 4 nuevas y no 8: tienes 31 por repasar».

El plan se calcula al empezar y se guarda. Si no, al recargar cambiaría a mitad de clase.

### La primera vez

Una sola pregunta: «¿Por dónde empezamos?», con HSK 1, 2 o 3 y una muestra de palabras de cada uno. Sin esto,
quien ya sabe HSK 1 recibiría 你 y 好 como novedad. Se cambia después en Perfil. La prueba de nivel sería otra
propuesta.

### Dos reglas de Ever que esto toca

- **«10 son 10».** Se respeta en cada bloque: el total no crece. «Lo que falló» es un bloque aparte, anunciado
  desde el principio, y no cambia el resultado de los otros.
- **Una pantalla «Mi meta»** se dejó de lado el 2026-12-27. Aquí no vuelve: ni cuenta regresiva ni tablero.

## Dimensiones que entrena

Reconocer, escuchar, leer frases, gramática y, en la de 60, escribir a mano. **No entrena hablar ni conversar**:
el cierre no debe dar a entender que sí. Cuando exista «Habla», entra como bloque.

## Hipótesis y cómo se miden

- **H1. Quitar la elección ayuda a empezar.** Al menos 4 clases por semana durante 3 semanas (`student_classes`).
- **H2. La clase cabe en lo que promete.** Al menos 7 de cada 10 clases empezadas se terminan, y el tiempo activo
  no se aleja más del 25 % del estimado. Si se aleja, se corrige `SECONDS_PER_WORD` con `ms_total`.
- **H3. Volver sobre el error sirve.** De lo fallado en una clase, al menos 6 de cada 10 se aciertan la próxima
  vez que salen, en los 7 días siguientes (`student_answers`).

Con uno o dos usuarios, esto orienta a Ever; no prueba nada en general.

## Contenido

No hace falta contenido nuevo para arrancar. **El límite es la gramática:** en `master` solo hay 12 puntos de HSK 1
con 24 consignas, sin revisión humana. Para una meta de HSK 3, ese bloque se queda corto en unas dos semanas. El
borrador de 153 ejercicios de HSK 1 está en la rama `gramatica-niveles`; HSK 2 y 3 no existen.

## Costo

- IA: cero, salvo la validación de Gramática ya existente (unos USD 0,04 al mes por alumno activo).
- Base: entre 30 y 150 filas pequeñas por clase.

## Privacidad

El apartado «Lo que guarda tu práctica» ya cubre las respuestas; conviene añadir «y en qué te equivocas». Nada
sale a terceros. `student_answers` y `student_classes` entran en «Exportar» y en el respaldo, y se borran con la cuenta.

## Camino técnico

**Etapa A, la memoria (invisible para el alumno):**

- Migración: `student_answers` y `student_classes`, con RLS y sin permisos para `anon`. Primero `hanzi-dev`, con
  respaldo; en producción, antes del push.
- `usePracticeSession`: `answer(hit, detail?)` manda el detalle a una acción nueva, `recordAnswer`. Si falla, la
  práctica sigue igual. Emparejar usa su cola sin conexión (`outbox.ts`).
- `src/lib/answer-errors.ts`: clasificar errores y decidir qué «te cuesta». Lógica pura, con pruebas unitarias.
- Tests que fijen que «Palabras dominadas» y «te cuestan» no cambian.

**Etapa B, la pantalla «Lo que te cuesta»** en Diagnóstico. Necesita una o dos semanas de datos.

**Etapa C, la clase, como piloto en `/lab/clase`** con la franja de laboratorio y con sesión:

- `src/lib/class-plan.ts`: las reglas de arriba, puras y con pruebas.
- `student_classes`: día, minutos, plan guardado, bloque actual y fin. Una abierta por día.
- `student_settings`: minutos de clase y nivel de partida.
- Los ejercicios reciben `onFinish`: dentro de la clase avisan al terminar en vez de mostrar `PracticeResults`.

**Etapa D:** reemplazar «Hoy te toca» en el inicio, con otro GO y después de usar el piloto.

La etapa A conviene hacerla cuanto antes: lo que no se guarda hoy no se recupera después.

## Riesgos

- **Que se sienta como tarea.** Por eso se puede salir, no hay castigo y se dice por qué toca cada cosa.
- **Que se acumule el repaso** si se falta una semana. La regla 2 corta las nuevas; el tope del bloque 1 evita una
  clase eterna.
- **Una red lenta entre bloques.** El siguiente se pide mientras se hace el actual.

## Preguntas abiertas

1. ¿El bloque «Lo que falló» dentro de la clase está bien con «10 son 10»? Recomendado: sí, por ser aparte.
2. ¿Los minutos por defecto? Recomendado: 30, que es lo que pide la cuenta de HSK 3.
3. ¿Clases de más de 60 minutos? Tu prompt habla de 90 a 120. Recomendado: no; mejor una segunda clase el mismo
   día, solo de repaso y escucha.
4. ¿Se integran antes los pilotos «Escucha la frase» y «Teclea la palabra»? Recomendado: después. Entran como
   bloques sin cambiar el diseño.

## Fuera de alcance

Conversación, corrección de frases libres, prueba de nivel, simulacro, resumen semanal con IA, avisos al celular y
cualquier vista para la docente.

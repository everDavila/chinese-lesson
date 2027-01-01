# Brief — «Clase de hoy» y la memoria de errores

Propuesta del 2026-12-27. GO de Ever para el brief y el prototipo, y después para programar el piloto.
**Actualizado el mismo día** con lo que ya está hecho: memoria de errores, tandas, «Corregir mi chino», «Frases», «Teclear»
y la gramática de HSK 1. Lo nuevo está resumido en «Qué cambió». Prototipo jugable del recorrido (privado de Ever): https://claude.ai/artifact/1VkN65YgAqf5QuxmSCKFmk

**Decidido por Ever (2026-12-27):** sin conversación por voz (la practica con nativos o ChatGPT). Evaluar el audio del alumno («Habla») sí sigue en pie.

**Estado:** la pieza 1 (memoria y «Lo que te cuesta») está hecha en la rama `memoria-errores`; el diseño final está en su código y en `BITACORA.md`. La pieza 2, la clase, está programada como piloto en `/lab/clase` (rama `clase-de-hoy`, GO de Ever del 2026-12-27) y está lista para integrar. Donde este brief y el código difieran, manda el código. La etapa D sigue sin GO.
Análisis del que sale: https://claude.ai/artifact/5RpFkG9VEnr2eAd6cUKSbn

## Qué cambió (2026-12-27)

| Antes | Ahora |
|---|---|
| 8 nuevas en orden oficial (alfabético) | **Una tanda de 10** que forma frases; en la clase de 15, media tanda |
| Frase al azar en cada ejercicio | La que mejor junta las palabras de hoy con las ya vistas |
| Sin producción propia | Bloque **«Tu frase»**: 2 frases con palabras de hoy, corregidas |
| 24 consignas de gramática | 153 ejercicios de HSK 1, **pero solo sirven los que usan palabras conocidas** (regla 4) |
| Escuchar y Completar | Entran «Frases» y «Teclear» en la clase de 60 |

## Tesis

Hoy Renshi es un buen gimnasio sin entrenador: hay 11 ejercicios y el alumno decide cuál, con qué
palabras y cuántas. Un profesor hace dos cosas que faltan: **recuerda en qué te equivocas** y **decide
qué toca hoy**. Las dos se hacen con reglas. No llaman a la IA, salvo la validación que Gramática ya usa.

Son dos piezas y van en este orden, porque la segunda se alimenta de la primera:

1. **Memoria:** cada respuesta guarda qué se preguntó, qué se eligió y qué tipo de error fue.
2. **Clase de hoy:** un botón que arma y conduce la sesión completa.

## Pieza 1: la memoria (hecha)

Tabla `student_answers`, aparte de `student_events` para no mover las cifras que el alumno ya ve. «Lo que te cuesta»
entra con 3 fallos en 2 días distintos y sale con 3 aciertos seguidos. Lógica en `src/lib/answer-memory.ts`.

Desde el piloto, cada respuesta dada en una clase guarda cuál fue (`class_id`).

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
| 1. Repasar lo vencido (Tarjetas) | hasta 10 | hasta 20 | hasta 30 |
| 2. Palabras nuevas (Estudiar) | 5 (media tanda) | 10 (una tanda) | 10 |
| 3. Escuchar; «Frases» en la de 60 | 5 | 10 | 10 + 10 |
| 4. Usarlas (Completar; Ordenar desde 30; Teclear en 60) | 5 | 10 + 6 | 15 + 10 + 10 |
| 5. Gramática: un solo punto | 2 | 4 | 8 |
| 6. Escribir a mano | — | — | 8 |
| 7. Tu frase (Corregir mi chino) | 1 | 2 | 4 |
| 8. Lo que falló | unas 4 | unas 5 | unas 10 |
| **Total estimado** | **14 min** | **29 min** | **57 min** |

Los bloques 3, 4 y 7 usan la tanda de hoy y completan con lo visto esta semana. Más de 10 nuevas por clase no: en la de
60 el tiempo extra va a usarlas, no a sumar más. «Tu frase» se calcula a 90 segundos, sin medir todavía.

**La cuenta para HSK 3:** a una tanda por clase, HSK 2 y 3 son 700 palabras, 70 clases. Con 6 por semana son casi 12
semanas: llega justo a fines de marzo de 2027, sin margen para clases con media tanda. Desde cero serían 100 clases.

**Corrección (2026-12-29):** esa cuenta supone una tanda entera en cada clase, y no pasa: al crecer el repaso, casi todas llevan media.
Simulado con las reglas reales desde 96 palabras vistas y sus repasos vencidos, a 92 días, con 85 % de acierto y clase diaria:

| Clase diaria | Palabras vistas, de 1000 | Con 7 días o más de intervalo |
|---|---|---|
| 15 min | 230 a 280 | 130 a 190 |
| 30 min | 280 a 380 | 200 a 330 |
| 60 min | 380 a 460 | 300 a 390 |
| Dos de 30 min | 510 a 710 | 380 a 630 |

El rango va de 34 a 20 segundos por tarjeta. No cuenta las que ya sepa y pase en «¿Ya las sabes?», que suben el total. Es un modelo, no una
predicción.

### Reglas para decidir

0. **En prueba, solo en `/lab/clase`: la clase abre con frases de oído** (2026-12-31; Ever decide después de usarla): 5 en las de 15 y 30, 10 en la de 60, con lo que toca volver a oír y
   sin palabras del repaso de ese día, que quedarían adivinadas. Ocupa el sitio de lo que se oía después: no alarga la clase. Con menos de
   cuatro palabras posibles, va como antes, con el repaso primero.
1. **Lo vencido va primero**, lo más atrasado antes (`pickForPractice`). Con tope de tiempo (2026-12-29): un tercio de la clase; lo que
   falta queda para otra y nunca se corta una tarjeta abierta.
2. **Las nuevas van por tandas enteras o medias:**
   - Si lo vencido no cabe en el bloque 1, va media tanda. Si pasa del doble, van 2 (2026-12-29; antes, ninguna) y el rato que
     sobra es repaso. Ninguna solo con más de 15 clases de repaso por delante.
   - El rato de las nuevas que no van se usa en más repaso (2026-12-28), sin alargar la clase: hasta 20, 40 o 50
     palabras en las de 15, 30 y 60 minutos.
   - Si en la última clase acertó menos del 60 % de las nuevas, va media.
   - Media tanda se completa en la clase siguiente, antes de abrir otra.
3. **De dónde salen las nuevas:** del nivel que eligió al empezar. HSK 1 en el orden de `contenido/tandas-hsk1.json`;
   HSK 2 y 3, en el oficial **hasta que tengan tandas**. Lo anterior se da por sabido y no se marca como dominado.
4. **Gramática: solo con palabras que conoce.** Se elige el punto con más fallos («Lo que te cuesta» ya junta los de Gramática y
   los de Corregir) entre los que tengan al menos 2 ejercicios cuyas palabras ya vio; si no, uno sin practicar. Se
   acepta una palabra desconocida por frase, con su significado a la vista. Si no hay ninguno, el bloque se salta.
   Un ejercicio que se queda sin salir vuelve cuando se aprendan sus palabras.
5. **Tu frase** pide dos palabras de la tanda de hoy y va casi al final: primero las oye, las lee y las ordena. Se puede saltar.
   Si la IA no responde, el bloque se salta y se dice.
6. **Lo que falló:** primero lo de hoy, preguntado de otra forma (si falló al oírla, ahora la lee). Después,
   «Lo que te cuesta».
7. **Un bloque sin material se salta** y no se rellena con más palabras nuevas: la clase dura menos.
8. **De oído, primero lo que toca volver a oír** (2026-12-28). Reconocer una palabra al leerla no dice nada de oírla, así que
   lleva su propia cuenta: 1, 3, 10, 30 y 90 días según los días seguidos que la acertó de oído; un fallo la reinicia.
   Las vencidas se alternan con las que ya vio y nunca oyó en un ejercicio. Las palabras de hoy llenan lo que sobre: ya
   suenan al enseñarlas y se preguntan de oído en la clase siguiente. Fallar de oído no baja la tarjeta de lectura que ya se
   ganó sus días: solo reinicia la cuenta del oído.
9. **Toda decisión se explica en una línea:** «Hoy va media tanda: tienes 31 por repasar».

El plan se calcula al empezar y se guarda. Si no, al recargar cambiaría a mitad de clase.

### Clase de ejemplo

https://claude.ai/artifact/HzoaDPTzVb6kTU57h23U55 (privada de Ever). HSK 1, tanda 8 («Estudiar en la universidad»), 30 minutos. Las palabras, frases y
ejercicios salen del repo con estas reglas; el alumno y sus fallos son inventados. Lo que enseñó:

- **Gramática contra vocabulario.** De los 153 ejercicios, con todas las palabras conocidas hay 9 al terminar la tanda 8, 30 en la
  16, 52 en la 20 y 137 en la 30. De ahí sale la regla 4. Conviene escribir ejercicios para las primeras tandas.
- **Frases flojas en algunas palabras.** 学习 solo tiene «我学习» y parecidas. Las 60 frases en revisión arreglan parte.
- **Error de contenido:** 我妹妹上大学 está traducida «Mi hermana mayor va a la universidad»; 妹妹 es la menor. Sin corregir todavía.

### La primera vez

Una sola pregunta: «¿Por dónde empezamos?», con HSK 1, 2 o 3 y una muestra de palabras de cada uno. Sin esto,
quien ya sabe HSK 1 recibiría 你 y 好 como novedad. Se cambia después en Perfil. La prueba de nivel sería otra
propuesta.

### Dos reglas de Ever que esto toca

- **«10 son 10».** Se respeta en cada bloque: el total no crece. «Lo que falló» es un bloque aparte, anunciado
  desde el principio, y no cambia el resultado de los otros.
- **Una pantalla «Mi meta»** se dejó de lado el 2026-12-27. Aquí no vuelve: ni cuenta regresiva ni tablero.

## Dimensiones que entrena

Reconocer, escuchar, leer frases, gramática, escribir una frase propia y, en la de 60, escribir a mano. **No entrena hablar ni conversar**:
el cierre no debe dar a entender que sí. Cuando exista «Habla», entra como bloque.

## Hipótesis y cómo se miden

- **H1. Quitar la elección ayuda a empezar.** Al menos 4 clases por semana durante 3 semanas (`student_classes`).
- **H2. La clase cabe en lo que promete.** Al menos 7 de cada 10 clases empezadas se terminan, y el tiempo activo
  no se aleja más del 25 % del estimado. Si se aleja, se corrige `SECONDS_PER_WORD` con `ms_total`.
- **H3. Volver sobre el error sirve.** De lo fallado en una clase, al menos 6 de cada 10 se aciertan la próxima
  vez que salen, en los 7 días siguientes (`student_answers`).

Con uno o dos usuarios, esto orienta a Ever; no prueba nada en general.

## Contenido

Para arrancar en HSK 1 alcanza. Los 153 ejercicios de gramática y las explicaciones están **sin revisión humana**, así que la
clase no puede salir de `/lab` hasta que se revisen. HSK 2 y 3 ya tienen tandas (ramas `tandas-hsk2`
y `tandas-hsk3`), pero no gramática propia.

## Costo

- IA: solo «Tu frase», USD 0,0009 por frase. Con 2 por clase y 26 clases, unos USD 0,05 al mes. Usa su tope de USD 1 al día.
- Base: entre 30 y 150 filas pequeñas por clase.

## Privacidad

El apartado «Lo que guarda tu práctica» ya cubre las respuestas; ahora también nombra las clases. A
terceros solo sale «Tu frase», que va a DeepSeek como en «Corregir mi chino». `student_answers` y `student_classes` entran en «Exportar» y en el respaldo, y se borran con la cuenta.

## Camino técnico

**Etapas A y B, la memoria y «Lo que te cuesta»:** hechas.

**Etapa C, la clase, como piloto en `/lab/clase`** con la franja de laboratorio y con sesión:

- `src/lib/class-plan.ts`: las reglas de arriba, puras y con pruebas. Reutiliza `study-order.ts`, `sentence-fit.ts` y `correction-tasks.ts`.
- Elegir los ejercicios de gramática por vocabulario conocido, sobre `contenido/gramatica/hsk-1.json`.
- Migración, primero en `hanzi-dev`: `class_id` en `student_answers` y las dos tablas que siguen, con RLS.
- `student_classes`: día, minutos, plan guardado, bloque actual y fin. Una abierta por día.
- `student_settings`: minutos de clase y nivel de partida.
- Los ejercicios leen el contexto `ClassFlow`: dentro de la clase avisan al terminar en vez de mostrar `PracticeResults`.

**Etapa D:** reemplazar «Hoy te toca» en el inicio, con otro GO y después de usar el piloto.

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
4. ¿Tandas de HSK 2 y 3 antes o después del piloto? Recomendado: programar el piloto con HSK 1 y agrupar HSK 2 en
   paralelo, porque la meta de marzo depende de esos niveles.

## Fuera de alcance

Conversación, prueba de nivel, simulacro, resumen semanal con IA, avisos al celular y
cualquier vista para la docente.

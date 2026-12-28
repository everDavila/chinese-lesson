# Brief: preguntar antes de enseñar

**Estado:** propuesta (2026-12-28). GO de Ever solo para la propuesta; programar pide otro GO.
Prototipo: https://claude.ai/artifact/DVRW5qgzqupAvVKFMr3cG4
Nivel de expresividad (D22): Concentración al responder; Acompañamiento al cierre.

## El problema

- Una palabra que ya sabes entra como nueva: gasta 40 segundos y luego repasos.
- Si apruebas un nivel, la clase se salta sus palabras sin comprobarlas. Pueden quedar huecos.
- La idea inicial, dar por sabido un nivel entero, no ahorra tiempo (la clase ya se lo salta) y esconde esos huecos.

## Cómo funciona

1. Antes de las palabras nuevas, la clase pregunta por las que vienen: 12 en la de 15 minutos, 24 en la de 30 y la de 60.
   Se ve el hanzi, sin pinyin ni audio, y se elige el significado entre 4. «No la sé» está siempre a la vista.
2. No se corrige durante las preguntas.
3. Al terminar: cuántas sabía, cuáles aprende hoy y cuáles ya sabía. Si le atinó a una de suerte, la toca y pasa a nuevas.

| La palabra | Qué pasa |
|---|---|
| Acertada | «Ya la sé»: vuelve al mes en el repaso; si la falla, se estudia normal |
| Fallada o «No la sé» | Nueva, hoy o en la próxima clase. No cuenta como error ni va a «Mis errores» |

- Si quedan suficientes falladas de otra clase para hoy, no se pregunta.
- Si hoy no van nuevas por el repaso atrasado, tampoco se pregunta.
- Si las sabía todas, el rato de las nuevas va a repaso, con la regla que ya existe.
- El tiempo sale del hueco de gramática, que no está en la clase de Inicio (unos 90 segundos en la de 15 minutos).

## Lo que dice la simulación

`scripts/simular-comprobacion.mjs`: 90 días, los mismos minutos, 80 % de acierto en el repaso. Palabras que **no sabía** y estudió:

| Alumno | Minutos | Hoy | De a pocas | Todo de golpe |
|---|---|---|---|---|
| Casi no sabe nada | 15 / 30 | 179 / 320 | 173 / 315 | 78 / 233 |
| Medio HSK 1 | 15 / 30 | 143 / 270 | 162 / 304 | 81 / 228 |
| Casi todo HSK 1 y medio HSK 2 | 15 / 30 | 80 / 191 | 136 / 279 | 92 / 234 |

- De golpe sale peor casi siempre: las sabidas vuelven juntas al mes y tapan el repaso.
- Con las sabidas volviendo a los 60 días en vez de 30 casi no cambia, y tarda más en descubrir las acertadas de suerte.
- Es un modelo con acierto fijo. No se simuló la clase de 60 minutos ni la mezcla con niveles anteriores.

## Decisiones para Ever

1. **¿Preguntar también las de niveles aprobados?** Recomiendo que sí, 3 de cada 12.
2. **¿Corregir al momento o al final?** Recomiendo al final, como en la prueba de nivel.
3. **¿Solo leer o también escuchar?** Recomiendo empezar solo con leer. «Ya la sé» valdría solo para reconocer.

## Cómo se haría

- Bloque nuevo `comprobar` en `class-plan.ts`, antes de `nuevas`. Las nuevas se deciden al terminarlo: hoy van fijadas en el
  plan, y es lo más delicado del cambio (también las usan los demás ejercicios y «Tu frase»).
- Pregunta: `src/lib/choose.ts` y la hoja de cuaderno de «Elegir», sin piezas visuales nuevas.
- Migración: añadir `comprobar` a los ejercicios de `student_answers`, para saber qué se preguntó y qué falló. Hay que
  excluirlo de «Mis errores», «Lo que te cuesta», el resumen semanal y el acierto de la clase.
- Sin IA, sin audios y sin costo.
- Probar: unitarias de las reglas y un recorrido con todas acertadas, ninguna, retomar a medias y mucho repaso atrasado.

## Fuera de alcance

Comprobar escritura o tonos, HSK 4 en adelante, y marcar un nivel entero como sabido.

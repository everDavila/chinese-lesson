# Brief: preguntar antes de enseñar

**Estado:** programada en la rama `palabras-ya-sabidas` (GO de Ever, 2026-12-28), con la migración solo en `hanzi-dev`.
Aplicarla en producción pide otro GO, y va **antes** que el código: sin ella la clase se queda en este bloque.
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

## Decisiones de Ever (2026-12-28)

1. **¿Preguntar también las de niveles aprobados?** Sí, 3 de cada 12.
2. **¿Corregir al momento o al final?** Al final, como en la prueba de nivel.
3. **¿Solo leer o también escuchar?** Solo leer, para empezar. «Ya la sé» vale solo para reconocer.

## Cómo quedó hecho

- Reglas (`src/lib/class-plan.ts`): `buildPlan` pone el bloque `comprobar` y deja las nuevas sin decidir (`isUnsettled`);
  `settlePlan` las pone al terminar y rehace los bloques que siguen. Unitarias en `tests/unit/class-plan.test.ts`.
- `settleCheck` (`src/actions/class-today.ts`): marca las sabidas, guarda las respuestas y completa el plan, todo de una vez
  al tocar «Seguir con la clase». Se puede repetir si se corta. Las sabidas vuelven repartidas entre 24 y 36 días.
- Pantalla: `src/components/lab/check-game.tsx`, con la hoja de cuaderno. Lo respondido se guarda en el navegador hasta
  terminar: salir y volver sigue en la misma palabra.
- Las respuestas llevan `exercise = 'comprobar'` y quedan fuera de «Mis errores», «Lo que te cuesta», el resumen semanal
  y el acierto de la clase. Tampoco cuentan como palabras aprendidas.
- Migración `20261228080000_comprobar.sql`: el ejercicio nuevo y permiso para que el alumno complete el plan de su clase.
- Con menos de 4 por preguntar, se enseñan sin más. La clase de `/lab/clase` sigue como antes, con gramática.
- Recorrido: `tests/scripts/ya-las-sabes.mjs` (mitad, todas, ninguna, atraso).

## Fuera de alcance

Comprobar escritura o tonos, HSK 4 en adelante, y marcar un nivel entero como sabido.

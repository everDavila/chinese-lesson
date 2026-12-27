# Brief — «Corregir mi chino»

Propuesta del 2026-12-27, con **GO de Ever para el piloto en `/lab`** el mismo día. Pasar a Practicar pide otro GO. Segunda mejora de «Renshi como profesor particular»,
después de la memoria de errores (`memoria-errores`), de la que depende.

## Tesis

Gramática pide una frase concreta. Aquí el alumno dice lo que quiere, con una palabra que está aprendiendo,
y un profesor le dice qué falló y por qué. Es pasar de reconocer a producir.

## Bucle

1. Salen **dos palabras de la misma tanda** (喝 y 茶), con pinyin y significado: una cosa y lo que se hace con ella o
   cómo es. En HSK 2 y 3, sin tandas todavía, dos que ya salen juntas en una frase del temario. Ver `src/lib/correction-tasks.ts`.
2. El alumno escribe su frase en hanzi. Opcional: «¿Qué quisiste decir?», en español. Sin eso, 我卖了一本书
   está bien aunque quisiera decir «compré».
3. Respuesta: su frase con el cambio marcado, el motivo en una línea (dos como mucho), el pinyin de la
   corregida (lo pone el código, no la IA) y su audio. Si estaba bien, «¡Bien!» y nada más.
4. «Escríbela de nuevo» con la corrección tapada, y a la siguiente.

## Sondeo con la API real (2026-12-27)

30 frases de nivel HSK 1 a 3 escritas para la prueba: 12 correctas, 17 con errores típicos de
hispanohablante (dos de ellas solo se notan sabiendo lo que quiso decir) y una con un intento de manipulación.
Modelo `deepseek-flash`, temperatura 0.

| | Sin razonar | Razonando |
|---|---|---|
| Acierta si está bien o mal | 30 de 30 | 30 de 30 |
| Marca como error algo correcto | 0 | 0 |
| Respuestas con algún defecto al leerlas | 4 | 2 |
| Espera (mediana / máxima) | 0,8 s / 1,0 s | 1,4 s / 2,8 s |
| Costo por frase, hora pico | USD 0,00018 | USD 0,00037 |

Defectos vistos: sin razonar, inventó una regla («con 去 + lugar no se usa 了») y dio dos explicaciones enredadas.
En los dos modos corrigió 我去商店昨天 a 我昨天去商店 sin avisar que falta 了. Razonando, propuso
además 我昨天来的 como versión más natural de 我是昨天来的, que ya estaba bien.
**Límite:** la lectura de las explicaciones la hizo Claude, no un nativo, y son frases cortas y con errores de manual.

**Recomendación:** razonando. La regla inventada es el peor fallo posible en un profesor. Y sin la línea «más natural».

## Costo

- 10 frases al día son unos USD 0,11 al mes por alumno, todo en hora pico.
- Tope propio de USD 1 al día, separado del de Gramática para que uno no apague al otro. Reserva antes de llamar.
- Techo de 100 frases al día por alumno, invisible, solo contra abusos.

## Qué se guarda

- En la memoria de errores: la palabra, si acertó y el tipo de error. **La frase no**, igual que en Gramática.
- La IA elige el punto de gramática de una lista cerrada (了, 把, 比, clasificadores, orden del tiempo…). Con eso
  «Lo que te cuesta» puede decir «了 con 没». Si no encaja en la lista, se guarda sin punto.
- Reportar envía la frase al equipo solo si el alumno lo pulsa.
- Sin caché: las frases libres casi no se repiten.

## Privacidad

A DeepSeek van la frase, la palabra y lo que quiso decir; nunca nombre, correo ni id. Es texto libre, así que el
aviso «no escribas datos personales» va junto al campo. La frase va sin letras latinas. El campo en español no
puede filtrarse así: el aviso es la única defensa. Hay que actualizar `/privacidad`.

## Camino técnico

- `src/lib/free-correction.ts` (instrucciones, lectura y validación, puro y con pruebas) y `src/actions/free-correction.ts`.
- `src/lib/deepseek.ts`: opción de razonar y más tiempo límite (hoy 4 s; pasa a 10 s aquí).
- Migración: reserva y gasto propios, ejercicio `corregir` y tipos de error nuevos en `student_answers`.
- Pantalla con la carcasa de Practicar. Piloto en `/lab` con su franja antes de pasar a Practicar.
- El sondeo pasa al repo como script, para repetirlo si cambia el modelo.

## Fuera de alcance

Voz, chat de varios turnos, corregir párrafos o fotos.

## Lo que cambió al programarlo (2026-12-27)

- **La IA dice primero qué significa la frase** y luego juzga. Sin eso daba por buena 我想喝汤 a quien quiso decir «quiero comer dulces».
- **El punto de gramática lo comprueba el código:** la IA puso «在 + lugar» a una frase sin 在.
- **Al reescribir se tapa la respuesta también en el motivo**, porque la IA suele citarla entera.
- **Sondeo final** (`scripts/sondeo-corregir.mjs`, 42 frases, dos pasadas con las instrucciones definitivas): 40 y 41 aciertos, ninguna falsa
  alarma. Se le escapó una por pasada, de las que piden comparar con lo que quiso decir, y una respuesta se cortó
  por larga (el alumno ve «prueba de nuevo»). No responde igual siempre: hay que mirar varias pasadas.
- **Costo:** USD 0,0009 por frase con la tarifa del tope, unos USD 0,26 al mes con 10 frases al día. Es más del doble de lo
  estimado arriba: instrucciones más largas y más razonamiento. El tope de USD 1 diario da para unas 1100 frases.
- **Espera:** mediana 1,9 s; la más lenta, 7,6 s.

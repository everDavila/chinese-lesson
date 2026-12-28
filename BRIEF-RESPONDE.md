# Brief — «Responde»

Piloto en `/lab/responde`: doce conversaciones, cuatro por nivel, sin guardar avance. GO de Ever el 2026-12-27 para el
primer piloto (una pregunta y una respuesta) y el 2026-12-28 para la conversación de dos turnos, que lo reemplaza.
Pasarlo a Practicar sigue sin GO. Contenido: [contenido/dialogos/muestra.json](contenido/dialogos/muestra.json), en
borrador, sin revisión de una persona que sepa bien chino.

Audio: los primeros turnos tienen la voz de Xiaoxiao. Los 24 textos nuevos (lo que te dicen en el segundo turno y su
respuesta) suenan con la voz del dispositivo; generarlos pide otro GO.

## Para qué

Dimensión: entender y reaccionar. «Escucha la frase» pregunta qué significa lo que oíste; aquí hay que saber qué se contesta.
El HSK 3 clásico trae diálogos en la escucha y pide unir réplicas en la lectura. No se encontró una fuente oficial que
confirme el formato de 2026, así que el ejercicio se justifica por lo que entrena, no por copiar el examen.

## Cómo funciona

1. Suena lo que te dicen; no se ve. «Ver lo que dice» lo muestra y cuenta como ayuda.
2. Eliges entre tres respuestas en chino, sin traducción. El pinyin también cuenta como ayuda, y si queda prendido, cuenta en el turno siguiente.
3. Al tocar una, se corrige: quedan como burbujas lo que te dijeron y tu respuesta, traducidas; si fallaste, la tuya en rojo y debajo la que va. Un porqué de una línea.
4. La otra persona reacciona a la respuesta correcta y contestas otra vez. Al acabar, empieza otra conversación.
5. Al final: cuántas bien, cuántas solo de oído, y las conversaciones completas para escucharlas.

## Reglas de los diálogos

- Dos turnos por conversación. El segundo parte de la respuesta correcta del primero, aunque hayas fallado.
- Sin «Situación»: contar qué quieres decir regalaba la respuesta. La pista solo dice dónde estás y quién te habla en HSK 1, quién te habla en HSK 2 y nada en HSK 3.
- Solo palabras del nivel o menores.
- Las falsas son frases correctas que repiten algo de lo oído, o que fallan por la situación (lo diría la otra persona, responde a otra cosa).
- La correcta cambia de posición sin patrón.
- Una falsa que alguien podría decir de verdad en esa situación no sirve. El validador no lo detecta: lo decide una persona.
- `node scripts/dialogos-validar.mjs` comprueba nivel, pinyin, turnos, pista, porqués y reparto. No comprueba que suene natural.

## Revisión de la profesora

Hoja 4 (`contenido/revision/tanda-4.json`, armada con `node scripts/hoja-dialogos.mjs <salida.html>`): las 12 conversaciones con
18 dudas concretas. Su respuesta llega como «Revisión 4 · …»: T1 y T2 son lo que te dicen, y T1-A, una respuesta con la
letra de su posición en el JSON. En una falsa distingue «suena raro» de «también podría responder».

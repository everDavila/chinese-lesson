# Brief — «Responde»

Piloto en `/lab/responde`: doce conversaciones, cuatro por nivel, sin guardar avance. GO de Ever el 2026-12-27 para el
primer piloto (una pregunta y una respuesta) y el 2026-12-28 para la conversación de dos turnos, que lo reemplaza.
El 2026-12-28 dio GO a sus audios y a preparar el paso a Practicar. Contenido: [contenido/dialogos/muestra.json](contenido/dialogos/muestra.json), en
borrador, sin revisión de una persona que sepa bien chino.

Audio: los 48 textos que suenan (lo que te dicen y la respuesta correcta) tienen la voz de Xiaoxiao en producción.

## Para qué

Dimensión: entender y reaccionar. «Escucha la frase» pregunta qué significa lo que oíste; aquí hay que saber qué se contesta.
El HSK 3 clásico trae diálogos en la escucha y pide unir réplicas en la lectura. No se encontró una fuente oficial que
confirme el formato de 2026, así que el ejercicio se justifica por lo que entrena, no por copiar el examen.

## Cómo funciona

1. Suena lo que te dicen; no se ve. «Ver lo que dice» lo muestra y cuenta como ayuda.
2. Eliges entre tres respuestas en chino, sin traducción. El pinyin también cuenta como ayuda, y si queda prendido, cuenta en el turno siguiente.
3. Al tocar una, se corrige sin que nada se mueva (D50): lo que te dijeron y la respuesta correcta quedan escritos en el diálogo, traducidos; las tres respuestas siguen a la vista con ✓ o ✗, y el porqué de la que elegiste ocupa el sitio de la pregunta. Se subraya lo que une las dos frases, sacado del porqué de la correcta (`linkMarks`): si ese porqué cita en chino las palabras de cada frase, se marcan.
4. La otra persona reacciona a la respuesta correcta y contestas otra vez. Al acabar, empieza otra conversación.
5. Al final: cuántas bien, cuántas solo de oído, y las conversaciones completas para escucharlas.

## En Practicar

- Está en «Comprensión auditiva». Se elige el nivel y salen cuatro conversaciones: primero las que no terminó, luego las que falló y al final las que ya le salieron, de la más antigua a la más nueva. Las tres respuestas se barajan.
- **Solo salen las conversaciones con `"status": "reviewed"`.** Hoy no hay ninguna, así que el ejercicio no se ve. Al marcar la primera, aparece solo, con los niveles que tengan alguna.
- Guarda la primera respuesta de cada turno en `student_answers` (`exercise` `responde`, `item` «conversación#turno»), con lo elegido y lo esperado si falló, y suma tiempo a la sesión. No toca el repaso de palabras y no entra en «Lo que te cuesta» ni en «Mis errores»: el fallo no es de una palabra.
- «Hacerlas otra vez» no guarda. Usar «Ver lo que dice» o el pinyin no se guarda; solo se cuenta en el resumen.
- `/lab/responde` sigue igual, sin sesión y con los borradores.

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

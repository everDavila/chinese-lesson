# Brief — «Responde»

GO de Ever el 2026-12-27 para el piloto en `/lab/responde`: doce diálogos, cuatro por nivel, sin guardar avance, sin
audios nuevos de Azure. Los 42 audios de Xiaoxiao (21 textos, normal y lento) se generaron el mismo día, con otro GO. Pasarlo a Practicar sigue sin GO. Diálogos:
[contenido/dialogos/muestra.json](contenido/dialogos/muestra.json), en borrador, sin revisión de una persona que sepa bien chino.

## Para qué

Dimensión: entender y reaccionar. «Escucha la frase» pregunta qué significa lo que oíste; aquí hay que saber qué se contesta.
El HSK 3 clásico trae diálogos en la escucha y pide unir réplicas en la lectura. No se encontró una fuente oficial que
confirme el formato de 2026, así que el ejercicio se justifica por lo que entrena, no por copiar el examen.

## Cómo funciona

1. Suena lo que te dicen; no se ve. «Leer lo que dice» lo muestra y cuenta como ayuda.
2. Eliges entre tres respuestas en chino, sin traducción. «Mostrar pinyin» también cuenta como ayuda.
3. Al corregir se ve todo traducido y cada respuesta dice por qué sí o por qué no. «Escuchar el diálogo» une las dos partes.
4. Al final: cuántas bien, cuántas solo de oído, y los diálogos completos.

## Reglas de los diálogos

- Solo palabras del nivel o menores.
- Las falsas son frases correctas que repiten algo de lo oído, o que fallan por la situación (lo diría la otra persona, responde a «gracias»).
- Una falsa que alguien podría decir de verdad en esa situación no sirve. El validador no lo detecta: lo decide una persona.
- `node scripts/dialogos-validar.mjs` comprueba nivel, pinyin, porqués y reparto. No comprueba que suene natural.

## Para la segunda hoja de la profesora

- `h1-te`: ¿谢谢，我想喝水。 suena a rechazo amable, o hace falta 不用了?
- `h2-rebaja`: ¿quien vende diría 对不起，已经很便宜了。?
- `h2-tarde`: ¿es natural 没关系，电影还没开始。?
- En los doce: ¿alguna de las falsas también podría valer?

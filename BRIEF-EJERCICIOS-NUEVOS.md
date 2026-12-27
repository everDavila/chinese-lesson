# Brief — Ejercicios para las dimensiones que faltan

Propuesta del 2026-12-27. **GO de Ever el mismo día para «Escucha la frase» y «Teclea la palabra»**: pilotos en
`/lab/escucha-la-frase` y `/lab/teclea-la-palabra`. El resto sigue sin GO. Sale de cruzar
[docs/DIMENSIONES-DEL-APRENDIZAJE.md](docs/DIMENSIONES-DEL-APRENDIZAJE.md) con lo que hay hoy en
Practicar. Son ejercicios, no juegos: misma carcasa, mismo panel, «10 son 10».

Prototipo jugable (privado de Ever): https://claude.ai/artifact/1jT9zLgU6JaxMUUgAfYFZn

## Qué se propone

| Ejercicio | Dimensión | Qué hace el alumno | Material |
|---|---|---|---|
| **Escucha la frase** | Escuchar | Oye una frase y elige su significado entre tres | Listo |
| **Teclea la palabra** | Teclear con pinyin, producir | Ve la frase con hueco y la traducción; escribe el pinyin y elige cada carácter | Listo |
| **Responde** | Interacción | Oye una pregunta y elige la respuesta que encaja | Preguntas sí; respuestas por escribir |
| **Lee un texto corto** | Leer textos | Lee 3 o 4 frases sin pinyin y contesta | Por escribir |
| **Corta la frase** | Segmentar | Toca entre caracteres donde termina cada palabra | Casi listo: revisar cortes |
| **Habla** | Producir tonos | Di la palabra | Ver [BRIEF-HABLA.md](BRIEF-HABLA.md) |

## Material contado (producción, solo lectura, 2026-12-27)

`scripts/material-ejercicios.mjs`, frases HSK 1–3 distintas:

- 2655 frases; todas con audio de Xiaoxiao y traducción al español. Ninguna tiene revisión nativa.
- 516 son preguntas.
- 2402 se parten en tres piezas o más con `segment()` de `src/lib/order.ts`.
- 1887 tienen cuatro piezas o más, y 1844 de ellas al menos dos frases parecidas que sirven de
  opción falsa. Este último cálculo se hizo aparte y no está en el script.

## Orden recomendado

1. **Escucha la frase** y **Teclea la palabra**: no necesitan contenido nuevo.
2. **Habla**: tiene brief; quedan sus cuatro preguntas abiertas.
3. **Responde** y **Lee un texto corto**: primero una tanda pequeña de contenido revisado.
4. **Corta la frase**: el último; ayuda a leer, pero es el más artificial.

## Reglas por ejercicio

- **Escucha la frase.** Las opciones falsas son traducciones de otras frases que comparten una palabra
  poco común con la correcta, del mismo nivel o menor. Hay que descartar las que también podrían valer
  («Lo encontré» y «Me encontré con él»). El texto chino no se ve hasta responder.
- **Teclea la palabra.** Vale el pinyin sin tonos más la elección de caracteres, o la palabra con
  teclado chino. Solo palabras que aparecen una vez en su frase. En el piloto, el pinyin se corrige al
  comprobar (en el prototipo los caracteres salían solos al acertar y se podía ir probando) y una
  sílaba con un solo carácter posible se rellena sola. Fuera las palabras con erhua (玩儿).
- **Responde.** Una sola respuesta puede encajar. Las falsas repiten palabras de la pregunta.
- **Lee un texto corto.** Palabras del nivel o menores, comprobadas con `level-check.ts`. Sin pinyin
  ni audio hasta corregir.
- **Corta la frase.** Donde hay dos cortes correctos (教室里, 去了) valen ambos. `segment()` falla a
  veces: parte 十分钟 como 十分/钟. No se abre sin revisar los cortes.

## Registro

Hoy los fallos de los ejercicios con opciones se guardan todos como `card`, y los aciertos no dejan
evento. Así no se puede saber si alguien falla de oído o de lectura. Con estos ejercicios conviene
guardar el nombre real del ejercicio, también al acertar. Sin migración: `student_events.exercise` es
texto libre. Antes hay que revisar qué estadísticas cuentan hoy los eventos `card`.

## Para pasar los dos pilotos a Practicar

- Tomar las palabras de la fuente que elija el alumno y guardar avance (hoy no guardan nada).
- «Reportar»: `content_reports.exercise` solo admite los ejercicios actuales; hace falta una migración.

## Preguntas abiertas

1. ¿Pasan primero por `/lab`, como los demás pilotos? Recomendado: sí.
2. ¿Quién revisa el chino de «Responde» y «Lee un texto corto»? Tiene que ser una persona nativa.

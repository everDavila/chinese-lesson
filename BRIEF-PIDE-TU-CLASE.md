# Brief — «Pide tu clase»

GO de Ever el 2026-12-31 para el sondeo con DeepSeek y el piloto en `/lab/pide-tu-clase`. Llevarlo a Inicio pide otro GO.

## Tesis

Quien no sabe navegar Renshi, o necesita el chino para algo concreto, lo dice con sus palabras y sale con una clase
armada. La IA **solo elige** uno de los 100 temas que ya existen (las tandas de HSK 1 a 3): no escribe chino, no inventa
temas y no arma la clase.

Nivel de expresividad: **Acompañamiento** (D22). El alumno está decidiendo, no respondiendo ejercicios.

## Recorrido

1. Escribe para qué lo necesita (200 caracteres) o toca un ejemplo. Un correo, un enlace o un teléfono no se mandan.
2. Sale una de estas respuestas:
   - **Un tema:** título, para qué le sirve, sus palabras nuevas, cuánto tiempo tiene y, si aporta, la siguiente clase.
   - **No hay ese tema:** lo dice y ofrece el más cercano.
   - **No sabe qué estudiar:** su clase de hoy. **Quiere entender de oído:** Frases y Escuchar.
   - **No se entiende:** lo dice y conserva lo escrito.
   - **La IA no responde:** conserva el pedido y muestra los 100 temas, con buscador y su nivel primero.
3. «Empezar» abre una clase normal en `/estudiante/clase`.

## Reglas de la clase pedida (`buildAskedPlan`)

- Enseña solo palabras del tema que no ha visto, con las que más le sirven delante. No pregunta «¿Ya las sabes?».
- 5 nuevas en 15 minutos y 10 en 30 o 60. Con mucho atraso o una última clase floja, 5: la clase de hoy puede bajar a 2 o
  a ninguna, pero aquí el alumno pidió ese tema.
- El repaso y el oído siguen igual. Completar, Ordenar y Tu frase empiezan por las del tema.
- Si ya vio todo el tema, la clase lo usa sin palabras nuevas.
- Solo hay una clase abierta por día. Con otra a medias, se pregunta: seguirla, o cerrarla donde iba y empezar esta.

## Sondeo con la API real (2026-12-31)

Pedidos inventados, modelo `deepseek-flash`, temperatura 0. Lo aceptado se escribió antes de ver las respuestas; en la
segunda ronda se aceptó también «no hay» para entrevista de trabajo y alquiler, que de verdad no están en ningún tema.
`scripts/sondeo-pide-tu-clase.mjs`.

| | Primera versión, sin razonar | Primera versión, razonando | Versión final, sin razonar |
|---|---|---|---|
| Aciertos | 24 de 36 | 24 de 36 (4 respuestas vacías) | 49 de 52 |
| Pedidos escritos después de ajustar | — | — | 16 de 16 |
| Espera mediana / máxima | 0,8 s / 1,3 s | 3,3 s / 11,4 s | 0,9 s / 1,4 s |
| Costo por pedido, tarifa del tope | USD 0,0016 | USD 0,0024 | USD 0,0017 |

- La primera versión elegía bien casi siempre, pero decía «no hay» de más, y su motivo inventaba palabras que el tema no
  trae («andén», «batería»). Por eso el motivo ya no lo escribe la IA: ella señala palabras del tema y Renshi pone sus
  significados. Las que no son del tema se descartan.
- Los tres fallos de la versión final: «contar hasta 100» → «Dinero y años»; «cómo coquetear» → «Buenos y malos ratos»; y
  pedir en un restaurante con HSK 1 → el tema de HSK 2, que también sirve.
- **Límite:** qué cuenta como acierto lo decidió Claude, y ninguno es un pedido de un alumno real.

## Costo y privacidad

- 20 pedidos por alumno y día, y USD 1 al día entre todos: unos 590 pedidos. Tope propio.
- El texto no se guarda ni se registra; solo cuántos pedidos hizo y lo que costó. A DeepSeek van el texto y su nivel. Está
  en la página de privacidad.

## Al integrar

Lleva la migración `20261231000000_pide_tu_clase.sql`: primero en producción (respaldo y GO de Ever), después el código.
Usa `DEEPSEEK_API_KEY` y `GRAMMAR_AI_SECRET`, que ya están en Vercel.

## Pendiente

- La entrada desde Inicio, como en el prototipo, cuando Ever apruebe el piloto.
- Probarlo en un celular real y con pedidos de verdad.

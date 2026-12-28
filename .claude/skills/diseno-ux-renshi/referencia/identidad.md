# Identidad de Renshi, para diseñar

> Observado el 2026-12-28 en capturas de producción. Si la pantalla cambió, manda la pantalla.
> Inventario completo: `RENSHI-DESIGN-AUDIT.md`. Tokens: `src/app/globals.css`.

## De qué está hecha

La identidad sale de **escribir chino**, no de «lo chino». Este es el material:

- **El hanzi.** Es imagen y texto a la vez, y aguanta tamaños enormes. Es el protagonista natural.
- **La retícula de caligrafía** (米字格). Sirve para colocar y medir, no de fondo decorativo.
- **El trazo:** orden, dirección, grosor. Da movimiento con sentido.
- **El papel y la tinta** en claro; **carbón, crema y dorado** en oscuro. El oscuro es un estudio de noche,
  no el claro invertido.
- **El sello rojo:** se pone una vez, al final, y autoriza. Muchos rojos en una pantalla le quitan ese valor.
- **Las curvas de los tonos.** Un sistema gráfico propio que casi ninguna otra app aprovecha.
- **Los componentes del carácter:** piezas que encajan y significan algo.
- **Xiaomo**, gota de tinta con sello 墨. Acompaña saludos, vacíos y finales; nunca compite con un hanzi ni tapa un hueco.

La voz es la de un proyecto personal en construcción, hecho por alguien que también aprende: cercana y
concreta, sin eslóganes.

## Pantallas fuertes: qué aprender de ellas

- **Tarjeta (oscuro):** un 不 que ocupa casi todo el ancho sobre su retícula. Una idea, una escala, silencio alrededor.
- **«¿Cómo se lee?»:** la tarjeta es un objeto con marco 回纹; serif grande; el color avisa del modo. Referencia
  acordada con Ever.
- **Capítulo de lectura:** hanzi enorme junto al título y las curvas de tono como ilustración. La tipografía hace de imagen.
- **La radio de Xiaomo:** arte propio, con luz y escena.
- **«Elegir» como hoja de cuaderno** (prototipo aprobado, `design/practicar/elegir/prototipo.html`): la palabra en su
  casilla, las respuestas en una sola cuadrícula, y el fallo enseña la palabra que elegiste.

Se parecen poco entre sí y todas son Renshi. Eso es consistencia sin uniformidad.

## Pantallas flojas: qué evitar

- **Elegir (versión en producción):** un hanzi de unos 60 px dentro de una caja ancha, opciones del mismo peso y media pantalla vacía. Cumple las
  reglas y no tiene idea.
- **Inicio:** la cifra de pendientes sale tres veces en la misma tarjeta (número, «5 tarjetas.», botón).
- **Perfil:** cuatro cifras iguales en una cuadrícula, dentro de otra tarjeta, con dos notas al pie que las explican.
- **Aprender:** rótulo, título, subtítulo y mascota antes de llegar a lo que se puede tocar; luego, tarjetas idénticas.

Son diagnósticos para calibrar el ojo, no encargos: no se rediseñan sin que Ever lo pida.

## Decidido por Ever: se respeta

- Papel, tinta y rojo sello en claro; carbón, crema y dorado en oscuro. Aunque una skill genérica diga que
  crema con serif es «sello de IA», aquí es decisión.
- Colores y tipografías, solo de los tokens. Hanzi en Noto Serif SC; la letra de pincel se probó y se descartó.
- Un color, un significado. El color nunca informa solo. «Fallaste» es siempre `rating-1`; `destructive`, solo borrar.
- **Regla del rojo:** sello solo en la acción principal, una por pantalla, y en la identidad; rojo suave en la palabra
  clave dentro de una frase. Audio, enlaces, barras de avance y pestaña activa, sin rojo.
- La respuesta va en el contenido; el panel solo da el resultado y nunca avanza solo. Al responder, la palabra
  aparece en una oración.
- Si se mide lectura, nada suena antes de responder.
- Ancho del alumno en escritorio: explorar, hasta 1024 px; ejercicios, hasta unos 900 lado a lado o una columna de
  unos 600; lectura, renglones de unos 70 caracteres.
- Practicar no tiene puntos, vidas ni cronómetro. 10 son 10: lo fallado no vuelve a la tanda.
- Todo el texto visible en español neutro.
- De `design/practicar/DIRECCION-VISUAL.md` obligan el color, el feedback, el audio y el cierre. El marco 回纹, el
  rótulo y el título son solo de «¿Cómo se lee?»: cada ejercicio puede tener su carácter.
- La mecánica de los juegos sigue `diseno-juegos-renshi`; Xiaomo, `design/xiaomo/`.

## Abierto: no lo resuelvas por tu cuenta

La auditoría lista las reglas que se contradicen (sección 6.4). Mientras Ever no decida, usa lo de la
derecha y nombra el conflicto en la entrega si tu diseño depende de él:

| Tema | Mientras tanto |
|---|---|
| Zona táctil | 48 px |
| Xiaomo al corregir | No aparece |
| Lo fallado | 10 son 10 |

También están sin decidir: la tipografía de los títulos (hoy hay tres) y el color del botón principal en oscuro
(rojo en Inicio, dorado en el resto). Por defecto, `font-display` y `primary`.

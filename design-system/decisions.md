# Registro de decisiones de diseño

Solo Ever cambia un estado a **Aprobado**. «Pendiente» es una propuesta: no autoriza a tocar el código ni el
estándar. El origen de D01 a D07 es la sección 6.4 de [RENSHI-DESIGN-AUDIT.md](../RENSHI-DESIGN-AUDIT.md).

## Aprobadas

| ID | Decisión | Fecha | En el código |
|---|---|---|---|
| D01 | «Fallaste» se pinta solo con `rating-1`; `destructive` es solo para borrar. Excepción: texto rojo pequeño sobre fondo claro, por contraste | 2026-12-28 | Falta «¿Cómo se lee?» |
| D02 | **Regla del rojo.** Sello: la acción principal, una por pantalla, y la identidad. Rojo suave (`keyword`): la palabra clave en una frase. `rating-1`: fallaste. `tone-1`: solo el pinyin. Audio, enlaces, barras de avance y pestaña activa, sin rojo | 2026-12-28 | Falta; módulo por módulo |
| D03 | **Ancho del alumno en escritorio según la tarea:** explorar, hasta 1024 px; ejercicios, hasta unos 900 px lado a lado o una columna de unos 600; lectura, renglones de unos 70 caracteres | 2026-12-28 | Falta comprobar pantalla por pantalla |
| D06 | **10 son 10:** en Practicar lo fallado no vuelve a la tanda; reforzar es otra tanda aparte | 2026-12-27 | En producción |
| D07 | **«Elegir» será una hoja de cuaderno** y el marco 回纹 queda solo para «¿Cómo se lee?». Cada ejercicio puede tener su carácter | 2026-12-28 | En producción |
| D04 | **Zona táctil:** 48 px para lo principal al estudiar; 44 px como mínimo en lo secundario | 2026-12-28 | «Elegir» cumple; falta revisar las demás |
| D05 | **Xiaomo no aparece al corregir.** Sale al final de la práctica, en el saludo, en la carga y en las pantallas vacías | 2026-12-28 | En producción |
| D08 | **«Clasificador»** en todo el contenido, no «palabra de medida» | 2026-12-28 | Contenido en producción. Faltan 64 significados en la base de producción (pide GO) |
| D10 | **Hanzi en las respuestas de «Elegir»:** las cuatro iguales y menores que la pregunta; 34 px en móvil, 44 como máximo en escritorio | 2026-12-28 | En producción |
| D11 | **Mensaje al fallar en «Elegir»:** algo que enseñe: el matiz que compara las dos palabras, lo que comparten o qué era | 2026-12-28 | En producción |
| D12 | **Círculo de selección en «Elegir»:** vacío en cada casilla; ahí cae ✓ o ✗ | 2026-12-28 | En producción |
| D22 | **Tres niveles de expresividad en un solo sistema:** Concentración, Acompañamiento e Inmersión. Obligatorio: toda propuesta de interfaz dice qué nivel usa y por qué. Cambia la expresividad, no las reglas. Ver [foundations.md](foundations.md) | 2026-12-28 | Regla de diseño. No autoriza una migración ni a rediseñar pantallas |
| D23 | **Paper & Ink** es la dirección artística de Renshi. Aprobada como dirección, no cada detalle | 2026-12-28 | «Elegir», en producción; las demás, una por una |
| D28 | **La cuadrícula editorial no se exige a todo Practicar.** Se valida en reconocimiento, donde sea pedagógicamente adecuada. Diálogos, escritura, escucha y otros pueden tener composición propia, con los fundamentos de Paper & Ink | 2026-12-28 | Regla de revisión, en [quality-gate.md](quality-gate.md) |
| D29 | **«Estructura de la frase» es un texto anotado** (Concentración): hanzi en tinta y grandes; la línea bajo cada palabra lleva el color de su clase (`--grammar-*`) y donde se corta termina el grupo; la nota señala la palabra elegida; «Recuerda» sin recuadro, con lo que cambia subrayado | 2026-12-28 | En producción. Prototipo: `design/practicar/estructura-frase/prototipo.html` |
| D30 | **Resumen de práctica como página de cuaderno** (Acompañamiento): en tinta lo logrado, hueco lo que falta reforzar. Los significados siguen a la vista, también en las correctas. Si falta por recuperar más de la mitad, Xiaomo acompaña con su pose tranquila en vez de celebrar | 2026-12-28 | En producción. Maqueta: `design/niveles/acompanamiento.html` |
| D31 | **«La última puerta»:** al fallar, el juego espera a que el alumno toque «Siguiente»; la escena es de noche también en el tema claro | 2026-12-28 | En producción. Lo demás de `design/niveles/inmersion.html` sigue sin aprobar |
| D32 | **«Escuchar» compara sonidos** (Concentración: el alumno decide solo con el oído). Las opciones suenan parecido a la respuesta y salen de la tanda o de palabras que ya vio. Antes de responder, un botón redondo sobre cinco cuerdas que vibran al sonar. Al fallar, «Sonó» y «Elegiste» frente a frente: en tinta lo que cambia, en gris lo que comparten, y la frase de abajo dice qué cambia | 2026-12-28 | En producción. Prototipo: `design/practicar/escuchar/prototipo.html` |
| D33 | **Parejas que solo cambian de tono en «Escuchar», desde HSK 2** (买 / 卖). Salen cuando el alumno ya vio diez palabras de HSK 2 o más; una por pregunta como mucho, y no siempre, para que no se adivine. Sin tono neutro ni parejas que el tercer tono iguala | 2026-12-28 | Ever eligió HSK 2; los estudios no fijan un nivel. En producción |
| D35 | **«Completar» como hoja de cuaderno** (Concentración: una sola decisión, qué palabra cabe). La frase manda; el hueco mide lo que la opción más larga y, al responder, la palabra correcta va a su sitio. Cuatro opciones del mismo tipo de palabra, de la tanda o ya vistas; nunca una que también valdría. La traducción se ve siempre. Una frase que es solo el hueco no se usa si hay otra | 2026-12-28 | En producción. Prototipo: `design/practicar/completar/prototipo.html` |
| D36 | **«Ordenar» como renglón de cuaderno** (Concentración: una sola decisión, qué va antes). La frase se escribe en un renglón con cursor; cada palabra tiene su casilla fija y al usarla queda el hueco. Al fallar, en rojo con ✗ solo lo que hay que mover; esas palabras viajan a su sitio en la respuesta, que ocupa las casillas ya vacías, con el porqué. En escritorio, una columna de hasta 900 px. Desde HSK 2 se prefieren frases de cuatro piezas o más. Las comas se ven al corregir | 2026-12-28 | En producción. Prototipo: `design/practicar/ordenar/prototipo.html`. Las notas del porqué no las revisó la profesora |
| D37 | **Metas de una conversación** (Acompañamiento: orientar sin convertirlo en puntaje). Bajo el título, una línea de tres tramos que se pintan en dorado al cumplir cada meta, y «N de 3 metas» arriba a la derecha. Debajo, la lista «Metas de la conversación», que se ve al empezar y sube con la conversación: solo el título y los tramos quedan fijos, para que con el teclado abierto quede conversación a la vista (ajuste de Ever, 2026-12-29). En la lista, check del tono de acierto la cumplida, punto dorado y negrita la que sigue, punto gris lo que falta. Sin tachar ni marcar a mano: la marca la pone la IA y el código la confirma. Al terminar antes, lo pendiente queda gris y «te espera si repites la escena» | 2026-12-29 | Programada en la rama conversa |
| D38 | **Asistencia conversacional progresiva** y **Xiaomo como tutor** (Acompañamiento). La interlocutora habla en chino y no corrige; Xiaomo enseña aparte, en una tarjeta a todo el ancho que no es burbuja: «Xiaomo te ayuda», qué le preguntan, un molde con hueco y «Ver un ejemplo». Escalones: 1.º ella reacciona; 2.º la reformula más simple; al 3.º intento entra Xiaomo sin llamar a la IA. Sin IA también: frase repetida, un carácter repetido y letras latinas (ofrece «Ayúdame a decirlo en chino»). La cara de Xiaomo es un recorte provisional del ícono aprobado: falta un recurso de solo la cabeza. Matiza D05: ayudar a armar la respuesta no es corregir | 2026-12-29 | Programada en la rama conversa |
| D39 | **«Pinyin» como renglón de cuaderno** (Concentración: una sola cosa, recordar cómo suena y escribirlo). Se escribe en el renglón de cuatro líneas de los cuadernos chinos (四线三格), bajo la palabra en casillas. Cuatro botones de tono junto a «Comprobar», encima del teclado; tocar el activo lo quita, y «ni3» se convierte al momento. Al fallar, en rojo con ✗ solo la sílaba que falló, con la correcta debajo y el motivo; el pinyin va en tinta, sin color por tono. Escribir yī o bù donde 一 y 不 cambian de tono vale, con una nota de cómo suenan ahí | 2026-12-29 | Programada en la rama `pinyin-cuaderno`. Prototipo: `design/practicar/pinyin/prototipo.html` |
| D40 | **«Tonos» como renglón de cuaderno** (Concentración: una sola cosa, decidir con el oído qué tono lleva cada sílaba). La voz arriba, la palabra sin tonos en el renglón de cuatro líneas y un solo juego de cinco teclas (ā á ǎ à a) abajo; al poner un tono pasa a la sílaba siguiente y se puede volver a cualquiera tocándola. El significado y los hanzi salen al corregir. En rojo solo la sílaba que falló, con la correcta debajo, el motivo y la oración. Si el tono elegido da otra palabra real, se pueden oír las dos (买 / 卖). Entran las palabras con 一 y 不: se pregunta lo que suena, así que aquí yī por yì es fallo y se explica (en Pinyin, D39, vale). Las teclas llevan marcas y no curvas: D34 sigue pendiente | 2026-12-29 | Programada en la rama `tonos-cuaderno`. Prototipo: `design/practicar/tonos/prototipo.html` |
| D41 | **«Parejas» como tabla de cuaderno** (Concentración: una sola cosa, reconocer y unir). Renglones de alto fijo, el hanzi a la izquierda y la primera acepción grande a la derecha. Sobra un significado por ronda, para que la última pareja no salga por descarte; al final dice de quién era. Al fallar, las dos quedan en rojo hasta el siguiente toque y se dice qué no es. Al acertar, el renglón se une y debajo sale la oración con audio. La ronda espera a «Siguiente» | 2026-12-29 | Programada en la rama `parejas-cuaderno`. Prototipo: `design/practicar/parejas/prototipo.html` |
| D42 | **«Frases» como hoja de cuaderno** (Concentración: una sola cosa, oír una frase y reconocer qué significa). La forma es la de «Escuchar»: la voz arriba y tres renglones fijos. Al fallar, la frase que sonó y la elegida frente a frente, con audio, en tinta lo que cambia y en gris lo común. El panel dice la palabra clave con la acepción que se lee en esa traducción; si ninguna es segura, «No era esa» | 2026-12-29 | Programada en la rama `frases-teclear-cuaderno`. Prototipo: `design/practicar/frases/prototipo.html` |

**Dirección preferida, no aprobación de detalle:** Paper & Ink para Practicar (retícula contigua, líneas finas, serif y
hanzi protagonista). A Ever le gusta su personalidad; qué otros ejercicios la adoptan se decide uno por uno.

## Pendientes

| ID | Tema | Propuesta |
|---|---|---|
| D09 | Nombre corto de 次 | «Clasificador de veces» (prototipo) o «de frecuencia» (catálogo). Que lo vea la profesora |
| D13 | Tipografía de los títulos | Source Serif 4 en títulos de página; Inter en la interfaz; Noto Serif SC solo para hanzi |
| D14 | Barra de avance | Una sola pieza, de 4 px |
| D15 | Radios por función | Control 12; retícula editorial 0; otras superficies, 8 a 16 |
| D16 | Colores de los tonos | Una sola paleta. Hoy hay dos: `--tone-*` y la de `ToneText` |
| D17 | Más anchos por familia | Foco 480; lectura 672 a 768; exploración hasta 1152; ejercicio en dos columnas hasta 980. Va más allá de D03 |
| D18 | Escala tipográfica y de espacio | Las tablas de [foundations.md](foundations.md) |
| D19 | Botón principal en oscuro | Dorado (`primary`) en todas; hoy Inicio usa el rojo sello |
| D20 | Rojo de la dimensión Escritura | En claro es idéntico al sello. ¿Cambia o es una excepción de D02? |
| D21 | Catálogo público en la web | Ver [publication.md](publication.md) |
| D24 | Composición, medidas y variantes de cada nivel | Validarlas con tres pruebas: reconocimiento («Elegir»), resumen de práctica o diálogo, y una escena de juego. Deben reconocerse como Renshi sin el logotipo Ever validó los tres niveles con las tres pruebas (2026-12-28). Las composiciones concretas del resumen y del juego siguen sin aprobar: `design/niveles/acompanamiento.html` y `design/niveles/inmersion.html`; Concentración es «Elegir», en producción |
| D25 | Cierre común de los ejercicios | Un solo final, que distinga evaluación objetiva de autoevaluación. Con 10 palabras y 6 aciertos, 4 para reforzar; los reintentos no suman errores |
| D26 | «Mis errores» por habilidad y tipo de ejercicio | Ampliar lo que ya existe en Practicar. Una palabra difícil, una respuesta oral dudosa o un reporte no cuentan solos como error |
| D27 | Controles de audio, pinyin y reporte | Un mismo lenguaje y tamaño en todos los ejercicios (con D04) |
| D34 | Curvas de tono en «Escuchar» | No se dibujan hasta que la profesora diga si están bien |

## Antes de migrar

La carpeta `chinese-lesson-unslop` tenía 13 archivos sin confirmar de las piezas comunes de Practicar (2026-12-28):
Ever decide qué se hace con ellos antes de tocarlas. No se retiran componentes ni ramas solo por conteos.

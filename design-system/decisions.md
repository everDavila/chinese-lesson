# Registro de decisiones de diseño

Solo Ever cambia un estado a **Aprobado**. «Pendiente» es una propuesta: no autoriza a tocar el código ni el
estándar. El origen de D01 a D07 es la sección 6.4 de [RENSHI-DESIGN-AUDIT.md](../RENSHI-DESIGN-AUDIT.md).

## Aprobadas

| ID | Decisión | Fecha | En el código |
|---|---|---|---|
| D01 | «Fallaste» se pinta solo con `rating-1`; `destructive` es solo para borrar. Excepción: texto rojo pequeño sobre fondo claro, por contraste | 2026-12-28 | Falta «¿Cómo se lee?» |
| D02 | **Regla del rojo.** Sello: la acción principal, una por pantalla, y la identidad. Rojo suave (`keyword`): la palabra clave en una frase. `rating-1`: fallaste. `tone-1`: solo el pinyin. Audio, enlaces, barras de avance y pestaña activa, sin rojo | 2026-12-28 | Falta; módulo por módulo |
| D03 | **Ancho del alumno en escritorio según la tarea:** explorar, hasta 1024 px; ejercicios, hasta unos 900 px lado a lado o una columna de unos 600; lectura, renglones de unos 70 caracteres | 2026-12-28 | Falta comprobar pantalla por pantalla |
| D06 | **10 son 10:** en Practicar lo fallado no vuelve a la tanda; reforzar es otra tanda aparte | 2026-12-27 | En producción. Falta corregir REGLAS-DESARROLLO.md, que aún dice lo contrario |
| D07 | **«Elegir» será una hoja de cuaderno** y el marco 回纹 queda solo para «¿Cómo se lee?». Cada ejercicio puede tener su carácter | 2026-12-28 | Falta GO para programar |

**Dirección preferida, no aprobación de detalle:** Paper & Ink para Practicar (retícula contigua, líneas finas, serif y
hanzi protagonista). A Ever le gusta su personalidad; qué otros ejercicios la adoptan se decide uno por uno.

## Pendientes

| ID | Tema | Propuesta |
|---|---|---|
| D04 | Zona táctil | 48 px para lo que se toca al estudiar; 44 px como mínimo en lo secundario |
| D05 | Xiaomo al corregir | Sin mascota en cada respuesta, como hoy y como dice DIRECCION-VISUAL. Falta corregir AGENTS.md, que aún lo pone en `FeedbackPanel` |
| D08 | «Clasificador» o «palabra de medida» | Una sola palabra en todo el contenido: «clasificador» |
| D09 | Nombre corto de 次 | «Clasificador de veces» (prototipo) o «de frecuencia» (catálogo). Que lo vea la profesora |
| D10 | Tamaño de los hanzi en las respuestas | Las cuatro iguales y menores que la pregunta: 34 px en móvil, 44 como máximo en escritorio. Responde a que Ever los vio muy grandes; falta que apruebe las medidas |
| D11 | Mensaje al fallar | Algo que enseñe en vez de «No era esa»: el matiz ya escrito, lo que comparten las dos palabras o qué era. El catálogo muestra otra opción: «Revisa esta palabra» |
| D12 | Círculo de selección | Un círculo vacío en la esquina de cada casilla, donde luego cae ✓ o ✗ |
| D13 | Tipografía de los títulos | Source Serif 4 en títulos de página; Inter en la interfaz; Noto Serif SC solo para hanzi |
| D14 | Barra de avance | Una sola pieza, de 4 px |
| D15 | Radios por función | Control 12; retícula editorial 0; otras superficies, 8 a 16 |
| D16 | Colores de los tonos | Una sola paleta. Hoy hay dos: `--tone-*` y la de `ToneText` |
| D17 | Más anchos por familia | Foco 480; lectura 672 a 768; exploración hasta 1152; ejercicio en dos columnas hasta 980. Va más allá de D03 |
| D18 | Escala tipográfica y de espacio | Las tablas de [foundations.md](foundations.md) |
| D19 | Botón principal en oscuro | Dorado (`primary`) en todas; hoy Inicio usa el rojo sello |
| D20 | Rojo de la dimensión Escritura | En claro es idéntico al sello. ¿Cambia o es una excepción de D02? |
| D21 | Catálogo público en la web | Ver [publication.md](publication.md) |

## Antes de migrar

La carpeta `chinese-lesson-unslop` tenía 13 archivos sin confirmar de las piezas comunes de Practicar (2026-12-28):
Ever decide qué se hace con ellos antes de tocarlas. No se retiran componentes ni ramas solo por conteos.

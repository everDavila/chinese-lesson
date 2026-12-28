# Foundations · v0.3
Estado: identidad y valores de color, vigentes. Las escalas de tipografía, espacio y radio son propuestas (D13 a D18 en [decisions.md](decisions.md)). Fuente de verdad técnica actual: src/app/globals.css con Tailwind v4, @theme inline, y tema .dark. No reemplazarlo con el CSS de ejemplo.

## Identidad
Renshi es una plataforma de chino en contexto, no un juego infantil ni una herramienta administrativa genérica. Lenguaje de papel, tinta, sello y caligrafía; discreto, contemporáneo, legible y cálido. Tema claro: papel, tinta y rojo sello; oscuro: carbón, crema y dorado. Paper & Ink es la dirección preferida de Practicar: retículas contiguas, bordes finos, serif y composición editorial. Ver editorial-direction.md. Hanzi es el protagonista. Xiaomo es compañero, no profesor ni calificador.

El material sale de escribir chino, no de «lo chino»: el hanzi, que aguanta tamaños enormes; la retícula 米字格 para colocar y medir; el trazo y su orden; las curvas de los tonos; las piezas del carácter; el sello, que se pone una vez y al final. La letra de pincel se probó y Ever la descartó.

## Niveles de expresividad (D22, aprobado)
Renshi es **tranquila para estudiar, cálida para acompañar y viva cuando se juega**, y siempre el mismo producto. Toda propuesta de interfaz dice su nivel.

| Nivel | Intención | Suele servir en |
|---|---|---|
| **Concentración** | Silencio visual, precisión, el chino como protagonista | Reconocimiento, escritura, fichas, lecturas |
| **Acompañamiento** | Calidez, orientación, progreso, celebración puntual | Inicio, Aprender, diálogos, resumen de práctica |
| **Inmersión** | Narrativa, emoción, descubrimiento; arte y movimiento con propósito | Juegos: La radio, La última puerta |

- **Se elige por la intención de la experiencia, no por el módulo.** Practicar puede concentrar durante la pregunta y acompañar en el resumen. Si una pantalla duda entre dos, manda lo que el alumno hace en ese momento.
- **Puede cambiar:** composición, densidad, ritmo, ilustración, movimiento y presencia de Xiaomo.
- **No cambia nunca:** identidad, tokens y su significado, familias tipográficas, botones y navegación, accesibilidad, y lo que significan acierto, error, duda y autoevaluación. Un juego puede dar el resultado dentro de la escena, con el mismo significado y con controles accesibles.
- **No son tres subsistemas:** sin paletas, fuentes, bibliotecas ni formas de evaluar propias de un nivel.

Las composiciones, medidas y variantes de cada nivel están pendientes (D24).

## Colores
Conserva estos valores verificados en el informe:
| Rol | Claro | Oscuro |
|---|---|---|
| background | #F5F1E8 | #101416 |
| foreground | #25221E | #F5E9D6 |
| card | #FFFCF5 | #191F23 |
| primary | #A7352B | #D6AC69 |
| seal | #A7352B | #C34B3D |

**Regla del rojo (D02, aprobada).** Rojo sello: la acción principal, una por pantalla, y la identidad. Rojo suave (`keyword`): la palabra clave en una frase. `rating-1`: fallaste (D01). `tone-1`: solo el pinyin. `destructive`: solo borrar. Audio, enlaces, barras de avance y pestaña activa van sin rojo.

No confundir identidad y semántica: primary para acción principal; seal para marca; destructive para borrar/riesgo; success/error/partial para evaluación; rating para autoevaluación. Crear aliases semánticos de los valores reales del repo después de confirmar contraste, sin cambiar ratings históricos. Las muestras de estado en tokens-preview.css son propuestas exclusivamente de demostración. Dimensiones (--dim-*), tonos, gramática y componentes de hanzi se entienden por contexto y etiqueta; no deben competir entre sí. Color nunca informa solo.

## Tipografía propuesta
Mantener familias vigentes: Inter + Noto Sans SC para UI; Source Serif 4 + Noto Serif SC para títulos editoriales/página; Noto Serif SC para hanzi. No usar la fuente de hanzi para títulos latinos. Títulos de ejercicio: tamaño/contraste sin protagonismo sobre la pregunta china. Nunca usar tipografía de pincel en texto funcional.
| Rol | Tamaño CSS (propuesto) | Uso |
|---|---:|---|
| metadata | 12/18 | dato secundario, no respuesta |
| small | 14/21 | ayuda, etiquetas |
| body | 16/24 | texto funcional y opciones latinas |
| subheading | 20/28 | sección |
| heading | 28–32/1.2 | página, título editorial |
| hanzi sentence | 26–36/1.5 | oración de ejercicio |
| hanzi focus | 112–156/1.25 en aislado, 52–76 en grupo según espacio | carácter o palabra protagonista |
Usar 400–600 para la mayoría. Pinyin con diacríticos, espacio para tonos, sin condensarlo ni separarlo de su hanzi. CSS lang=zh-Hans para fuentes apropiadas cuando aplique. UI trilingüe con i18n vigente, sin texto español codificado.

## Espaciado y superficies (propuesta)
Escala base 4 px: 4, 8, 12, 16, 24, 32, 40, 48, 64. Agrupación interna 8–12, bloques 16–24, secciones 24–40. Radios por función: control 12, superficies editoriales 0 (retícula de Practicar), otras superficies 8–16 según rol, cápsula solo para estado/selector. Radios mayores solo si una referencia aprobada los justifica. Elegir una vez por componente, no por pantalla. Sombra reservada a diálogo, hoja o plano flotante, no a todos los objetos. Orden para separar: espacio → alineación/tipografía → divisor → superficie → borde → elevación.

## Ancho en escritorio (D03, aprobado)
| Uso | Ancho |
|---|---|
| Explorar: Inicio, Aprender, Practicar, Juegos | hasta 1024 px |
| Ejercicio con pregunta y respuestas lado a lado | hasta unos 900 px |
| Ejercicio en una columna | unos 600 px |
| Lectura | renglones de unos 70 caracteres |

## Layout por familia (propuesta D17; mientras tanto vale la tabla de arriba)
| Familia | Máximo orientativo | Uso |
|---|---:|---|
| Foco | 480 px | un hanzi, pregunta breve, pronunciación |
| Ejercicio vertical | 672 px | oración, opciones, diálogo, feedback |
| Ejercicio editorial en dos columnas | 880–980 px | estímulo con cuadrícula contigua de respuesta, escritorio |
| Lectura | 672–768 px de texto | lectura extensa con índice fuera de la columna |
| Exploración | 1024–1152 px | Inicio, Aprender, catálogo, vocabulario, Juegos |
| Docente | fluido según datos | tablas, gestión, presentación |
Móvil alumno primero, docente escritorio primero. Márgenes móviles 16–20; escritorio 24–32. En ejercicio, acción al alcance sin cubrir el contenido; si hay feedback largo, ubicarlo junto a evidencia y no empujarlo al fondo de una pantalla vacía. Evitar un ancho de 480 px universal. Respetar navegación actual (cinco pestañas alumno; desaparecer durante ejercicio). Táctil: objetivo 48 px para acciones principales de práctica, 44 px mínimo de zona de interacción en controles regulares como propuesta a confirmar; añadir hit-area a controles pequeños sin agrandar íconos. No fijar alturas que recorten traducciones.

## Movimiento
Transiciones cortas y funcionales. Respetar prefers-reduced-motion, sin destellos ni bucles innecesarios. Animar audio solo cuando suena; no fingir reproducción ni porcentaje de carga.

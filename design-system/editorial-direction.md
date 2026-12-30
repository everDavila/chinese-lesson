# Paper & Ink · Dirección editorial de Renshi (v0.3)

> **Estado (2026-12-28).** Dirección preferida para Practicar. «Elegir» ya la adopta como hoja de cuaderno (D07); los demás
> ejercicios se deciden uno por uno. Las tres capturas son de la primera ronda del prototipo: después cambiaron el rojo,
> los mensajes de fallo y el tamaño de los hanzi. Lo último está en
> [design/practicar/elegir/prototipo.html](../design/practicar/elegir/prototipo.html). Si algo choca con
> [decisions.md](decisions.md), manda decisions.md.

## Qué hace que «Elegir» funcione
Es el estilo que Ever eligió («me gusta, se ve limpio»). Lo que hay que conservar al llevarlo a otra pantalla es esto, no sus medidas:
- **Una idea concreta:** una hoja de cuaderno, no un conjunto de tarjetas.
- **El hanzi que se pregunta manda** y ocupa su casilla 米字格. Cuando es respuesta, baja de tamaño y manda la pregunta.
- **Las respuestas son una sola cuadrícula,** plana y de bordes compartidos.
- **El fallo enseña:** la casilla que tocaste muestra a qué palabra pertenece ese significado.
- **Color callado:** papel y tinta; un único botón rojo en claro, dorado en oscuro.
- **Serif para el contenido, Inter para los controles.**

Es una guía, no una plantilla: escuchar, escribir o dialogar piden su propia idea con este mismo carácter. El círculo, las medidas y el mensaje al fallar están aprobados para «Elegir» (D10 a D12); en otro ejercicio son una propuesta.

## Paper & Ink y los niveles
Paper & Ink es la dirección artística de todo Renshi (D23). El [nivel de expresividad](foundations.md) (D22) dice cuánto se expresa en cada pantalla. Lo que sigue describe sobre todo **Concentración**. En Acompañamiento quedan el papel, la tinta y la serif, con más aire y calidez; en Inmersión manda la escena, y la cuadrícula de respuestas no se le impone.

Las líneas finas ordenan, pero no bastan para decir que algo se toca: hace falta otra señal, como el círculo de «Elegir», y foco y selección visibles.

## Evidencia y alcance
Ever compartió tres capturas de una nueva propuesta de Practicar y expresó que le gusta la personalidad, aunque necesita ajustes. La dirección se convierte en referencia visual preferida para diseñar Practicar. No se consideran aprobadas todas las medidas, copy, interacciones ni el código. No es una plantilla universal.

La referencia vigente es el prototipo. Estas capturas son su primera ronda:
- references/practicar-editorial-light.webp — móvil, preguntas y correcciones.
- references/practicar-editorial-dark.webp — equivalencia visual oscura.
- references/practicar-editorial-desktop.webp — composición de dos columnas.
El HTML de showcase es una reinterpretación ajustada, no una copia del código original.

## ADN visual (lo que no se debe diluir)
- Carácter de libro contemporáneo, cuaderno de caligrafía y diccionario: retículas de línea fina, composiciones planas, serif editorial y hanzi en primer plano.
- Papel crema en claro; carbón y tinta crema en oscuro. Rojo sello para acción primaria en claro y dorado en oscuro.
- Sección de pregunta y bloque de respuestas con límites claros. No envolver todo en una tarjeta redondeada; no multiplicar tarjetas independientes.
- Caligrafía: retícula de práctica sutil detrás del hanzi cuando el estímulo es el carácter. En bloques de varios caracteres, una retícula por carácter, de tamaño consistente y que se adapte al ancho. No encerrar texto latino ni las respuestas largas en retículas caligráficas.
- Las opciones forman una cuadrícula editorial contigua: 2×2 cuando hay cuatro alternativas visualmente comparables; borde compartido, sin gaps entre celdas, sin radios individuales, fondo neutro. Si hay respuestas largas, complejas o distinta cantidad, usar una lista lineal con divisores. No forzar cuatro columnas en móvil.
- Las celdas tienen contenido alineado según la naturaleza: hanzi cortos centrados; definiciones/explicaciones a la izquierda. Blanco visual intencional, no huecos enormes.
- En móvil: consigna y estímulo en el mismo bloque, luego opciones, feedback y continuar al terminar. Conservar una posición lógica de la consigna (p. ej. al pie del estímulo) si se reconoce bien. El orden semántico debe seguir siendo claro.
- En escritorio: estímulo a la izquierda y respuestas en cuadrícula a la derecha si el contenido cabe; en diálogos o lectura larga usar composición vertical. Acotar la anchura de este lienzo y evitar grandes huecos entre estímulo y resultado.
- Acción primaria con el color y radio del Button existente; los controles pueden ser redondeados porque son controles, no porque todas las superficies deban serlo. Papel recto, controles redondeados, audio en círculo; las respuestas en cuadrícula son papel (D48).

## Ajustes propuestos antes de aprobar
1. Líneas de cuadrícula: 1 CSS px compartido, contraste sutil pero perceptible. No duplicar borde entre celdas. Fondo de hover/foco y selección evidente, además de indicación no cromática.
2. Ritmo interior: 16 px como referencia móvil, 20–24 escritorio. Celdas comparables con min-height orientativa 96 px móvil y 112 escritorio, crecer con texto real; no recortar ni elidir respuestas. Para contenido chino largo, usar tamaños adaptativos y permitir reflujo.
3. Estímulo: hanzi aislado protagonista, escala orientativa 112–156 px en móvil según espacio; 2–4 caracteres 52–76 px ajustables. Hanzi de corrección 32–54 px, pinyin próximo. Título latino corto 42–52 px; definición larga 24–32 px y line-height 1.2–1.35. No reducir tanto como para perder lectura. Verificar dispositivos reales, CJK fonts y zoom.
4. Estabilidad: reservar espacio razonable para contexto y barra de acciones, conservar orden de celdas y anclaje. Corrección puede crecer de forma natural, no esconder información ni forzar misma altura. Evitar saltos bruscos de layout; si cambia el estímulo, mantener reconocimiento de la palabra original.
5. Feedback dentro de celdas: correcta con check/etiqueta, elegida incorrecta con cruz/etiqueta y aclaración breve. Neutras en su lugar, sin atenuar por debajo de contraste. Barra inferior/local con mensaje breve y continuar; no repetir solución. Usar feedback próximo para evitar separación gigante en escritorio.
6. Audio: ubicar junto al término/oración, botones de 44–48 px de interacción, estado real de reproducción; pinyin opcional y pronunciación posterior a responder. No adelantar respuesta accidentalmente.
7. Microcopy: “Revisa esta palabra” / “Casi” si es útil, no alarma genérica. Definición concisa cuando sea pedagógicamente exacta (ej. “clasificador de frecuencia”), detalle después de corregir. No simplificar clasificaciones sin validación lingüística.
8. Accesibilidad: comprobar con teclado, lector de pantalla, objetivo táctil, zoom, tema y textos largos. No depender del color ni fingir que la estética garantiza accesibilidad.

## Familias de composición
- Foco: un carácter/expresión breve; gran retícula, pregunta mínima.
- Reconocimiento: significado → hanzi o hanzi → significado; cuadrícula 2×2 para opciones breves, lista para extensas.
- Frases y diálogos: lectura por bloques, turnos o grupos; divisores y tipografía editorial, no forzar 2×2 ni marco de papel literal.
- Escritura: retícula y trazo con espacio de interacción, controles secundarios.
- Lecturas: voz editorial, texto y notas; sin retícula de respuestas para todo.
- Juegos: escena y metáfora propias, no convertirlos en una página de libro cuando no corresponde.
- Inicio, Aprender, Vocabulario: conservar raíz editorial mediante tipografía, superficies y ritmo; variantes exploratorias. Docente: funcionalidad y densidad adecuada.

## Prioridad para el agente
Si una petición se parece a una pantalla de reconocimiento, abrir primero las tres capturas y el showcase. Evaluar composición antes de inventar variantes. No recurrir automáticamente a cuatro tarjetas redondeadas con sombra, etiquetas decorativas, enormes bloques de error o una cuadrícula de dashboard. Si se necesita desviación justificada, explicar qué problema resuelve. Estas referencias son guía preferida, no autorización para implementar en ramas existentes.

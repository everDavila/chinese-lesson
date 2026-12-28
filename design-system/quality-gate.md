# Control de calidad (antes de dar por terminado un diseño)

Cada tarea UX/UI pequeña requiere revisión acotada. Para una propuesta de pantalla completa: estado inicial, estado más exigente y resultado. Para implementación, renderizar en 360×640 (medida base del alumno en REGLAS-DESARROLLO.md), 390×844, 1024×768 y un escritorio de 1280 o más, claro y oscuro; revisar widths extremas relevantes y textos largos ES/EN/ZH. No capturar todo el sitio. Si navegador no disponible, indicar no verificado.

## Lista de control
- [ ] **Nivel de expresividad declarado** (D22: Concentración, Acompañamiento o Inmersión), con una razón ligada a lo que hace el alumno. La pantalla se reconoce como Renshi sin el logotipo y no inventa colores, fuentes, controles ni significados para su nivel.
- [ ] Un objetivo visible, consigna clara, lectura fluida y énfasis en chino/voz/trazo.
- [ ] Jerarquía: CTA principal inequívoca; opciones y feedback se distinguen de pregunta sin competir.
- [ ] Alineación, espacios, densidad, tipografía y radios coherentes; sin texto cortado o huecos sin función.
- [ ] Identidad Renshi y tokens del tema; sin colores arbitrarios, logos nuevos ni adorno que distraiga.
- [ ] En Practicar, fundamentos comunes de Paper & Ink: papel y tinta, líneas finas, serif, el chino como protagonista y sin tarjetas genéricas sueltas.
- [ ] Cuadrícula editorial (D28): se valida solo en ejercicios de reconocimiento donde ayude a aprender. Diálogos, escritura, escucha y otros pueden tener composición propia; no usar la cuadrícula ahí no es un defecto.
- [ ] Estados relevantes funcionales; no anticipar respuestas, no duplicar solución, no falsas acciones.
- [ ] Corrección accesible integrada a la celda si aplica; orden estable de opciones, texto sin cortes, texto/ícono además de color; foco visible, navegación por teclado, lectura semántica; objetivos táctiles acordados.
- [ ] Contraste de texto WCAG AA como meta: normal 4.5:1, grande 3:1; comprobar contraste real, no afirmar cumplimiento sin prueba.
- [ ] Responsive, sin desbordamientos ni acciones que tapen contenido; movimiento reducido; audio controlable.
- [ ] Componentes reales reutilizados; contenido i18n; no cambios de lógica o tokens no autorizados.
- [ ] Oportunidades de mejora del sistema anotadas; decisiones nuevas registradas como pendientes en decisions.md, y documentación y catálogos al día con lo que Ever aprobó; no tocar cambios ajenos, ramas o recursos aprobados.

## Evidencia
Entregar captura/ruta/estado verificable y 1–3 notas específicas. Comprobar flujos e interacciones, no solo screenshot. Si no se renderizó, declarar “revisión de código únicamente”. No decir “listo” cuando hay errores visuales obvios; corregirlos dentro del alcance. Si el diseño aprobado y el resultado difieren, corregir o explicar la diferencia. Si el usuario pidió prototipo, entregar HTML y guardar versión nueva.

En reconocimiento, probar explícitamente carácter aislado, palabra de cuatro caracteres, significado corto y definición larga; estados inicial, correcto y error en claro y oscuro. Si usa la cuadrícula, comparar en escritorio la columna de estímulo y las opciones, sin huecos grandes. En los demás ejercicios, probar sus propios casos extremos: turnos largos, trazos, audio que falla.

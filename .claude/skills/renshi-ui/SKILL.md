---
name: renshi-ui
description: Aplica la dirección visual, diseño de producto y criterios pedagógicos de Renshi al crear, mejorar, prototipar, revisar o implementar una interfaz, ejercicio, juego, ficha, lectura, feedback o componente. Invocar ante tareas UX/UI incluso si el usuario solo dice "mejóralo", "haz una maqueta" o "rediseña esta pantalla".
---
# Método Renshi UI

Aplica este método a la tarea actual, sin cargar todo el repositorio. Lee las secciones necesarias de:
- design-system/editorial-direction.md y references/practicar-editorial-*.webp: referencia preferida de Practicar; preservar retículas, líneas finas, serif, superficies planas, hanzi y feedback contextual.
- design-system/foundations.md y design-system/design-judgment.md para identidad y criterio.
- design-system/components.md y design-system/learning-patterns.md para composición y estados.
- design-system/decisions.md para distinguir acuerdos de propuestas.
- design-system/quality-gate.md para comprobar la entrega.

## Trabajo
1. **Contexto.** Identifica quién usa la pantalla, objetivo, habilidad, nivel, soporte, estado y restricciones. Lee referencias existentes y la implementación relevante.
2. **Jerarquía.** Encuentra el elemento principal. Elimina ruido, reagrupa contenido, define un orden de lectura y crea contraste por tamaño, espaciado y alineación.
3. **Diseño.** Utiliza componentes y tokens del producto. La coherencia no exige que todas las pantallas tengan la misma composición. En reconocimiento de 4 alternativas, partir de la cuadrícula editorial 2×2 con bordes compartidos; definir excepciones por longitud, tipo y ancho. Elige la familia de layout por tarea. No inventes funciones, logros, ayudas o textos de relleno. Aporta una idea visual memorable si realmente ayuda.
4. **Estados.** Diseña la interacción completa cuando sea pertinente: inicial, selección, comprobación, respuesta, pista, error, progreso y cierre. No adelantes la solución.
5. **Entrega.** Si el usuario solicita maqueta, entrega HTML funcional o prototipo navegable. Si solicita código, usa el stack existente, conserva la lógica y los recursos, no copies CSS de demostración.
6. **Verificación.** Renderiza en móvil y escritorio, claro y oscuro; revisa capturas y funciona el flujo. Si el entorno no permite hacerlo, dilo y limita tu conclusión.
7. **Registro.** Documenta en bitácora las decisiones aprobadas. Las propuestas no cambian reglas vigentes. No sobreescribas archivos ni merges sin permiso.

Cuando una pantalla nueva o un cambio de dirección amerite evaluación independiente, usa el agente renshi-design-director desde la sesión principal. No invoques una cadena de agentes para un cambio menor. En el subagente realiza tú la revisión, sin volverte a invocar.

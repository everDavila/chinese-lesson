# Componentes
> Una pieza es la misma en los tres niveles de expresividad (D22): puede tener variantes, no copias por nivel. Esas variantes están pendientes (D24).
>
> Las piezas de la primera línea existen en el código. Los contratos de la tabla y los nombres nuevos son propuestas. Cuando Ever apruebe uno, se marca aquí **Aprobado** con fecha y ruta.

Reutilizar piezas confirmadas por auditoría: ui/button, practice-shell, answer-option, answer-tone, feedback-panel, practice-results, audio-controls, word-result, tone-text, calligraphy-grid, confirm-dialog, mascot. Los nombres nuevos son propuestas; verificar el repositorio antes de crearlos.

| Componente | Estados y contenido | Criterio de diseño |
|---|---|---|
| Button existente | primary, secondary, ghost, destructive, disabled, busy | una acción principal por contexto; icono + etiqueta si ayuda; no botones de color de marca alternos |
| PageHeader | título, navegación opcional, descripción útil, acción | mismo estilo de título por rol; sin eyebrow que repite la navegación |
| Card / Surface | normal, interactive, selected, disabled | superficie para unidad significativa; en Practicar preferir panel editorial plano y bordes finos, no tarjetas redondeadas separadas |
| EditorialAnswerGrid (propuesta) | 2×2, lista, móvil, escritorio, responsive | compartido entre opciones, borde de 1 px, 0 radio en celda; preservar orden y ampliar con contenido; usar lista si la cuadrícula no es legible |
| SentenceStructure · **Aprobado** 2026-12-28 (D29) · `src/components/student/practice/sentence-structure.tsx` | palabra normal, elegida, foco; nota; «Recuerda»; más frases | texto anotado, sin tarjetas; el color indica la clase de palabra, nunca el grupo; la nota no cambia de alto |
| Progress | sesión continua, segmentada opcional, dominio | un componente, grosor base propuesto 4 px; color por significado, cifra/etiqueta visible |
| SegmentedControl | seleccionado, no seleccionado, foco, disabled | selección distinguible sin color solo, 44–48 px de hit area |
| Field | vacío, foco, error, disabled, ayuda | etiqueta real y error asociado; placeholder no sustituye etiqueta |
| Sheet/Dialog | título, contenido, acciones, cierre | foco, Escape, retorno de foco, scroll interior; hoja móvil solo para acciones/configuración secundaria |
| AudioControl | listo, reproduciendo/pausa, no disponible | botón estable, aria-label, mostrar velocidad/repetir cuando aporten; no rotular “leer” si reproduce audio |
| AnswerOption | idle, selected, correct, incorrect, neutral, disabled | texto estable, alineación según contenido, icono/etiqueta de estado incrustado, contraste y tamaño de hanzi; no traducción si revela respuesta |
| FeedbackPanel | correct, partial, incorrect, info | resultado breve y acción siguiente, explicación en la celda o junto al estímulo cuando corresponda; no repetir la solución en dos sitios |
| Results | aciertos 1.er intento, a reforzar, dominio/evaluación según modelo | datos reales, no XP inventada, una acción siguiente específica |
| Empty/Loading | vacío recuperable, carga, error y reintento | mensaje específico y acción factible; Xiaomo solo cuando aporta |
| Hanzi/Pinyin | lectura, tonos, análisis | componentes semánticos; pinyin siempre marcado y cercano al carácter |

Implementación: usa CSS global con prefijos y variables del tema existentes, CVA si encaja con arquitectura. Evita introducir CSS Modules. No crear un segundo Button, un segundo modelo de evaluación o un nuevo stack de componentes. Verifica versiones en rama real y conflictos de unslop-practicar. Las variantes que no existen requieren una propuesta y aceptación.

**Nuevas variantes propuestas:** CalligraphyFocus (retícula adaptada a longitud), EditorialPrompt (estímulo plano + consigna), AnswerGrid (contigua, sin radios individuales) y ActionBar (resultado corto, reportar si existe, siguiente). Integrar con PracticeShell y AnswerOption existentes, no duplicarlos.

# Registro de decisiones · v0.2
Fuente: auditoría del 2026-12-28, sección 6.4. **Las siguientes son propuestas de ChatGPT para aprobación de Ever; ninguna autorización para cambiar código.** El comportamiento actual no se cambia durante la instalación.

| ID | Conflicto | Propuesta | Estado |
|---|---|---|---|
| D01 | Fallo usa rating-1 o destructive | Alias error semántico a rating-1 existente para feedback; destructive reservado a acciones destructivas. Verificar contraste. | Pendiente |
| D02 | Rojo solo palabra clave o CTA | Separar seal/keyword/primary; mantener primary rojo sello claro y dorado oscuro. Rojo marca no reemplaza feedback ni acción en oscuro. | Pendiente |
| D03 | 480 px universal o anchos de 1000+ | Familias de layout: foco 480, ejercicio 672, lectura 672–768, exploración 1024–1152, docente fluido. Probar pantallas reales. | Pendiente |
| D04 | 48 px mínimo o 44 px en botón | 48 para acciones principales de alumno, 44 para controles regulares; hit area ampliada para iconos. Si Ever prefiere 48 universal, mantener regla previa. | Pendiente |
| D05 | Xiaomo al corregir o no | Mantener feedback sin mascota en cada respuesta, usarla selectivamente en bienvenida, vacíos, resumen y juegos; respeta manifest y arte. | Pendiente |
| D06 | Fallada vuelve una vez o “10 son 10” | Mantener sesión finita de 10 como hoy; refuerzo fuera de la misma tanda, sin alterar algoritmo sin aprobación. | Pendiente |
| D07 | Tarjeta papel para todas las prácticas o solo ¿Cómo se lee? | Paper & Ink como dirección preferida de Practicar a partir de las capturas compartidas: retícula plana y serif para reconocimiento, variantes según tarea para diálogo/escritura. Pulir medidas y aprobar implementaciones antes de migrar. | Dirección preferida por Ever; detalles pendientes |

Otros acuerdos propuestos: título de página Source Serif 4; UI Inter; hanzi Noto Serif SC; normalizar barra de progreso (4 px sesión) y radios por función; unificar paleta de tonos verificando legibilidad; conservar significado de dimensiones, autoevaluación, gramática y feedback. Pendientes de aprobación y pruebas.

Orden recomendado: validar D01–D07 y catálogo, inspeccionar “¿Cómo se lee?” y dos pantallas hermanas; resolver estado local unslop-practicar; crear/reusar piezas intermedias por cambios pequeños; migrar Practicar piloto; continuar Inicio/Aprender/Perfil; luego Vocabulario/Lecturas, marcos de Juegos y docente. No eliminar componentes ni tocar ramas en desarrollo por conteos solamente.

**D08 · Comparación de diseños**: las capturas nuevas prevalecen sobre el ejemplo de tarjetas redondeadas del showcase v0.1 para reconocimiento. No sustituyen decisiones técnicas ni autorizan migrar.

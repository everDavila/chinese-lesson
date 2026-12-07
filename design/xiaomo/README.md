# Xiaomo | Renshi

Estructura inicial. No contiene ilustraciones finales.

Xiaomo es una gota de tinta negra, no un animal.

`design/xiaomo/` guarda originales y referencias; la app no lo consume.
`public/mascot/xiaomo/` guarda solo lo que consume la app.

Aquí (`design/xiaomo/`):
- masters/light y masters/dark: PNG RGBA 1024 × 1024.
- reference: láminas aprobadas y guía visual.

En `public/mascot/xiaomo/`:
- light/{256,512} y dark/{256,512}: WebP con transparencia.
- vector: iconos SVG simplificados, no calco automático.
- motion: animaciones WebP/GIF y Lottie cuando proceda.
- manifest.json: inventario de poses y assets.

Cada pose debe tener composición y escala equivalentes entre temas. Mantener cuerpo negro, collar rojo y sello 墨; en modo oscuro añadir iluminación cálida de borde, sin halo excesivo.

Nombres: xiaomo-{pose}-{theme}-{size}.{ext}. Ejemplo: xiaomo-greeting-dark-512.webp.

Paleta propuesta: tinta #1C1C1C, rojo #B4322B, crema #F5E9D6, dorado #C9A25D. La UI mantiene su acento dorado.

Control de calidad: transparencia real, sin fondos ni texto exterior, márgenes consistentes, legibilidad sobre ambos temas, sello correcto, revisión a tamaño real y peso optimizado.

El manifiesto contiene poses previstas, no archivos disponibles.

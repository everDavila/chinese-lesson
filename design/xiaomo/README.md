# Xiaomo | Renshi

Estructura inicial. No contiene ilustraciones finales.

Xiaomo es una gota de tinta negra, no un animal.

`design/xiaomo/` guarda originales y referencias; la app no lo consume.
`public/mascot/xiaomo/` guarda solo lo que consume la app.

Aquí (`design/xiaomo/`):
- masters: PNG RGBA 1024 × 1024, uno por pose (`default.png`, `thinking.png`…).
- xiaomo.css: halo cálido del modo oscuro con `drop-shadow()`; referencia para el CSS de la app.
- reference: láminas aprobadas y guía visual.

En `public/mascot/xiaomo/`:
- 256 y 512: WebP con transparencia, una sola biblioteca para ambos temas.
- vector: iconos SVG simplificados, no calco automático.
- motion: animaciones WebP/GIF y Lottie cuando proceda.
- manifest.json: inventario de poses y assets.

Mantener cuerpo negro, collar rojo y sello 墨. En modo oscuro el halo cálido se aplica solo con CSS `drop-shadow()`, sin halo excesivo; no se generan variantes oscuras.

Nombres: {pose}.{ext}. Ejemplo: `512/thinking.webp`.

Paleta propuesta: tinta #1C1C1C, rojo #B4322B, crema #F5E9D6, dorado #C9A25D. La UI mantiene su acento dorado.

Control de calidad: transparencia real, sin fondos ni texto exterior, márgenes consistentes, legibilidad sobre fondo claro y oscuro, sello correcto, revisión a tamaño real y peso optimizado.

El manifiesto contiene poses previstas, no archivos disponibles.

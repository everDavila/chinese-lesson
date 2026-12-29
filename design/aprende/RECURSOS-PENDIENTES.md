# Aprende (alumno): recursos gráficos pendientes

La versión actual usa solo hanzi, iconos y degradados CSS (`.learn-*` en `globals.css`). Estas ilustraciones no existen y **no se improvisaron**; cuando se diseñen entrarán como WebP optimizado, sin cambiar los componentes más que la imagen de fondo de la tarjeta. Un solo juego sirve a ambos temas (como Xiaomo); lo que cambia es el tratamiento con CSS.

| Recurso | Propósito | Ubicación | Medidas recomendadas | Claro / oscuro |
|---|---|---|---|---|
| Ilustración por colección (tinta/pintura: comida, transporte, familia, naturaleza…) | Sustituir la marca de agua de hanzi por una escena propia del tema | Tarjeta de colección (`CollectionCard`), esquina superior derecha, detrás del título | 240×240 px, WebP transparente, ≤ 15 KB c/u (30 temas) | Un solo archivo; en oscuro baja la opacidad (~0,8) y sube la del fondo; sin halo |
| Textura de papel de arroz | Dar profundidad a los paneles | Fondo de `.learn-panel` | 512×512 px mosaico, WebP, ≤ 20 KB | Multiplicar en claro, `screen` suave en oscuro |
| Paisaje de montaña en tinta (banda) | Identidad del bloque «Por nivel HSK» (ruta, progreso) | Borde superior/derecho del panel HSK | 640×200 px, WebP transparente | Tinta oscura en claro; tinta clara al 40 % en oscuro |
| Ilustración de pinyin/tonos y de caracteres | Reemplazar los glifos 声 y 字 en «Fundamentos» | Ficha del acordeón | 96×96 px, WebP transparente | Un archivo; en oscuro la tinta se aclara con CSS |
| Xiaomo leyendo (variante cercana) | El `studying` actual funciona; una pose «hojeando un libro» daría más narrativa | Cabecera | Pose nueva en el manifest de Xiaomo | Misma regla de Xiaomo (halo solo en oscuro) |
| Ilustración de biblioteca (estante o rollo) | Dar carácter a «Mi biblioteca» | Cabecera del bloque | 160×96 px, WebP transparente | Neutro cálido; opacidad reducida en oscuro |
| Bambú en tinta (esquina) | Identidad del panel «Fundamentos del chino» (propuesta de Ever) | Esquina superior derecha del panel, detrás del título | 220×200 px, WebP transparente, ≤ 20 KB | Un archivo; ciruela suave al 35 % en oscuro, tinta al 20 % en claro |

## Colecciones: ilustraciones por familia (nueva ruta `/aprende/colecciones`)

Dirección: las imágenes de «oportunidad artística» de Ever (pintura y tinta tradicional, tonos cálidos). No son vitales todavía; el código ya las espera (`Family.art` en `src/lib/collection-families.ts`; sin archivo se ve el hanzi de la familia).

| Recurso | Propósito | Ubicación | Medidas | Claro / oscuro |
|---|---|---|---|---|
| `public/aprende/familias/essential.webp`, `daily`, `people`, `travel`, `world`, `concepts` (6) | Cabecera de cada familia en el catálogo y, más adelante, tarjeta en la portada | Panel de la familia, a la izquierda del título (hoy ficha de hanzi) | 660×440 px (3:2), WebP, ≤ 40 KB c/u | Un archivo; en oscuro baja el brillo con CSS (~0,85) |
| Ilustración por colección (41, opcional) | Sustituir el hanzi repetido (字, 话) en la tarjeta de la portada | `CollectionCard` | Cuadrado 1:1, WebP transparente; **medidas, peso y dirección artística: ver `docs/BRIEF-ARTE-TEMAS.md`** (sustituye a «240×240, ≤ 15 KB»). Enlace: `src/lib/theme-art.ts` | Un solo archivo; la interfaz pone el fondo y el contraste |

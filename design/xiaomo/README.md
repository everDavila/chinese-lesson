# Xiaomo v0.3
Extraer el ZIP en la raíz de Renshi. Fusionar carpetas, no reemplazar AGENTS.md.
PNG maestros en design/xiaomo/masters; WebP en public/mascot/xiaomo/{256,512}. Una imagen para ambos temas. Integrar xiaomo.css en estilos globales y adaptar selector de tema real.
El recurso default conserva el arte aprobado; neutral es una pose adicional en revisión. Las demás poses requieren aprobación visual. No usar recursos pendientes. (SVG y animaciones por fotogramas: ver v0.5.)
Abrir preview.html desde esta carpeta para revisar localmente. No publicar preview ni masters. Eliminar antiguas carpetas light/dark solo si están vacías o no referenciadas.

Biblioteca completa: 14 poses, incluyendo neutral adicional. Las cinco nuevas proceden de una lámina de 1536 × 1024, celdas de 512 px reescaladas a 1024; requieren revisión del sello 墨 y consistencia visual. No se reemplaza el maestro aprobado.


## v0.4 Motion Pack
Consultar MOTION.md y motion-preview.html. La biblioteca estatica sigue intacta.

## v0.5
- Una imagen transparente por pose; halo CSS en modo oscuro. PNG y WebP de las 14 poses intactos desde v0.4.
- Legibilidad validada por Ever: ilustración desde 48 px, preferentemente 64 px; símbolo SVG para 16/24/32 px, pendiente de aprobación (`vector/`, estado `review` en el manifest). No reemplaza el favicon existente.
- Verificar individualmente el hanzi 墨: no se ha certificado su exactitud en las 14 poses.
- Animaciones WebP experimentales por fotogramas (`motion/webp/`): blink, articulated-wave, ink-reveal. No son capas independientes. Con `prefers-reduced-motion`, usar el fallback estático del manifest (CSS no puede detener un WebP animado).
- Abrir `v05-preview.html` para comparar tamaños y movimiento. Detalle en MOTION.md y manifest.json.
- No cambiar pantallas ni la identidad principal sin aprobación.

## v0.6
Paquete acumulativo. Extraer en la raíz de Renshi y fusionar carpetas. No reemplaza AGENTS.md ni el favicon actual automáticamente.
- 14 poses PNG y 28 WebP estáticos intactos; animaciones CSS y WebP conservadas.
- Una imagen por pose, halo CSS en modo oscuro. Ilustración desde 48 px, preferentemente 64 px.
- Nuevos SVG vectorizados de la opción A aprobada, sin imágenes raster incrustadas. Favicon reducido para 16–32 px.
- Los SVG finales requieren aprobación visual; el modo oscuro usa un contorno crema.
- Iconos PWA 192 y 512 por tema; no declararlos maskable sin revisar su zona segura.
- Verificar individualmente el hanzi 墨.
- Abrir v06-icons.html para revisar el nuevo símbolo; v05-preview.html conserva el laboratorio de movimiento histórico, con iconos anteriores.
- No modificar el logo principal, las pantallas ni las ilustraciones aprobadas sin autorización.

## v0.7
Consultar ORGANIC.md y organic-preview.html. Nuevas animaciones en motion/webp. SVG y hanzi aprobados por el usuario.

## v0.8 · Developer Pack
Componente `<Xiaomo>` en `src/components/mascot/` (ver DEVELOPER.md). Validado en Renshi con el piloto **Xiaomo Lab** (`/lab/xiaomo`): 14 expresiones, 17 animaciones (8 CSS + 9 WebP por fotogramas), SVG por debajo de 48 px, ambos temas, movimiento reducido y fallo de carga. Adaptación necesaria: CSS global en lugar de CSS Module.

## v0.8.1
Consolidación técnica: componente único `@/components/mascot` (el v0.4 se migró y se borró), manifest como única
fuente de verdad, política de peso para los WebP de más de 600 KB, pausa manual separada del movimiento reducido,
y pruebas automáticas (`npm run test:xiaomo`). No cambia ninguna ilustración, SVG ni animación aprobada. Ver
DEVELOPER.md y OPTIMIZACION.md.


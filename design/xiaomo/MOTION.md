# Xiaomo Motion Pack v0.4

Extraer en la raíz del repositorio. No sustituir AGENTS.md. Los 14 maestros y 28 WebP se conservan byte por byte desde v0.3.

- Abrir `design/xiaomo/motion-preview.html` localmente para probar movimientos, pausa, temas y tamaños.
- Importar la hoja `public/mascot/xiaomo/motion/xiaomo.css` mediante un link global o copiar su contenido al CSS global existente, evitando reglas duplicadas.
- Ejemplo: `<img class="xiaomo" data-motion="float" src="/mascot/xiaomo/256/neutral.webp" alt="" width="128" height="128" />`.
- Usar `data-motion` según manifest.json. Omitirlo para una mascota estática. Mantener el halo en dark; no duplicar imágenes.
- Bucles solo en contextos justificados (carga o bienvenida breve), detener cuando no se vea o pierda relevancia. Respetar prefers-reduced-motion. Si un movimiento dura más de cinco segundos junto al contenido, ofrecer pausa.
- Los movimientos CSS afectan al cuerpo completo: saludo corporal, no brazo articulado; no hay parpadeo real ni metamorfosis. Estos requieren fotogramas o capas independientes y quedan pendientes.
- No usar animaciones para comunicar información por sí solas. Los estados necesitan texto accesible; alt vacío si decorativo.
- No alterar las pantallas actuales sin autorización. La aprobación visual del usuario no equivale a validación individual del carácter 墨 ni a pruebas en el navegador de producción.

## v0.5
Tres prototipos WebP por fotogramas, derivados de originales: parpadeo por deformación local, saludo por deformación local, aparición por máscara de tinta. No son rig ni transformación literal. Reproducir bajo demanda; para repetir, remontar el elemento img. Con prefers-reduced-motion utilizar fallback estático del manifiesto (CSS no puede detener un WebP animado). Collar articulado y transformación real pendientes.

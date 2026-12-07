# Criterios de aceptación v0.9

- [ ] Inventario de eventos reales y correspondencia con la matriz; opcionales inexistentes marcados no aplicables.
- [ ] Un único componente y manifest runtime; sin CSS duplicado ni reemplazo de assets aprobados.
- [ ] Las cuatro valoraciones generan feedback semánticamente correcto, nunca falso acierto/error.
- [ ] Pista explícita no revela solución; sin movimiento durante audio, trazos o presentación.
- [ ] Una mascota máxima, espacio reservado, sin pérdida de foco ni salto de layout, CTA siempre accesible.
- [ ] Frecuencia y cooldown probados con reloj controlado; rerender, tema, idioma, navegación y regreso no disparan repetición indebida.
- [ ] Carga rápida no muestra mascota; carga larga muestra estado real, cesa animación a los 5 s, se limpia al desmontar.
- [ ] allowHeavy false por defecto; comprobar red: sin solicitudes pesadas fuera de logro permitido, sin precarga, sin descarga animada con reduced motion.
- [ ] Pausa y reduced motion diferenciados, preferencia real y simulación verificadas; sin dependencia de animación para completar tareas.
- [ ] Texto accesible localizado es/en/zh, lang en frase china, pinyin respetando preferencia, imágenes decorativas alt vacío y sin anuncios duplicados; estado funcional accesible incluso sin imagen.
- [ ] Contraste WCAG AA de texto (4.5:1 normal, 3:1 grande) y controles relevantes (3:1); foco visible, teclado, 200% zoom, responsive 320 px sin desbordamiento.
- [ ] SVG hasta 32 px; ilustraciones desde 48, preferible 64; halo oscuro correcto sin tocar activos.
- [ ] Probar Chromium, Firefox y WebKit; Safari y móvil reales y lector de pantalla antes de v1.0 o registrar limitaciones explícitas.
- [ ] Ejecutar tsc, eslint, build, unitarias y Playwright existentes; añadir pruebas de experiencia en repositorio. Reportar aviso preexistente y regresiones, no ocultarlos.
- [ ] Aprobación humana de UX y mensajes chinos; no etiquetar HSK sin fuente; preservar aprobación previa del sello y SVG.
- [ ] Reportar archivos, resultados, capturas light/dark, pendientes y commit local. No push/PR sin autorización.

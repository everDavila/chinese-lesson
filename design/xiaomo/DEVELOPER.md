# Xiaomo v0.8 · Developer Pack

Extraer en la raíz de Renshi. Paquete acumulativo. No reemplaza AGENTS.md ni configura automáticamente favicons o pantallas. El código está en src/components/mascot; si el proyecto usa otra estructura, mover esa carpeta manteniendo los imports relativos. No requiere dependencias adicionales. **En Renshi los estilos son CSS global** (`Xiaomo.css`, clases `xiaomo-root` y `xiaomo-image`), no un CSS Module: `next.config.ts` pasa todo `*.css` por el loader de Tailwind y un `.module.css` no genera clases (el pack original usaba `Xiaomo.module.css`).

```tsx
import { Xiaomo } from '@/components/mascot'; // ajustar alias al repositorio
<Xiaomo expression="greeting" size={128} />
<Xiaomo expression="thinking" animation="breathe" size={96} />
<Xiaomo animation="organic-idle" size={192} />
<Xiaomo animation="blink" size={128} />
<Xiaomo size={24} />
<Xiaomo expression="happy" animation="jump" size={96} replayKey={attemptId} />
<Xiaomo expression="explaining" size={96} alt="Xiaomo explica una palabra" />
```

## Contrato
- 14 expresiones, 8 animaciones CSS y 9 WebP animados. Identificadores tipados, derivados del manifiesto.
- Por defecto estático, decorativo (alt vacío), carga diferida. Usar eager solo cuando se necesite inmediatamente.
- SVG por debajo de 48 px (favicon a 16); ilustración a partir de 48, preferible 64. WebP 256 hasta tamaño 128 y 512 después, para pantallas de alta densidad.
- Los SVG pequeños no muestran expresiones ni movimiento. No sustituyen el logo.
- CSS admite cualquier pose. WebP animado contiene una pose fija: blink usa neutral; los demás default. Si se solicita otra pose explícita, se muestra estática. No mezclar dos animaciones.
- Tema auto lee clase dark/light o data-theme de html/body; si no existe, usa preferencia del sistema. Si el proveedor de tema de Renshi tiene otro contrato, pasar theme explícitamente. La variante SVG oscura ya incluye su contraste; halo solo para WebP.
- Movimiento reducido inicia estático y permanece estático si el sistema así lo pide. paused desactiva movimiento (WebP vuelve a pose estática, no congela fotograma). replayKey reinicia el elemento; la reproducción de WebP depende del navegador y sus metadatos de bucle. No prometer reproducción exacta por fotograma.
- Error de carga: recurso estático de respaldo y, si falla, espacio reservado con texto accesible si existe alt.
- basePath permite prefijar rutas para instalaciones en subdirectorios.

## Para Claude
Leer AGENTS.md y verificar estructura, proveedor de tema, alias e imports antes de integrar. Mantener originales y recursos aprobados intactos. No cambiar pantallas todavía. Ejecutar typecheck, lint y build del repositorio, comprobar ambos temas y movimiento reducido, error de carga, 24/48/64/128 px y una animación de cada tipo. Confirmar resultados antes de extender el componente a las pantallas. No agregar librerías de animación ni cambiar el logo.

## Alcance de validación
El usuario aprobó ilustraciones, legibilidad con restricción de tamaño, SVG, hanzi y animaciones orgánicas. El componente aún no se ha compilado ni probado dentro del repositorio real de Renshi. La integración y pruebas de navegador quedan pendientes.

## v0.8.1 · cambios respecto del pack original (en Renshi)
- **CSS global, no CSS Module** (`Xiaomo.css`, clases `xiaomo-root` y `xiaomo-image`): `next.config.ts`
  pasa todo `*.css` por el loader de Tailwind y un `.module.css` no genera clases.
- **Una sola fuente de verdad:** `manifest.json`. `xiaomo.config.ts` lo lee; ya no hay copia generada.
- **Política de peso:** `usage: "specific"` (más de 600 KB originales) no se carga sin `allowHeavy`; usa `cssFallback`.
- **Pausa manual ≠ movimiento reducido:** prop `reducedMotion` (`system` | `reduce` | `no-preference`) y
  `data-xiaomo-state` (`static` | `playing` | `paused` | `reduced`). En CSS, `paused` congela y reanuda.
- `maxDuration` (ms): tras ese tiempo la mascota queda estática; solo detiene la animación.
- Pruebas: `PLAYWRIGHT_PORT=3030 npm run test:xiaomo` (Xiaomo Lab, Chromium) y `npm run test:unit`.
- Evaluación y compresión de los WebP pesados (originales en `motion-originals/`, producción en q75): `OPTIMIZACION.md`.


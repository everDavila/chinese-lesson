# Recursos de «Ensambla el hanzi»

Rediseño del juego como **un mercado de noche**: reparas el rótulo roto de un puesto, sube la persiana y se
oye la palabra. Dirección completa en [`BRIEF-ENSAMBLA-HANZI.md`](../../../BRIEF-ENSAMBLA-HANZI.md); marco
común en `BRIEF-JUEGOS-RENSHI.md`.

- **Originales** (PNG o lo que entregue el arte, sin comprimir): esta carpeta, `design/juegos/ensambla-hanzi/`.
- **Producción** (WebP ya optimizado): `public/juegos/ensambla-hanzi/`. Se sirven como `/juegos/ensambla-hanzi/<archivo>.webp`.
- El original no se toca y el de producción sale de él (mismo criterio que `design/xiaomo/` y `design/juegos/la-radio/`).

## Qué va aquí

| Recurso | Archivo sugerido | Para qué |
|---|---|---|
| **Carátula** | `portada.png` → `portada.webp` | Pantalla de inicio del juego y su tarjeta en la sección Juegos |
| **Explicación del juego** | `explicacion.md` (texto) o imágenes `como-se-juega-1.webp`… | Qué es, cómo se juega, qué se aprende; la que ve el alumno antes de empezar |
| Escenas del mercado | `puesto.webp`, `mercado-noche.webp`… | Fondo o decorado, si se decide ilustrar más allá de las formas simples |
| Insignias | `insignia-comida.webp`… | Las de calle (ver la pregunta 3 del brief) |

Convención:
- Nombres en minúsculas con guiones. Fondo transparente cuando la imagen va sobre el papel o el modo oscuro.
- Anchos de producción: 360 px útiles en móvil, así que 720 px como máximo (2x).
- Xiaomo **no** va aquí: se usa el componente `Xiaomo` y sus poses oficiales (en este juego no aparece).
- Un color, un significado: el rojo y el verde ya son colores de tono; la variedad entre puestos va por forma o patrón.

## Ya está en esta carpeta

- `maqueta-mercado.html`: código fuente de la maqueta jugable (siete vistas a 360 px, sin código del repo).
  Es el mismo archivo publicado como artefacto privado en claude.ai. Sirve de referencia visual, no es
  producción: usa la voz del navegador, palabras de ejemplo y no guarda nada.

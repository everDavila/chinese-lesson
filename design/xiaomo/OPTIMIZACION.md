# Xiaomo · evaluación y compresión de los WebP animados (v0.8.1)

Los tres WebP animados que superan los 600 KB (`usage: "specific"` en el manifest) se evaluaron con
`node scripts/xiaomo-webp-eval.mjs` (usa `sharp`, ya instalado con Next). Mide contra el original el
PSNR del peor de tres fondos (oscuro, gris, claro), fotograma a fotograma y emparejando por tiempo.
Ever aprobó aplicar q75 (ver «Aplicado» al final).

| Animación | Original | q75 (misma resolución y fotogramas) | 384 px | 256 px | Mitad de fotogramas |
|---|---|---|---|---|---|
| ink-reassemble (29 f.) | 1250 KB | 949 KB, −24 %, 43 dB (mín. 41) | 800 KB, −36 %, 26 dB | 476 KB, −62 %, 26 dB | 541 KB, −57 %, mín. 16 dB |
| ink-transform (29 f.) | 634 KB | 487 KB, −23 %, 48 dB (mín. 41) | 373 KB, −41 %, 32 dB | 213 KB, −66 %, 32 dB | 287 KB, −55 %, mín. 14 dB |
| organic-idle (24 f.) | 978 KB | 761 KB, −22 %, 42 dB (mín. 41) | 580 KB, −41 %, 29 dB | 335 KB, −66 %, 29 dB | 455 KB, −54 %, mín. 22 dB |

(PSNR medio; las variantes de resolución se reescalan a 512 px para compararlas, así que su caída
también refleja el reescalado.)

## Lectura
- **Recomprimir a q75** ahorra un 22–24 % con PSNR mínimo de 41 dB. Comparado a ojo (original, q75 y
  384 px sobre fondo claro y oscuro, más la diferencia amplificada ×8) es indistinguible: la diferencia
  es ruido fino, sin bordes ni estructura, y el sello 墨 se conserva. Es una recompresión de un archivo
  ya con pérdida (pérdida de generación), y el ahorro es modesto.
- **Bajar la resolución** (−36 a −66 %) solo tiene sentido si la animación se muestra a ≤ 256 px, y exigiría
  un segundo archivo por animación; a tamaño grande se nota el desenfoque (26–32 dB).
- **Quitar fotogramas** (−54 a −57 %) falla en las transiciones rápidas (mínimo de 14–22 dB): se ve el
  salto. No recomendado para `ink-*`.

## Decisión de v0.8.1
El problema de peso se resuelve con la **política de uso** (no se cargan sin `allowHeavy`; el CSS es la
opción para movimientos continuos; `organic-idle` tiene alternativa CSS `float`) y, con aprobación de
Ever, con la compresión q75 de abajo.

## Aplicado: q75 en producción
| Animación | Original (`design/xiaomo/motion-originals/`) | Producción (`public/`) | Ahorro | PSNR medio / mín. |
|---|---|---|---|---|
| ink-reassemble | 1 279 626 B | 971 964 B | −24 % | 43,2 / 40,8 dB |
| ink-transform | 649 168 B | 498 842 B | −23 % | 48,1 / 41,2 dB |
| organic-idle | 1 001 724 B | 779 354 B | −22 % | 41,7 / 41,2 dB |

Sin cambios: 512×512, transparencia, número de fotogramas (29, 29, 24), duraciones por fotograma y
bucle (verificados por el script, que aborta si algo cambia). Siguen `usage: "specific"` con su
`cssFallback`, porque la política depende del peso **original** (`originalBytes` en el manifest);
`allowHeavy` no cambia. No se tocaron ilustraciones, SVG ni identidad.

### Reproducir
```bash
node scripts/xiaomo-webp-eval.mjs --publish            # q75 por defecto, las tres «specific»
node scripts/xiaomo-webp-eval.mjs --publish --quality 75 ink-transform   # una sola
```
1. Guarda el original una vez en `design/xiaomo/motion-originals/<nombre>.webp` (si ya está, no lo toca).
2. Siempre codifica desde ese original, nunca desde una versión ya comprimida (sin pérdida acumulada).
3. Opciones de sharp: `quality 75`, `alphaQuality 90`, `effort 6`, `smartSubsample`, mismos delays y loop.
4. Comprueba invariantes y PSNR mínimo ≥ 40 dB; si falla, no escribe nada.
5. Imprime `bytes` y `originalBytes` para el manifest; un test unitario verifica que coincidan con los archivos.

Para volver al original: copiar el de `motion-originals/` sobre el de `public/mascot/xiaomo/motion/webp/`
y poner `bytes` = `originalBytes` en el manifest.

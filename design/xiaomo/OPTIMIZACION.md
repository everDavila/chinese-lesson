# Xiaomo · evaluación de peso de los WebP animados (v0.8.1)

Los tres WebP animados que superan los 600 KB (`usage: "specific"` en el manifest) se evaluaron con
`node scripts/xiaomo-webp-eval.mjs` (usa `sharp`, ya instalado con Next). Mide contra el original el
PSNR del peor de tres fondos (oscuro, gris, claro), fotograma a fotograma y emparejando por tiempo.
**No se reemplazó ningún archivo aprobado.**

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
No se tocan los archivos aprobados. El problema de peso se resuelve con la **política de uso**: no se
cargan sin `allowHeavy`, el CSS es la opción para movimientos continuos, y `organic-idle` tiene
alternativa CSS (`float`). Si Ever quiere ahorrar bytes igualmente, la opción más segura es q75;
conservar entonces los originales en `design/`.

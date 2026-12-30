# Xiaomo: dos expresiones por dibujar (D51)

Para quien dibuje a Xiaomo. Salen al terminar una práctica, a 128 px en el teléfono y 208 px en escritorio, a la derecha del resultado y
apoyadas en el borde de la hoja.

## Lo que no cambia

- El mismo personaje que en `masters/neutral.png` y `masters/happy.png`: gota de tinta negra con el mechón en espiral arriba, brillo seco de
  pincel a la izquierda, gotitas sueltas, dos rayitas rosadas en cada mejilla, cordón rojo y sello rojo con el carácter 墨 legible.
- Mismo tamaño dentro del cuadro y la cola en el mismo sitio, para que no salte al cambiar de una cara a otra.
- PNG de 1024 × 1024 con fondo transparente. Una sola imagen para tema claro y oscuro, sin sombra en el suelo ni halo.
- Se tiene que entender a 128 px: gesto grande y pocos detalles.

## 1. «Te acompaña» (`comforting`)

**Cuándo:** no salió ninguna.
**Qué dice:** «No pasa nada, aquí estoy».
**Gesto:** cabeza un poco ladeada, ojos abiertos y tiernos que miran al alumno, sonrisa pequeña y cerrada, brazos abiertos hacia delante, como
ofreciendo un abrazo.
**Evitar:** lágrimas, sudor, cejas de pena, boca hacia abajo y rayitas amarillas. No está triste ni decepcionado.

## 2. «Orgulloso» (`proud`)

**Cuándo:** falló algunas, las reforzó y las recuperó todas.
**Qué dice:** «Lo lograste».
**Gesto:** cuerpo erguido y pecho afuera, ojos cerrados en arco, sonrisa amplia y cerrada, una mano sobre el sello 墨 y la otra en la cintura.
Como mucho, una rayita amarilla.
**Evitar:** brazos en alto y boca abierta (eso es celebrar), medalla, corona o trofeo.

## Al tenerlas

1. Guardar los PNG en `masters/`, sacar los WebP de 256 y 512 en `public/mascot/xiaomo/` y sumarlas a `manifest.json`.
2. Cambiar `none` y `recovered` en `src/lib/result-mood.ts`. Mientras tanto usan `neutral` y `happy`.
3. Ever las aprueba viéndolas en el cierre, a 128 px y en los dos temas.

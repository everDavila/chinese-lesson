---
name: diseno-juegos-renshi
description: >
  Diseñar, proponer, rediseñar o auditar un juego de Renshi (juegos de aprendizaje de chino como
  Cazador de tonos o Ensambla el hanzi). Úsala ANTES de proponer cualquier juego nuevo y cuando Ever
  diga que un juego se siente plano, soso o «como un ejercicio». Aplica el proceso de cinco pasos
  (propuesta, prototipo de vistas, brief, validación, GO) y el checklist de enganche en tres capas.
  No sirve para los ejercicios de Practicar, que son ejercicio a propósito.
---

# Diseño de juegos de Renshi

Los juegos de Renshi viven en su propia sección, **aparte de Practicar**. Practicar es ejercicio con
repaso espaciado y puede ser sobrio. Un juego tiene que **enganchar**: si alguien lo describe como
«un ejercicio con colores», fracasó, aunque enseñe bien. El marco (historia, sellos, reglas) está en
[BRIEF-JUEGOS-RENSHI.md](../../../BRIEF-JUEGOS-RENSHI.md): léelo antes de proponer.

## Proceso obligatorio (regla de Ever, 2026-12-08, en REGLAS-DESARROLLO.md)

1. **Propuesta en el chat:** nombre, de qué trata o cómo se haría, **cómo engancha** (no solo qué enseña).
2. **Prototipo de las vistas** como artefacto, a 360 px, con datos reales y los tokens de Renshi. No es
   código del repo ni un piloto de `/lab`.
3. **Brief** `BRIEF-<NOMBRE>.md` en la raíz.
4. **Ever valida o da feedback.** Sin GO explícito no se programa.
5. **Con GO:** rama propia y piloto en `/lab` con franja visible.

## Checklist de enganche: tres capas

Responde cada pregunta con una frase concreta. Un «no sé» o un «sí, tiene puntos» es un no.

**Micro: cómo se siente cada acción**
- ¿Cuál es el **verbo central**? Debe ser físico o de habilidad (dibujar, arrastrar con peso, lanzar,
  deslizar), no «elegir una de cuatro». Elegir es un quiz.
- ¿Hay **sonido** en cada acción (encaje, acierto, error) y animación que confirme el resultado?
  WebAudio ya está en el proyecto (`src/lib/tone-sound.ts`). Vibración solo en Android: iOS no la tiene.
- ¿El **error** es informativo y rápido (muestra qué pasó y deja reintentar), sin castigar?

**Meso: cómo se siente una sesión**
- ¿Hay una **apuesta** que se pueda perder o ganar de verdad (racha con multiplicador, tinta que se
  acaba, reto cronometrado)? Corazones decorativos no cuentan.
- ¿El jugador sabe en todo momento **qué le falta** para terminar (progreso visible)?
- ¿Hay un **gancho al terminar**: un «casi» (a N aciertos de un sello), una revancha en un toque, un
  reto del día? Un resumen frío con un número no es un gancho.
- ¿Dura lo que debe (1 a 3 minutos) y termina antes del cansancio?

**Macro: qué se queda**
- ¿Qué **progreso persiste** entre partidas (sellos, colección con huecos visibles)?
- ¿Hay **propósito**: el jugador sabe para qué juega y el progreso del juego coincide con el
  aprendizaje real?
- ¿Encaja en la historia del taller (ver el brief) o es un juego suelto?

Las tres capas se necesitan: insignias sobre un momento a momento aburrido son pegatinas.

## Aprendizaje: lo que se juega es lo que se aprende

- El juego debe practicar algo concreto (tonos, estructura del carácter…), no usar el chino de decorado.
- No inventes contenido. Datos y fuentes de `contenido/POLITICA-DE-CONTENIDO.md`: lo `unreviewed`
  (borrador) se muestra con aviso visible. No muestres las pistas de Make Me a Hanzi: están en inglés.
- No afirmes nada que los datos no sostengan. Ejemplo ya medido: la pieza de «sonido» de un carácter
  solo conserva la sílaba en una minoría de casos; etiquétala «sonido» solo cuando se comprobó.
- Los juegos **no alimentan el repaso espaciado** (decisión 2026-12-08): jugar no mueve el SRS.

## Reglas de Renshi que hay que respetar

- **Alumno, móvil primero (360 px)**, un pulgar. Todo el texto visible en **español** (neutro).
- Tokens de `src/app/globals.css`; los hanzi en `font-hanzi`. Dorado oscuro, `text-radical` (verde) y
  `text-phonetic` (azul pizarra) solo **después** de acertar.
- **Un color, un significado.** El rojo y el verde ya son colores de tono: acierto y fallo también se
  distinguen por **forma** (✓, ✕, borde sólido o discontinuo).
- Respeta `prefers-reduced-motion`. Tocar siempre debe poder sustituir a arrastrar.
- **Xiaomo:** componente único `Xiaomo`; no inventar eventos ni logros solo para justificarlo; el rojo
  del personaje no se toca. En la historia del taller no es protagonista; el cameo al estampar un sello
  es decisión pendiente de Ever.
- Los pilotos van en `/lab/<nombre>` con la franja visible y se registran en `src/lib/labs.ts`.
- Cuando algo exige guardar datos (modelo de datos), va en rama aparte, con respaldo y migración
  probada primero en `hanzi-dev`.

## Formatos

**Propuesta (paso 1):** nombre · una frase · verbo central · qué enseña y qué no · apuesta · gancho al
terminar · progreso que deja · de dónde salen los datos · riesgos.

**Auditoría de un juego:** tabla con las tres capas (micro, meso, macro), cada pregunta del checklist
en ✓ / parcial / ✗ con la prueba concreta, y las tres mejoras de mayor efecto, ordenadas. Honestidad
primero: lo que no se probó con audio o dedo reales, se dice.

**Brief:** copia la estructura de `BRIEF-ENSAMBLA-HANZI.md`.

## Errores que ya cometimos (no repetir)

- Programar antes de validar: se pidió un prototipo y se construyó en el repo.
- Colocar la ficha sola en el primer hueco: un error de posición podía ser accidental.
- Etiquetar «sonido» sin comprobar la sílaba: falsa en la mayoría de los caracteres.
- Mecánica sin enganche: dos juegos sin sonido, sin apuesta real y sin progreso que se quede.
- Dar por bueno un cambio visual sin verlo a 360 px.

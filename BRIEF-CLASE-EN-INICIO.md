# Brief: «Tu clase de hoy» en Inicio

**Estado:** propuesta con prototipo (2026-12-28). GO de Ever solo para el prototipo; sin GO para programar.
Es la etapa D de [BRIEF-CLASE-DE-HOY.md](BRIEF-CLASE-DE-HOY.md).
Prototipo: https://claude.ai/artifact/3W757JWHrmp9jNZyNhNrHh

## Qué cambia

La tarjeta «Hoy te toca» pasa a ser «Tu clase de hoy». El resto de Inicio no cambia.

| Estado | Qué muestra |
|---|---|
| Por empezar | Qué toca, las palabras nuevas, minutos, «Empezar la clase», los bloques plegados y los enlaces «Solo repasar» y «Solo escribir» |
| A medias | En qué bloque va, cuánto falta y «Seguir la clase» |
| Terminada | Aciertos, palabras nuevas y repaso de mañana; «Hacer otra clase» es secundario |
| Alumno nuevo | Elige HSK 1, 2 o 3 en la misma tarjeta y ve su primera clase |

## Decisiones propuestas

1. **Sin gramática en Inicio** hasta que se revisen sus ejercicios: los 153 de HSK 1 siguen en borrador. En `/lab/clase` se queda.
2. **Antes de programar,** Ever hace una clase real de 15 minutos en `/lab/clase`.
3. **Los minutos anunciados son los que dan las reglas,** no el botón. Sin gramática: 15 → 12, 30 → 25, 60 → 46. En una primera clase, sin repaso: 9, 19 y 39. Con la clase real se decide si se alargan los bloques.

## Por resolver al programar

- Dónde vive la clase: una ruta propia fuera de `/lab`, sin la franja. `/lab/clase` queda como historia.
- «Tu frase» usa la corrección con IA, que aún es piloto: decidir si entra en Inicio.
- Inicio no debe esperar al plan: la foto rápida (`student-home-data`) primero y el plan después, sin saltos.
- Textos en los tres idiomas. Estados sin conexión, plan ilegible y día sin nada que hacer, que el prototipo no dibuja.
- Qué se guarda no cambia: sin migración.

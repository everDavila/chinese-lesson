# Brief: «Tu clase de hoy» en Inicio

**Estado:** programada en la rama `clase-en-inicio` (2026-12-28, GO de Ever para programar). Lista para integrar (GO de Ever, 2026-12-28).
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
2. **Clase real de 15 minutos:** Ever dio GO para programar antes de hacerla. Sigue pendiente y conviene hacerla antes de integrar.
3. **Los minutos anunciados son los que dan las reglas,** no el botón. Sin gramática: 15 → 12, 30 → 25, 60 → 46. En una primera clase, sin repaso: 9, 19 y 39. Con la clase real se decide si se alargan los bloques.

## Resuelto al programar

- **Dónde vive:** `/estudiante/clase`, sin franja de laboratorio. `/lab/clase` se queda, con su portada y la gramática en borrador. Una clase con gramática empezada allí sigue allí, aunque se retome desde Inicio.
- **«Tu frase»** entra con la corrección por IA, como en el prototipo. El aviso de privacidad ya no la limita al laboratorio.
- **Rapidez:** el plan va en la misma foto privada de Inicio. Suma entre 100 y 210 ms a la lectura (medido en desarrollo contra `hanzi-dev`, cinco alumnos) y solo cuando se pide una foto nueva. No se separó en otro `<Suspense>` porque Inicio ya comprobó que las tandas anidadas tardan más.
- **Fallos:** si el plan no se puede armar, sale la tarjeta anterior de repaso. Sin red, lo dice y deja reintentar. Una clase ilegible no impide empezar otra. Sin repaso ni palabras nuevas, invita a practicar.
- **Cambiar de nivel:** dentro de «Ver los bloques».
- **Idiomas:** la tarjeta está en los tres. La explicación del plan y el recorrido de la clase siguen en español, como en el piloto.
- **Sin migración ni variables.**

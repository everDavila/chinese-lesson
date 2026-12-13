# Hoja de ruta Renshi — pendientes

> Definida por Ever el 2026-10-17. Al completar un punto, márcalo aquí y
> registra la decisión en [DECISIONES.md](DECISIONES.md).

> **Pivote 2026-12-08:** el foco pasa al alumno (mobile first). Las prioridades
> 1–5 de abajo, del lado docente, quedan en **mantenimiento**. La prioridad
> nueva es el espacio del alumno: probarlo en móvil real (escritura con dedo,
> Practicar a 360 px, dark y light), pulir Practicar y seguir con
> [docs/PANEL-ALUMNO-IDEAS.md](docs/PANEL-ALUMNO-IDEAS.md). Ver
> [DECISIONES.md](DECISIONES.md).

> **Ruta de todo Renshi (2026-12-13, GO de Ever):** el mapa de
> [docs/DIMENSIONES-DEL-APRENDIZAJE.md](docs/DIMENSIONES-DEL-APRENDIZAJE.md).
> Ver la sección «Mapa de dimensiones» abajo.

## Estado actual

Prioridades 1–3 en producción desde el 2026-10-17 (autorizado por Ever tras la
revisión en desarrollo). Sigue la 4.

## Prioridades

1. ✅ *(en producción, 2026-10-17)* **Crear lecciones
   directamente**, sin obligar a crear una colección. Después, permitir **mover
   lecciones entre colecciones** sin duplicar palabras ni alterar el historial.
   Hecho: «Nueva lección» en Mis lecciones y en «Crear»; «Mover a colección» en
   el editor y en cada lección de una colección. La rotación sigue a la
   colección (al mover, la lección empieza sin historial en la destino).
2. ✅ *(en producción, 2026-10-17)* **Selección
   múltiple en la tabla del catálogo**, persistente entre páginas, basada en
   `sense_id`. Hecho: casilla por fila y de página (con estado a medias); la
   selección se conserva entre páginas, niveles y al recargar (sessionStorage
   de la pestaña); barra con «Ver selección» y «Quitar todas». Todavía sin
   acciones: las agregan las prioridades 3 y 4.
3. ✅ *(en producción, 2026-10-17)* **Presentar desde
   el catálogo** (todo el nivel o la selección) sin crear una lección visible.
   Hecho: «Presentar el nivel» y «Presentar selección» confirman si pasan de
   100 palabras; la selección admite hasta 1000. Crean una lección rápida
   (`lessons.quick`) que no sale en Mis lecciones. HSK 7–9 completo (5600) abre
   en ~37 s desde un servidor local.
   Además: «Quitar» colecciones y lecciones (archivar o borrar definitivamente),
   con la página «Archivadas» para restaurar.
4. ✅ *(«Guardar lección» desde el catálogo en producción 2026-10-19; guardar una
   lección rápida durante la presentación hecho el 2026-11-17 en `mejoras-alumno`,
   aún sin desplegar)*
   **Durante la presentación, "Guardar como lección"**, sin obligar a asignar
   colección.
5. ✅ *(parece hecho: «Biblioteca Renshi» en `/library`, separada de Mis lecciones;
   no se revisó en navegador, 2026-11-17)* **Reorganizar "Mis lecciones" y "Mis colecciones"**, separando la biblioteca
   oficial de lo que crea o copia la docente.

## Mapa de dimensiones (ruta del proyecto)

Lo que Renshi quiere cubrir, a partir de lo que el chino separa: entender y
producir, sonido y escritura (escuchar, hablar, leer, escribir), más conversar y
traducir. En chino, además, percibir y producir tonos van aparte, y lo mismo
reconocer, escribir a mano y teclear con pinyin, leer pinyin y leer hanzi,
segmentar frases sin espacios, y los componentes del hanzi.

Regla: **todo juego, ejercicio o capítulo nuevo declara qué dimensión entrena**
(en su brief o en su entrada de la bitácora). Si no entrena ninguna, se discute
antes de construirlo.

Pendientes que salen del mapa, sin orden fijado:

- ✅ *(2026-12-13, rama `dimensiones-aprendizaje`, sin desplegar)* Explicarlo en
  la web: capítulo «Paso 0 · Qué significa saber chino» en /aprende.
- Medir **escuchar** y **hablar** en el progreso del alumno: hoy solo existen
  `recognize` y `write` (`src/lib/student-accuracy.ts`). Requiere que La radio,
  Cazador de tonos y La última puerta guarden eventos.
- Mapa visible en el progreso del alumno (qué dimensiones ya trabajó).
- Huecos sin juego ni ejercicio: segmentar frases, teclear con pinyin y
  conversar del lado del alumno.

## Reglas que acompañan la hoja de ruta

- Retirar "Copiar HSK" (lecciones de 15 palabras) cuando ya exista crear
  lecciones desde el catálogo.
- Mantener la regla de niveles HSK por entrada (`sense_id`): si no hay entrada
  oficial, mostrar sin nivel, sin adivinar.
- No desplegar a producción hasta completar la revisión visual y las pruebas en
  desarrollo.
- Cada punto sigue [REGLAS-DESARROLLO.md](REGLAS-DESARROLLO.md): reutilizar lo
  que ya existe antes de construir.

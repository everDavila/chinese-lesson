# Reglas de desarrollo

> Regla de Ever para todos los agentes (2026-10-17). Se aplica antes de
> implementar cualquier funcionalidad.

## Antes de implementar, en este orden

1. **Revisar el proyecto:** comprobar si ya existe un componente, utilidad,
   biblioteca o patrón que resuelva la necesidad.
2. **Revisar las dependencias instaladas:** aprovechar las librerías que ya
   utiliza Renshi.
3. **Investigar soluciones existentes:** buscar componentes y librerías
   consolidadas, compatibles con nuestro stack (Next.js, React, TypeScript y
   las herramientas del proyecto).
4. **Evaluar alternativas:** documentación, mantenimiento activo,
   accesibilidad, rendimiento, seguridad, licencias y compatibilidad.
5. **Desarrollar desde cero solo cuando esté justificado:** si ninguna
   solución existente cumple los requisitos, o si incorporar una dependencia
   cuesta más que una implementación sencilla.

## Reglas de implementación

- No reinventar componentes comunes: paginación, tablas, selectores,
  calendarios, diálogos o formularios.
- Priorizar los componentes del sistema de diseño existente (shadcn/ui sobre
  Base UI; se añaden con `npx shadcn@latest add <componente>`).
- No instalar bibliotecas distintas que resuelvan el mismo problema.
- No incorporar dependencias innecesarias.
- Preferir soluciones accesibles y mantenidas activamente.
- No modificar componentes de terceros directamente si se pueden extender
  mediante sus APIs.
- Mantener la coherencia visual y funcional de Renshi.

## Pilotos y experimentos

Regla de Ever (2026-10-19): Ever graba la pantalla, y quien vea el video tiene
que saber que un piloto no es Renshi terminado.

- Todo piloto o experimento vive bajo `/lab/<nombre>`. Ahí hereda sola la
  franja «Laboratorio · Piloto en prueba» de `src/app/[locale]/lab/layout.tsx`;
  no se quita ni se tapa.
- Si un experimento tiene que vivir fuera de `/lab` (por ejemplo, dentro de
  una lección), muestra la misma franja de forma visible mientras sea piloto.
- **Se publica** en cuanto funciona, aunque no esté terminado: el laboratorio
  es para que otros lo vean y propongan ideas (regla de Ever, 2026-10-19).
- **Se registra** en `src/lib/labs.ts` (slug, estado, fecha) con su título y
  resumen en `messages/*.json` → `Lab.items`; así aparece en el índice `/lab`,
  que está en la cabecera de la portada, en el menú docente y en el pie.
- **Se queda** en el laboratorio aunque se implemente: cambia su estado a
  `implemented`, la franja pasa a «Ya forma parte de Renshi» y enlaza a dónde se
  usa (`usedIn`).
- **Cada versión que se probó** suma una entrada a su historia en
  `src/lib/labs.ts` (fecha y texto en `Lab.items.<slug>.history`), con
  `implemented: true` en el paso que lo llevó a Renshi. La página la muestra
  como línea de tiempo y el índice ordena por la fecha más reciente. Los
  ajustes menores y los trámites (publicar, mover al laboratorio) no cuentan.
- Las ideas que no se programaron y los experimentos descartados no van al
  laboratorio.

## Juegos nuevos: describir y validar antes de programar

Regla de Ever (2026-12-08). De aquí en adelante, todo juego nuevo pasa por estos
pasos **antes de escribir código**. Un juego sin descripción no se construye.

1. **Propuesta, en el chat:** el nombre, de qué trata o cómo se haría (el
   bucle, las reglas, qué enseña y qué no, de dónde salen los datos) y **su
   historia y su propósito**: por qué alguien lo juega y qué completa o gana.
   Cada juego tiene los suyos; no hay una historia global. Corta.
2. **Prototipo de las vistas**, no código: las pantallas (inicio, jugando, acierto
   y fallo, cierre, estados vacíos) como artefacto a 360 px, con datos reales y los
   tokens de Renshi. Puede ser jugable o solo las vistas: lo que haga falta para
   que Ever decida. No es un piloto de `/lab` ni va al repo.
3. **Brief**, `BRIEF-<NOMBRE>.md` en la raíz: qué es, por qué, para quién, su
   historia y propósito, el bucle, hipótesis a validar y cómo se miran,
   contenido y política, dirección visual, preguntas abiertas, fuera de alcance
   y camino técnico. Es la descripción que
   todo juego debe tener. Modelo: [BRIEF-ENSAMBLA-HANZI.md](BRIEF-ENSAMBLA-HANZI.md)
   (vive en la rama `ensambla-hanzi` hasta que se integre).
4. **Ever valida o da feedback.** Sin un GO explícito no se programa; un mensaje
   ambiguo no cuenta.
5. **Con GO:** rama propia y piloto en `/lab`, según «Pilotos y experimentos».

Por qué: el 2026-12-08, con «Ensambla el hanzi», un agente programó lógica,
componente y página en `/lab` cuando Ever había pedido un prototipo para
validar; se tiró trabajo y se compartió el checkout con otra sesión sin
necesidad. Validar cuesta una página; construir compromete rama, pruebas e
integración antes de saber si la idea funciona. Los juegos que ya existen
(Cazador de tonos, Parejas…) quedan sin brief hasta que alguien lo pida.

## Antes de desarrollar un componente nuevo

Identifica y explica:

- Qué soluciones existen ya en el proyecto.
- Qué bibliotecas externas podrían usarse.
- Cuál recomiendas y por qué.
- Si requiere instalar alguna dependencia nueva.

No hace falta pedir autorización para reutilizar componentes existentes. Pero
**antes de introducir una dependencia importante o reemplazar una biblioteca
del proyecto, explica la decisión y sus consecuencias** a Ever.

## Diseño por rol: alumno y docente

> Pivote del 2026-12-08 (ver [DECISIONES.md](DECISIONES.md)). Las medidas son un
> **punto de partida**: se validan en un móvil real y se corrigen aquí.

**Alumno: mobile first.** Se diseña y se prueba primero a **360×640**; en
escritorio el ancho depende de la tarea (abajo).
- Margen lateral 16 px; espaciado en múltiplos de 4; padding de tarjeta 16 px.
- Zonas táctiles: **48 px** en lo principal y **44 px** como mínimo en lo
  secundario (Ever, 2026-12-28); la acción principal al
  alcance del pulgar.
- Cabecera de unos 56 px; barra inferior de unos 64 px **más** el área segura
  (`env(safe-area-inset-bottom)`).
- **Ancho en escritorio** (Ever, 2026-12-28; reemplaza la columna de 480 px):
  explorar (Inicio, Aprender, Practicar, Juegos), hasta 1024 px; ejercicios,
  hasta unos 900 px con pregunta y respuestas lado a lado, o una columna de
  unos 600; lectura, renglones de unos 70 caracteres.
- Nada esencial depende de `hover`. Escritura y arrastre con eventos de
  puntero y `touch-action` explícito.
- Xiaomo acompaña, no compite: unos 96–120 px en móvil y más discreto en
  Practicar (pantalla funcional) que en Inicio (más emocional). Nunca
  compite con los caracteres chinos.
- Practicar debe dejar **empezar a repasar sin hacer scroll**, también a 360×640.
- **Ejercicios de Practicar: piezas comunes** (`src/components/student/practice/`).
  Un ejercicio nuevo pone solo su pregunta, sus respuestas y el detalle del panel:
  `usePracticeSession` (cola y registro; 10 son 10: la fallada no vuelve a la tanda), `PracticeHeader`
  / `PracticeBody` / `PracticeActionBar` / `PracticeFinished` / `PracticeEmpty`
  (carcasa), `AnswerOption` (respuesta elegible), `FeedbackPanel`
  (resultado), `ExampleSentence` y `ReplayButton` (la palabra en contexto y su audio),
  `PracticeResults` (final), `PinyinToggle`, y `AutoAudioToggle` /
  `VoiceRateButton` (voz automática y velocidad). Acierto y fallo se pintan **solo** con
  `ANSWER_TONE` (verde `rating-3`, ámbar `rating-2`, rojo `rating-1`); `destructive`
  es para borrar, no para «fallaste». Excepción: texto pequeño en rojo sobre fondo
  claro, donde `rating-1` no llega al contraste AA. Los juegos con arte propio
  (La radio, La última puerta) no usan la carcasa.
- Si va a empaquetarse como app Android: botón atrás que cierra modales antes
  de salir, y safe areas desde ya.

**Docente: desktop first.** Se diseña a **1280 px o más** (compartir pantalla,
tablas, atajos, varios paneles); en móvil basta con poder consultar.

**Capturas:** todo cambio visual del alumno se mira a 360 px, en claro y oscuro.
Script: `node scripts/capturas-alumno-360.mjs <puerto>`.

## Criterio fundamental

No construyas desde cero lo que ya existe y funciona correctamente. Pero
tampoco incorpores una biblioteca compleja para resolver un problema sencillo.

El objetivo es reducir deuda técnica, acelerar el desarrollo y mantener
Renshi consistente, escalable y fácil de mantener.

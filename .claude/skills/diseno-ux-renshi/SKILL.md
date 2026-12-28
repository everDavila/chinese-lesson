---
name: diseno-ux-renshi
description: >
  Diseño de producto UX/UI para Renshi con criterio visual: composición, jerarquía, tipografía,
  interacción y feedback. Úsala ANTES de escribir código al crear o rediseñar una pantalla, un flujo o
  un estado (vacío, carga, acierto, error, final), y cuando Ever diga que algo se ve plano, genérico,
  soso, recargado, monótono o «como plantilla». También para criticar una pantalla o revisar lo ya
  programado. No sirve para la mecánica de un juego (diseno-juegos-renshi) ni para cambios de un texto
  o un color sueltos.
---

# Diseño UX/UI de Renshi

Cumplir los tokens es el suelo, no el objetivo. Una pantalla puede respetar cada regla y no tener nada que
decir. El trabajo es que tenga una idea, que se entienda de un vistazo y que solo pueda ser de Renshi.

Lee [referencia/identidad.md](referencia/identidad.md): qué hace a Renshi reconocible, sus pantallas
fuertes y flojas, qué está decidido y qué está abierto.

## Tres modos

| Pedido | Qué haces | Dónde paras |
|---|---|---|
| **Proponer** («diseña», «rediseña») | Los nueve pasos | Prototipo visto y corregido, a la espera del GO |
| **Criticar** («¿qué te parece?», «se ve plano») | Pasos 1, 2 y la crítica del 8 | Diagnóstico y las tres mejoras de más efecto |
| **Revisar lo construido** | Renderizar la app y compararla con la propuesta | Diferencias que importan, ordenadas |

Sin GO explícito de Ever no se toca `src/`.

## Método

**1. Entender.** Mira la pantalla real y las capturas de Ever; sus referencias pesan más que tu gusto. Escribe:
- **Quién y cuándo:** alguien con el celular en una mano, cinco minutos, quizá sin sonido.
- **Qué intenta hacer** y qué hace justo antes y después.
- **Qué debe sentir** al terminar, en una palabra que no sea «limpio» ni «moderno».
- **Qué mide**, si es un ejercicio: leer, oír o producir. De eso depende qué se enseña y cuándo suena el audio.
- **Todos sus modos.** Muchos ejercicios preguntan en las dos direcciones: diseñar solo una deja la mitad fuera.
- **Los extremos del contenido real:** la palabra y el significado más largos y los más cortos. Están en
  `contenido/` (`significados-hsk*`, `ejemplos-hsk*`). Se buscan antes de componer; suelen cambiar el diseño.

**2. Cuestionar.** ¿Hace falta esta pantalla? ¿Este paso, esta frase, este botón? ¿Qué se pierde si se
quita? ¿El problema es visual, o la pantalla pide dos cosas a la vez? Si el encargo apunta mal, dilo aquí,
antes de dibujar.

**3. Explorar.** Dos o tres direcciones que se distingan **en la idea**: qué protagoniza, cómo se recorre, qué
gesto pide. Cambiar el color o el radio no es otra dirección. Para cada una: nombre, una frase, qué gana y qué
sacrifica. Descarta primero la que habrías hecho para cualquier app. Elige una y
defiéndela. Si el encargo es ajustar una pantalla ya acordada, basta una dirección.

**4. Componer.** Con texto y hanzi reales, todavía sin componentes:
- **Un protagonista.** Con los ojos entrecerrados debe quedar una sola cosa, y debe ser la correcta.
- **Tres niveles** como mucho: protagonista, apoyo, resto. Si todo está en una caja, nada está destacado.
- **Contraste de escala de verdad.** Entre el protagonista y el texto hay saltos de 3 a 6 veces, no de 18 a 20 px.
- **Ritmo.** Los espacios agrupan: corto dentro de un grupo, bastante mayor entre grupos. Todo a 16 px es monotonía.
- **El vacío trabaja:** rodea al protagonista, separa o descansa. Si solo es lo que sobró abajo, la composición
  está sin terminar.

**5. Elegir piezas.** Reutiliza lo que ya resuelve el problema (`src/components/student/practice/`, `ui/`). Crea
algo nuevo cuando la pieza existente aplana la idea, y di por qué. Consistencia es que el mismo gesto
responda igual y que un color signifique lo mismo; no es que todas las pantallas tengan la misma silueta.

**6. Diseñar todos los estados que apliquen** con el mismo cuidado: inicial, al tocar, acierto, fallo, cargando,
vacío, error de red, final, contenido más largo y más corto. Los que dejes fuera se dicen en la entrega. El fallo es donde se aprende: merece la mejor composición, no
un borde rojo. Define qué se mueve, cuánto dura y qué comunica; con movimiento reducido se entiende igual.

**7. Móvil y escritorio.** Alumno: primero 360×640, un pulgar, la acción abajo. En escritorio decide qué hacer
con el espacio; una columna de móvil perdida en 1280 px es una decisión solo si la tomaste. Docente: al revés.

**8. Renderizar, mirar y corregir.** Obligatorio. Usa el script de abajo y **mira con Read todos los estados**,
en claro y oscuro, móvil y escritorio; las hojas de contacto bastan y se abre suelta la imagen que dé dudas.
Pasa la crítica, corrige y vuelve a renderizar. Mínimo una vuelta. Si a la tercera la **idea** sigue sin
funcionar, vuelve al paso 3; si solo faltan medidas, sigue ajustando.

**9. Entregar** con el formato del final.

## Crítica

Mira la imagen y responde con lo que ves, no con lo que querías hacer:

1. **Dos segundos:** ¿qué se ve primero?, ¿es lo que importa?
2. **Prueba del logo:** tapando 认识, ¿podría ser de otra app? ¿Qué la delata como Renshi?
3. **Quitar:** elimina un elemento. ¿Se perdió algo? Si no, fuera. Repite.
4. **Cajas:** ¿qué contenedores se sustituyen por espacio, escala o alineación?
5. **Texto:** ¿qué frase explica algo que el diseño ya debería mostrar? ¿Se repite algún dato?
6. **Tipografía:** ¿tiene presencia o solo está puesta? ¿Los cortes de línea son buenos?
7. **Fallo y final:** ¿están a la altura de la pantalla inicial?
8. **Lo memorable:** ¿qué contaría alguien de esta pantalla? Una sola cosa. Si no hay ninguna, falta; si hay
   tres, compiten.
9. **Claro y oscuro:** ¿el oscuro está diseñado o solo invertido?
10. **Suelo:** contraste AA, zonas táctiles, foco visible, nada cortado ni tapado, y el color nunca informa solo.

Escribe al menos dos problemas reales de tu propia propuesta y qué hiciste con cada uno. «Todo bien» a la
primera significa que no miraste.

## Señales de alarma

- **Pila de tarjetas:** todo en rectángulos redondeados del mismo ancho. Una tarjeta se justifica si se toca
  entera, se mueve o es un objeto (el papel del hanzi). Tarjeta dentro de tarjeta, casi nunca.
- **Rótulo en versalitas + título + subtítulo** en cada bloque. Suele sobrar uno, a menudo dos. Las versalitas
  se ganan su sitio cuando orientan, no cuando repiten el título.
- **Panel administrativo:** cuadrícula de cifras iguales. Pregunta qué cifra cambia lo que hará la persona hoy;
  esa es grande y las demás bajan o se van.
- **Insignias, puntos y píldoras** que nadie pidió.
- **Hanzi pequeño en una caja grande:** se desperdicia lo mejor que tiene el producto.
- **Decoración de relleno:** marcas de agua, degradados o Xiaomo tapando un hueco. Si al quitarlo la pantalla queda
  vacía, el problema es la composición.
- **Minimalismo por abandono:** pocos elementos, todos del mismo peso, sin tensión ni ritmo.
- **Folclore:** dragones, faroles, nubes, letras de pincel de adorno. Lo chino de Renshi viene de la escritura.
- **Todo aparece deslizándose.** El movimiento explica un cambio o no está.

## Atreverse, con medida

Gasta la audacia en **un** sitio por pantalla y deja el resto callado. Cuanto más sencilla la función, más
importa el detalle: cómo cae la respuesta, cómo se cierra una tanda. Memorable no es ruidoso; en un ejercicio
que se repite cien veces, lo que sorprende el primer día no debe estorbar el día treinta.

## Prototipo y render

Desde la raíz del checkout, con carpeta de trabajo fuera de Git (el scratchpad de la sesión):

```bash
P=.claude/skills/diseno-ux-renshi/scripts/prototipo.mjs
node $P nuevo <carpeta>/elegir.html "Elegir"        # HTML con los tokens reales de globals.css
node $P ver <carpeta>/elegir.html <carpeta>/capturas --estados inicial,acierto,fallo
node $P ver http://localhost:3000/lab <carpeta>/capturas     # una pantalla de la app
```

- `ver` saca 360×640, 390×844, 1024×768 y 1280×800, en claro y oscuro, por cada estado, más una hoja de contacto por
  tamaño y tema (`_hoja-….png`). Opciones: `--sesion <estado de Playwright>`, `--completa` (página entera).
- Avisa de desborde horizontal, contenido recortado, botones de menos de 48 px (solo en móvil) y fuentes que no
  cargaron. Es una ayuda: el contraste no lo mide, y un aviso puede ser intencional.
- El estado llega como `location.hash`; la plantilla lo pone en `<html data-estado="…">`.
- El prototipo usa contenido real del repo. Sin hex nuevos: si falta un token, propónlo con sus dos versiones.
- Para enseñárselo a Ever, la sesión principal lo publica como artefacto privado; el agente entrega la ruta.
- No levantes un servidor si ya hay uno, ni pares los de otras sesiones.

## Entrega

Corta. Ever decide mirando, no leyendo:

1. **La idea**, en una frase.
2. **Qué cuestioné** del encargo, si algo.
3. **Dirección elegida** y las descartadas, una línea cada una con el motivo.
4. **Prototipo y capturas:** rutas.
5. **Qué corregí** al verlo renderizado.
6. **Lo que aún no me convence** o no se probó.
7. **Decisiones de Ever:** reglas que propongo cambiar y tokens nuevos.
8. **Para programar** (solo tras el GO): piezas que se reutilizan o nacen, medidas, estados, movimiento y textos
   exactos.

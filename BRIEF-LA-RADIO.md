# Brief: La radio de Xiaomo

> Rediseño de Cazador de tonos dentro de la sección Juegos. Dirección para quien lo construya
> (Ever, Claude, Codex, Cline). Marco común: [BRIEF-JUEGOS-RENSHI.md](BRIEF-JUEGOS-RENSHI.md).
> Estado (2026-12-09): maqueta validada y **piloto programado** en la rama `la-radio`
> (`/lab/la-radio`), con la lógica probada y visto a 360 px; **sin probar con dedo ni audio reales**.
> Ver «Camino técnico» al final. El nombre es provisional.
> Prototipo jugable (privado, claude.ai): https://claude.ai/artifact/Vx9234YAxps7htHuq7k8Mz

## En una frase

Suena un carácter entre la estática de una radio, dibujas con el dedo cómo sube o baja su tono y,
si lo capturas, la estática se corta y la voz se oye limpia.

## Historia y propósito

**Historia.** El mercado cerró hace horas. En un puesto vacío, una radio sigue repitiendo la misma
sílaba. Xiaomo acerca el dedo al cristal y la señal cambia: puede seguir la altura de la voz y
recuperar la grabación antes de que se agote la batería. Al final se descubre quién dejó la radio
encendida: una niña nombrando, una por una, a su familia (episodio 01, Familia).

**Propósito del jugador.** *¿Por qué juega?* Para recuperar la grabación completa y oír el mensaje.
*¿Qué gana?* Oído: sus curvas acaban sonando como las de los hablantes. El avance de la grabación
coincide con el aprendizaje real: cada fragmento recuperado es un tono bien oído y bien dibujado.

Un episodio por tema. El primero es Familia y se entra desde la insignia de Maestría de ese tema.

## Por qué

- **Auditoría de Cazador hoy** (ver el marco): verbo parcial, sin sonido ni tacto, sin progreso que
  se quede, sin historia. Ever lo describió como «más ejercicio que juego».
- **Hueco que cubre:** Tonos practica el reconocimiento con tarjetas; aquí el verbo es **dibujar** el
  contorno, que es lo que de verdad distingue un tono de otro.

## Para quién y dónde

Alumno hispanohablante, **móvil primero (360 px)**, un pulgar. Sesión de 1 a 3 minutos. Complementa
Practicar, no lo sustituye, y **no mueve el repaso espaciado** (decisión 1 del marco).

## Bucle central

1. Aparece el carácter (nivel 1) o un «?» (nivel 2) y suena su voz con estática de fondo.
2. Hay **6 s para empezar a trazar**. El reloj no corre mientras suena el audio ni mientras el dedo
   está en pantalla.
3. El jugador desliza de izquierda a derecha en una zona con tres bandas (alto, medio, bajo). Mientras
   traza suena una señal suave que sigue la altura del dedo.
4. Al soltar se compara la curva con la del tono.
   - **Acierto:** la estática se corta, suena la voz limpia, aparecen pinyin y significado (con
     aviso de borrador), y el carácter se enciende en verde `radical`.
   - **Cerca:** se ven las dos curvas superpuestas (la original continua, la del jugador
     discontinua), se pueden oír por turnos y hay **un reintento sin gastar carga**.
   - **Lejos, o falla el reintento:** se gasta una carga, se muestra la respuesta y se sigue.
5. La **racha** se ve en un dial de tres segmentos; completarlo devuelve una carga.
6. Fin: se recuperan todos los caracteres (la grabación suena entera), se acaba la batería o se acaban los fragmentos.

## Reglas

| Pieza | Regla |
|---|---|
| Cargas | 3, mostradas como batería. Tres aciertos seguidos devuelven una. |
| Reloj | 6 s para empezar a trazar; pausado mientras se oye y mientras el dedo está en pantalla. |
| Meta | Recuperar cada carácter al menos una vez. Termina al lograrlo, sin batería o sin fragmentos. |
| Grabación | Cada carácter recuperado destapa una palabra de la grabación, que lo contiene (las pendientes se ven como ▒). Con todos recuperados suena entera; si no, entrecortada. |
| Segunda oportunidad | Son dos pasadas: cada carácter suena dos veces. Lo que se escapa en la primera se puede recuperar en la segunda. Si todo va bien, termina en la primera. |
| Zona de trazo | Mientras suena el audio se bloquea a la vista («Escucha…», «Podrás dibujar al terminar el audio») y se habilita al terminar, con un tope de 2,2 s si el navegador no avisa. |
| Revancha | Un toque; abre con los fragmentos que se escaparon. |
| Alternativa de toque | «Tocar en vez de dibujar»: cuatro siluetas, mismas cargas y mismo final. Desde el primer corte. |

### Niveles

| Nivel | Qué ve | Fragmentos | Estática |
|---|---|---|---|
| 1 · Con carácter | El carácter y la voz. Asocia carácter y tono. | 12 (dos pasadas) | Suave |
| 2 · Solo oído | Un «?» y la voz. El carácter aparece al capturarlo. | 12 (dos pasadas) | Más fuerte |

Con el carácter a la vista el juego no es oído puro (se puede dibujar de memoria); por eso existe el
nivel 2. En el primer corte los dos están abiertos. **Bloquear el 2 hasta dominar el 1 exige guardar
progreso: fase 2.**

## Qué enseña (y qué no)

Sí: la forma de los cuatro tonos (1 plano alto, 2 sube, 3 baja y sube, 4 baja de golpe) y asociarla a
la sílaba oída y, en el nivel 1, al carácter.
No: el tono neutro, ni los cambios de tono dentro de una palabra (se juega con caracteres sueltos, con
la misma lista de exclusión `AMBIGUOUS` de `src/lib/tone-hunt.ts`), ni trazos de escritura.

## Cómo engancha (checklist de la skill)

| Capa | Pregunta | Respuesta |
|---|---|---|
| Micro | Verbo central | Dibujar el tono con el dedo. |
| Micro | Sonido en cada acción | Señal en vivo al trazar; sonido de acierto, de error, de carga recuperada y de final; estática que se corta al capturar. Vibración corta solo en Android. |
| Micro | Error informativo | Curvas superpuestas, se oyen por turnos, reintento en un toque. |
| Meso | Apuesta | Las cargas de batería y la racha que las devuelve. |
| Meso | Qué falta | Fragmento N de M y las palabras de la grabación que ya destapaste (▒ las pendientes). |
| Meso | Gancho al terminar | «Te faltaron N palabras para oír el mensaje», la grabación entrecortada y «Revancha» en un toque. |
| Macro | Qué se queda | Fase 2: insignias. En el primer corte, solo la Maestría que ya existe. |
| Macro | Historia y propósito | Sección de arriba. |

## Qué validar con el prototipo

| Hipótesis | Cómo se mira | Señal buena |
|---|---|---|
| H1. La estática de fondo deja oír la altura en el altavoz del móvil | Jugar con el altavoz y con audífonos | Distingue tonos sin que la estática moleste |
| H2. Dibujar con el dedo se siente bien | ¿La evaluación rechaza curvas que el jugador considera buenas? | Rara vez; cuando falla, la comparación explica por qué |
| H3. Se corta la estática: es una recompensa | ¿Repite la ronda? | Pide «otra» sin que se lo digan |
| H4. «Te faltaron N» lleva a «Revancha» | ¿La toca sin pensarlo? | Sí |
| H5. Niveles: el 2 se siente un reto, no un castigo | ¿Cuántos fallan el primer intento? | Ni todos ni ninguno |
| H6. La alternativa de toque mantiene el juego de escuchar | ¿Quien la usa lo disfruta o la evita? | La usa sin sentir que pierde |

Ever fija los umbrales tras jugarlo. Sin alumnos no hay datos, solo opiniones.

## Contenido y política

- **Caracteres del episodio 01 (Familia, borrador):** 妈 mā, 爸 bà, 奶 nǎi, 孩 hái, 哥 gē, 姐 jiě. Cubren
  los cuatro tonos. **La lista de Familia del marco solo trae 妈 爸 奶 孩**; 哥 y 姐 los añadí yo para
  llegar a 6 y **hay que confirmarlos con quien cura los temas**.
- Los significados salen de la lista sin revisar (`unreviewed`) y se muestran con aviso de borrador,
  igual que Cazador hoy.
- **Grabación final: 妈妈，爸爸，奶奶，孩子，哥哥，姐姐** (māma, bàba, nǎinai, háizi, gēge, jiějie):
  una niña nombrando a su familia. **Cada palabra contiene el carácter que la destapa**, así la
  barra de progreso no promete algo falso (antes el mensaje era 奶奶，我爱你 y solo 奶 coincidía con
  un fragmento; 你好 se descartó porque su tercer tono cambia a «ní»). Ninguna pareja cambia de tono
  (la segunda sílaba es neutra). Es un audio aparte, con voz natural, **no evaluado**; hay que
  generarlo con la voz neuronal (Azure) y revisar que se oiga como se espera. 孩子 en una lista de
  nombres es lo menos natural: queda pendiente de curación, igual que 哥 y 姐.
- **Guion de episodios nuevos:** cada tema necesita su grabación y su historia corta. Es contenido que
  alguien escribe y revisa; hasta entonces, borrador.
- Español neutro latinoamericano. Atribución visible de las fuentes que se usen.

## Dirección visual

- **Imagen de portada:** `design/juegos/la-radio/portada-radio-xiaomo.png` (original) y
  `public/juegos/la-radio/portada.webp` (producción, 720 px). Carpetas por juego, ver su README.
- **Xiaomo es el protagonista de este juego** (decisión de Ever, 2026-12-09). Se usa solo el componente
  `Xiaomo` y sus poses oficiales; el rojo del personaje no se toca; el halo, solo en modo oscuro. En la
  ronda aparece pequeño y reacciona (pensando, contento, confundido); en la portada y el final, grande.
- Tokens y tipografías de Renshi. El **verde `radical` solo después de acertar**; antes delataría la
  respuesta. Acierto y fallo se distinguen también por forma (trazo continuo y discontinuo, ✓ y ✕),
  porque el rojo y el verde ya son colores de tono.
- Movimiento reducido: sin estática animada ni transiciones (el estado final es el mismo).
- Accesibilidad: la alternativa de toque cubre a quien no puede trazar; los controles tienen 44 px como
  mínimo y foco visible. 360 px sin desborde.

## Fase 2: insignias y progreso

Exige **guardar partidas** y por eso va en rama aparte, con respaldo y migración probada primero en
`hanzi-dev`.

| Grupo | Insignia | Qué premia |
|---|---|---|
| Grabaciones | Una por tema (Familia, Comida…) | Llegar al final del episodio con batería |
| Oído | Tono 1, 2, 3 y 4 afinado | 5 aciertos de ese tono sin gastar carga, **solo en el nivel 2** |
| Oído | Sin estática | Una partida completa sin perder ninguna carga |

También en fase 2: bloquear el nivel 2 hasta dominar el 1. Esto fuerza la decisión 7 del marco
(insignias de habilidad y dorada) y le da al juego algo propio que ganar sin mover el repaso.

## Preguntas abiertas

1. **¿Reemplaza a Cazador de tonos en producción o convive hasta validar?** Recomendación: convive
   como piloto en `/lab` y se reemplaza con GO tras jugarlo.
2. ¿Se confirman 哥 y 姐 como parte de Familia, o se acota a 4 y se repite más?
3. ¿Cuántos fragmentos? Hoy son dos pasadas de los seis caracteres (12). Con más caracteres por tema, una sola pasada más una segunda oportunidad solo para lo fallado sería más corta.
4. Umbrales de acierto y de «cerca» (hoy 0,17 y 0,30 de error medio, sin calibrar): se ajustan jugando
   con el dedo real.
5. ¿Voz Azure en los fragmentos o la del navegador? La maqueta usa la del navegador.
6. Nombre definitivo del juego.

## Fuera de alcance de la primera versión

Insignias de Oído y Grabaciones, candado de niveles, guardar partidas, reto del día, ranking, evaluar
la voz del jugador, frases con cambios de tono, más de un episodio.

## Camino técnico

1. **Validar** la maqueta jugándola y contestar las preguntas 1 a 3.
2. **Actualizar las reglas:** la decisión 3 del marco y la regla de Xiaomo en `AGENTS.md` («sin Xiaomo
   de protagonista» y «no inventar eventos»). Hoy dicen otra cosa.
3. **Lógica pura y probada** (`src/lib/`): plantillas de los cuatro tonos, comparación de la curva por
   12 tramos, cargas, racha, reloj con pausa, niveles y grabación progresiva. Reutiliza
   `tone-hunt.ts` (`huntItems`, `AMBIGUOUS`, `buildRound`) y `tone-sound.ts`.
4. **Sonido:** estática continua y efectos con WebAudio (una utilidad común para los juegos). La señal
   en vivo hay que añadirla a `tone-sound.ts`.
5. **Piloto en `/lab/<nombre>`** con franja visible, registrado en `src/lib/labs.ts`. Verlo a 360 px,
   en claro y oscuro, con audio y dedo reales.
6. **Fase 2** en rama aparte: eventos de juego, migración y las insignias.

La maqueta es una referencia de comportamiento, no código que copiar: su evaluación y sus umbrales son
un primer intento sin calibrar.

### Estado del piloto (2026-12-09, rama `la-radio`)

Hecho, en el orden de arriba: **3)** `src/lib/tone-radio.ts` (plantillas, comparación por 12 tramos,
cargas, racha, dos pasadas, palabras de la grabación, revancha) con 16 pruebas en
`tests/unit/tone-radio.test.ts`, y `src/lib/radio-episodes.ts` (episodio 01, Familia); **4)**
`src/lib/radio-sound.ts` (estática continua, señal en vivo, efectos, curva del jugador; es módulo
propio, **no** se tocó `tone-sound.ts` para no arriesgar el Cazador actual); **5)** `RadioLab`
(`src/components/lab/radio-lab.tsx`) y `TonePad` (`radio-pad.tsx`) en `/lab/la-radio`, registrado en
`labs.ts` con textos en es/en/zh. La voz sale de `speakChinese` (audio pregenerado o voz del
navegador) y, sin voz china, del tono de práctica.

Probado: pruebas unitarias, `tsc` y eslint sin errores en los archivos nuevos, y una partida completa
con Playwright a 360 px (`scripts/prueba-la-radio-juego.mjs`): ganar (6 capturas bastan), la zona bloqueada
mientras suena el audio, perder y revancha, reintento gratis, tocar siluetas y teclas 1–4, nivel 2 con el carácter oculto; sin desborde
ni errores de consola, en oscuro y claro.

**No probado:** el trazo con un dedo real (la prueba usa el ratón), el audio real (la voz está
simulada en Chromium sin interfaz), el altavoz de un celular, iOS/Safari, `next build`, el modo
silenciado de Renshi con el juego en marcha y el comportamiento al cerrar la pestaña a medias.

Pendiente: Ever lo juega en el celular y calibra `HIT_ERROR` y `NEAR_ERROR` (hoy 0,17 y 0,30); las
preguntas abiertas de arriba; actualizar la regla de Xiaomo en `AGENTS.md`; el audio de la grabación
final; la fase 2.

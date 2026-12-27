# Brief: La última puerta

> Juego de **hablar** dentro de la sección Juegos. Dirección para quien lo construya (Ever, Claude,
> Codex, Cline). Marco común: [BRIEF-JUEGOS-RENSHI.md](BRIEF-JUEGOS-RENSHI.md). Nace del piloto
> «Dilo en chino» (`/lab/hablar`), que ya reconoce la voz con Azure.
> Estado (2026-12-12): **piloto programado en `/lab/la-ultima-puerta`** (GO de Ever), sin probar con voz
> humana ni en iOS. 2026-12-27: banco curado sin sílabas sueltas y frases cortas en avanzado (rama
> `ultima-puerta-palabras`; ver «Mejoras pendientes»). 水 salió del banco: Azure oye 谁 con la voz de Xiaoxiao. Antes: Revisado el mismo día: un
> intento por tablilla; al fallar se raja y vuelve al final del mazo, y si falla rajada se rompe; la
> respuesta se graba en la puerta, sin tarjeta abajo. Prototipo de vistas (privado,
> claude.ai): https://claude.ai/artifact/SGXzFaFvPG6QXVAfgA3Ldq. En la maqueta los botones «simular
> lo que oiría Azure» reemplazan al micrófono.

## En una frase

Una tablilla con un carácter sube hacia la cerradura de la puerta de la ciudad; si lo dices bien, encaja
con un clac, se funde con la puerta y gira una llave; si no, se raja, la puerta te graba cómo se dice y
la tablilla vuelve al final del mazo; si falla rajada, se rompe. Con seis llaves, la puerta se abre.

## Historia y propósito

**Historia.** Xiaomo se quedó fuera de la ciudad y perdió la voz de tanto llamar. El guardián pasa
tablillas por debajo de la puerta y le dice «dilo en voz alta». Hablas tú por él.

**Propósito del jugador.** *¿Por qué juega?* Para abrir la puerta y que Xiaomo cruce. *¿Qué gana?*
Decir las palabras sin ayuda y con su tono. El avance coincide con el aprendizaje: cada llave es una
palabra que dijiste bien y sin pista.

Una entrada de la ciudad por tema (la del Este, la del Sur…). Abrir una habilita la siguiente.

## Por qué

- El piloto «Dilo en chino» funciona (Ever lo probó con su voz; umbral 75 a 80 le pareció bien), pero
  es un ejercicio: sin apuesta, sin gancho, sin historia.
- **El verbo, hablar, es el más físico que tiene Renshi.** Ningún otro juego lo usa.

## Para quién y dónde

Alumno hispanohablante, **móvil primero (360 px)**, un pulgar. Partida de 1 a 2 minutos. No mueve el
repaso espaciado (decisión 1 del marco). Necesita micrófono: siempre hay salida sin castigo para quien
no puede hablar en ese momento.

## Bucle central

1. Sube una tablilla de bambú hacia el molde de la cerradura. **Su recorrido es el reloj: 5 s para
   empezar a hablar** (barra delgada de apoyo para accesibilidad).
2. El micrófono está abierto. Al detectar voz, **el reloj se congela** y aparece la onda en vivo. Al
   callar, la onda se apaga y la tablilla espera la lectura de Azure (1 a 2 s, sin reloj).
3. Desenlace:
   - **Encaja:** clac, la tablilla entra en el molde, **se funde con la puerta** y gira una llave. En
     la madera, bajo el molde, quedan **grabados** el pinyin y el significado; tocar la puerta la hace
     sonar. Si acertaste, sigue sola a los ~2,5 s («Quedarme aquí» lo detiene).
   - **Rebota** (dijo otra cosa): golpe seco, la tablilla tiembla, **se raja** y se va al mazo. La
     puerta graba «Así se dice» con pinyin y significado en el mismo lugar. Espera tu toque.
   - **Se acabó el tiempo:** la tablilla cae en diagonal y se raja, «Se acabó el tiempo» (nunca «lo
     dijiste mal») y la puerta graba «Así se dice».
   - **Falla una tablilla rajada:** **se rompe** en pedazos, que quedan en el suelo; «Así se dice» y ya
     no vuelve (queda para la revancha).
   - **Lectura dudosa:** la tablilla queda suspendida, «No te entendí bien. Repite: la tablilla no se
     raja». Máximo una vez por tablilla.
   - **Ruido** (se detectó algo, pero Azure no oyó voz): «No te escuché», no la raja y la
     tablilla sigue desde donde iba.
4. **Un intento por tablilla, sin repetir en el momento** (como Duolingo, decisión de Ever del
   2026-12-12). Lo fallado vuelve al final, rajado: cuando regresa, la palabra se **recuerda**, no se
   repite de oído, y la grieta avisa de que es su última oportunidad.
5. Fin: la puerta se abre **en el clac de la sexta llave**, o la partida termina en cuanto ya no
   quedan tablillas para las llaves que faltan (tres rotas).

## Reglas

| Pieza | Regla |
|---|---|
| Partida | Mazo de 8 tablillas, 6 llaves. Un intento cada vez. Marcador: «Llaves N/6 · Rotas N/3». |
| Primer fallo | La tablilla **se raja** y vuelve al final del mazo. La grieta es una **forma** (línea quebrada sobre el bambú), no un color. |
| Segundo fallo | La tablilla rajada **se rompe**: crujido seco y pedazos en el suelo, sin sonidos de burla; Xiaomo, pose de ánimo. No vuelve. |
| Mazo | Montón **junto a Xiaomo** (el guardián se las pasa a él y él te las da) con «quedan N»: se ven las enteras y las rajadas; los pedazos de las rotas, a sus pies. Son **las palabras que quedan**, no «intentos»: lo que funciona como vida es la grieta. |
| Respuesta | Siempre **grabada en la puerta**, bajo el molde: pinyin grande y significado (hasta 3 líneas; «profesor, profesora» cabe). Tocar la puerta reproduce el audio. En el turno siguiente la madera vuelve a quedar lisa; solo se acumulan las llaves. |
| Paso automático | Tras un acierto, sigue sola a los ~2,5 s; «Quedarme aquí» lo detiene. Tras un fallo espera el toque: es el momento de leer. |
| Reloj | 5 s para **empezar** a hablar. Congelado al detectar voz, mientras Azure lee y mientras suena el comodín. Ever calibra el número con voz real. |
| Llaves | **Una fila de seis cerraduras sobre el arco**, en un dintel, que se llena de izquierda a derecha como barra de progreso. Cada acierto gira una llave de latón envejecido y queda puesta. Marcador: «Llaves N/6». |
| Palabras largas | Hasta **4 caracteres**. Tablilla de 62, 96, 128 o 150 px según 1 a 4 caracteres; letra de 34 px (30 px con 4). Pinyin a 24 px, a 20 px si pasa de 9 letras. Significado: la acepción corta, hasta 3 líneas; la completa, en el resumen. Si no cabe, se acorta en los datos, nunca se corta en pantalla. Más de 4 caracteres son frases: otro juego. |
| Comodín | Uno por partida: oír la palabra antes de hablar. La tablilla resuelta con él no cuenta para la ronda perfecta. ⚠ **Nombre provisional**: lo decide Ever. |
| Pistas | **Ninguna** (decisión de Ever). Lo que oyó Azure solo se ve en el resumen. |
| Lectura dudosa | Reintento sin rajar la tablilla solo si Azure oyó **otra sílaba** (no solo otro tono) **y** la evaluación con referencia pasó el umbral en todas las sílabas. Es el caso 水→谁. Uno por tablilla. |
| Puerta | Se abre en el clac de la sexta llave. |
| Ronda perfecta | Si no has rajado ninguna, sin comodín y sin «casi» (salvo en principiante), al abrir la puerta puedes seguir con las tablillas que quedan. 8 de 8 sin grietas: insignia dorada (fase 2). |
| Partida perdida | Con 3 rotas ya no alcanzan las tablillas para 6 llaves y termina en el acto. «Revancha» es la acción principal. |
| Revancha | Solo al perder, en un toque. Empieza por **las rotas y luego las rajadas**. Lo fallado dentro de la partida ya vuelve solo, por el mazo. |

### Severidad del tono (lo elige el alumno al empezar)

| Modo | Si solo falla el tono («casi») | Ronda perfecta |
|---|---|---|
| Principiante | Encaja raspando y se marca el tono | Cuenta |
| Intermedio | Encaja | No cuenta |
| Avanzado | Rebota y se raja, como cualquier error | — |

- El modo viene propuesto según el nivel del alumno, pero lo elige él; no cambia a mitad de partida.
- El **tono neutro nunca es error** (朋友, 谢谢): ya lo hace el piloto.
- Los cambios de tono al hablar (你好 → *ní hǎo*) no afectan: Azure devuelve caracteres, no pinyin.
- El reintento por lectura dudosa sigue activo en los tres modos.
- Las cuentas son algo más generosas que con turnos (cada palabra aguanta una grieta); el castigo real es romperla.

## Cómo se decide un acierto (lo que ya mide el piloto)

- **Decide el reconocimiento libre**: se compara el pinyin de lo que oyó Azure con el esperado
  (`matchHeard` de `src/lib/speaking-check.ts`). Distingue tonos: devuelve 卖, 十, 树, 睡.
- **La evaluación con referencia no decide**: casi no castiga el tono (卖 contra 买 sacó 74, más que el
  买 bien dicho). Sus cifras solo son **claridad**, en el resumen.
- **Mejor palabra** del resumen = una que **encajó**, la de mayor precisión. Nunca solo por %.
- Fluidez y completitud solo en palabras de dos sílabas: en una sola siempre salen 100.

## Resumen al terminar

Puerta abierta o cerrada, llaves, **mejor palabra** y **por mejorar** (una rota, o si no una rajada),
y por palabra: resultado (✓ a la primera, ✓ rajada al volver, ≈ solo el tono, ✕ se rompió), pinyin,
significado y precisión. Debajo, la entrada siguiente:
bloqueada (silueta) o habilitada. Botones: Revancha y Volver al inicio.

## Qué enseña (y qué no)

Sí: decir la palabra en chino a partir del hanzi (o del significado, en el modo español), con su tono.
No: escribir, ni frases. No da pistas de sílaba: el alumno tiene que saber la palabra.

## Cómo engancha (checklist de la skill)

| Capa | Pregunta | Respuesta |
|---|---|---|
| Micro | Verbo central | Hablar: tu voz empuja la tablilla. |
| Micro | Sonido en cada acción | Madera que se desliza, clac metálico al encajar, golpe y chasquido al rajarse, crujido al romperse, llave que gira, crujido y campanas al abrir. Vibración corta solo en Android. |
| Micro | Error informativo | Rebote, caída, grieta y rotura se distinguen por **forma y movimiento**, no por color. La puerta graba «Así se dice» donde la tablilla debía encajar, y la palabra vuelve rajada para recordarla. |
| Meso | Apuesta | 6 llaves con 8 tablillas que se rajan y se rompen: se puede perder. Una tablilla rajada que vuelve es tensión pura. El comodín único es una decisión. Sin multiplicador: dos apuestas en 90 s son ruido. |
| Meso | Qué falta | Las seis cerraduras (vacías o con llave), el mazo con «quedan N», las rajadas y los pedazos de las rotas. |
| Meso | Gancho al terminar | Puerta abierta con Xiaomo cruzando, o «se rompieron 3 tablillas» con Revancha de las que más costaron. Mejor palabra y por mejorar. Entrada siguiente a la vista. |
| Macro | Qué se queda | Fase 2: entradas abiertas, mejor precisión por palabra, insignia dorada. |
| Macro | Historia y propósito | Sección de arriba. |

## Qué validar con el prototipo y luego con voz real

Prueba de tres tarjetas (Ever):

| Tarjeta | Qué mide | Señal buena |
|---|---|---|
| 买, encaje a la primera | ¿El clac da ganas de intentar otra? | Pide la siguiente sin pensar |
| 茶, se raja y vuelve al final | ¿Al volver rajada, la recuerda tras ver «Así se dice»? ¿La grieta da tensión sin frustrar? | Encaja en el regreso |
| 四, se calla a propósito | ¿«Se acabó el tiempo» se siente justo? | No se siente castigado |
| Todas | ¿El resumen invita a mirar el desglose? | Lo abre |

Con voz real, además: ¿5 s alcanzan? ¿Cuántas veces salta «No te escuché» o la lectura dudosa?

## Contenido y política

- Primera entrada: las 10 palabras del piloto (买 卖 四 十 书 茶 水 谢谢 老师 朋友). La maqueta usa 6 de
  ellas más 图书馆 y 不好意思, para ver palabras de 3 y 4 caracteres. Las palabras largas son **más fáciles
  para Azure** (menos homófonos).
  ⚠ Agruparlas por tema es pendiente.
  Desde el 2026-12-27 el banco ya no tiene sílabas sueltas (14 palabras curadas y 6 frases para avanzado):
  ver «Mejoras pendientes».
- **Antes de abrir una entrada nueva**, pasar sus palabras por la voz de Xiaoxiao como se hizo con el
  piloto y descartar las que Azure no reconoce de forma estable (muchas son de una sílaba: riesgo de
  homófonos).
- Significados de `data/characters.json`; lo `unreviewed` con aviso de borrador.

## Dirección visual

- Escenario: muralla de bajo contraste, **sin luna** (no se entendía), arco de piedra con puerta de
  madera. **El arco, no el cuadrado redondeado.** Puerta **ancha**: unos 248 px de 360, corrida a la
  derecha; la columna izquierda es de Xiaomo y su mazo.
- Tablilla de **bambú** con el hanzi grabado (`font-hanzi`). Molde: ranura hundida con sombra interior.
  El encaje se lee por profundidad y luz que se cuela por los bordes.
- Respuesta grabada en la madera, bajo el molde, en crema con sombra de grabado (contraste alto).
- Llaves de **latón envejecido**, más oscuras que el dorado claro, que queda **solo para botones**.
- En modo significado (español), el molde va **vacío**: si mostrara el hanzi, regalaría la respuesta.
- **Xiaomo es protagonista** (Ever, 2026-12-12). Solo el componente `Xiaomo` y sus poses oficiales:
  neutral con bocadillo «…» al inicio, atento mientras hablas, pensando durante la lectura, sorprendido
  con el rebote, confundido con la lectura dudosa, celebrando al encajar y al cruzar, animando al perder.
- Final: la puerta se abre hacia dentro con linternas al fondo y Xiaomo cruza.
- A 360 px, la escena mide unos 400 px de alto (ya no hay tarjeta abajo); la acción principal abajo, al
  alcance del pulgar. Controles de 44 px como mínimo.
- Movimiento reducido: la tablilla no se desliza (queda la barra), el fundido con la puerta, la grieta y
  la rotura son cambios sin animación, y la puerta aparece abierta.

## Camino técnico y arquitectura (antes del piloto)

Revisado contra el código del piloto el 2026-12-12. Rama propia y piloto en `/lab/la-ultima-puerta`
con la franja de laboratorio, entrada en `src/lib/labs.ts` y textos en es/en/zh.

**Orden recomendado:** primero el contenido (punto 4, el único que puede bloquear); luego el hook del
micrófono y `last-door.ts` con sus pruebas; al final la escena.

### 1. Micrófono siempre abierto (el cambio de fondo)

Hoy `useRecorder` vive dentro de `src/components/lab/speaking-lab.tsx`: pide el micrófono en cada toque
y solo avisa al terminar de grabar (`hasVoice` se calcula al final). El juego necesita:

- **Micrófono abierto toda la partida**, con un solo permiso (pedirlo en cada tablilla añade espera y
  falla en iOS).
- **Aviso en vivo de «empezó la voz»** para congelar el reloj y mostrar la onda.
- **Detección en pausa mientras suena algo** (comodín, audio de la puerta, efectos): si no, el juego se
  oye a sí mismo, congela el reloj y lo manda a Azure.
- **Soltar el micrófono** al salir o al pasar a segundo plano.

Se extrae a un hook propio compartido por el piloto y el juego, y se evalúa cambiar `ScriptProcessor`
(obsoleto) por `AudioWorklet`.

### 2. Lógica del juego aparte y con pruebas

Módulo puro `last-door.ts`, como `speaking-check.ts`: mazo, grietas, roturas, llaves, ronda perfecta,
modos y fin de partida, con pruebas de unidad sin navegador. Los relojes viven en la interfaz.

Pieza clave, **`classifyAttempt`**: lleva la respuesta de Azure a encaja / casi / otra palabra / lectura
dudosa / silencio, según el modo. Distinguir «otra palabra» de «lectura dudosa» necesita las dos
lecturas (libre y con referencia), que la acción ya devuelve.

### 3. Servidor (`src/actions/pronunciation.ts`)

- **Lista de palabras permitidas:** hoy solo las 10 del piloto. Hace falta una lista compartida de las
  palabras del juego.
- **Límite de 20 por minuto en memoria:** subirlo a unos 40. En Vercel cada instancia cuenta por su
  lado: vale para un piloto, no como protección real.
- **Costo:** cada intento son dos llamadas facturadas (unos 3 s de audio), unos 30 s por partida:
  **unas 600 partidas al mes** con el plan gratis. Al agotarse, Azure responde 429 y el juego dice
  «servicio no disponible» sin rajar la tablilla.
- **Cualquier error de red o del servidor = «No te escuché».** Nunca se rompe una tablilla por culpa
  nuestra.
- **Arranque en frío:** la primera llamada tarda más; una llamada de calentamiento en la pantalla de
  inicio lo evita.

### 4. Contenido (hueco sin resolver)

- El piloto tiene las palabras escritas a mano (`SPEAK_ITEMS`) y saca las lecturas de
  `data/characters.json`, que es de **caracteres sueltos**.
- Para 图书馆 o 不好意思 hacen falta palabra, pinyin, **acepción corta** para la puerta y tema por
  entrada. Definir la fuente según `contenido/POLITICA-DE-CONTENIDO.md` antes de programar.
- Cada palabra pasa antes por la voz de Xiaoxiao para comprobar que Azure la reconoce de forma estable.

### 5. Audio de las palabras

- Ya existen `src/lib/audio-hash.ts` y `src/lib/speech.ts` (rutas de Xiaoxiao en Supabase). Precargar el
  audio del mazo al empezar, para que el comodín y el toque en la puerta suenen al instante.
- **Riesgo en iOS:** con el micrófono abierto, el audio puede salir por el auricular o más bajo. Solo se
  sabe en un iPhone real.
- **Efectos:** un solo contexto de WebAudio (como `tone-sound.ts` y `radio-sound.ts`), activado con el
  primer toque.

### 6. Escena e interfaz

- CSS y SVG, sin canvas, igual que la maqueta. Movimiento reducido con una sola regla.
- Xiaomo con el componente existente y poses fijas: confirmar que todas las de la maqueta (atento,
  pensando, sorprendido, confundido, celebrando, animando) están aprobadas en el componente, no solo
  como imágenes sueltas.

### 7. Datos y privacidad

- **Fase 1 sin base de datos:** el progreso vive en memoria; sin migración.
- **Calibración** (5 s, umbral): en el piloto basta registrar en el servidor qué oyó Azure frente a lo
  esperado. Una tabla es fase 2, con migración.
- **No se guarda audio.** Azure, por REST, tampoco lo guarda salvo que se active.

### 8. Lo que solo se resuelve probando

Safari en iOS, Firefox, un celular de gama baja y ruido real (bus, cafetería). Para probar sin voz se
reutiliza el micrófono simulado de «Dilo en chino» (reproducir el audio de Xiaoxiao como si fuera el
micrófono).

Se reutiliza del piloto: `trimSilence`, `matchHeard`, `padWav` y la acción `assessPronunciation` con sus
reintentos por silencio.

## Fase 2: progreso que se guarda

Exige guardar partidas: rama aparte, respaldo y migración probada primero en `hanzi-dev`.

- Entradas de la ciudad abiertas (una por tema).
- Mejor precisión por palabra.
- Insignia dorada: ronda perfecta (8 de 8 sin grietas) en avanzado.

## Mejoras pendientes tras probar con voz real (2026-12-12)

El piloto funciona, pero necesita mejoras. Lo medido está en `BITACORA.md` (entradas del 2026-12-12).

- **Sílabas sueltas → banco curado (programado el 2026-12-27, GO de Ever).** Con una sílaba sola, Azure se va a la palabra más frecuente o al inglés: 四→«是», 茶→«啥», 卖→«My» (segunda partida de Ever: 15 de 24 intentos salieron en letras latinas). Decisión de Ever (2026-12-13): banco de palabras curadas, no más parches en la regla. Ya no hay sílabas sueltas en el juego: 买 卖 四 十 书 茶 se cambiaron por palabras de dos o más sílabas con sentido propio que conservan lo que se practicaba (4/10, el contraste de tono 买/卖, 茶, 书). Banco: 四月 «abril», 十月 «octubre», 四十 «cuarenta», 十块 «diez yuanes», 买东西 «comprar cosas», 卖东西 «vender cosas», 喝茶 «tomar té», 红茶 «té negro», 看书 «leer», más 谢谢, 老师, 朋友, 图书馆 y 不好意思 (14). 四个 no entró: «cuatro (de algo)» queda colgado.
  - **Medición (2026-12-27, voz de Xiaoxiao, `scripts/medir-ultima-puerta-azure.mjs`).** Mismo camino que el servidor: recorte como el cliente, reconocimiento libre con sus reintentos por silencio y evaluación con referencia. Cada palabra, también al 70 % de velocidad (otra grabación, solo el libre). Ninguna necesitó reintento por silencio.

    | Palabra | Oyó el libre (normal / lento) | ¿Encaja? | Referencia (sílabas) |
    |---|---|---|---|
    | 四月 | 四月 / 四月 | sí | 100 (100, 100) |
    | 第四 | 第四 / 第四 | sí | 100 (100, 100) |
    | 四十 | 四十 / 四十 | sí | 100 (100, 99) |
    | 十四 | **14 / 14** | **no** (cifras) | 98 (99, 100) |
    | 十月 | 十月 / 十月 | sí | 100 (100, 100) |
    | 十块 | 十块 / 十块 | sí | 98 (100, 97) |
    | 买东西 | 买东西 / 买东西 | sí | 97 (97, 97, 97) |
    | 卖东西 | 卖东西 / 卖东西 | sí | 98 (100, 97, 97) |
    | 喝茶 | 喝茶 / 喝茶 | sí | 99 (100, 97) |
    | 红茶 | 红茶 / 红茶 | sí | 99 (100, 97) |
    | 看书 | 看书 / 看书 | sí | 100 (100, 100) |

    - Fuera **十四**: el libre lo escribe en cifras («14»; el léxico sí trae «十 四»), y el juego compara caracteres. 四十, 四月 y 十月 no salieron en cifras con esta voz, pero con otra voz podría pasar: vigilar en el log.
    - **第四** se oyó bien, pero no entró: «cuarto» se confunde con la habitación.
    - **Contraste de tono:** 卖东西 dicho contra 买东西 → el libre oyó 卖东西 (en avanzado se raja, como una palabra cualquiera). La referencia le dio 88 a la sílaba fallada: sigue sin castigar el tono, como el 2026-12-12.
  - **Contenido:** 红茶 está en el catálogo HSK y 喝茶 en el piloto de gramática; las otras siete nuevas van marcadas como borrador (`draft`, «borrador» en el resumen y aviso en la pantalla de inicio), según la política de contenido.
  - **Audio:** las palabras y frases nuevas no tenían mp3 de Xiaoxiao. **Generadas en producción el 2026-12-27** (14, sin fallos) con `node scripts/generar-audios-azure.mjs --aplicar --texto "四月|十月|四十|十块|买东西|卖东西|喝茶|看书|我喝茶|我看书|我去图书馆|他卖东西|谢谢老师|我的朋友"` (14 textos, ~82 caracteres; escribe en Storage y en `audios_voz` de producción). Mientras tanto suena la voz del navegador, y «la voz de Xiaoxiao como micrófono» del panel no sirve con ellas.
- **Repetir sin fin** («No te escuché» hasta que se acaba el tiempo): a Ever no le gusta, pero para el piloto se queda así. Revisarlo antes de sacarlo del laboratorio.
- **Frases cortas solo en avanzado (programado el 2026-12-27, GO de Ever).** Avanzado deja de ser solo «severidad del tono» y pasa a ser también «más hanzi»: es más difícil de verdad, con contexto Azure se confunde menos y se practica lo que se dice en la calle.
  - **Mazo mixto:** en avanzado, 4 de las 8 tablillas son frases de 3 a 5 hanzi. Cada frase repasa una palabra del banco y sale **después** de ella en la misma partida (`dealMixedDeck`: primero las palabras, luego las frases). La revancha de avanzado sale del mismo mazo.
  - **Frases** (borrador, ninguna está en el contenido revisado): 我喝茶 «tomo té», 我看书 «leo», 我去图书馆 «voy a la biblioteca», 他卖东西 «él vende cosas», 谢谢老师 «gracias, profesor», 我的朋友 «mi amigo, mi amiga». Sin cambios de tono al hablar que confundan la comparación por pinyin: 我买茶 (el ejemplo de arriba) y 我买东西 se dicen «wó mǎi»; además, 我买东西 lo cortó el libre en «我买».
  - **Un tono de margen por frase:** palabra suelta, como antes (si falla el tono, se raja). Frase con **un** tono mal y las demás sílabas bien → encaja como «casi», con la sílaba marcada; no cuenta para la ronda perfecta. **Dos** tonos o más → se raja. **Otra sílaba** → se raja. Lo decide el reconocimiento libre, sílaba por sílaba (`phraseMisses`).
  - **Sílaba fallada visible:** al rajarse o al encajar raspando, la puerta subraya la sílaba en el pinyin grabado (forma, no color) y el texto la nombra («Falló «qù»», «Un tono de margen: ojo con «hē»»). Si lo oído no tiene tantos caracteres como sílabas, se marcan las que la referencia dejó bajo 75.
  - **Más margen de silencio:** en frases el micrófono corta tras 1,6 s de silencio (1 s en palabras) y a los 5,5 s como máximo (4,5 s). Por calibrar con voz real.
  - **Medición de frases (2026-12-27, voz de Xiaoxiao):**

    | Frase dicha | Esperada | Oyó el libre | Resultado en avanzado | Referencia (sílabas) |
    |---|---|---|---|---|
    | 我喝茶 | 我喝茶 | 我喝茶 | encaja | 98 (100, 100, 91) |
    | 我看书 | 我看书 | 我看书 | encaja | 96 (100, 93, 100) |
    | 我去图书馆 | 我去图书馆 | 我去图书馆 | encaja | 100 (100 × 5) |
    | 他卖东西 | 他卖东西 | 他卖东西 | encaja | 97 (92, 100, 97, 97) |
    | 谢谢老师 | 谢谢老师 | 谢谢老师 | encaja | 94 |
    | 我的朋友 | 我的朋友 | 我的朋友 | encaja | 92 (…, 友 75) |
    | 我买东西 | 我买东西 | **我买** | lectura dudosa | 98 — fuera del banco |
    | 他买东西 | 他卖东西 | 他买东西 | casi, marca «mài» | 90 (97, **86**, 97, 97) |
    | 我砍树 | 我看书 | 我砍树 | se raja (dos tonos) | 78 (100, 58, 79) |
    | 我起土书馆 | 我去图书馆 | 我旗图书馆 | se raja, marca «qù» | 68 (100, **9**, 86, 100, 100) |
    | 我去土书馆 | 我去图书馆 | **我去图书馆** | encaja | 99 (100, 100, **92**, 100, 100) |

    - **Lo que se comprobó:** el libre sí dice qué sílaba falló cuando escribe otro carácter (买 por 卖, 旗 por 去), y la referencia lo confirma cuando es otra sílaba (9 en «qù»). Con solo el tono, la referencia apenas baja (86, 92): no sirve para marcar tonos.
    - **Hueco:** un tono mal **dentro de una palabra conocida** no se ve. 图 dicho «tǔ» en 图书馆 → el libre escribe 图书馆 igual (el modelo de lenguaje corrige hacia la palabra). El margen de un tono es, en la práctica, más generoso de lo que parece. Lo mismo pasa ya con 图书馆 o 不好意思 como palabras.
- **Costo.** Cada intento factura ahora 1,5–3,5 s (antes ~1,1–1,6) por el margen más generoso al recortar. Ajustar antes de sacarlo del laboratorio.
- **Vigilar en el log.** Que la regla de los dos aprobados no deje pasar sílabas equivocadas parecidas. Las palabras con nota baja aun bien dichas (水 59, 书 76 con Xiaoxiao) no se benefician de ella.

## Abierto

- ⚠ Nombre del comodín.
- ⚠ Temas de cada entrada.
- ⚠ Los 5 s y el umbral, con voz real de alumnos, no solo la de Ever.
- ⚠ Safari/iOS y Firefox sin probar (el piloto tampoco).

# Brief: La última puerta

> Juego de **hablar** dentro de la sección Juegos. Dirección para quien lo construya (Ever, Claude,
> Codex, Cline). Marco común: [BRIEF-JUEGOS-RENSHI.md](BRIEF-JUEGOS-RENSHI.md). Nace del piloto
> «Dilo en chino» (`/lab/hablar`), que ya reconoce la voz con Azure.
> Estado (2026-12-12): **propuesta y maqueta, sin GO para programar.** Revisado el mismo día: un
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

## Camino técnico (cuando haya GO)

- Rama propia y piloto en `/lab/la-ultima-puerta` con la franja de laboratorio, registrado en
  `src/lib/labs.ts`.
- Reutiliza del piloto: `useRecorder` (detección de voz, parada por silencio), `trimSilence`,
  `matchHeard` y la acción `assessPronunciation` con sus reintentos por silencio. Lo nuevo es la
  máquina de estados de la partida y la escena.
- Sube el límite de la acción: hoy son 20 intentos por minuto y una tablilla cada 8 s ya llega a unos 8.
  Revisar con revanchas seguidas.
- Costo: unos 1,5 s de audio por intento con el plan gratis de Azure (unas 5 h al mes).

## Fase 2: progreso que se guarda

Exige guardar partidas: rama aparte, respaldo y migración probada primero en `hanzi-dev`.

- Entradas de la ciudad abiertas (una por tema).
- Mejor precisión por palabra.
- Insignia dorada: ronda perfecta (8 de 8 sin grietas) en avanzado.

## Abierto

- ⚠ Nombre del comodín.
- ⚠ Temas de cada entrada.
- ⚠ Los 5 s y el umbral, con voz real de alumnos, no solo la de Ever.
- ⚠ Safari/iOS y Firefox sin probar (el piloto tampoco).

# Brief: Bienvenida y «Un poco de contexto»

> Dirección para quien lo construya (Ever, Claude, Codex, Cline).
> Estado (2026-12-26): **prototipo validado por Ever, sin programar.** Hace falta un GO aparte para construirlo.
> Prototipo de vistas (privado, claude.ai): https://claude.ai/artifact/L8X3fX3mTgdJBrg3mf22A8.
> Son 9 pantallas de 390 px; en la tarjeta 6 el resultado de la voz es simulado.

## En una frase

La primera vez que el alumno entra, Renshi lo recibe en tres pantallas y le ofrece «un poco de contexto»: seis
tarjetas cortas sobre el chino (quién lo habla, el putonghua, la escritura, lo que no tiene, el pinyin y los tonos)
antes de las clases.

## Por qué

- Hoy quien entra solo ve el saludo de Xiaomo y llega a la portada. Nadie le dice por dónde empezar ni lo sitúa.
- Ever lo vio en otra app y le gustó que la bienvenida fuera también una introducción a la cultura. Esa parte la
  quiere sobre todo; la fonética completa (todas las iniciales y finales) **no**. Eso se queda en los pasos 1 y 2 de
  Aprende.
- La tarjeta de los tonos con «repite y te digo si salió» convierte la parte más difícil del chino en algo que se
  hace, no que se lee.

## Qué entra y qué no

| Entra | No entra |
|---|---|
| 3 pantallas de bienvenida a la app | Un curso de pronunciación |
| 6 tarjetas de contexto, casi todas culturales | Tablas de iniciales y finales (siguen en el Paso 1) |
| El concepto de sílaba = inicial + final + tono, con un ejemplo (猫 māo) | Bloquear Aprende o Practicar hasta terminar |
| Los 4 tonos, con audio y un consejo por tono | El tono neutro y el sandhi (siguen en el Paso 2) |
| Repetir un tono y ver si salió (fase 2, con Azure) | Evaluar frases o palabras largas |

## Reglas de comportamiento

1. **Una sola vez.** La bienvenida sale en el primer ingreso de un alumno. Se puede saltar en cualquier pantalla.
2. **Se puede volver a ver** desde Perfil.
3. **El contexto guía, no bloquea.** Va primero y destacado en Aprende («Empieza aquí»). Quien ya sabe, como
   un alumno de la docente, puede ir directo a cualquier sitio.
4. **No es personal.** Sin el nombre de Ever. Se dice que es un proyecto personal en construcción, sin eslogan
   de producto (ver la memoria «Renshi como proyecto personal»).
5. **Español latino neutro**, igual que el resto del contenido.

## Pantallas y textos (los del prototipo, aprobados)

### Bienvenida (3)

1. **Te damos la bienvenida a Renshi.** Sello 认识, «Rènshi · conocer, reconocer». «Un proyecto personal, hecho
   mientras se aprende chino: para entender los caracteres, no solo memorizarlos.» «Sigue en construcción. Si algo
   no te sirve, avísanos: así mejora.» Botón: Siguiente. Arriba: Saltar.
2. **Dónde está cada cosa.** Las cinco secciones del menú real, cada una con una línea. Aprende va marcada como
   «empiezas aquí». Abajo, el menú real con Aprende resaltado.
3. **Antes de empezar.** 慢慢来 màn man lái, «poco a poco». Habrá días frustrantes y es normal. Rinde más un rato
   cada día. Botones: **«Primero, un poco de contexto»** y **«Saltar e ir al inicio»**.

### Un poco de contexto (6 tarjetas, unos 5 minutos)

Cabecera de cada una: «Un poco de contexto · N de 6», con barra de avance y una X para salir. Botones: Atrás y
Siguiente.

1. **Quién lo habla.**
   - Casi 1.000 millones de nativos de mandarín: la lengua con más hablantes nativos del mundo.
   - 1 de cada 6 personas del mundo nació hablando alguna lengua china.
   - Unos 200 millones lo hablan como segunda lengua.
   - Una línea sobre lo que abre aprender un idioma.
2. **Muchas lenguas, una común.**
   - Cerca de 300 lenguas en China; el cantonés y el shanghainés a menudo no se entienden entre sí.
   - 普通话 pǔtōnghuà, la «lengua común» desde 1956: pronunciación de Pekín sobre la base de las hablas del norte.
     Hoy la habla más del 80 % de la población. En español le decimos chino mandarín.
   - Tres nombres: 普通话 en China, 国语 en Taiwán, 华语 en Singapur y Malasia.
3. **Una escritura de 3000 años.**
   - El caballo como dibujo en hueso oracular (c. 1250 a. C.), luego 馬 tradicional y 马 simplificado.
   - El diccionario más grande reúne 85.000 caracteres; con 2.500 se cubre casi el 98 % de un periódico.
   - Renshi va por niveles HSK y enseña las piezas que se repiten.
4. **Lo que no tiene.**
   - 我吃 / 你吃 / 昨天我吃了 frente a «como / comes / comí»: sin conjugaciones ni tiempos verbales.
   - «Sin género, y el plural casi no se marca»: 他 她 它 suenan igual, tā.
   - Cierra con «Lo que sí cuesta»: los tonos y los caracteres.
5. **El pinyin: el chino con letras.**
   - Oficial desde 1958, obra de una comisión que encabezó Zhou Youguang.
   - Mao Tse-tung → Mao Zedong y Tao Te Ching → Dao De Jing (Wade-Giles); Peking → Beijing (grafía antigua,
     **no** Wade-Giles).
   - 猫 māo partido en inicial m, final ao y tono 1, con audio.
6. **Los tonos.**
   - 妈 mā «mamá», 麻 má «cáñamo», 马 mǎ «caballo», 骂 mà «regañar», cada uno con el contorno dibujado en su
     color, audio y un consejo físico:
     - tono 1: nota sostenida;
     - tono 2: «¿qué?» de sorpresa;
     - tono 3: baja y vuelve a subir;
     - tono 4: «¡no!» firme.
   - «Ahora tú»: grabar, y ver el tono (✓ o «sonó tono N»), las notas de inicial y final, y una frase de qué corregir.
   - Botón final: **«Terminar la introducción»**.

Colores de los tonos, los de `globals.css` (`--tone-1` a `--tone-4`): sello, jade, índigo y ciruela.

## Datos y fuentes (verificados 2026-12-26)

| Dato | Valor | Fuente |
|---|---|---|
| Nativos de mandarín | 988 millones (Ethnologue 2026) | Wikipedia, lista de lenguas por hablantes nativos |
| Segunda lengua | 194 millones | Wikipedia, lista por total de hablantes |
| Nativos de todas las lenguas chinas | ~1.390 millones (~17 % del mundo) | Wikipedia, «Chinese language» |
| Lenguas en China | 281 autóctonas + ~25 asentadas | Ethnologue, ficha de China (no se pudo abrir; dato del resumen) |
| Putonghua | Directiva del Consejo de Estado, 6 feb 1956; más del 80 % lo habla (2020) | Wikipedia, «Standard Chinese» |
| Huesos oraculares | c. 1250–1050 a. C. | Wikipedia, «Chinese characters» |
| Diccionarios | Kangxi 47.043 (1716); Zhonghua Zihai 85.568 (1994) | Wikipedia |
| Cobertura | 2.500 caracteres = 97,97 % de prensa; 3.500 = 99,48 % | Lista de caracteres de uso frecuente (1988) |
| Pinyin | Aprobado el 11 feb 1958; ISO 7098 en 1982 | Wikipedia, «Pinyin» |

Antes de publicar, que la docente revise las tarjetas 2, 4 y 6.

## Camino técnico (propuesta, para discutir con el GO)

1. **Contenido como datos.** Los textos de las tarjetas van en `messages/{es,en,zh}.json` o en un `.md` en
   `contenido/`, como los capítulos de Aprende (`src/lib/aprende.ts`). No van escritos en el componente.
2. **El contexto es un capítulo nuevo** del grupo `start`, antes del Paso 0, con su propia vista de tarjetas. Paso 0
   («Qué significa saber chino») se queda o se funde con este: **decidir**.
3. **Bienvenida vista.** Una marca por alumno. Mejor en la base, en el perfil, que en `localStorage`: así no se repite
   en otro teléfono. Requiere migración.
4. **Audio.**
   - Fase 1: los archivos de Azure (voz Xiaoxiao) para 猫, 妈, 麻, 马 y 骂, como el resto del contenido. Nada de la
     voz del teléfono.
   - Más adelante, la segunda voz (hombre) si se activa.
5. **Fase 2: «Ahora tú» con voz real.** Reusar `src/actions/pronunciation.ts` y `src/lib/speaking-check.ts`, que ya
   piden a Azure la evaluación con detalle por sonido y detectan el tono equivocado (`toneOnly`). Falta:
   - partir las notas en inicial y final;
   - verificar si Azure da el tono por sílaba en chino o hay que deducirlo del reconocimiento;
   - medir si el plan F0 aguanta a los alumnos de la alfa;
   - redactar los consejos por tipo de error.
   Hasta entonces, la tarjeta 6 sale sin «Ahora tú», o con el micrófono marcado como piloto.
6. **Accesibilidad.** Botones reales; el contorno del tono también en texto, porque el color nunca informa solo.
   Probar a 390 px en claro y oscuro, como Practicar.

## Recursos pendientes

- **Imagen real del caballo en hueso oracular** (dominio público o con licencia). El boceto del prototipo es
  provisional.
- Revisión de la docente: textos y datos.

## Abierto

- ¿El contexto reemplaza al Paso 0 o va antes de él?
- ¿«Ahora tú» entra en la primera versión, como piloto, o espera a la fase 2?
- ¿Qué hace la bienvenida con un alumno que ya existe? Propuesta: no mostrarla, salvo desde Perfil.
- ¿Xiaomo aparece en alguna pantalla? En el prototipo no.

# Dimensiones del aprendizaje de un idioma (y del chino)

> Investigación del 2026-12-13, sin fuentes contrastadas una por una (resumen de
> marcos conocidos: MCER y estándar HSK 3.0 de 2021). **Adoptada** el mismo día como ruta de todo Renshi (GO de Ever):
> ver la sección «Mapa de dimensiones» de [HOJA-DE-RUTA.md](../HOJA-DE-RUTA.md).

## 1. En general: dos ejes, no cuatro cajas

Las «cuatro habilidades» salen de cruzar dos ejes:

| | Recibir (comprender) | Producir |
|---|---|---|
| **Oral** | Escuchar | Hablar |
| **Escrito** | Leer | Escribir |

Recibir y producir son memorias distintas: reconocer una palabra es mucho más
fácil que recuperarla. Por eso se entiende una serie y no se puede pedir un café.

El MCER añade dos actividades:

- **Interacción:** conversar no es hablar + escuchar por separado; es hacer las
  dos cosas en tiempo real, con turnos y reparaciones («¿perdón?»).
- **Mediación:** pasar significado de un idioma a otro o resumir lo que dijo un
  tercero.

Debajo de las habilidades hay componentes que se entrenan aparte: fonología,
vocabulario (amplitud y profundidad: colocaciones, registro), gramática,
pragmática (qué suena cortés o raro) y fluidez frente a precisión.

## 2. En chino: lo que se parte

1. **Tonos: percibir ≠ producir.** Oír bien un 3.er tono no garantiza decirlo
   bien. Además, el sandhi (一, 不, 3.º + 3.º) cambia el tono según el contexto.
2. **Escritura en tres:** reconocer el hanzi, escribirlo a mano de memoria
   (caro; los nativos lo olvidan: 提笔忘字) y teclearlo con pinyin (en la
   práctica, reconocer en una lista). Hoy casi todo el mundo escribe así.
3. **Pinyin frente a hanzi:** dos sistemas de lectura. Leer pinyin con fluidez
   no es leer chino; el pinyin es andamio.
4. **Segmentar al leer:** sin espacios, leer incluye cortar la frase en
   palabras (我/喜欢/吃/苹果).
5. **Componentes del hanzi:** radicales y partes como «morfología visual»;
   ayudan a recordar y a adivinar significado o sonido.
6. **Escuchar con homófonos y acentos:** shì = 是, 事, 市, 试…; erhua del norte,
   zh/z del sur, velocidad nativa.
7. **Lo propio del chino:** clasificadores (个, 本, 张), partículas de aspecto y
   modales (了, 过, 吧, 呢), chengyu.

**Marco oficial:** el HSK 3.0 (2021) define cuatro elementos (sílabas,
caracteres, vocabulario, gramática) y cinco habilidades: 听说读写译 (escuchar,
hablar, leer, escribir, traducir). Traducir equivale a la mediación del MCER.

## 3. Renshi frente a las dimensiones (estado al 2026-12-13, revisión rápida)

| Dimensión | Qué hay | Observación |
|---|---|---|
| Leer / reconocer hanzi | Practicar, tarjetas, quiz | Se mide (`SkillKey = "recognize"`) |
| Escribir a mano | Escritura con dedo | Se mide (`"write"`) |
| Componentes del hanzi | Aprende (caps. 1–7), Ensambla, radicales | Contenido; sin métrica propia |
| Pinyin y tonos (teoría) | Aprende, pasos 1–2 | Contenido |
| Percibir tonos | Cazador de tonos (lab) | Sin métrica en el progreso |
| Escuchar | La radio | Sin métrica en el progreso |
| Producir tonos / hablar | Dilo en chino, La última puerta (lab) | No guarda nada aún |
| Segmentar frases | — | Hueco |
| Teclear con pinyin | — | Hueco |
| Interacción | Votación en clase (docente) | Hueco del lado alumno |
| Mediación / traducir | Significado en español en tarjetas | Parcial |
| Clasificadores, partículas | Piloto de gramática | Parcial |

Hallazgo principal: **el progreso del alumno solo conoce dos habilidades
(reconocer y escribir)**. Escuchar y hablar existen como juegos, pero no dejan
rastro.

## 4. Cómo se usa

- Hacer de la tabla de recibir/producir × oral/escrito (más los ejes propios del
  chino) el mapa de la hoja de ruta: cada juego o ejercicio declara qué celda
  entrena.
- Ampliar `SkillKey` con `listen` y `speak` cuando los juegos guarden eventos.
- Explicado en la web: capítulo «Paso 0 · Qué significa saber chino» en
  /aprende. Falta el mapa en el progreso del alumno.

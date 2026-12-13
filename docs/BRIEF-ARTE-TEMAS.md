# Brief de arte: ilustraciones de los temas de Renshi

Para quien dibuje las imágenes de los temas. Estado: **borrador a validar con 3 piezas
piloto** en los componentes reales, en claro y oscuro y en varios tamaños de pantalla.
No se produce la biblioteca completa hasta validar la dirección artística y su
comportamiento responsive.

## Qué es y dónde se ve

Cada tema de vocabulario («Comidas», «Transporte», «Familia»…) tendrá **una sola
ilustración reutilizable**, que se verá en:

- **Aprende → «Sigue aprendiendo» y «Colecciones»**: tarjetas a **todo el ancho** en
  el móvil (texto a la izquierda, ilustración a la derecha).
- **Catálogo completo** (`/aprende/colecciones`): página aparte con búsqueda y una
  sección por familia.
- **Otras vistas** y escritorio: la misma pieza, en otro tamaño.

La interfaz pone el fondo, el degradado y el contraste según el tema claro u oscuro. La
ilustración solo aporta el motivo.

## Dirección artística

- **Pintura oriental contemporánea**, atmósfera cinematográfica, **tinta y acuarela**.
- **Pinceladas orgánicas y texturas visibles** (papel, lavados, grano de pincel).
- Tonos cálidos y sin saturar. Un acento de color como máximo; rojo sello `#A7352B` o
  dorado `#D6AC69` si lo necesita.
- Sin recargar: debe leerse bien a unos 100 px de alto.

## Sistema por capas

1. **Motivo ilustrado** (lo que dibujas): sin fondo, sin marco.
2. **Fondo, degradado y contraste**: los pone la interfaz, en claro y oscuro.
3. **Validación** en claro y oscuro antes de aceptar cada pieza.
4. **Variantes dobles** (una para claro y otra para oscuro) solo si una pieza de verdad
   no funciona sobre los dos fondos.

## Especificación técnica

| Punto | Pedido |
|---|---|
| Formato principal | **WebP con transparencia.** SVG queda reservado para iconografía, no para estas ilustraciones |
| Lienzo | **Cuadrado (1:1)** con fondo **transparente**. Una sola pieza sirve a todas las tarjetas |
| Márgenes | **Márgenes de seguridad de al menos el 8 %** por los cuatro lados: la interfaz recorta y escala |
| Anclaje | La interfaz **ancla la pieza a la derecha** y puede **desvanecer el borde izquierdo** (hasta ~20 % del lienzo) hacia el texto. No dejes nada esencial ahí |
| Texto | **Nada incrustado**: ni letras, ni hanzi, ni elementos de la interfaz (barras, botones, marcos) |
| Original | **Conserva el original en alta resolución** (≥ 2400 × 2400 px, con transparencia, en PNG, TIFF o PSD). No va al repositorio; nos entregas el WebP |
| WebP de entrega | 960 × 960 px. Nosotros generamos de él las versiones que sirve la app |
| Peso | Objetivo de optimización de **20 a 40 KB** en la versión que sirve la app (480 × 480). **Es un objetivo, no un límite que obligue a empobrecer la pieza**: si la calidad lo pide, avísanos y se ajusta |
| Color | Tonos medios que se sostengan sobre papel claro (`#F5F1E8`) y sobre fondo oscuro (`#101416`). Evita el negro y el blanco puros en zonas grandes |
| Accesibilidad | Es decoración: el título de la tarjeta ya dice el tema. Nada de información que solo exista en la imagen |

Prueba rápida antes de entregar cada pieza: ponla sobre `#F5F1E8` y sobre `#101416`. Si
se pierde en alguno, ajusta el tono medio o avísanos para valorar una variante.

## Tanda piloto: 3 piezas

Antes de cerrar la especificación definitiva se validan **tres piezas**, una por familia,
que ponen a prueba cosas distintas:

| Pieza | Familia | Qué pone a prueba |
|---|---|---|
| **Comidas** (`comidas`) | Vida cotidiana | Un objeto sencillo (cuenco con vapor): legibilidad pequeña y textura del vapor |
| **Viajes** (`viajes`) | Viajes y entorno | Paisaje cinematográfico con profundidad: comportamiento del degradado y del desvanecido |
| **Familia** (`familia`) | Personas y relaciones | Figuras delicadas: contraste en oscuro y detalle fino a tamaño pequeño |

Se prueban en `Sigue aprendiendo`, en las tarjetas de Colecciones y en el catálogo, en
claro y oscuro, a 360, 390 y escritorio. Con el resultado se fijan las medidas y el peso
definitivos y se pide el resto.

## Las 6 familias y sus temas

Las familias son las de `src/lib/collection-families.ts` (las del catálogo). El nombre de
archivo es el título sin tildes, en minúsculas y con guiones: `lugar-y-direccion.webp`.

Los **12 temas abstractos** (gramática y funciones) no tienen un objeto que dibujar y, como
el arte **no puede llevar hanzi**, se quedan por ahora **sin ilustración propia**: mantienen
el hanzi de siempre como respaldo. Son una decisión abierta (ver al final).

### Vida cotidiana · 生 — 8 temas

| Tema | Archivo | Motivo sugerido |
|---|---|---|
| Comidas | `comidas` | cuenco con vapor (**piloto**) |
| Frutas | `frutas` | durazno o mandarina |
| Comer fuera | `comer-fuera` | mesa con cuenco y palillos |
| Compras | `compras` | puesto de mercado |
| Ropa | `ropa` | prenda tradicional |
| Hogar | `hogar` | casa tradicional o puerta |
| Vida diaria | `vida-diaria` | taza de té junto a una ventana |
| Salud y cuerpo | `salud-y-cuerpo` | manos o silueta con pulso |

### Personas y relaciones · 人 — 5 temas con motivo

| Tema | Archivo | Motivo sugerido |
|---|---|---|
| Familia | `familia` | siluetas de varias edades (**piloto**) |
| Emociones | `emociones` | rostros sencillos o máscaras |
| Sociedad y cultura | `sociedad-y-cultura` | siluetas entre niebla |
| Profesiones | `profesiones` | herramientas de varios oficios |
| Trabajo | `trabajo` | escritorio o maletín |

### Viajes y entorno · 行 — 4 temas

| Tema | Archivo | Motivo sugerido |
|---|---|---|
| Viajes | `viajes` | paisaje con camino o avión (**piloto**) |
| Transporte | `transporte` | autobús o metro entre niebla |
| Países y ciudades | `paises-y-ciudades` | mapa o línea de edificios |
| Lugar y dirección | `lugar-y-direccion` | brújula o cruce de caminos |

### Cultura y mundo · 世 — 8 temas

| Tema | Archivo | Motivo sugerido |
|---|---|---|
| Cultura china | `cultura-china` | linterna o pagoda |
| Animales | `animales` | panda o grulla |
| Clima y estaciones | `clima-y-estaciones` | nube, sol y lluvia |
| Deportes | `deportes` | pelota o raqueta |
| Entretenimiento | `entretenimiento` | claqueta o instrumento |
| Tecnología | `tecnologia` | teléfono o portátil |
| Medio ambiente | `medio-ambiente` | hoja, montaña y río |
| Pictogramas | `pictogramas` | 日 月 山 en su forma antigua (única excepción: aquí el carácter **es** el motivo; por la regla de «sin hanzi», pendiente de decidir) |

### Conceptos fundamentales · 数 — 3 temas con motivo

| Tema | Archivo | Motivo sugerido |
|---|---|---|
| Números | `numeros` | ábaco con textura cálida |
| Colores | `colores` | pinceladas de varios colores (la excepción a la regla del acento único) |
| Tiempo | `tiempo` | reloj de sol o clepsidra |

### Lenguaje esencial · 语 — sin ilustración propia por ahora

Adjetivos, Adverbios, Clasificadores, Palabras interrogativas, Partículas y conectores,
Pronombres, Verbos, Verbos modales, Opiniones y acuerdo y Básico 3 (10 temas). Más
**Grado** y **Gustos y preferencias** (de otras familias): 12 temas abstractos en total.

Los niveles HSK, «Alta frecuencia 1000» y «Radicales más usados» no aparecen entre los
temas y no necesitan arte por ahora.

## Cómo entregar

- Una carpeta con un archivo por tema, con el nombre de las tablas.
- Para cada pieza: el **WebP de 960 × 960** y, aparte, el original que conservas tú.
- Empieza por las **3 piezas piloto**. No hagas el resto hasta que validemos la dirección.

## Decisiones abiertas (del equipo, no de quien dibuja)

- **Los 12 temas abstractos.** Quedan con el hanzi de respaldo. Alternativa: una
  ilustración metafórica sin texto (por ejemplo, para «Verbos», una figura en movimiento).
  Se decide después del piloto.
- **«Pictogramas».** Su motivo natural es un carácter antiguo. Con la regla de «sin hanzi
  incrustado», o se acepta como excepción o se dibuja el objeto que representa.
- **Ilustración por familia** (6 piezas de 660 × 440, para la cabecera de cada familia en el
  catálogo): están previstas en `design/aprende/RECURSOS-PENDIENTES.md`, pero **no forman
  parte de este piloto**.
- **Cómo se enlaza cada imagen con su tema**: por un mapa en código, de título a archivo, con
  una prueba que falla si un archivo no existe (`src/lib/theme-art.ts`). Si falta la
  imagen, la tarjeta muestra el respaldo de hoy. Si algún día los docentes crean temas con
  su propio arte, esto pasa a una columna de la base.

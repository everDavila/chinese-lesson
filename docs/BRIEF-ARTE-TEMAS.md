# Brief de arte: ilustraciones de los temas de Renshi

Para quien dibuje las imágenes de los temas. Estado: borrador para validar con la
maqueta de `/lab/arte-temas` antes de producir las 40 piezas.

## Qué es y dónde se ve

Cada tema de vocabulario («Comidas», «Transporte», «Verbos»…) tendrá una ilustración
en una **tarjeta ancha** (una por fila en el móvil). Se verá en dos sitios:

- **Inicio:** 3 o 4 temas (el que sigues aprendiendo y los más recientes).
- **Colecciones:** los 40, en secciones, con buscador.

En la tarjeta el **texto va a la izquierda** (título, barra de avance, «2 de 12
estudiadas») y **la ilustración a la derecha**. La app pone el fondo, el degradado y
el contraste; la ilustración solo aporta el motivo.

## Sistema por capas

1. **Motivo ilustrado** (lo que dibujas): sin fondo, sin marco, sin texto.
2. **Fondo y contraste**: los controla la interfaz con los colores de Renshi, en claro
   y en oscuro.
3. **Validación** en claro y oscuro antes de aceptar cada pieza.
4. **Variantes dobles** (una para claro y otra para oscuro) solo si una pieza de verdad
   no funciona sobre los dos fondos.

## Especificación técnica

| Punto | Pedido |
|---|---|
| Lienzo | **600 × 420 px** (10:7), fondo **transparente** |
| Composición | El motivo **pegado a la derecha**. La **mitad izquierda del lienzo puede quedar vacía o con una pincelada tenue**: la app la desvanece para dejar limpio el texto |
| Zona segura | Nada importante a menos de 24 px del borde derecho, superior e inferior |
| Texto en la imagen | **Ninguno** (ni hanzi suelto como rótulo, salvo en las piezas de caligrafía, donde el carácter es el motivo) |
| Formato | **WebP con transparencia** (a todo color) o **SVG** (si es de un solo color, que use `currentColor` y así se recolorea solo en claro y oscuro) |
| Peso | WebP **≤ 40 KB** por pieza; SVG **≤ 15 KB** |
| Color | **Tonos medios.** Evita el negro puro y el blanco puro: la pieza debe verse tanto sobre papel claro (`#F5F1E8`) como sobre fondo oscuro (`#101416`) |
| Estilo | Tinta y pincel con lavados cálidos, sin saturar. Una sola pincelada de acento (rojo sello `#A7352B` o dorado `#D6AC69`) como máximo |
| Accesibilidad | Es decoración: el título de la tarjeta ya dice el tema. No debe haber información que solo exista en la imagen |

Prueba rápida antes de entregar cada pieza: colócala sobre `#F5F1E8` y sobre `#101416`.
Si se pierde en alguno de los dos, ajusta el tono medio o avísanos para hacer variante.

## Dos tipos de pieza

- **Escena (25 temas):** un objeto o escena reconocible con pincel.
- **Caligrafía (14 temas):** los temas abstractos (tipos de palabra y funciones) no
  tienen un objeto que dibujar; el motivo es **un carácter en pincel**, grande,
  compuesto con alguna pincelada de tinta.
- **Por decidir (1):** «Básico 3».

## Lista de temas

Los nombres de archivo son una **propuesta**: se escribe el título sin tildes, en
minúsculas y con guiones.

### Situaciones (10) — escena

| Tema | Archivo | Motivo sugerido |
|---|---|---|
| Comer fuera | `comer-fuera` | mesa con cuenco y palillos |
| Compras | `compras` | bolsa o puesto de mercado |
| Medio ambiente | `medio-ambiente` | hoja, montaña y río |
| Salud y cuerpo | `salud-y-cuerpo` | silueta con corazón o manos |
| Sociedad y cultura | `sociedad-y-cultura` | siluetas entre niebla |
| Tecnología | `tecnologia` | teléfono o portátil |
| Trabajo | `trabajo` | escritorio o maletín |
| Transporte | `transporte` | autobús o metro |
| Viajes | `viajes` | maleta y avión |
| Vida diaria | `vida-diaria` | taza de té y ventana |

### Temas (15) — escena

| Tema | Archivo | Motivo sugerido |
|---|---|---|
| Animales | `animales` | panda o grulla |
| Clima y estaciones | `clima-y-estaciones` | nube, sol y lluvia |
| Colores | `colores` | pinceladas de varios colores (la excepción en la regla del acento) |
| Comidas | `comidas` | cuenco con vapor |
| Cultura china | `cultura-china` | linterna o pagoda |
| Deportes | `deportes` | pelota o raqueta |
| Emociones | `emociones` | rostros sencillos o máscaras |
| Entretenimiento | `entretenimiento` | claqueta o instrumento |
| Familia | `familia` | siluetas de varias edades |
| Frutas | `frutas` | durazno o mandarina |
| Hogar | `hogar` | casa tradicional o puerta |
| Países y ciudades | `paises-y-ciudades` | mapa o línea de edificios |
| Pictogramas | `pictogramas` | 日 月 山 en su forma antigua |
| Profesiones | `profesiones` | herramientas de varios oficios |
| Ropa | `ropa` | camisa o vestido tradicional |

### Tipo de palabra (10) — caligrafía

| Tema | Archivo | Carácter sugerido |
|---|---|---|
| Adjetivos | `adjetivos` | 好 |
| Adverbios | `adverbios` | 很 |
| Clasificadores | `clasificadores` | 个 |
| Lugar y dirección | `lugar-y-direccion` | 方 |
| Números | `numeros` | 三 |
| Palabras interrogativas | `palabras-interrogativas` | 问 |
| Partículas y conectores | `particulas-y-conectores` | 的 |
| Pronombres | `pronombres` | 我 |
| Verbos | `verbos` | 动 |
| Verbos modales | `verbos-modales` | 能 |

### Para qué sirve (4) — caligrafía

| Tema | Archivo | Carácter sugerido |
|---|---|---|
| Grado | `grado` | 最 |
| Gustos y preferencias | `gustos-y-preferencias` | 喜 |
| Opiniones y acuerdo | `opiniones-y-acuerdo` | 对 |
| Tiempo | `tiempo` | 时 |

### Otros (1) — por decidir

| Tema | Archivo | Nota |
|---|---|---|
| Básico 3 | `basico-3` | Es una colección de nivel con 129 palabras, no un tema de vocabulario. Falta decidir si lleva arte |

Los niveles HSK, «Alta frecuencia 1000» y «Radicales más usados» no aparecen entre los
temas del alumno y no necesitan arte por ahora.

## Cómo entregar

- Una carpeta con un archivo por tema, con el nombre de la tabla.
- Empieza por la **tanda piloto de 5 piezas**: `comidas`, `compras`, `transporte`,
  `palabras-interrogativas` (caligrafía) y `verbos` (caligrafía). Con esas validamos
  estilo, peso y contraste en claro y oscuro antes de hacer el resto.

## Decisiones abiertas (del equipo, no de quien dibuja)

- **Cómo se enlaza cada imagen con su tema.** El nombre de archivo sale del título, y un
  título puede cambiar o traducirse. Al implementarlo hay que decidir si el enlace va por
  una clave estable guardada en la base.
- **Si falta la imagen**, la tarjeta muestra el icono actual. El arte puede llegar tema
  por tema sin dejar huecos.

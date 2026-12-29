# Política de contenido

> Fuente de verdad editorial para la biblioteca compartida. Las decisiones de
> producto y arquitectura siguen viviendo en `AGENTS.md` y `ARQUITECTURA.md`.

## Objetivo

Enseñar chino contemporáneo en contexto. Una etiqueta HSK organiza el catálogo,
pero no convierte automáticamente una traducción o una frase en contenido apto
para clase.

## Jerarquía de fuentes

1. **Temario oficial vigente:** *HSK 3.0 Examination Syllabus*, publicado en
   noviembre de 2025 y efectivo desde julio de 2026. Define el catálogo
   operativo que estudia y evalúa cada nivel.
2. **Norma oficial base:** `GF 0025-2021`, *Chinese Proficiency Grading
   Standards for International Chinese Language Education*. Sustenta el esquema
   de tres etapas y nueve niveles. Se conserva HSK 2.0 como compatibilidad, pero
   no dirige el contenido nuevo.
3. **Uso contemporáneo:** BCC de Beijing Language and Culture University. Se
   consultan por separado los canales de oralidad, noticias y corpus equilibrado;
   una frecuencia global sin dominio no demuestra que una expresión sea útil en
   conversación.
4. **Datos léxicos abiertos:** CC-CEDICT puede proponer tradicional, pinyin y
   glosas inglesas. Sus datos entran como borrador y requieren revisión.
5. **Ejemplos abiertos:** Gushi y Tatoeba pueden aportar frases y traducciones
   con sus licencias respectivas. Entran como `open_data` y `unreviewed`; que
   una frase sea abierta no significa que ya represente bien el sentido meta.
6. **Caracteres y trazos:** Make Me a Hanzi y Hanzi Writer Data, respetando sus
   licencias y atribución.
7. **Contenido humano:** ejemplos, traducciones y notas redactados o corregidos
   por una persona identificada. La profesora puede proponer ejemplos privados;
   solo una persona con rol de curación puede promoverlos a la biblioteca global.

Los Excel de `input-externo/` no son fuentes editoriales. Sirven únicamente para
comparar cobertura o detectar candidatos; no se importan a Supabase.

## Reglas de publicación

- Cada dato importado registra fuente, versión, URL, fecha de consulta y licencia.
- `unreviewed` significa borrador invisible como contenido curado.
- Una traducción no puede marcarse `reviewed` si solo proviene de IA o de una
  glosa automática.
- Los ejemplos publicados son originales o tienen permiso claro de
  redistribución. Un corpus sirve para comprobar naturalidad y colocaciones, no
  para copiar frases sin revisar derechos.
- Los ejemplos deben reflejar situaciones contemporáneas y declarar el registro
  cuando sea relevante: conversación, aula, trabajo, noticias o escritura formal.
- El español de significados, ejemplos y notas es neutro latinoamericano. Se
  evita el tratamiento `vosotros`, el vocabulario marcadamente peninsular y el
  voseo regional; se prefieren formas ampliamente comprensibles como `ustedes`,
  `auto`, `computadora` y `celular`. Una variante regional solo se conserva si
  es el objeto explícito de la explicación y queda identificada como tal.
- Como regla, el vocabulario de un ejemplo HSK no supera el nivel de la entrada:
  HSK 1 usa nivel 1; HSK 2, niveles 1-2; HSK 3, niveles 1-3. Se admite un número
  limitado de palabras superiores cuando sean necesarias para un contexto
  natural o una información importante, pero cada una queda marcada como apoyo,
  con motivo editorial.
- Una palabra de apoyo superior ofrece ayuda inmediata: pinyin, significado
  breve en el idioma de la clase y nivel HSK. Se abre con hover en escritorio,
  foco de teclado y toque en móvil; nunca depende solo del color ni cuenta como
  vocabulario ya aprendido.
- En colecciones propias o basadas en libros manda el vocabulario acumulado ya
  visto en esa colección, porque el orden del libro no coincide necesariamente
  con HSK.
- Cada ejemplo usa la palabra **en el significado del sentido al que
  pertenece** (regla de Ever, 2026-10-20). No vale que el carácter aparezca
  dentro de otra palabra: para 家 = «casa», 大家好 o 谢谢大家 no sirven, porque
  ahí 家 es parte de 大家 («todos»), y la tarjeta pintaría de rojo un 家 que no
  significa casa. Esas frases van a la palabra que sí usan (大家) o se quitan.
- Todo sentido con frases tiene una **frase maestra** (estrella en el editor
  del admin): la que mejor muestra el significado principal, con la palabra
  sola y en su uso más típico. Sale en todas las clases y siempre primera, así
  que es la primera que se revisa. Si ninguna frase cumple, se escribe una
  antes de publicar la palabra.
- Se evita enseñar equivalencias palabra por palabra cuando el sentido depende
  de aspecto, partícula, clasificador, colocación o contexto cultural.
- Simplificado, tradicional y variantes se almacenan explícitamente; nunca se
  colapsan mediante conversión ciega.
- Un nivel HSK pertenece a una versión y una entrada concreta. El mismo hanzi
  puede reaparecer en otro nivel por otra lectura, categoría o acepción; esas
  filas no se deduplican a ciegas. Cambiar de estándar tampoco elimina la
  clasificación anterior.

## Flujo editorial

1. Importar únicamente identificación y clasificación verificables.
   Para habilitar la selección en colecciones, el importador puede crear un
   primer sentido provisional con el pinyin y la categoría del temario; queda
   `unreviewed` y nunca pisa un sentido existente. Puede incluir una glosa
   abierta con fuente y licencia claras; no equivale a una traducción curada.
2. Crear sentidos separados cuando cambien pronunciación, categoría o uso.
3. Redactar ejemplos restringidos al nivel o al vocabulario ya conocido y
   validarlos palabra por palabra antes de publicarlos.
4. Contrastar uso y colocaciones con corpus contemporáneo.
5. Revisar chino, español e inglés por separado.
6. Publicar solo los campos aprobados; conservar las correcciones en `revisions`.

## Control de calidad de ejemplos (aprendido en HSK 1-3)

Auditoría del 2026-12-09 sobre las 1000 entradas de HSK 1-3 (informe y plan en
`PLAN-CORRECCION-EJEMPLOS.md`). Los ejemplos de Tatoeba/Gushi se eligieron
buscando el carácter como **subcadena** y Codex pulió naturalidad, no cobertura
del sentido. Resultado: frases correctas en sí mismas que **no enseñan la
palabra**. Reglas para llenar HSK 4-9 (y cualquier colección nueva):

1. **Una frase enseña una palabra solo si la palabra aparece como unidad.**
   `日本` no enseña 日 ni 本; `一起来` no enseña 起来; `要听老师的话` no enseña
   的话 («si…»); `加拿大小` no enseña 大小. Segmentar antes de aceptar, no buscar
   subcadenas.
2. **Cada sentido de la glosa necesita su frase.** Si la glosa dice «clasificador
   de libros», debe haber un libro. Homógrafos (地 dì/de, 得 dé/děi, 过 guò/guo,
   会 reunión/poder, 花 gastar/flor) se auditan por sentido y pronunciación.
3. **Orden de frases: uso básico y afirmativo primero.** Negación (不对, 不可能),
   compuestos y usos avanzados (爱上) vienen después. Al menos una frase con la
   palabra suelta y afirmativa.
4. **La traducción debe contener la palabra enseñada.** No traducir 好听 como
   «cantar bien», ni 往前开 como «maneja». Si la palabra marcada no tiene
   equivalente visible, la frase no sirve. Para partículas (都, 吧) la nota debe
   decir qué aporta.
5. **Nunca relleno.** Prohibido envolver una frase en «老师说：“…”» para llegar a
   3. Mejor 2 frases buenas que 3 con una falsa (117 entradas de HSK 3 tenían
   una sola frase real).
6. **Sin duplicados** dentro de la entrada (为什么 ×2, 我不记得了 ×2) ni la misma
   frase sirviendo a un homógrafo distinto.
7. **Glosa revisada antes de los ejemplos.** 银行 estaba glosado «orilla»; un
   ejemplo no arregla una glosa mala.
8. **Español neutro latinoamericano, de verdad.** Se colaron «Llamame» (voseo),
   «Estaos» (vosotros), «frigorífico»/«nevera», «un chorro».
9. **Chino limpio:** sin paréntesis sueltos y con puntuación final.
10. **Verificar traducciones literales de léxico concreto** (冰激凌 salió como
    «hielo», 晚上好 como «buenas tardes», 游戏 como «partido»). Esto no lo
    detecta ningún script: lo lee una persona.

**Antes de dar por buena una tanda:** correr `node scripts/auditar-ejemplos.mjs
<nivel>` y leer los candidatos de los controles A, B, C y H (los D, E y G son
ruidosos). Después, muestreo humano de traducciones. El script da candidatos, no
sentencias.

## Primera entrega: HSK 1-3 moderno

- Catálogo oficial de 300 entradas del nivel 1 del temario HSK 3.0 efectivo
  desde julio de 2026.
- Catálogos incrementales de 200 entradas nuevas en nivel 2 y 500 en nivel 3:
  500 y 1000 entradas acumuladas, respectivamente.
- Mapeo de compatibilidad con HSK 2.0.
- Pinyin y formas tradicional/simplificada verificadas.
- Sentidos prioritarios para principiantes, no todas las acepciones de
  diccionario.
- Ejemplos actuales, cortos y naturales, con traducción española e inglesa.
- Estado de revisión por palabra, sentido y ejemplo.

## Catálogo básico HSK 4–9

- Temario de examen publicado en 2025 y efectivo desde 2026-07: 1000 entradas
  nuevas en HSK 4, 1600 en HSK 5, 1800 en HSK 6 y 5600 en la banda HSK 7–9.
- La banda avanzada se conserva como `7-9`; no se reparte artificialmente en
  tres niveles. El total operativo vigente es 11.000, no las 11.092 entradas
  de la norma base de 2021.
- Cada entrada incluye forma, pinyin, categoría y glosa española básica de
  Gushi como `open_data` y `unreviewed`.
- No se importan ejemplos, matices ni notas culturales. Esto permite buscar y
  armar temáticas, pero esas palabras no se presentan en clase hasta tener al
  menos una frase.
- La descomposición se amplía a los 3088 caracteres del catálogo; las 198
  estructuras incompletas de la fuente quedan identificadas y no se muestran.

## Fuentes registradas inicialmente

| Identificador | Fuente | Tipo | Uso permitido en el proyecto |
|---|---|---|---|
| `moe-gf0025-2021` | Ministerio de Educación de China, GF 0025-2021 | Norma oficial | Clasificación y verificación |
| `cti-hsk3-2026` | Chinese Test International, temario HSK 3.0 (2025-11; efectivo 2026-07) | Examen oficial | Catálogo operativo por nivel |
| `blcu-bcc` | Beijing Language and Culture University, BCC | Corpus académico | Frecuencia y validación de uso |
| `cc-cedict` | CC-CEDICT | Diccionario abierto | Borrador léxico con atribución |
| `gushi` | Gushi HSK 3.0 downloads | Datos abiertos, CC BY-SA 4.0 | Glosas y ejemplos bilingües como borrador |
| `tatoeba` | Tatoeba Project | Corpus abierto, CC BY 2.0 FR | Ejemplos con traducción directa como borrador |
| `makemeahanzi` | Make Me a Hanzi | Datos abiertos | Estructura y etimología como borrador |
| `hanzi-writer-data` | Hanzi Writer Data | Datos abiertos | Trazos y animación |

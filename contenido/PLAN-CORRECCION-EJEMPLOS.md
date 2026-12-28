# Plan de corrección de ejemplos HSK 1-3

> Auditoría del 2026-12-09 sobre `ejemplos-hsk{1,2,3}-curados-codex.json`
> (1000 entradas). **Nada está corregido todavía**: este documento es el plan y
> espera el GO de Ever. Las reglas generales para niveles nuevos están en
> `POLITICA-DE-CONTENIDO.md`, sección «Control de calidad de ejemplos».
>
> Herramienta: `node scripts/auditar-ejemplos.mjs [nivel…]` (solo lectura).
> Las heurísticas dan candidatos; lo de abajo salió de leerlos.

## 1. Cómo se detectó

El problema empezó con tres capturas de la app: 都 (traducción que se come la
palabra), 对 (siempre negada) y 上 (dos de tres frases no enseñan 上). Después se
barrieron los tres niveles.

| Control | HSK 1 | HSK 2 | HSK 3 |
|---|---|---|---|
| A palabra ausente | 0 | 0 | 0 |
| B solo negada | 0 | 1 | 3 |
| C sin uso libre (≤1 frase suelta) | 23 | 13 | 26 |
| E menos de 3 frases | 60 | 70 | 233 |
| H envoltura «老师说：“…”» | 0 | 0 | **117** |
| D traducción sin glosa / G repetidas | ruidosos, se leyeron los D, no los G |

**Limitación:** de ~1000 entradas leí a mano los candidatos (D, C, B), no todas las
frases. Hay errores que ningún script ve (traducciones de léxico concreto).

## 2. Causas raíz (resumen)

1. **Búsqueda por subcadena**: la frase contiene el carácter pero no la palabra.
2. **Sentido o pronunciación equivocados** (homógrafos).
3. **Solo negada / solo dentro de compuestos / solo avanzada.**
4. **Relleno de IA**: 117 entradas de HSK 3 con una frase real y una copia
   envuelta en «老师说：“…”» (origen `project-context-draft`).
5. **La traducción pierde o cambia la palabra** (incluido léxico concreto mal
   traducido).
6. **Glosa errónea** (银行 = «orilla»).
7. **Duplicados** dentro de la entrada.
8. **Español no neutro** y chino sin puntuación.

## 3. Prioridad 1 — enseñan otra cosa (reescribir ejemplos)

Cada fila: se sustituyen las frases malas por frases que usen la palabra como
unidad y en su sentido principal. Las frases nuevas las redacta Claude y las
valida una persona nativa antes de promoverlas (`humanNativeReviewRequired`).

| Entrada | Problema | Frases propuestas (zh · es) |
|---|---|---|
| 的 (1) | solo 是的 / 真的吗; nunca posesivo | 我的书 · mi libro; 这是老师的书 · es el libro del profesor |
| 本 (1) | 日本 ×3, ningún libro | 我有一本书 · tengo un libro; 这本书很好 · este libro es bueno |
| 日 (1) | 日本 ×3 | 今天是几月几日？ · ¿qué fecha es hoy?; 生日 / 日子 |
| 上 (1) | 晚上好 no es 上; 爱上 avanzado | 桌子上有书 · hay un libro sobre la mesa; 我上车了 · subí al auto; 上个星期 · la semana pasada |
| 大 (1) | solo 大学生 / 大家 | 这个很大 · este es grande; 大苹果 |
| 早 (1) | solo 早上好 | 你早 · buenos días; 我起得很早 · me levanto muy temprano |
| 地 (2, de) | 地点, 地球: no es la partícula adverbial | 他慢慢地走 · camina despacio |
| 起来 (2) | 一起来 = 一起 + 来 | 他站起来了 · se puso de pie; 天气冷起来了 |
| 过 guò (2) | frases de 过 guo duplicadas | 过马路 · cruzar la calle; 过生日 |
| 花 (2) | glosa «gastar», frases de «flor» | 我花了很多钱 · gasté mucho dinero (y mantener 1 de flor si el sentido se separa) |
| 可能 (2) | solo 不可能 | 明天可能下雨 · mañana tal vez llueva |
| 对 (1) | todas negadas | 对！ · ¡correcto!; 你说得对 · tienes razón; 对，是我的 · sí, es mío |
| 重要 (3) | solo 不重要 | 这很重要 · esto es importante |
| 放心 (3) | solo 不放心 | 你放心吧 · tranquilo |
| 认得 (3) | solo 不认得 | 我认得他 · lo reconozco |
| 的话 (3) | 听老师的话 = 的 + 话 | 如果下雨的话，我不去 · si llueve, no voy |
| 大小 (3) | 加拿大小 = 加拿大 + 小 | 这个箱子大小合适 · el tamaño de esta caja es adecuado |
| 西 (3) | 东西, 西班牙, 西蓝花 | 太阳从西边落下 · el sol se pone por el oeste |
| 东 (3) | solo 东西 | 太阳从东边升起 · el sol sale por el este |
| 马 (3) | solo 马上 / 马路 | 他骑马 · monta a caballo |
| 才 (3) | solo 刚才 | 八点才起床 · no se levanta hasta las ocho |
| 得 dé (3) | frases con děi («tener que») | 他得了第一名 · obtuvo el primer lugar |
| 会 «reunión» (3) | frases de «poder» | 我去开会 · voy a una reunión |
| 为 (3) | 为什么 ×3, dos idénticas | 为你高兴 · me alegro por ti |
| 起 (3) | 对不起 / 起来 | 早上六点起床 · se levanta a las seis |
| 受 (3) | solo 接受 | 他受伤了 · se lastimó |
| 发 (3) | solo 出发 | 我发邮件给你 · te envío un correo |
| 只 zhǐ (3) | 只要 ×2 | 我只有一个 · solo tengo uno |

Las frases propuestas son un primer borrador: hay que comprobar que el
vocabulario no pase del nivel (regla ya existente) y que cada sentido de la
glosa quede cubierto.

## 4. Prioridad 1 — errores de traducción o de glosa

| Entrada | Hoy | Corrección |
|---|---|---|
| 晚上好 (en 上) | «Buenas tardes» | «Buenas noches» |
| 冰激凌 | «No tenemos hielo» | «No tenemos helado» |
| 银行 (glosa) | «orilla» | «banco» (revisar la glosa de significados) |
| 游戏 | «¿Cuándo empieza el partido?» | «¿Cuándo empieza el juego?» |
| 可爱 | «¡Qué rico!» ×2 | «¡Qué tierno!» / «¡Qué lindo!» |
| 只 zhī + 苹果 | «¿Cuántas manzanas?» | cambiar a animal (几只猫) |
| 跟 | 我不跟你要好了 → «Voy a dejar de intentar ser amable contigo» | «Ya no me llevo bien contigo» u otra frase |
| 好听 | «Sé cantar bien» ×2 | «Canto muy bonito» / «suena muy bien» |
| 请假 | «Se tomó unas vacaciones» | «Pidió permiso» |
| 后天见 | «en dos días» | «Nos vemos pasado mañana» |
| 都 | «Todos lo sabían» (sin «ellos») | ver nota en `都` abajo |

**都:** 大家都很忙 es redundante (大家 ya es «todos»); 他们都知道 debe traducirse
«todos ellos lo sabían»; 那些狗都很大 → «todos esos perros son grandes». Añadir
frases donde se vea el contraste: 我们都是学生, 他们都不去.

## 5. Prioridad 2 — relleno de IA en HSK 3

117 entradas tienen 2 frases: la real y su copia «老师说：“…”». **Acción:**
1. Quitar todas las envolturas (determinista, se puede automatizar con el
   control H del script).
2. Con ello quedan 117 entradas con **1 frase real** (y otras 116 con 2): son la
   cola de cobertura. Reponer frases hasta 3 con el criterio de la política.
3. Revisar que, tras quitar la envoltura, el orden siga empezando por el uso
   básico.

## 6. Prioridad 3 — cobertura floja

- **Compuesto-dependientes** (solo una frase suelta): HSK 1: 早, 家, 下, 外,
  看, 开, 读, 问, 出, 课, 哪, 药; HSK 2: 路, 名, 间, 包 (la única «suelta» es
  面包); HSK 3: 搬, 办, 差, 急, 记, 米, 起, 扫, 收, 像, 照.
- **Solo dentro de compuestos** (morfemas ligados, aceptable si la glosa lo dice;
  mejor añadir una frase libre cuando exista): 店, 回, 里, 们, 些, 雨, 班, 打,
  时, 题, 正; HSK 3: 季, 节, 室, 园, 中, 总, 为.
- **Menos de 3 frases:** 60 en HSK 1, 70 en HSK 2, 233 en HSK 3 (de ellas 117
  son relleno). Meta: 3 frases reales por sentido, o 2 si de verdad no hay más.

## 7. Prioridad 3 — pulido

- Español: «Llamame» (半), «Estaos» (动), «frigorífico» ×3 y «nevera» (冰箱),
  «un chorro» (挺). Pasar a neutro latinoamericano.
- Chino: quitar «（天气）», poner puntuación final en 你不用工作吗, 可能不久会见你,
  三加二会得到五, 我想吃, 我吃面, 我现在没有时间 y similares (18 en total, ver
  control F).
- Traducciones que pierden la palabra: 往前开, 快写, 热一点水, 我吃面 (面包), 打算
  («¿Qué andas tramando?»), 要求 («me obliga»).
- Frases duplicadas dentro de una entrada: 为什么 ×2, 我不记得了 ×2, 我比他高 ×2.

## 8. Orden de trabajo propuesto

1. **Aprobar** este plan y las frases propuestas de §3 y §4.
2. **Automático y seguro:** quitar envolturas de HSK 3 y arreglar puntuación y
   español neutro (§5.1, §7). Un commit.
3. **Manual por lotes:** §4 (errores) → §3 (reescrituras), nivel por nivel
   (1, 2, 3), un commit por nivel. Cada lote se muestra antes de editar.
4. **Cobertura** (§6): añadir frases libres a las entradas flojas, con la
   política de nivel.
5. **Repetir el script** al terminar; objetivo: controles A, B, H en 0 y C
   solo con morfemas ligados.
6. **Revisión nativa** antes de pasar de `unreviewed` a `reviewed`.

## 9. Para los niveles que faltan (HSK 4-9)

Aplicar las reglas de `POLITICA-DE-CONTENIDO.md` **antes** de generar ejemplos,
no después: segmentar en vez de buscar subcadenas, cubrir cada sentido de la
glosa, prohibir envolturas de relleno y correr el script en cada tanda.

## 10. Estado

- **Hecho (2026-12-09, paso 2 del §8):** 117 envolturas de HSK 3 quitadas, 18 frases con
  puntuación y 12 traducciones a español neutro (`scripts/corregir-ejemplos-auto.mjs`).
  Sincronizado en dev y producción (`sync-curated-hsk-examples.mjs --borrar-sobrantes`) y
  13 audios nuevos generados. Controles H y F en 0.
- **Hecho (2026-12-09, §4):** errores de traducción corregidos (Buenas noches, helado, juego, lindo, Pidió permiso, pasado mañana, 都, 好听, 跟), 几只苹果 cambiado a animal, glosa de 银行 = «banco» y relleno «老师问» de 游戏 quitado (`scripts/corregir-ejemplos-lote4.mjs`). Sincronizado en dev y producción.
- **Hecho (2026-12-09, §3 HSK 1):** 7 entradas reescritas (的, 本, 日, 上, 大, 早, 对), 17 frases nuevas con audio (`scripts/corregir-ejemplos-lote3-hsk1.mjs`). Sincronizado en dev y producción. Se evitó vocabulario fuera de nivel (生日, 起, 得).
- **Hecho (2026-12-09, §3 HSK 2):** 5 entradas reescritas (地, 起来, 过 guò, 花 «gastar», 可能), 15 frases nuevas con audio (`scripts/corregir-ejemplos-lote3-hsk2.mjs`). Sincronizado en dev y producción. Se evitó 马 y 站 (HSK 3), por eso no están 过马路 ni 他站起来了.
- **Hecho (2026-12-09, §3 HSK 3):** 16 entradas reescritas (重要, 放心, 认得, 的话, 大小, 西, 东, 马, 才, 得 dé, 会 «reunión», 为, 起, 受, 发, 只 zhǐ), 38 frases nuevas con audio (`scripts/corregir-ejemplos-lote3-hsk3.mjs`). Sincronizado en dev y producción. Con el §3 cerrado, los controles A, B y H dan 0.
- **Hecho (2026-12-09, §6 HSK 1):** 65 frases libres añadidas (5 entradas compuesto-dependientes: 家, 开, 看, 哪, 下; 60 entradas que tenían 2 frases), ninguna entrada de HSK 1 queda con menos de 3 (`scripts/completar-ejemplos-lote6-hsk1.mjs`). Sincronizado en dev y producción.
- **Hecho (2026-12-10, §6 HSK 2 y 3):** 428 frases libres añadidas (74 en HSK 2; 354 en HSK 3 en 239 entradas, incluidas las entradas que solo se veían en compuestos: 包, 间, 路, 名; 搬, 办, 差, 急, 记, 米, 起, 扫, 收, 像, 照). Borradores validados con `scripts/validar-frases-nivel.mjs` (nivel por carácter contra HSK 3.0) y guardados en `contenido/borradores/`; aplicadas con `scripts/completar-ejemplos-lote6-hsk2-3.mjs`. Sincronizado en dev y producción.
- **Hecho (2026-12-10, §7):** el español neutro, los paréntesis y la puntuación ya estaban resueltos desde 640a5cd. Se corrigieron traducciones que perdían la palabra (往前开, 快写, 热一点水, 打算, 要求, 好像, 两点了, 几点了) y se quitaron las frases repetidas dentro de una entrada (明年, 比, 好像, 面); 5 frases nuevas con audio (`scripts/pulir-ejemplos-lote7.mjs`). Sincronizado en dev y producción.
- **Hecho (2026-12-10, tanda 2 de la auditoría integral):** entradas sin uso libre (control C con compuestos HSK 1-9), traducciones rotas, 20 frases sobre el nivel, español latino neutro (perfecto compuesto y léxico, vigilados por `validate-spanish`), pinyin de 一/不 con cambio de tono y tokens pegados (`scripts/normalizar-pinyin.mjs`), 13 glosas y colecciones. Detalle en BITACORA.md. Sincronizado en dev y producción, con audios.
- **Hecho (2026-12-27):** revisión completa de HSK 2 y 3: 170 significados, 156 frases (8 quitadas sin reemplazo) y 51 traducciones (`scripts/corregir-hsk2-3.mjs`), con 148 audios. Sincronizado en dev y producción.
- **Pendiente:** revisión nativa. Cada frase nueva exige: pinyin, es, en, sync a la base y
  `node scripts/generar-audios-azure.mjs --aplicar`.

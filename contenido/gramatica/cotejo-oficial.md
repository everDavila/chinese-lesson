# Cotejo con el temario oficial del HSK (2026-12-28)

**Fuente.** 新版HSK考试大纲, https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf,
bajado el 2026-12-28 (archivo del 2026-10-30, sha256 `d8b66465…09ad`). Nuestro vocabulario salió de una edición anterior
del mismo enlace (`EC74CE04…4941`, 2026-10-11). Gramática: páginas 383 a 391 impresas (386 a 394 del PDF).

## Vocabulario: sin cambios

- Las 1000 palabras de HSK 1 a 3 son las mismas, en el mismo nivel y con el mismo pinyin. HSK 4 a 6, también.
- Producción (`word_levels`) coincide con `contenido/hsk3-level{1,2,3}.json`.
- **Lo que cambió es el orden de las filas, y con él el número oficial.** Nuestro `sourceOrder` es el de la edición
  anterior: no se debe volver a importar ni cruzar por número contra el PDF nuevo.
- Se repite con `scripts/cotejar-vocabulario-oficial.py`.

## Gramática HSK 1 y 2: los puntos que hay son de su nivel

Los 12 de HSK 1 y los 24 de HSK 2 están en la lista oficial de su nivel. Cubren una parte, no todo. Lo principal sin ejercicios:

- **HSK 1:** 在／正在……呢, 了2 (cambio), 会／能／可以, 是 y 有, fechas y horas, doble objeto (主语＋动词＋宾语1＋宾语2).
- **HSK 2:** verbos y adjetivos repetidos (看看, 高高兴兴), 都……了, 地, 送给, 主谓谓语句 (我身体很好), 十多个.

## Gramática HSK 3: 21 de los 24 puntos están en su nivel

| id | Nivel oficial | Nota |
|---|---|---|
| bi-cantidad | **2** | 比较句1 (2) |
| meiyou-bi | **2** | 比较句1 (3) |
| quxiang-compuesto | **2** | 趋向补语1 (2), sentido de dirección. En HSK 3 entra el sentido figurado |
| resultado-2 | 3 | La lista oficial da 到／住／走／上; faltan 走 y 上. 见 y 在 no figuran ahí |
| you-zai | 3 y 1 | 又 es de HSK 3; 再, de HSK 1 |
| huozhe | 3 y 2 | 或者 es de HSK 3; 还是, de HSK 2 |
| los otros 18 | 3 | Coinciden |

Los tres de HSK 2 también entran en el examen de HSK 3, que incluye lo anterior: no sobran, están mal rotulados.

### Lo que faltaba de HSK 3, por utilidad (orden propuesto, no oficial)

**Hechos el 2026-12-28, en borrador:** 1, 2, 3 (sin 从……起), 4 (还 y 少 se nombran en la teoría, sin ejercicio), 5 y 6 (solo 起来 y 下去).

1. 只有……，才……
2. 为了……，……
3. 对……来说; 看起来／看上去; 从……起
4. Comparar: A比B＋更／还＋形, A不比B, A比B＋多／少／早／晚＋动
5. 动词1＋着＋动词2
6. 趋向补语2, sentido figurado: 动＋起来, 动＋下去, 动＋出／起／下
7. ……以前／以后; 在……上／下／中; 该……了
8. 重动句: 他说汉语说得很好
9. 存现句3: aparece o desaparece algo
10. “是……的”句2: opinión
11. 疑问代词＋疑问代词, y el uso indefinido
12. 一……也／都＋不／没
13. 一会儿……，一会儿……; ……的话，就……; ……了……（就）……
14. 概数2, 数量补语3, 量词重叠, 离合词, 不A不B, sufijos 家／子／员

### No es de HSK 3

连……也／都……, 让／使 causativo y 左右 para aproximar son de **HSK 4**.

## Límites

Se leyó el texto extraído del PDF, no las páginas maquetadas: el nivel de cada punto es seguro porque cada nivel tiene sus páginas;
la agrupación dentro de una página puede tener algún desliz. No se revisó el chino de los ejercicios.

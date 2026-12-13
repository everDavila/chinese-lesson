// Lote §4 del plan (contenido/PLAN-CORRECCION-EJEMPLOS.md): errores de traducción y de glosa en HSK 1-3.
// Cada regla localiza la frase por su chino (y la entrada, si se indica) y cambia solo lo listado.
// Simula por defecto. Uso: node scripts/corregir-ejemplos-lote4.mjs [--aplicar]
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const aplicar = process.argv.includes('--aplicar')
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', 'contenido')

// [entrada|'*', zh actual, cambios]. Si cambia zh, hay que dar pinyin: esa frase es nueva y necesita audio.
const R = [
  ['*', '晚上好。', { es: 'Buenas noches.' }],
  ['*', '后天见。', { es: 'Nos vemos pasado mañana.', en: 'See you the day after tomorrow.' }],
  ['冰激凌', '我们没有冰激凌。', { es: 'No tenemos helado.', en: "We don't have any ice cream." }],
  ['游戏', '游戏几点开始？', { es: '¿Cuándo empieza el juego?' }],
  ['可爱', '好可爱！', { es: '¡Qué lindo!' }],
  ['可爱', '多可爱啊！', { es: '¡Qué adorable!' }],
  ['可', '好可爱！', { es: '¡Qué lindo!' }],
  ['跟', '我不跟你要好了。', { es: 'Ya no soy tu amigo.', en: "I'm not friends with you anymore." }],
  ['好听', '我唱歌很好听。', { es: 'Canto muy bonito.', en: 'I sing beautifully.' }],
  ['好听', '我妹妹唱歌很好听。', { es: 'Mi hermana menor canta muy bonito.', en: 'My little sister sings beautifully.' }],
  ['请假', '他请假了。', { es: 'Pidió permiso.', en: 'He asked for leave.' }],
  ['都', '那些狗都很大。', { es: 'Todos esos perros son grandes.', en: 'All of those dogs are big.' }],
  ['都', '他们都知道。', { es: 'Todos ellos lo sabían.', en: 'They all knew.' }],
  ['都', '大家都很忙。', { zh: '我们都是学生。', pinyin: 'Wǒmen dōu shì xuésheng.', es: 'Todos nosotros somos estudiantes.', en: 'We are all students.' }],
  // 只 zhī + manzana: las manzanas no llevan 只 → animal.
  ['只', '几只苹果？', { zh: '几只猫？', pinyin: 'Jǐ zhī māo?', es: '¿Cuántos gatos?', en: 'How many cats are there?' }],
  ['几', '几只苹果？', { zh: '几只猫？', pinyin: 'Jǐ zhī māo?', es: '¿Cuántos gatos?', en: 'How many cats are there?' }],
  ['苹果', '几只苹果？', { zh: '苹果很好吃。', pinyin: 'Píngguǒ hěn hǎochī.', es: 'Las manzanas son muy ricas.', en: 'Apples are delicious.' }],
]
// Frases de relleno con «X问：“…”» que repiten otra de la misma entrada (el script automático solo cubría «说»).
const QUITAR_ENVOLTURA = ['游戏']
const GLOSAS = [['significados-hsk3-sin-curar.json', '银行', { meaningEs: 'banco', sourceMeaningEs: 'banco' }]]

let n = 0
const nuevas = []
for (const lvl of [1, 2, 3]) {
  const ruta = join(raiz, `ejemplos-hsk${lvl}-curados-codex.json`)
  const json = JSON.parse(readFileSync(ruta, 'utf8'))
  for (const e of json.examples) {
    if (QUITAR_ENVOLTURA.includes(e.hanzi)) {
      const zs = e.sentences.map((s) => s.zh)
      e.sentences = e.sentences.filter((s) => !(/^.{1,4}[问说]：“(.+)”$/.test(s.zh) && zs.includes(s.zh.match(/“(.+)”/)[1])))
    }
    for (const s of e.sentences) {
      for (const [h, zh, cambio] of R) {
        if ((h !== '*' && h !== e.hanzi) || s.zh !== zh || (zh === '晚上好。' && !s.es.includes('tardes'))) continue
        console.log(`HSK${lvl} ${e.hanzi}: ${s.zh} | ${s.es}  →  ${cambio.zh ?? ''} ${cambio.es}`)
        if (cambio.zh) nuevas.push(cambio.zh)
        Object.assign(s, cambio); n++
      }
    }
  }
  if (aplicar) writeFileSync(ruta, JSON.stringify(json, null, 2).replace(/\n/g, '\r\n') + '\r\n')
}
for (const [archivo, hanzi, cambio] of GLOSAS) {
  const ruta = join(raiz, archivo)
  const json = JSON.parse(readFileSync(ruta, 'utf8'))
  const lista = json.entries ?? json.meanings ?? json.examples ?? Object.values(json).find(Array.isArray)
  for (const e of lista.filter((x) => x.hanzi === hanzi)) { console.log(`glosa ${hanzi}: ${e.meaningEs} → ${cambio.meaningEs}`); Object.assign(e, cambio); n++ }
  if (aplicar) writeFileSync(ruta, JSON.stringify(json, null, 2).replace(/\n/g, '\r\n') + '\r\n')
}
console.log(`\n${aplicar ? '[aplicado]' : '[simulación]'} cambios: ${n} · frases nuevas (necesitan audio): ${nuevas.length}`)

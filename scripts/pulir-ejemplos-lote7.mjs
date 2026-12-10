// Lote §7 del plan (contenido/PLAN-CORRECCION-EJEMPLOS.md): pulido. Traducciones que pierden la palabra y frases repetidas.
// Op = { n (nivel), o (sourceOrder), i (índice de frase), zh (comprobación), set: {campos a cambiar} }
// Simula por defecto. Uso: node scripts/pulir-ejemplos-lote7.mjs [--aplicar]
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const aplicar = process.argv.includes('--aplicar')
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', 'contenido')
const nueva = (zh, pinyin, es, en) => ({ zh, pinyin, es, en, origin: 'ai', source: 'codex-editorial' })

const OPS = [
  { n: 2, o: 450, i: 1, zh: '往前开。', set: { es: 'Sigue manejando hacia adelante.', en: 'Keep driving straight ahead.' } },
  { n: 2, o: 384, i: 0, zh: '快写！', set: { es: '¡Escribe rápido!', en: 'Write quickly!' } },
  { n: 1, o: 33, i: 2, zh: '热一点水。', set: { es: 'Calienta un poco de agua.' } },
  { n: 1, o: 169, i: 1, zh: '热一点水。', set: { es: 'Calienta un poco de agua.' } },
  { n: 1, o: 33, i: 1, zh: '两点了。', set: { en: "It's two o'clock." } },
  { n: 1, o: 33, i: 0, zh: '几点了？', set: { en: 'What time is it?' } },
  { n: 3, o: 572, i: 0, zh: '你打算做什么？', set: { es: '¿Qué piensas hacer?', en: 'What do you plan to do?' } },
  { n: 3, o: 920, i: 0, zh: '他要求我帮助他。', set: { es: 'Me pidió que lo ayudara.' } },
  { n: 3, o: 920, i: 1, zh: '他要求我讲慢一点。', set: { es: 'Me pidió que hable más despacio.' } },
  { n: 3, o: 665, i: 1, zh: '好像她病了。', set: { es: 'Parece que ella está enferma.', en: 'It seems she is sick.' } },
  { n: 3, o: 665, i: 2, zh: '他好像病了。', reemplaza: nueva('天好像要下雨了。', 'Tiān hǎoxiàng yào xià yǔ le.', 'Parece que va a llover.', 'It looks like it is going to rain.') },
  { n: 1, o: 128, i: 2, zh: '我明年想学汉语。', reemplaza: nueva('你明年去哪儿？', 'Nǐ míngnián qù nǎr?', '¿Adónde vas el año que viene?', 'Where are you going next year?') },
  { n: 2, o: 309, i: 1, zh: '我比他高。', reemplaza: nueva('你比我高吗？', 'Nǐ bǐ wǒ gāo ma?', '¿Eres más alto que yo?', 'Are you taller than me?') },
  { n: 2, o: 403, i: 0, zh: '我吃面包。', reemplaza: nueva('我想吃面。', 'Wǒ xiǎng chī miàn.', 'Quiero comer fideos.', 'I want to eat noodles.') },
  { n: 2, o: 403, i: 2, zh: '我吃面。', set: { es: 'Como fideos.' } },
  { n: 2, o: 403, i: 1, zh: '我吃面。', reemplaza: nueva('这碗面很好吃。', 'Zhè wǎn miàn hěn hǎochī.', 'Estos fideos están muy ricos.', 'These noodles are delicious.') },
]

const datos = {}
for (const n of [1, 2, 3]) datos[n] = JSON.parse(readFileSync(join(raiz, `ejemplos-hsk${n}-curados-codex.json`), 'utf8'))
const nuevas = []
for (const op of OPS) {
  const e = datos[op.n].examples.find((x) => x.sourceOrder === op.o)
  if (!e) throw new Error(`HSK${op.n} ${op.o} no existe`)
  const s = e.sentences[op.i]
  if (!s || s.zh !== op.zh) throw new Error(`HSK${op.n} ${e.hanzi}[${op.i}]: esperaba ${op.zh}, hay ${s?.zh}`)
  if (op.reemplaza) { e.sentences[op.i] = op.reemplaza; nuevas.push(op.reemplaza.zh); console.log(`${e.hanzi}: ${op.zh} → ${op.reemplaza.zh} · ${op.reemplaza.es}`) }
  else { Object.assign(s, op.set); console.log(`${e.hanzi}: ${op.zh} → ${JSON.stringify(op.set)}`) }
}
if (aplicar) for (const n of [1, 2, 3]) writeFileSync(join(raiz, `ejemplos-hsk${n}-curados-codex.json`), JSON.stringify(datos[n], null, 2).replace(/\n/g, '\r\n') + '\r\n')
console.log(`\n${aplicar ? '[aplicado]' : '[simulación]'} ${OPS.length} cambios, frases nuevas: ${nuevas.length}\nTEXTOS: ${nuevas.join('|')}`)

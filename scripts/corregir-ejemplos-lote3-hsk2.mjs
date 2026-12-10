// Lote §3 del plan (contenido/PLAN-CORRECCION-EJEMPLOS.md), HSK 2: frases que enseñaban otra cosa.
// Clave: sourceOrder (hay 花 y 过 duplicados). Sustituye por zh antiguo. Simula por defecto. Uso: node scripts/corregir-ejemplos-lote3-hsk2.mjs [--aplicar]
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const aplicar = process.argv.includes('--aplicar')
const ruta = join(dirname(fileURLToPath(import.meta.url)), '..', 'contenido', 'ejemplos-hsk2-curados-codex.json')
const f = (zh, pinyin, es, en) => ({ zh, pinyin, es, en, origin: 'ai', source: 'codex-editorial' })

const R = {
  333: [['我们见面的地点是学校门口。', f('他慢慢地走。', 'Tā mànmàn de zǒu.', 'Camina despacio.', 'He walks slowly.')], ['地球是我们的家。', f('她高兴地说。', 'Tā gāoxìng de shuō.', 'Habla contenta.', 'She says it happily.')], ['我是这里的外地人。', f('你慢慢地说。', 'Nǐ mànmàn de shuō.', 'Habla despacio.', 'Speak slowly.')]],
  418: [['跟我们一起来吧。', f('天气冷起来了。', 'Tiānqì lěng qǐlái le.', 'Ha empezado a hacer frío.', 'It has started to get cold.')], ['他想和我们一起来。', f('她笑起来了。', 'Tā xiào qǐlái le.', 'Se echó a reír.', 'She started to laugh.')], ['我可以和家人一起来吗？', f('他们唱起来了。', 'Tāmen chàng qǐlái le.', 'Se pusieron a cantar.', 'They started to sing.')]],
  347: [['我见过。', f('我今天过生日。', 'Wǒ jīntiān guò shēngrì.', 'Hoy es mi cumpleaños.', "Today is my birthday.")], ['吃过饭了没有？', f('我们在家过年。', 'Wǒmen zài jiā guò nián.', 'Celebramos el Año Nuevo en casa.', 'We celebrate New Year at home.')], ['你吃过晚饭了吗？', f('你怎么过周末？', 'Nǐ zěnme guò zhōumò?', '¿Cómo pasas el fin de semana?', 'How do you spend the weekend?')]],
  357: [['这是花吗？', f('我花了很多钱。', 'Wǒ huā le hěn duō qián.', 'Gasté mucho dinero.', 'I spent a lot of money.')], ['我买了花。', f('你花了多少钱？', 'Nǐ huā le duōshao qián?', '¿Cuánto dinero gastaste?', 'How much money did you spend?')], ['我喜欢花。', f('他每天花很多时间。', 'Tā měitiān huā hěn duō shíjiān.', 'Cada día dedica mucho tiempo.', 'He spends a lot of time every day.')]],
  382: [['这不可能！', f('明天可能下雨。', 'Míngtiān kěnéng xià yǔ.', 'Mañana tal vez llueva.', 'It may rain tomorrow.')], ['不可能的。', f('他可能在家。', 'Tā kěnéng zài jiā.', 'Puede que esté en casa.', 'He might be at home.')], [null, f('我可能不去。', 'Wǒ kěnéng bú qù.', 'Puede que no vaya.', "I might not go.")]],
}

const json = JSON.parse(readFileSync(ruta, 'utf8'))
const nuevas = []
for (const e of json.examples) {
  for (const [viejo, nueva] of R[e.sourceOrder] ?? []) {
    if (viejo === null) e.sentences.push(nueva)
    else {
      const i = e.sentences.findIndex((s) => s.zh === viejo)
      if (i < 0) throw new Error(`${e.hanzi}: no encuentro ${viejo}`)
      e.sentences[i] = nueva
    }
    nuevas.push(nueva.zh)
    console.log(`${e.hanzi}: ${viejo ?? '(añade)'} → ${nueva.zh} · ${nueva.es}`)
  }
}
if (aplicar) writeFileSync(ruta, JSON.stringify(json, null, 2).replace(/\n/g, '\r\n') + '\r\n')
console.log(`\n${aplicar ? '[aplicado]' : '[simulación]'} frases nuevas: ${nuevas.length}\nTEXTOS: ${nuevas.join('|')}`)

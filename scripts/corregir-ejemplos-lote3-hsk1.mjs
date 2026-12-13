// Lote §3 del plan (contenido/PLAN-CORRECCION-EJEMPLOS.md), HSK 1: frases que enseñaban otra cosa.
// Sustituye por zh antiguo (o añade si es null). Simula por defecto. Uso: node scripts/corregir-ejemplos-lote3-hsk1.mjs [--aplicar]
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const aplicar = process.argv.includes('--aplicar')
const ruta = join(dirname(fileURLToPath(import.meta.url)), '..', 'contenido', 'ejemplos-hsk1-curados-codex.json')
const f = (zh, pinyin, es, en) => ({ zh, pinyin, es, en, origin: 'ai', source: 'codex-editorial' })

const R = {
  的: [['是的！', f('我的书。', 'Wǒ de shū.', 'Mi libro.', 'My book.')], ['是的。', f('这是老师的书。', 'Zhè shì lǎoshī de shū.', 'Es el libro del profesor.', "This is the teacher's book.")]],
  本: [['我是日本人。', f('我有一本书。', 'Wǒ yǒu yì běn shū.', 'Tengo un libro.', 'I have a book.')], ['是日本菜吗？', f('这本书很好。', 'Zhè běn shū hěn hǎo.', 'Este libro es muy bueno.', 'This book is very good.')], ['这是日本。', f('他买了三本书。', 'Tā mǎi le sān běn shū.', 'Compró tres libros.', 'He bought three books.')]],
  日: [['是日本菜吗？', f('今天是五月一日。', 'Jīntiān shì wǔ yuè yī rì.', 'Hoy es primero de mayo.', 'Today is May 1st.')], ['这是日本。', f('今天几月几日？', 'Jīntiān jǐ yuè jǐ rì?', '¿Qué fecha es hoy?', "What's the date today?")]],
  上: [['晚上好。', f('桌子上有书。', 'Zhuōzi shàng yǒu shū.', 'Hay un libro sobre la mesa.', 'There is a book on the table.')], ['你爱上我了？', f('我上车了。', 'Wǒ shàng chē le.', 'Me subí al auto.', 'I got in the car.')], [null, f('他上个月来了。', 'Tā shàng ge yuè lái le.', 'Vino el mes pasado.', 'He came last month.')]],
  大: [['我是个大学生。', f('这个很大。', 'Zhège hěn dà.', 'Este es muy grande.', 'This one is very big.')], ['谢谢大家！', f('我要大的。', 'Wǒ yào dà de.', 'Quiero el grande.', 'I want the big one.')]],
  早: [['早上好！', f('你早。', 'Nǐ zǎo.', 'Buenos días.', 'Good morning.')], ['早上好。', f('我今天很早来。', 'Wǒ jīntiān hěn zǎo lái.', 'Hoy vine muy temprano.', 'I came very early today.')]],
  对: [['那不对，对吧？', f('对！', 'Duì!', '¡Correcto!', 'Correct!')], ['这个不对。', f('你说对了。', 'Nǐ shuō duì le.', 'Tienes razón.', 'You got it right.')], [null, f('对，是我的。', 'Duì, shì wǒ de.', 'Sí, es mío.', "Yes, it's mine.")]],
}

const json = JSON.parse(readFileSync(ruta, 'utf8'))
const nuevas = []
for (const e of json.examples) {
  for (const [viejo, nueva] of R[e.hanzi] ?? []) {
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

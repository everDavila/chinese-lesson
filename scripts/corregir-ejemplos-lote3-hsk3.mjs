// Lote §3 del plan (contenido/PLAN-CORRECCION-EJEMPLOS.md), HSK 3: frases que enseñaban otra cosa.
// Clave: sourceOrder (hay 得 y 会 duplicados). Sustituye por zh antiguo (o añade si es null). Simula por defecto.
// Uso: node scripts/corregir-ejemplos-lote3-hsk3.mjs [--aplicar]
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const aplicar = process.argv.includes('--aplicar')
const ruta = join(dirname(fileURLToPath(import.meta.url)), '..', 'contenido', 'ejemplos-hsk3-curados-codex.json')
const f = (zh, pinyin, es, en) => ({ zh, pinyin, es, en, origin: 'ai', source: 'codex-editorial' })

const R = {
  985: [['这个不重要。', f('这很重要。', 'Zhè hěn zhòngyào.', 'Esto es muy importante.', 'This is very important.')], ['他来自哪里不重要。', f('健康很重要。', 'Jiànkāng hěn zhòngyào.', 'La salud es muy importante.', 'Health is very important.')]],
  626: [[null, f('你放心吧。', 'Nǐ fàngxīn ba.', 'Tranquilo.', "Don't worry.")], [null, f('我很放心。', 'Wǒ hěn fàngxīn.', 'Estoy muy tranquilo.', "I'm at ease.")]],
  815: [[null, f('我认得他。', 'Wǒ rènde tā.', 'Lo reconozco.', 'I recognize him.')], [null, f('你认得这个字吗？', 'Nǐ rènde zhège zì ma?', '¿Reconoces este carácter?', 'Do you recognize this character?')]],
  586: [['要听老师的话。', f('如果下雨的话，我不去。', 'Rúguǒ xià yǔ dehuà, wǒ bú qù.', 'Si llueve, no voy.', "If it rains, I won't go.")], ['那是我该说的话！', f('你想去的话，我们一起去。', 'Nǐ xiǎng qù dehuà, wǒmen yìqǐ qù.', 'Si quieres ir, vamos juntos.', 'If you want to go, we will go together.')], ['我记得他说的话。', f('有时间的话，给我打电话。', 'Yǒu shíjiān dehuà, gěi wǒ dǎ diànhuà.', 'Si tienes tiempo, llámame.', 'If you have time, call me.')]],
  575: [['日本比加拿大小。', f('这个箱子大小合适。', 'Zhège xiāngzi dàxiǎo héshì.', 'El tamaño de esta caja es adecuado.', 'The size of this box is just right.')], [null, f('这两个房间大小一样。', 'Zhè liǎng ge fángjiān dàxiǎo yíyàng.', 'Estas dos habitaciones tienen el mismo tamaño.', 'These two rooms are the same size.')], [null, f('这件衣服大小合适。', 'Zhè jiàn yīfu dàxiǎo héshì.', 'Esta prenda tiene la talla adecuada.', 'This piece of clothing is the right size.')]],
  880: [['我正在吃东西。', f('银行在西边。', 'Yínháng zài xībian.', 'El banco está al oeste.', 'The bank is to the west.')], ['我在西班牙。', f('往西走。', 'Wǎng xī zǒu.', 'Camina hacia el oeste.', 'Go west.')], ['你喜欢西蓝花吗？', f('西边有一家银行。', 'Xībian yǒu yì jiā yínháng.', 'Al oeste hay un banco.', 'There is a bank to the west.')]],
  597: [['我正在吃东西。', f('太阳从东边出来。', 'Tàiyáng cóng dōngbian chūlái.', 'El sol sale por el este.', 'The sun rises in the east.')], ['你有东西吃吗？', f('学校在东边。', 'Xuéxiào zài dōngbian.', 'La escuela está al este.', 'The school is to the east.')], ['这东西多少钱？', f('往东走。', 'Wǎng dōng zǒu.', 'Camina hacia el este.', 'Go east.')]],
  764: [['你最好马上走。', f('他骑马。', 'Tā qí mǎ.', 'Monta a caballo.', 'He rides a horse.')], ['别过马路！', f('马跑得很快。', 'Mǎ pǎo de hěn kuài.', 'El caballo corre muy rápido.', 'The horse runs very fast.')]],
  544: [['我刚才在家。', f('他八点才起床。', 'Tā bā diǎn cái qǐchuáng.', 'No se levanta hasta las ocho.', "He doesn't get up until eight.")], ['刚才那是什么声音？', f('我昨天十二点才睡。', 'Wǒ zuótiān shí’èr diǎn cái shuì.', 'Ayer no me dormí hasta las doce.', "I didn't go to sleep until twelve yesterday.")]],
  583: [['我得说这事。', f('他得了第一名。', 'Tā dé le dì-yī míng.', 'Obtuvo el primer lugar.', 'He won first place.')], ['你们得走了。', f('我得到了一份礼物。', 'Wǒ dédào le yí fèn lǐwù.', 'Recibí un regalo.', 'I got a gift.')], [null, f('她考试得了一百分。', 'Tā kǎoshì dé le yìbǎi fēn.', 'En el examen sacó cien puntos.', 'She got a hundred on the exam.')]],
  683: [['会是谁呢？', f('我去开会。', 'Wǒ qù kāihuì.', 'Voy a una reunión.', 'I am going to a meeting.')], ['你会在哪里？', f('今天下午有会。', 'Jīntiān xiàwǔ yǒu huì.', 'Esta tarde hay una reunión.', 'There is a meeting this afternoon.')], ['我会帮他。', f('明天的会几点开？', 'Míngtiān de huì jǐ diǎn kāi?', '¿A qué hora es la reunión de mañana?', 'What time is tomorrow’s meeting?')]],
  875: [['为什么？', f('我为你高兴。', 'Wǒ wèi nǐ gāoxìng.', 'Me alegro por ti.', "I'm happy for you.")], ['为什么不？', f('他为家人工作。', 'Tā wèi jiārén gōngzuò.', 'Trabaja por su familia.', 'He works for his family.')]],
  801: [['对不起。', f('我早上六点起床。', 'Wǒ zǎoshang liù diǎn qǐchuáng.', 'Me levanto a las seis de la mañana.', 'I get up at six in the morning.')], ['起来吧！', f('他每天起得很早。', 'Tā měitiān qǐ de hěn zǎo.', 'Se levanta muy temprano cada día.', 'He gets up very early every day.')]],
  838: [['我不接受。', f('我受不了了。', 'Wǒ shòu bu liǎo le.', 'Ya no aguanto más.', "I can't stand it any more.")], ['你们不接受信用卡？', f('这个电影很受欢迎。', 'Zhège diànyǐng hěn shòu huānyíng.', 'Esta película es muy popular.', 'This movie is very popular.')]],
  614: [['火车6点出发。', f('我给你发邮件。', 'Wǒ gěi nǐ fā yóujiàn.', 'Te envío un correo.', "I'll email you.")], ['我们明天几点出发？', f('他给我发了照片。', 'Tā gěi wǒ fā le zhàopiàn.', 'Me envió fotos.', 'He sent me photos.')]],
  975: [['只要十元！', f('我只有一个。', 'Wǒ zhǐ yǒu yí ge.', 'Solo tengo uno.', 'I only have one.')], ['只要说不。', f('我只喝水。', 'Wǒ zhǐ hē shuǐ.', 'Solo bebo agua.', 'I only drink water.')]],
}

const json = JSON.parse(readFileSync(ruta, 'utf8'))
const nuevas = []
const vistos = new Set()
for (const e of json.examples) {
  for (const [viejo, nueva] of R[e.sourceOrder] ?? []) {
    vistos.add(e.sourceOrder)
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
for (const k of Object.keys(R)) if (!vistos.has(Number(k))) throw new Error(`sourceOrder ${k} no encontrado`)
if (aplicar) writeFileSync(ruta, JSON.stringify(json, null, 2).replace(/\n/g, '\r\n') + '\r\n')
console.log(`\n${aplicar ? '[aplicado]' : '[simulación]'} frases nuevas: ${nuevas.length}\nTEXTOS: ${nuevas.join('|')}`)

// Correcciones AUTOMÁTICAS y seguras de ejemplos HSK 1-3 (plan: contenido/PLAN-CORRECCION-EJEMPLOS.md §5.1 y §7).
//   1. Quita las frases «X说：“…”» que solo repiten otra frase de la misma entrada (relleno de IA).
//   2. Pone puntuación final al chino y al pinyin (？ si es pregunta, 。 si no) y quita «（天气）».
//   3. Pasa el español a neutro latinoamericano (tabla de abajo; solo cambia `es`).
// Simula por defecto. Uso: node scripts/corregir-ejemplos-auto.mjs [--aplicar]
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const aplicar = process.argv.includes('--aplicar')
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', 'contenido')

// Reemplazos exactos sobre la traducción al español (frase completa → frase nueva).
const ES = new Map([
  ['Llamame a las 6:30.', 'Llámame a las 6:30.'],
  ['Estaos quietos.', 'Quédense quietos.'],
  ['El frigorífico está sucio.', 'El refrigerador está sucio.'],
  ['El frigorífico está abierto.', 'El refrigerador está abierto.'],
  ['La nevera está sucia.', 'El refrigerador pequeño está muy sucio.'],
  ['Me gusta un chorro ese cantante.', 'Me gusta mucho ese cantante.'],
  ['Lavate las manos antes de cada comida.', 'Lávate las manos antes de cada comida.'],
  ['¿Tenés amigos?', '¿Tienes amigos?'],
  ['¿Tenés algún lápiz?', '¿Tienes algún lápiz?'],
  ['Vos también.', 'Tú también.'],
  ['¿Dónde cojo el metro?', '¿Dónde tomo el metro?'],
])

const esPregunta = (zh) => /(吗|呢|什么|谁|哪|几|多少|怎么|为什么|是不是|还是)/.test(zh) && !/^(我|他|她)想/.test(zh)
const cuenta = { envolturas: 0, puntuacion: 0, espanol: 0, entradas: 0 }
const detalle = []

for (const n of [1, 2, 3]) {
  const ruta = join(raiz, `ejemplos-hsk${n}-curados-codex.json`)
  const json = JSON.parse(readFileSync(ruta, 'utf8'))
  for (const e of json.examples) {
    const antes = e.sentences.length
    const zs = e.sentences.map((s) => s.zh)
    e.sentences = e.sentences.filter((s) => {
      const m = s.zh.match(/^.{1,4}说：“(.+)”$/)
      return !(m && zs.includes(m[1]))
    })
    if (e.sentences.length !== antes) { cuenta.envolturas += antes - e.sentences.length; cuenta.entradas++ }

    for (const s of e.sentences) {
      if (/^（天气）很热。$/.test(s.zh)) { s.zh = '天气很热。'; s.pinyin = 'Tiānqì hěn rè.'; cuenta.puntuacion++; detalle.push(`${e.hanzi}: ${s.zh}`) }
      if (!/[。！？…」”）)]$/.test(s.zh)) {
        const preg = esPregunta(s.zh)
        s.zh += preg ? '？' : '。'
        s.pinyin = s.pinyin.replace(/[\s.?!。？！]*$/, '') + (preg ? '?' : '.')
        cuenta.puntuacion++; detalle.push(`${e.hanzi}: ${s.zh}  |  ${s.pinyin}  |  ${s.es}`)
      }
      const nuevo = ES.get(s.es)
      if (nuevo) { detalle.push(`${e.hanzi}: «${s.es}» → «${nuevo}»`); s.es = nuevo; cuenta.espanol++ }
    }
  }
  if (aplicar) writeFileSync(ruta, JSON.stringify(json, null, 2).replace(/\n/g, '\r\n') + '\r\n')
}
console.log(detalle.join('\n'))
console.log(`\n${aplicar ? '[aplicado]' : '[simulación]'} envolturas quitadas: ${cuenta.envolturas} (en ${cuenta.entradas} entradas) · puntuación: ${cuenta.puntuacion} · español: ${cuenta.espanol}`)

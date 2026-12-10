// Valida un borrador de frases nuevas ({ "<sourceOrder>": [{zh,pinyin,es,en}] }) contra el nivel HSK.
// Comprueba: cada carácter existe en alguna palabra HSK 3.0 de nivel <= N, nº de sílabas del pinyin = nº de hanzi,
// puntuación final, duplicados y campos vacíos. Uso: node scripts/validar-frases-nivel.mjs <borrador.json> <nivel 1-3> [--sin-existentes]
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const [, , archivo, nivelArg] = process.argv
const nivel = Number(nivelArg)
if (!archivo || ![1, 2, 3].includes(nivel)) {
  console.error('Uso: node scripts/validar-frases-nivel.mjs <borrador.json> <1|2|3>')
  process.exit(2)
}
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', 'contenido')
const chars = new Set()
for (let i = 1; i <= nivel; i++) {
  for (const w of JSON.parse(readFileSync(join(raiz, `hsk3-level${i}.json`), 'utf8')).words) for (const c of w.hanzi) chars.add(c)
}
const extra = '，。？！、：；“”‘’（）…—·，'
const esHan = (c) => /\p{Script=Han}/u.test(c)
const borrador = JSON.parse(readFileSync(archivo, 'utf8'))
let n = 0, malas = 0
const vistos = new Map()
for (const [orden, frases] of Object.entries(borrador)) {
  for (const s of frases) {
    n++
    const prob = []
    for (const k of ['zh', 'pinyin', 'es', 'en']) if (!s[k] || !String(s[k]).trim()) prob.push(`falta ${k}`)
    if (s.zh) {
      const fuera = [...new Set([...s.zh].filter((c) => esHan(c) && !chars.has(c)))]
      if (fuera.length) prob.push(`fuera de nivel: ${fuera.join('')}`)
      if (!/[。？！]$|[。？！”]$/.test(s.zh)) prob.push('sin puntuación final')
      if (/[（(]/.test(s.zh)) prob.push('paréntesis')
      const hanzi = [...s.zh].filter(esHan).length
      const silabas = (s.pinyin || '').replace(/[，。？！、：；“”'’]/g, ' ').trim().split(/\s+/).filter(Boolean)
      const nSil = silabas.reduce((a, p) => a + (p.match(/[aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+(?:n|ng|r)?(?![aeiouü])/gi) || [1]).length, 0)
      if (hanzi !== nSil) prob.push(`pinyin ${nSil} sílabas vs ${hanzi} hanzi`)
      if (vistos.has(s.zh)) prob.push(`duplicada con ${vistos.get(s.zh)}`)
      vistos.set(s.zh, orden)
    }
    if (prob.length) { malas++; console.log(`${orden} ${s.zh ?? '?'} → ${prob.join('; ')}`) }
  }
}
console.log(`\n${n} frases, ${malas} con problemas`)
process.exit(malas ? 1 : 0)

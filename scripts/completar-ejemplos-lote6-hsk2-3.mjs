// Lote §6 del plan (contenido/PLAN-CORRECCION-EJEMPLOS.md), HSK 2 y 3: cobertura. Añade las frases de
// contenido/borradores/lote6-hsk{2,3}.json ({ "<sourceOrder>": [{zh,pinyin,es,en}] }) a cada entrada.
// Simula por defecto. Uso: node scripts/completar-ejemplos-lote6-hsk2-3.mjs [--aplicar]
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const aplicar = process.argv.includes('--aplicar')
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', 'contenido')
// «nánhái r» -> «nánháir» (el borrador separa la r de 儿 para poder validar sílabas)
const pegaR = (p) => p.replace(/(\p{L}) r(?=[\s,.?!，。？！]|$)/gu, '$1r')
const todas = []
for (const n of [2, 3]) {
  const ruta = join(raiz, `ejemplos-hsk${n}-curados-codex.json`)
  const borrador = JSON.parse(readFileSync(join(raiz, 'borradores', `lote6-hsk${n}.json`), 'utf8'))
  const json = JSON.parse(readFileSync(ruta, 'utf8'))
  const vistos = new Set()
  let nuevas = 0
  for (const e of json.examples) {
    for (const s of borrador[e.sourceOrder] ?? []) {
      vistos.add(String(e.sourceOrder))
      if (e.sentences.some((x) => x.zh === s.zh)) throw new Error(`HSK${n} ${e.hanzi}: ya existe ${s.zh}`)
      e.sentences.push({ zh: s.zh, pinyin: pegaR(s.pinyin), es: s.es, en: s.en, origin: 'ai', source: 'codex-editorial' })
      todas.push(s.zh)
      nuevas++
    }
  }
  for (const k of Object.keys(borrador)) if (!vistos.has(k)) throw new Error(`HSK${n}: sourceOrder ${k} no encontrado`)
  console.log(`HSK${n}: ${nuevas} frases en ${vistos.size} entradas`)
  if (aplicar) writeFileSync(ruta, JSON.stringify(json, null, 2).replace(/\n/g, '\r\n') + '\r\n')
}
console.log(`${aplicar ? '[aplicado]' : '[simulación]'} total ${todas.length}`)
if (aplicar) writeFileSync(join(raiz, 'borradores', 'lote6-hsk2-3-textos.txt'), todas.join('|'))

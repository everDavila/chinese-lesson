// Auditoría de ejemplos curados: detecta entradas donde la frase NO enseña la palabra.
// Solo lectura. Uso:  node scripts/auditar-ejemplos.mjs [nivel ...]   (por defecto 1 2 3)
// Salida: informe en Markdown por stdout. Las heurísticas dan CANDIDATOS; hay que leerlos.
//
// Controles (ver contenido/POLITICA-DE-CONTENIDO.md, «Control de calidad de ejemplos»):
//  A ausente         ninguna frase contiene la palabra.
//  B solo-negada     todos los usos van tras 不/没 (pasó con 对 y 可能).
//  C sin-uso-libre   palabra de 1 carácter con <=1 frase donde aparezca fuera de un
//                    compuesto conocido (pasó con 上, 早, 本, 日, 起来).
//  D es-sin-glosa    ninguna frase traduce ninguna palabra de la glosa (muy ruidoso).
//  E pocas           menos de 3 frases.
//  F zh-sucio        paréntesis o falta de puntuación final en el chino.
//  H envoltura       una frase es otra de la misma entrada envuelta en «X说：“…”» (relleno de IA:
//                    en HSK 3 hay 117 entradas con 1 sola frase real).
//  G frase-repetida  la misma frase sirve a varias entradas (suele ser un sentido mal cubierto).
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', 'contenido')
const niveles = process.argv.slice(2).map(Number).filter(Boolean)
const aAuditar = niveles.length ? niveles : [1, 2, 3]
const leer = (f) => (existsSync(join(raiz, f)) ? JSON.parse(readFileSync(join(raiz, f), 'utf8')) : null)

const ejemplos = []
const glosas = new Map()
for (const n of [1, 2, 3]) {
  const e = leer(`ejemplos-hsk${n}-curados-codex.json`)
  const m = leer(`significados-hsk${n}-sin-curar.json`)
  if (e) for (const x of e.examples) ejemplos.push({ ...x, nivel: n })
  if (m) for (const x of m.meanings) glosas.set(x.sourceOrder, x.meaningEs)
}
const formas = (h) => h.split(/[/（(）)]/).map((s) => s.trim()).filter(Boolean)
// Compuestos conocidos: entradas de los ejemplos + todo el vocabulario HSK 3.0 (niveles 1 a 7-9).
// Antes solo contaban las entradas HSK 1-3 y el control C no veía 接受, 地点, 左右…
const todas = new Set(ejemplos.flatMap((e) => formas(e.hanzi)))
for (const f of ['1', '2', '3', '4', '5', '6', '7-9']) {
  const l = leer(`hsk3-level${f}.json`)
  if (l) for (const w of l.words) for (const x of formas(w.hanzi)) todas.add(x)
}
const sinAcentos = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const vacias = new Set(['para', 'como', 'algo', 'con', 'una', 'uno', 'los', 'las', 'del', 'que', 'por', 'ser', 'estar'])

// ¿la aparición en la posición i está cubierta por un compuesto más largo conocido?
function cubierta(z, h, i) {
  for (const w of todas) {
    if (w.length < 2 || !w.includes(h)) continue
    for (let k = 0; k < w.length; k++) {
      if (w[k] === h && i - k >= 0 && z.slice(i - k, i - k + w.length) === w) return true
    }
  }
  return false
}

const hallazgos = { A: [], B: [], C: [], D: [], E: [], F: [], G: [], H: [] }
const usoFrase = new Map()
for (const e of ejemplos) for (const s of e.sentences) {
  const l = usoFrase.get(s.zh) ?? new Set(); l.add(e.hanzi); usoFrase.set(s.zh, l)
}

for (const e of ejemplos.filter((x) => aAuditar.includes(x.nivel))) {
  const fs = formas(e.hanzi), S = e.sentences
  const etiqueta = `${e.hanzi} (${e.targetPinyin}) HSK${e.nivel}`
  const con = S.filter((s) => fs.some((f) => s.zh.includes(f)))
  if (S.length < 3) hallazgos.E.push(`${etiqueta}: ${S.length} frases`)
  if (!con.length) { hallazgos.A.push(`${etiqueta}: ${S.map((s) => s.zh).join(' | ')}`); continue }

  let usos = 0, negados = 0
  for (const s of con) for (const f of fs) {
    for (let i = s.zh.indexOf(f); i >= 0; i = s.zh.indexOf(f, i + 1)) {
      usos++; if (i > 0 && '不没'.includes(s.zh[i - 1])) negados++
    }
  }
  if (usos && usos === negados && !['不', '没', '没有'].includes(e.hanzi))
    hallazgos.B.push(`${etiqueta}: ${usos} usos, todos negados -> ${con.map((s) => s.zh).join(' | ')}`)

  if (fs.length === 1 && fs[0].length === 1) {
    const libres = [], dentro = []
    for (const s of con) {
      let libre = false
      for (let i = s.zh.indexOf(fs[0]); i >= 0; i = s.zh.indexOf(fs[0], i + 1))
        if (!cubierta(s.zh, fs[0], i)) libre = true
      ;(libre ? libres : dentro).push(s.zh)
    }
    if (libres.length <= 1 && dentro.length)
      hallazgos.C.push(`${etiqueta}: libres ${libres.length}/${S.length}; dentro de compuesto: ${dentro.join(' | ')}`)
  }

  const g = glosas.get(e.sourceOrder) ?? ''
  const raices = new Set()
  for (const t of g.split(/[;,]/)) for (const w of sinAcentos(t).match(/[a-zñ]{3,}/g) ?? [])
    if (!vacias.has(w)) raices.add(w.slice(0, Math.max(3, w.length - 2)))
  if (raices.size && con.every((s) => ![...raices].some((r) => sinAcentos(s.es).includes(r))))
    hallazgos.D.push(`${etiqueta} [${g}]: ${con.map((s) => `${s.zh} = ${s.es}`).join(' | ')}`)

  const zs = S.map((s) => s.zh)
  for (const z of zs) {
    const m = z.match(/^.{1,4}说：“(.+)”$/)
    if (m && zs.includes(m[1])) hallazgos.H.push(`${etiqueta}: «${z}» repite «${m[1]}»`)
  }
  for (const s of S) {
    if (/[（(]/.test(s.zh) || !/[。！？…」”）)]$/.test(s.zh)) hallazgos.F.push(`${etiqueta}: «${s.zh}»`)
    const quien = usoFrase.get(s.zh)
    if (quien && quien.size > 1) hallazgos.G.push(`${etiqueta}: «${s.zh}» también en ${[...quien].filter((x) => x !== e.hanzi).join(', ')}`)
  }
}

const titulos = {
  A: 'A · Palabra ausente en todas las frases',
  B: 'B · Solo negada',
  C: 'C · Sin uso libre (≤1 frase fuera de compuestos)',
  D: 'D · Traducción sin ninguna palabra de la glosa (ruidoso: leer)',
  E: 'E · Menos de 3 frases',
  F: 'F · Chino con paréntesis o sin puntuación final',
  G: 'G · Misma frase en varias entradas (ruidoso: casi todo son pares 搬/搬家)',
  H: 'H · Frase envuelta en «X说：“…”» que repite otra de la misma entrada',
}
console.log(`# Auditoría de ejemplos — HSK ${aAuditar.join(', ')}\n`)
for (const [k, v] of Object.entries(hallazgos)) {
  console.log(`## ${titulos[k]}: ${v.length}\n`)
  for (const x of v) console.log(`- ${x}`)
  console.log('')
}

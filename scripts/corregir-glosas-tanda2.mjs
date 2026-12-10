// Tanda 2 de la auditoría integral 2026-12-10 (§6.2): glosas de HSK 1-3 con error claro o partes repetidas.
// Cambia los JSON (contenido/significados-hsk*-sin-curar.json) y, con --db, la base: solo sentidos
// `unreviewed` cuyo meaning_es sigue siendo exactamente el valor viejo (no pisa ediciones de la docente).
// Simula por defecto. Uso: node [--env-file=.env.dev.local] scripts/corregir-glosas-tanda2.mjs [--aplicar] [--db]
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const aplicar = process.argv.includes('--aplicar')
const db = process.argv.includes('--db')
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', 'contenido')

// [nivel, sourceOrder, hanzi, glosa vieja, glosa nueva]
const GLOSAS = [
  [1, 112, '零', 'cero; pedacitos', 'cero'],
  [1, 152, '女', 'mujer; femenino; hija', 'mujer; femenino'],
  [1, 197, '说话', 'hablar; hablar', 'hablar'],
  [2, 483, '鱼', 'pez', 'pez; pescado'],
  [2, 487, '丈夫', 'marido; hombre', 'esposo; marido'],
  [2, 497, '足球', 'fútbol; fútbol; una pelota de fútbol; un balón', 'fútbol; pelota de fútbol'],
  [3, 502, '矮', 'corto; bajo', 'bajo (de estatura o de altura)'],
  [3, 523, '比如', 'por ejemplo; por ejemplo; tal como', 'por ejemplo; tal como'],
  [3, 694, '季节', 'temporada; época; periodo', 'estación (del año); temporada'],
  [3, 811, '球场', 'estadio; campo deportivo; cancha; campo; campo; campo de golf', 'cancha; campo deportivo; estadio'],
  [3, 817, '认真', 'tomar en serio', 'serio; aplicado; tomar en serio'],
  [3, 882, '西方', 'el Occidente; el Occidente; los países occidentales', 'el oeste; Occidente; los países occidentales'],
  [3, 938, '饮料', 'bebida; bebida', 'bebida'],
]

for (const n of [1, 2, 3]) {
  const f = join(raiz, `significados-hsk${n}-sin-curar.json`)
  const d = JSON.parse(readFileSync(f, 'utf8'))
  for (const [nivel, orden, hanzi, vieja, nueva] of GLOSAS.filter((g) => g[0] === n)) {
    const m = d.meanings.find((x) => x.sourceOrder === orden)
    if (!m || m.hanzi !== hanzi) throw new Error(`HSK${nivel} ${orden}: esperaba ${hanzi}, hay ${m?.hanzi}`)
    if (m.meaningEs === nueva) continue
    if (m.meaningEs !== vieja) throw new Error(`${hanzi}: glosa actual «${m.meaningEs}», esperaba «${vieja}»`)
    m.meaningEs = nueva
    console.log(`${hanzi}: ${vieja} → ${nueva}`)
  }
  const crlf = readFileSync(f, 'utf8').includes('\r\n')
  if (aplicar) writeFileSync(f, JSON.stringify(d, null, 2).replace(/\n/g, crlf ? '\r\n' : '\n') + (crlf ? '\r\n' : '\n'))
}

if (db) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY.')
  const api = async (ruta, opts = {}) => {
    const r = await fetch(`${url}/rest/v1/${ruta}`, { ...opts, headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=representation' } })
    const t = await r.text(); if (!r.ok) throw new Error(`${ruta}: ${r.status} ${t}`); return t ? JSON.parse(t) : null
  }
  console.log(`\nBase: ${new URL(url).hostname.split('.')[0]}`)
  for (const [, orden, hanzi, vieja, nueva] of GLOSAS) {
    const [s] = await api(`senses?select=id,status,meaning_es&catalog_source_id=eq.cti-hsk3-2026&catalog_source_order=eq.${orden}`)
    if (!s) { console.log(`  ✗ ${hanzi}: no existe el sentido ${orden}`); continue }
    if (s.meaning_es === nueva) { console.log(`  = ${hanzi}: ya estaba`); continue }
    if (s.status !== 'unreviewed' || s.meaning_es !== vieja) { console.log(`  · ${hanzi}: no se toca (${s.status}, «${s.meaning_es}»)`); continue }
    if (aplicar) await api(`senses?id=eq.${s.id}&status=eq.unreviewed`, { method: 'PATCH', body: JSON.stringify({ meaning_es: nueva }) })
    console.log(`  ${aplicar ? '✓' : '~'} ${hanzi}: ${vieja} → ${nueva}`)
  }
}
console.log(`\n${aplicar ? '[aplicado]' : '[simulación]'} ${GLOSAS.length} glosas`)

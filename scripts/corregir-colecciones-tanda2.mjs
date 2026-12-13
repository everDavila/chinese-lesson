// Tanda 2 de la auditoría integral 2026-12-10 (§6.3): colecciones plantilla (owner_id null).
//   1. Notas de las 5 colecciones por función, que empiezan en inglés («Adverbs of frequency: …»).
//   2. 得 en Básico 3 › Lección 13 apunta a la partícula (de); la lección es «我得告诉你一件事儿»: děi.
//   3. Borra la plantilla «Libro de la profesora: salud y cuerpo», que no tiene lecciones.
// La base la elige el archivo de entorno. Simula por defecto; idempotente.
// Uso: node --env-file=.env.dev.local scripts/corregir-colecciones-tanda2.mjs [--aplicar]
const aplicar = process.argv.includes('--aplicar')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY
if (!url || !key) throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY.')
const api = async (ruta, { method = 'GET', body } = {}) => {
  const r = await fetch(`${url}/rest/v1/${ruta}`, { method, body: body && JSON.stringify(body), headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=representation' } })
  const t = await r.text(); if (!r.ok) throw new Error(`${method} ${ruta}: ${r.status} ${t}`); return t ? JSON.parse(t) : null
}
const q = encodeURIComponent
console.log(`Base: ${new URL(url).hostname.split('.')[0]} ${aplicar ? '[aplicar]' : '[simulación]'}`)

const NOTAS = [
  ['Frecuencia', 'Adverbs of frequency:', 'Adverbios de frecuencia:'],
  ['Grado', 'Very, too, most:', 'Muy, demasiado, el más:'],
  ['Gustos y preferencias', 'Likes and wants:', 'Gustos y deseos:'],
  ['Opiniones y acuerdo', 'Opinions and agreement:', 'Opiniones y acuerdo:'],
  ['Tiempo', 'Time words:', 'Palabras de tiempo:'],
]
for (const [titulo, viejo, nuevo] of NOTAS) {
  const [c] = await api(`collections?select=id,source_note&owner_id=is.null&title=eq.${q(titulo)}`)
  if (!c) { console.log(`  ✗ no existe «${titulo}»`); continue }
  if (!c.source_note?.includes(viejo)) { console.log(`  = ${titulo}: ya en español`); continue }
  const nota = c.source_note.replace(viejo, nuevo)
  if (aplicar) await api(`collections?id=eq.${c.id}`, { method: 'PATCH', body: { source_note: nota } })
  console.log(`  ✓ ${titulo}: ${viejo} → ${nuevo}`)
}

const [b3] = await api(`collections?select=id&owner_id=is.null&title=eq.${q('Básico 3')}`)
const [l13] = b3 ? await api(`lessons?select=id&collection_id=eq.${b3.id}&title=eq.${q('Lección 13')}`) : []
const [de] = await api(`words?select=id,senses(id,position,pinyin)&hanzi=eq.${q('得')}`)
const sentido = (py) => de.senses.find((s) => s.pinyin === py)?.id
if (!l13 || !sentido('de') || !sentido('děi')) console.log('  ✗ no encuentro Básico 3 › Lección 13 o los sentidos de 得')
else {
  const items = await api(`lesson_items?select=sense_id&lesson_id=eq.${l13.id}&sense_id=in.(${sentido('de')},${sentido('děi')})`)
  const malo = items.find((i) => i.sense_id === sentido('de'))
  if (!malo) console.log('  = Básico 3: 得 ya es děi')
  else if (items.some((i) => i.sense_id === sentido('děi'))) console.log('  ✗ Básico 3: ya tiene děi y de; revisar a mano')
  else {
    if (aplicar) await api(`lesson_items?lesson_id=eq.${l13.id}&sense_id=eq.${malo.sense_id}`, { method: 'PATCH', body: { sense_id: sentido('děi') } })
    console.log('  ✓ Básico 3 › Lección 13: 得 de → děi')
  }
}

const vacias = await api(`collections?select=id,title,lessons(id)&owner_id=is.null&title=eq.${q('Libro de la profesora: salud y cuerpo')}`)
for (const c of vacias) {
  if (c.lessons.length) { console.log(`  · «${c.title}» tiene ${c.lessons.length} lecciones: no se borra`); continue }
  if (aplicar) await api(`collections?id=eq.${c.id}&owner_id=is.null`, { method: 'DELETE' })
  console.log(`  ✓ borrada la plantilla vacía «${c.title}»`)
}
if (!vacias.length) console.log('  = no queda la plantilla vacía')

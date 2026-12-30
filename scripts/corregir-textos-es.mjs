// Cambia textos en español exactos: notas culturales (words), frases (sentences) y significados (senses).
// Sin --db cambia los JSON de contenido/; con --db, SOLO la base de las variables de entorno.
// Solo toca filas `unreviewed` que sigan con el texto viejo: si algo no cuadra, no escribe nada. Se puede repetir. Simula por defecto.
// Uso: node [--env-file=.env.dev.local] scripts/corregir-textos-es.mjs --archivo <lote de contenido/borradores> [--db] [--aplicar]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const aplicar = process.argv.includes('--aplicar'), db = process.argv.includes('--db')
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', 'contenido')
const { textos } = JSON.parse(readFileSync(join(raiz, 'borradores', process.argv[process.argv.indexOf('--archivo') + 1]), 'utf8'))
const problemas = [], cambios = []
let ya = 0

if (!db) {
  const archivos = new Map(readdirSync(raiz).filter((f) => f.endsWith('.json')).map((f) => [f, readFileSync(join(raiz, f), 'utf8')]))
  const tocados = new Set()
  for (const t of textos) {
    const [viejo, nuevo] = [JSON.stringify(t.antes), JSON.stringify(t.despues)]
    let veces = 0
    for (const [f, texto] of archivos) {
      const partes = texto.split(viejo)
      // `sourceMeaningEs` es el texto original de la fuente: no se toca.
      const esFuente = (i) => /"sourceMeaningEs":\s*$/.test(partes[i])
      const n = partes.slice(0, -1).filter((_, i) => !esFuente(i)).length
      if (!n) continue
      veces += n
      archivos.set(f, partes.reduce((a, p, i) => a + (esFuente(i - 1) ? viejo : nuevo) + p))
      tocados.add(f)
    }
    if (veces) cambios.push(`${t.id} ×${veces}`)
    else if ([...archivos.values()].some((x) => x.includes(nuevo))) ya++
    else problemas.push(`${t.id} ${t.clave}: no está en el repo`)
  }
  console.log([...tocados].join('\n'))
  terminar()
  for (const f of tocados) writeFileSync(join(raiz, f), archivos.get(f))
} else {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY.')
  console.log(`Base: ${new URL(url).hostname.slice(0, 4)}…`)
  const api = async (ruta, method = 'GET', body) => {
    const r = await fetch(`${url}/rest/v1/${ruta}`, { method, headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: body && JSON.stringify(body) })
    if (!r.ok) throw new Error(`${method} ${ruta.slice(0, 80)}: ${r.status} ${await r.text()}`)
    return r.json()
  }
  const filtro = { words: 'hanzi', sentences: 'zh', senses: 'catalog_source_order' }
  for (const t of textos) {
    const filas = await api(`${t.tabla}?select=id,status,${t.columna}&${filtro[t.tabla]}=eq.${encodeURIComponent(t.clave)}${t.tabla === 'senses' ? '&catalog_source_id=eq.cti-hsk3-2026' : ''}`)
    const viejas = filas.filter((f) => f[t.columna] === t.antes)
    if (!viejas.length && filas.some((f) => f[t.columna] === t.despues)) ya++
    else if (!viejas.length || viejas.some((f) => f.status !== 'unreviewed')) problemas.push(`${t.id} ${t.clave}: ${filas.map((f) => `${f.status}, «${f[t.columna]}»`).join(' · ') || 'no está'}`)
    else for (const f of viejas) cambios.push([`${t.tabla}?id=eq.${f.id}&status=eq.unreviewed`, { [t.columna]: t.despues }])
  }
  terminar()
  for (const [ruta, body] of cambios) if ((await api(ruta, 'PATCH', body)).length !== 1) throw new Error(`No se escribió: ${ruta}`)
}
console.log('Aplicado.')

function terminar() {
  console.log(`[${aplicar ? 'aplicar' : 'simulación'}] cambios ${cambios.length}, ya estaban ${ya}, problemas ${problemas.length}`)
  if (problemas.length) { console.log(problemas.join('\n')); process.exit(1) }
  if (!aplicar) process.exit(0)
}

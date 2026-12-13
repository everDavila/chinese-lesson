// Borra los audios de Azure (Storage `audio/azure/<voz>/<hash>.mp3` + fila de `audios_voz`) cuyo texto
// ya no se usa en ningún sitio. Un audio es huérfano solo si su texto NO aparece:
//   · en ninguna frase (`sentences.zh`, de cualquier nivel),
//   · en ninguna palabra (`words.hanzi`, de cualquier nivel),
//   · en ningún archivo de src/ ni contenido/ (juegos, lecciones, textos fijos).
// Pasa cuando se corrige una frase: el audio se busca por el hash del texto exacto (auditoría §6.5).
// La base la elige --dev (hanzi-dev) o, sin él, producción, igual que generar-audios-azure.mjs.
// Simula por defecto. Uso: node scripts/limpiar-audios-huerfanos.mjs [--dev] [--aplicar] [--voz zh-CN-XiaoxiaoNeural]
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const args = process.argv.slice(2)
const aplicar = args.includes('--aplicar'), dev = args.includes('--dev')
const VOZ = args.includes('--voz') ? args[args.indexOf('--voz') + 1] : 'zh-CN-XiaoxiaoNeural'
const leerEnv = (ruta) => !existsSync(ruta) ? {} : Object.fromEntries(readFileSync(ruta, 'utf8').split(/\r?\n/)
  .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
  .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]))
const env = leerEnv(dev ? '.env.dev.local' : '.env.local')
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL, KEY = env.SUPABASE_SECRET_KEY
if (!URL_ || !KEY) throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY.')
const cab = { apikey: KEY, Authorization: `Bearer ${KEY}` }
console.log(`Base: ${dev ? 'DESARROLLO' : 'PRODUCCIÓN'} (${new URL(URL_).hostname.slice(0, 4)}…) · voz ${VOZ} · ${aplicar ? 'APLICAR' : 'SIMULAR'}`)

async function todo(ruta) {
  const salida = []
  for (let desde = 0; ; desde += 1000) {
    const r = await fetch(`${URL_}/rest/v1/${ruta}`, { headers: { ...cab, Range: `${desde}-${desde + 999}`, 'Range-Unit': 'items' } })
    if (!r.ok) throw new Error(`${ruta.slice(0, 40)}: ${r.status} ${(await r.text()).slice(0, 200)}`)
    const filas = await r.json(); salida.push(...filas)
    if (filas.length < 1000) return salida
  }
}

const usados = new Set()
for (const f of await todo('sentences?select=zh&order=id')) if (f.zh) { usados.add(f.zh); usados.add(f.zh.trim()) }
for (const f of await todo('words?select=hanzi&order=id')) if (f.hanzi) usados.add(f.hanzi.trim())

// Texto de los archivos del repo (para no borrar audios de juegos o pantallas fijas).
let repo = ''
const recorrer = (dir) => { for (const n of readdirSync(dir)) { const p = join(dir, n); const s = statSync(p)
  if (s.isDirectory()) { if (n !== 'node_modules') recorrer(p) } else if (/\.(tsx?|json|md|mjs)$/.test(n)) repo += readFileSync(p, 'utf8') } }
for (const d of ['src', 'contenido']) if (existsSync(d)) recorrer(d)

const audios = await todo(`audios_voz?select=texto_hash,texto&voz=eq.${encodeURIComponent(VOZ)}&order=texto_hash`)
const huerfanos = audios.filter((a) => !usados.has(a.texto) && !usados.has(a.texto.trim()) && !repo.includes(a.texto.trim()))
console.log(`Audios con esta voz: ${audios.length} · huérfanos: ${huerfanos.length}`)
console.log('Muestra:', huerfanos.slice(0, 8).map((a) => a.texto).join(' · '))
if (!aplicar) { console.log('\nSIMULACIÓN: no se borró nada. Añade --aplicar para borrar.'); process.exit(0) }

let borrados = 0
for (let i = 0; i < huerfanos.length; i += 100) {
  const lote = huerfanos.slice(i, i + 100)
  const r = await fetch(`${URL_}/storage/v1/object/audio`, { method: 'DELETE', headers: { ...cab, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefixes: lote.map((a) => `azure/${VOZ}/${a.texto_hash}.mp3`) }) })
  if (!r.ok) throw new Error(`Storage ${r.status}: ${(await r.text()).slice(0, 200)}`)
  const d = await fetch(`${URL_}/rest/v1/audios_voz?voz=eq.${encodeURIComponent(VOZ)}&texto_hash=in.(${lote.map((a) => a.texto_hash).join(',')})`, { method: 'DELETE', headers: cab })
  if (!d.ok) throw new Error(`Tabla ${d.status}: ${(await d.text()).slice(0, 200)}`)
  borrados += lote.length
}
console.log(`\nListo: ${borrados} audios huérfanos borrados (archivo y fila).`)

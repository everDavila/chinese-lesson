// Aplica contenido/borradores/correcciones-hsk2-3.json (significados, frases y traducciones de HSK 2 y 3).
// Sin --db cambia los JSON del repo; con --db, SOLO la base de las variables de entorno.
// Solo toca filas `unreviewed` que sigan exactamente con el valor viejo: si algo no cuadra, no escribe nada.
// Una frase corregida conserva su UUID; una frase quitada se borra y las siguientes suben de posición.
// Se puede repetir: lo ya aplicado se salta. Simula por defecto.
// Con --archivo <nombre> aplica otro lote de contenido/borradores con el mismo formato (p. ej. correcciones-hsk1.json).
// Uso: node [--env-file=.env.dev.local] scripts/corregir-hsk2-3.mjs [--archivo <nombre>] [--db] [--aplicar]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const aplicar = process.argv.includes('--aplicar'), db = process.argv.includes('--db')
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', 'contenido')
const iArchivo = process.argv.indexOf('--archivo')
const lote = iArchivo > 0 ? process.argv[iArchivo + 1] : 'correcciones-hsk2-3.json'
const C = JSON.parse(readFileSync(join(raiz, 'borradores', lote), 'utf8'))
const traducciones = C.traducciones.flatMap((t) => [t.orden, ...t.tambienEn].map((orden) => ({ ...t, orden })))
// El archivo del repo ya no decía lo mismo que la base (la tabla aprobada muestra lo de la base).
const DESFASADOS = { S141: 'hábito; estar acostumbrado a; práctica habitual' }
const matices = C.matices ?? []
const ingles = C.ingles ?? [] // vive solo en la base: sin --db no hace nada
const pinyin = C.pinyin ?? [] // todas las filas con ese chino y ese pinyin, de cualquier palabra
const frasesIngles = C.frasesIngles ?? [] // el inglés de una frase, en todas las palabras que la llevan
const maestras = C.maestras ?? [] // la estrella (sentences.is_master); vive solo en la base
const problemas = []
const cuenta = { significados: 0, categorias: 0, matices: 0, ingles: 0, frases: 0, quitadas: 0, traducciones: 0, frasesIngles: 0, pinyin: 0, maestras: 0, yaEstaban: 0 }

if (!db) {
  const archivos = new Map()
  const abrir = (nombre) => {
    if (!archivos.has(nombre)) {
      const texto = readFileSync(join(raiz, nombre), 'utf8')
      archivos.set(nombre, { datos: JSON.parse(texto), crlf: texto.includes('\r\n'), fin: /\n$/.test(texto) })
    }
    return archivos.get(nombre).datos
  }
  const nivelDe = (orden) => (orden <= 300 ? 1 : orden <= 500 ? 2 : 3)
  const entrada = (orden) => abrir(`ejemplos-hsk${nivelDe(orden)}-curados-codex.json`).examples.find((e) => e.sourceOrder === orden)
  for (const m of C.significados) {
    const s = abrir(`significados-hsk${nivelDe(m.orden)}-sin-curar.json`).meanings.find((x) => x.sourceOrder === m.orden)
    if (s?.meaningEs === m.despues) { cuenta.yaEstaban++; continue }
    if (s?.hanzi !== m.hanzi || ![m.antes, DESFASADOS[m.id]].includes(s.meaningEs)) { problemas.push(`${m.id} ${m.hanzi}: hay «${s?.meaningEs}»`); continue }
    s.meaningEs = m.despues
    cuenta.significados++
  }
  // Los matices van uno por línea: se cambia el texto, sin reformatear el archivo.
  const textos = new Map()
  for (const m of matices) {
    const nombre = `matices-hsk${nivelDe(m.orden)}-sin-curar.json`
    const texto = textos.get(nombre) ?? readFileSync(join(raiz, nombre), 'utf8')
    const n = JSON.parse(texto).nuances.find((x) => x.sourceOrder === m.orden)
    if (n?.es === m.despues.es && n.en === m.despues.en) { cuenta.yaEstaban++; continue }
    const viejo = m.enArchivo ?? m.antes
    const par = ({ es, en }) => `"es": ${JSON.stringify(es)}, "en": ${JSON.stringify(en)}`
    if (n?.hanzi !== m.hanzi || texto.split(par(viejo)).length !== 2) { problemas.push(`${m.id} ${m.hanzi}: hay «${n?.es}»`); continue }
    textos.set(nombre, texto.replace(par(viejo), () => par(m.despues)))
    cuenta.matices++
  }
  // El pinyin de una frase puede estar en varios archivos: se cambia el texto exacto en los que alimentan la base.
  if (pinyin.length) {
    const vivos = readdirSync(raiz).filter((f) => /^(ejemplos-hsk\d-curados-codex|palabras-extra-.*|temas-frases-.*|frases-extra-.*)\.json$/.test(f))
    for (const nombre of vivos) if (!textos.has(nombre)) textos.set(nombre, readFileSync(join(raiz, nombre), 'utf8'))
    for (const x of pinyin) {
      const [viejo, nuevo] = [x.antes, x.despues].map((s) => JSON.stringify(s))
      const con = vivos.filter((f) => textos.get(f).includes(viejo))
      for (const f of con) { cuenta.pinyin += textos.get(f).split(viejo).length - 1; textos.set(f, textos.get(f).replaceAll(viejo, () => nuevo)) }
      if (!con.length && vivos.some((f) => textos.get(f).includes(nuevo))) cuenta.yaEstaban++
      else if (!con.length) problemas.push(`${x.id} ${x.zh}: no está «${x.antes}»`)
    }
  }
  // Las traducciones van antes que las frases: así «antes» es siempre lo que se aprobó.
  for (const t of traducciones) {
    const f = entrada(t.orden)?.sentences.find((x) => x.zh === t.zh)
    if (f?.es === t.despues) { cuenta.yaEstaban++; continue }
    if (f?.es !== t.antes) { problemas.push(`${t.id} (${t.orden}) ${t.zh}: hay «${f?.es}»`); continue }
    f.es = t.despues
    cuenta.traducciones++
  }
  for (const x of frasesIngles) {
    const con = [1, 2, 3].flatMap((n) => abrir(`ejemplos-hsk${n}-curados-codex.json`).examples.flatMap((e) => e.sentences)).filter((f) => f.zh === x.zh)
    const viejas = con.filter((f) => f.en === x.antes)
    if (!viejas.length && con.some((f) => f.en === x.despues)) cuenta.yaEstaban++
    else if (!viejas.length) problemas.push(`${x.id} ${x.zh}: hay ${con.map((f) => `«${f.en}»`).join(' · ') || 'nada'}`)
    else for (const f of viejas) { f.en = x.despues; cuenta.frasesIngles++ }
  }
  for (const x of C.frases) {
    const e = entrada(x.orden)
    const i = e?.sentences.findIndex((f) => f.zh === x.antes) ?? -1
    if (i < 0) {
      if (e?.hanzi === x.hanzi && (!x.despues || e.sentences.some((f) => f.zh === x.despues.zh))) cuenta.yaEstaban++
      else problemas.push(`${x.id} ${x.hanzi}: no está «${x.antes}»`)
      continue
    }
    if (x.despues) { e.sentences[i] = { ...x.despues, origin: 'ai', source: 'claude-editorial', license: null }; cuenta.frases++ }
    else { e.sentences.splice(i, 1); cuenta.quitadas++ }
  }
  terminar()
  for (const [nombre, texto] of textos) writeFileSync(join(raiz, nombre), texto)
  for (const [nombre, { datos, crlf, fin }] of archivos) {
    const texto = JSON.stringify(datos, null, 2) + (fin ? '\n' : '')
    writeFileSync(join(raiz, nombre), crlf ? texto.replace(/\n/g, '\r\n') : texto)
  }
} else {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY.')
  console.log(`Base: ${new URL(url).hostname.slice(0, 4)}…`)
  const api = async (ruta, method = 'GET', body) => {
    const r = await fetch(`${url}/rest/v1/${ruta}`, { method, headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: body && JSON.stringify(body) })
    const texto = await r.text()
    if (!r.ok) throw new Error(`${method} ${ruta.slice(0, 80)}: ${r.status} ${texto}`)
    return texto ? JSON.parse(texto) : null
  }
  const sentidos = new Map((await api('senses?select=id,status,category,meaning_es,meaning_en,nuance_es,nuance_en,catalog_source_order&catalog_source_id=eq.cti-hsk3-2026&catalog_source_order=gte.1&catalog_source_order=lte.1000')).map((s) => [s.catalog_source_order, s]))
  const frasesDe = new Map()
  const ids = [...sentidos.values()].map((s) => s.id)
  for (let i = 0; i < ids.length; i += 100)
    for (const f of await api(`sentences?select=id,sense_id,position,zh,translation_es,status,is_master&sense_id=in.(${ids.slice(i, i + 100).join(',')})&order=position`))
      frasesDe.set(f.sense_id, [...(frasesDe.get(f.sense_id) ?? []), f])
  const lista = (orden) => frasesDe.get(sentidos.get(orden)?.id) ?? []
  const cambios = [], borrados = []
  for (const m of C.significados) {
    const s = sentidos.get(m.orden)
    if (s?.meaning_es === m.despues) cuenta.yaEstaban++
    else if (s?.status !== 'unreviewed' || s.meaning_es !== m.antes) problemas.push(`${m.id} ${m.hanzi}: ${s?.status}, «${s?.meaning_es}»`)
    else { cambios.push([`senses?id=eq.${s.id}&status=eq.unreviewed`, { meaning_es: m.despues }]); cuenta.significados++ }
  }
  for (const m of maestras) {
    const f = lista(m.orden).find((x) => x.zh === m.zh)
    const otra = lista(m.orden).find((x) => x.is_master && x !== f)
    if (f?.is_master) cuenta.yaEstaban++
    else if (f?.status !== 'unreviewed' || otra) problemas.push(`${m.id} ${m.hanzi} ${m.zh}: ${f?.status}${otra ? `, la estrella está en «${otra.zh}»` : ''}`)
    else { cambios.push([`sentences?id=eq.${f.id}&status=eq.unreviewed`, { is_master: true }]); cuenta.maestras++ }
  }
  for (const x of pinyin) {
    const tabla = x.palabra ? 'senses' : 'sentences'
    const filas = await api(x.palabra ? `senses?select=id,pinyin,status,words!inner(hanzi)&words.hanzi=eq.${encodeURIComponent(x.zh)}` : `sentences?select=id,pinyin,status&zh=eq.${encodeURIComponent(x.zh)}`)
    const viejas = filas.filter((f) => f.pinyin === x.antes)
    if (!viejas.length && filas.some((f) => f.pinyin === x.despues)) cuenta.yaEstaban++
    else if (!viejas.length || viejas.some((f) => f.status !== 'unreviewed')) problemas.push(`${x.id} ${x.zh}: ${filas.map((f) => `${f.status}, «${f.pinyin}»`).join(' · ')}`)
    else for (const f of viejas) { cambios.push([`${tabla}?id=eq.${f.id}&status=eq.unreviewed`, { pinyin: x.despues }]); cuenta.pinyin++ }
  }
  for (const m of ingles) {
    const s = sentidos.get(m.orden)
    if (s?.meaning_en === m.despues) cuenta.yaEstaban++
    else if (s?.status !== 'unreviewed' || s.meaning_en !== m.antes) problemas.push(`${m.id} ${m.hanzi}: ${s?.status}, «${s?.meaning_en}»`)
    else { cambios.push([`senses?id=eq.${s.id}&status=eq.unreviewed`, { meaning_en: m.despues }]); cuenta.ingles++ }
  }
  for (const m of matices) {
    const s = sentidos.get(m.orden)
    if (s?.nuance_es === m.despues.es && s.nuance_en === m.despues.en) cuenta.yaEstaban++
    else if (s?.status !== 'unreviewed' || s.nuance_es !== m.antes.es || s.nuance_en !== m.antes.en) problemas.push(`${m.id} ${m.hanzi}: ${s?.status}, «${s?.nuance_es}»`)
    else { cambios.push([`senses?id=eq.${s.id}&status=eq.unreviewed`, { nuance_es: m.despues.es, nuance_en: m.despues.en }]); cuenta.matices++ }
  }
  // La categoría de las palabras del catálogo oficial vive solo en la base.
  for (const c of C.categorias) {
    const s = sentidos.get(c.orden)
    if (s?.category === c.despues) cuenta.yaEstaban++
    else if (s?.status !== 'unreviewed' || s.category !== c.antes) problemas.push(`${c.id} ${c.hanzi}: ${s?.status}, ${s?.category}`)
    else { cambios.push([`senses?id=eq.${s.id}&status=eq.unreviewed`, { category: c.despues }]); cuenta.categorias++ }
  }
  for (const t of traducciones) {
    const f = lista(t.orden).find((x) => x.zh === t.zh)
    if (f?.translation_es === t.despues) cuenta.yaEstaban++
    else if (f?.status !== 'unreviewed' || f.translation_es !== t.antes) problemas.push(`${t.id} (${t.orden}) ${t.zh}: ${f?.status}, «${f?.translation_es}»`)
    else { cambios.push([`sentences?id=eq.${f.id}&status=eq.unreviewed`, { translation_es: t.despues }]); cuenta.traducciones++ }
  }
  for (const x of frasesIngles) {
    const filas = await api(`sentences?select=id,translation_en,status&zh=eq.${encodeURIComponent(x.zh)}`)
    const viejas = filas.filter((f) => f.translation_en === x.antes)
    if (!viejas.length && filas.some((f) => f.translation_en === x.despues)) cuenta.yaEstaban++
    else if (!viejas.length || viejas.some((f) => f.status !== 'unreviewed')) problemas.push(`${x.id} ${x.zh}: ${filas.map((f) => `${f.status}, «${f.translation_en}»`).join(' · ')}`)
    else for (const f of viejas) { cambios.push([`sentences?id=eq.${f.id}&status=eq.unreviewed`, { translation_en: x.despues }]); cuenta.frasesIngles++ }
  }
  for (const x of C.frases) {
    const f = lista(x.orden).find((y) => y.zh === x.antes)
    if (!f) {
      if (lista(x.orden).length && (!x.despues || lista(x.orden).some((y) => y.zh === x.despues.zh))) cuenta.yaEstaban++
      else problemas.push(`${x.id} ${x.hanzi}: no está «${x.antes}»`)
    } else if (f.status !== 'unreviewed') problemas.push(`${x.id} ${x.hanzi}: ${f.status}`)
    else if (x.despues) {
      const { zh, pinyin, es, en } = x.despues
      cambios.push([`sentences?id=eq.${f.id}&status=eq.unreviewed`, { zh, pinyin, translation_es: es, translation_en: en, origin: 'ai' }])
      cuenta.frases++
    } else { borrados.push(f); cuenta.quitadas++ }
  }
  terminar()
  let i = 0
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (i < cambios.length) {
      const [ruta, campos] = cambios[i++]
      const filas = await api(ruta, 'PATCH', campos)
      if (filas.length !== 1) throw new Error(`No se escribió: ${ruta}`)
    }
  }))
  for (const f of borrados) {
    await api(`sentences?id=eq.${f.id}&status=eq.unreviewed`, 'DELETE')
    for (const g of frasesDe.get(f.sense_id).filter((g) => g.position > f.position)) await api(`sentences?id=eq.${g.id}`, 'PATCH', { position: g.position - 1 })
  }
}
console.log('Aplicado.')

function terminar() {
  console.log(`${aplicar ? '[aplicar]' : '[simulación]'} ${JSON.stringify(cuenta)}`)
  if (problemas.length) { console.error(problemas.join('\n')); throw new Error(`${problemas.length} filas no cuadran: no se escribió nada.`) }
  if (!aplicar) process.exit(0)
}

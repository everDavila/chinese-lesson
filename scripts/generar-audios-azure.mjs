// Genera con Azure Speech el audio de las palabras y frases de HSK 1-3 y lo
// guarda en Supabase Storage (bucket `audio`) + tabla `audios_voz`.
//
//   node scripts/generar-audios-azure.mjs                      → SIMULA (no gasta nada)
//   node scripts/generar-audios-azure.mjs --aplicar --limite 20 --dev   → 20 audios en hanzi-dev
//   node scripts/generar-audios-azure.mjs --aplicar            → todo, en producción
//
// Opciones: --dev (base hanzi-dev), --aplicar (sin ella solo cuenta),
// --limite N, --voz zh-CN-XiaoxiaoNeural, --niveles 3 (máximo), --estandar hsk-3.0,
// --ritmo 18 (peticiones por minuto; F0 admite unas 20),
// --texto "认识|你们认识吗？" (genera solo esos textos, separados por |; para pruebas),
// --fuente frecuencia (en vez de HSK 1-N: las palabras de la colección «Alta frecuencia» y sus frases),
// --simulacro contenido/simulacro/piloto.json (en vez de HSK 1-N: la escucha del simulacro, con voz de mujer y de
// hombre en un solo mp3; se guarda bajo --voz, con el hash de «女：…男：…问：…», como audioScript en src/lib/mock-exam.ts),
// --gramatica 2,3 (en vez de HSK 1-N: las frases y fichas de Gramática de esos niveles, con el texto exacto que pide el
// ejercicio; hace falta node --experimental-strip-types),
// --lento (versión lenta, al 80 % con <prosody> de Azure, guardada como voz «<voz>-lento»: el reproductor
// la usa para las velocidades 0.8 y 0.6 en vez de estirar el mp3 normal, que suena arrastrado).
// Reanudable: lo que ya está en `audios_voz` se salta. Cada hanzi cuenta ×2 en
// la facturación de Azure.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const opt = (n, def) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const aplicar = flag("aplicar");
const dev = flag("dev");
const limite = Number(opt("limite", 0)) || Infinity;
const VOZ = opt("voz", "zh-CN-XiaoxiaoNeural");
const LENTO = flag("lento");
// Clave con que se guarda (tabla y carpeta): la voz, o «<voz>-lento» para la versión lenta.
const VOZ_CLAVE = LENTO ? `${VOZ}-lento` : VOZ;
const NIVEL_MAX = Number(opt("niveles", 3));
const ESTANDAR = opt("estandar", "hsk-3.0");
const RITMO = Number(opt("ritmo", 18));
const TOPE_GRATIS = 500_000;

function leerEnv(ruta) {
  if (!existsSync(ruta)) return {};
  return Object.fromEntries(
    readFileSync(ruta, "utf8")
      .split(/\r?\n/)
      .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
      .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
  );
}
const env = { ...leerEnv(".env.local"), ...(dev ? leerEnv(".env.dev.local") : {}), ...process.env };
// Con --dev las variables de Supabase salen de .env.dev.local aunque el entorno
// traiga otras; Azure siempre sale de .env.local.
const base = dev ? leerEnv(".env.dev.local") : leerEnv(".env.local");
const SUPA_URL = base.NEXT_PUBLIC_SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL;
const SUPA_KEY = base.SUPABASE_SECRET_KEY ?? env.SUPABASE_SECRET_KEY;
const AZ_KEY = leerEnv(".env.local").AZURE_SPEECH_KEY ?? env.AZURE_SPEECH_KEY;
const AZ_REGION = leerEnv(".env.local").AZURE_SPEECH_REGION ?? env.AZURE_SPEECH_REGION;
if (!SUPA_URL || !SUPA_KEY) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY.");
if (aplicar && (!AZ_KEY || !AZ_REGION)) throw new Error("Faltan AZURE_SPEECH_KEY o AZURE_SPEECH_REGION en .env.local.");

const destino = new URL(SUPA_URL).hostname.split(".")[0];
console.log(`Base: ${dev ? "DESARROLLO" : "PRODUCCIÓN"} (${destino.slice(0, 4)}…) · voz ${VOZ_CLAVE} · ${aplicar ? "APLICAR" : "SIMULAR"}`);

const cab = { apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` };
async function todo(ruta) {
  const salida = [];
  for (let desde = 0; ; desde += 1000) {
    const r = await fetch(`${SUPA_URL}/rest/v1/${ruta}`, { headers: { ...cab, Range: `${desde}-${desde + 999}`, "Range-Unit": "items" } });
    if (!r.ok) throw new Error(`${ruta.slice(0, 40)}: ${r.status} ${(await r.text()).slice(0, 200)}`);
    const filas = await r.json();
    salida.push(...filas);
    if (filas.length < 1000) return salida;
  }
}

// Hash estable del texto exacto (el mismo que usará el reproductor).
export const hashTexto = (t) => createHash("sha256").update(t, "utf8").digest("hex").slice(0, 16);
const hanzi = (s) => (s.match(/[一-鿿]/g) ?? []).length;

// 1. Textos de HSK 1-N (o de Alta frecuencia): palabras y frases de sus sentidos.
async function deFrecuencia() {
  const cols = await todo(`collections?select=id&title=ilike.${encodeURIComponent("Alta frecuencia*")}&owner_id=is.null`);
  if (!cols.length) throw new Error("No encontré la colección «Alta frecuencia».");
  const lecciones = await todo(`lessons?select=lesson_items(sense_id)&archived_at=is.null&collection_id=in.(${cols.map((c) => c.id).join(",")})`);
  const ids = [...new Set(lecciones.flatMap((l) => l.lesson_items.map((i) => i.sense_id)).filter(Boolean))];
  const filas = [];
  for (let i = 0; i < ids.length; i += 100) filas.push(...(await todo(`senses?select=id,words(hanzi)&id=in.(${ids.slice(i, i + 100).join(",")})`)));
  return filas.map((f) => ({ sense_id: f.id, words: f.words }));
}
const niveles = opt("fuente", "") === "frecuencia"
  ? await deFrecuencia()
  : await todo(`word_levels?select=sense_id,words(hanzi)&standard=eq.${ESTANDAR}&level=lte.${NIVEL_MAX}&order=id`);
const textos = new Map(); // hash → { texto, tipo }
for (const f of niveles) if (f.words?.hanzi) textos.set(hashTexto(f.words.hanzi), { texto: f.words.hanzi, tipo: "palabra" });
let nPalabras = textos.size;
const sentidos = [...new Set(niveles.map((f) => f.sense_id).filter(Boolean))];
for (let i = 0; i < sentidos.length; i += 100) {
  const frases = await todo(`sentences?select=zh&sense_id=in.(${sentidos.slice(i, i + 100).join(",")})`);
  for (const s of frases) {
    const t = s.zh?.trim();
    if (t) textos.set(hashTexto(t), textos.get(hashTexto(t)) ?? { texto: t, tipo: "frase" });
  }
}

const soloTextos = opt("texto", "");
if (soloTextos) {
  textos.clear();
  nPalabras = 0;
  for (const t of soloTextos.split("|").map((x) => x.trim()).filter(Boolean)) textos.set(hashTexto(t), { texto: t, tipo: "prueba" });
}

const VOZ_HOMBRE = "zh-CN-YunxiNeural";
const simulacro = opt("simulacro", "");
if (simulacro) {
  textos.clear();
  nPalabras = 0;
  // Lo mismo que listeningOf/audioScript en src/lib/mock-exam.ts: cada línea con la marca de su voz y la pregunta tras «问：».
  const zh = (p) => p.pieces.join("");
  const audio = (lines, question) => [...lines.map((l) => ({ quien: l.voice === "hombre" ? "男" : "女", texto: zh(l) })), ...(question ? [{ quien: "问", texto: zh(question) }] : [])];
  for (const it of JSON.parse(readFileSync(simulacro, "utf8")).items) {
    const audios = it.type === "escena" ? it.questions.map((q) => audio(q.lines)) : it.type === "dialogo" || it.type === "texto-oido" ? [audio(it.lines, it.question)] : [];
    for (const a of audios) {
      const texto = a.map((p) => `${p.quien}：${p.texto}`).join("");
      const partes = a.map((p) => ({ voz: p.quien === "男" ? VOZ_HOMBRE : VOZ, pausa: p.quien === "问" ? 900 : 350, texto: p.texto }));
      textos.set(hashTexto(texto), { texto, tipo: "frase", partes });
    }
  }
}

const gramatica = opt("gramatica", "");
if (gramatica) {
  const { sentenceOf } = await import("../src/lib/grammar-levels.ts");
  textos.clear();
  const fichas = new Set();
  const frases = new Set();
  for (const n of gramatica.split(",")) {
    for (const it of JSON.parse(readFileSync(new URL(`../contenido/gramatica/hsk-${n}.json`, import.meta.url), "utf8")).points.flatMap((p) => p.items)) {
      frases.add(sentenceOf(it));
      if (it.from) frases.add(sentenceOf(it.from));
      // Mantener una ficha presionada la hace sonar: también las trampas y las del banco.
      for (const p of [it, it.from, ...(it.sentences ?? [])]) for (const z of p?.pieces ?? []) fichas.add(z);
      for (const x of [it.trap, ...(it.traps ?? []), ...(it.bank ?? []), it.wrong, it.error]) if (x?.piece) fichas.add(x.piece);
    }
  }
  for (const z of fichas) if (hanzi(z)) textos.set(hashTexto(z), { texto: z, tipo: "palabra" });
  nPalabras = textos.size;
  for (const z of frases) textos.set(hashTexto(z), textos.get(hashTexto(z)) ?? { texto: z, tipo: "frase" });
}

// 2. Qué falta (lo ya generado con esta voz se salta).
let hechos = new Set();
try {
  hechos = new Set((await todo(`audios_voz?select=texto_hash&voz=eq.${encodeURIComponent(VOZ_CLAVE)}`)).map((f) => f.texto_hash));
} catch (e) {
  if (aplicar || !/PGRST205/.test(e.message)) throw e;
  console.log("Aviso: la tabla audios_voz aún no existe en esta base (falta aplicar la migración). Cuento todo como pendiente.");
}
const pendientes = [...textos].filter(([h]) => !hechos.has(h)).slice(0, limite);
const chars = (lista) => lista.reduce((a, [, v]) => a + hanzi(v.texto) * 2, 0);
const sinHanzi = [...textos].filter(([, v]) => hanzi(v.texto) === 0);

console.log(`\nTextos únicos: ${textos.size} (${nPalabras} palabras, ${textos.size - nPalabras} frases)`);
console.log(`Ya generados con esta voz: ${hechos.size}`);
console.log(`Por generar: ${pendientes.length} → ~${chars(pendientes).toLocaleString("es")} caracteres facturados (${((chars(pendientes) / TOPE_GRATIS) * 100).toFixed(1)} % del tope gratis mensual de ${TOPE_GRATIS.toLocaleString("es")})`);
console.log(`Tiempo estimado al ritmo de ${RITMO}/min: ~${Math.ceil(pendientes.length / RITMO)} min`);
if (sinHanzi.length) console.log(`Aviso: ${sinHanzi.length} textos sin hanzi (p. ej. "${sinHanzi[0][1].texto}"). Revísalos.`);
console.log("Muestra:", pendientes.slice(0, 4).map(([h, v]) => `${v.texto} [${h}]`).join(" · "));

if (!aplicar) {
  console.log("\nSIMULACIÓN: no se llamó a Azure ni se escribió nada. Añade --aplicar para generar.");
  process.exit(0);
}

// 3. Generar, subir y registrar.
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const intervalo = 60_000 / RITMO;

async function sintetizar({ texto, partes }) {
  const ssml = partes ? `<speak version="1.0" xml:lang="zh-CN">${partes.map((p) => `<voice name="${p.voz}"><break time="${p.pausa}ms"/>${esc(p.texto)}</voice>`).join("")}</speak>` : `<speak version="1.0" xml:lang="zh-CN"><voice name="${VOZ}">${LENTO ? `<prosody rate="-20%">${esc(texto)}</prosody>` : esc(texto)}</voice></speak>`;
  for (let intento = 0; intento < 6; intento++) {
    const r = await fetch(`https://${AZ_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": AZ_KEY,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
        "User-Agent": "chinese-lesson-generador",
      },
      body: ssml,
    });
    if (r.ok) return Buffer.from(await r.arrayBuffer());
    if (r.status === 429 || r.status >= 500) {
      const seg = Number(r.headers.get("retry-after")) || 15 * (intento + 1);
      console.log(`  Azure ${r.status}: espero ${seg} s`);
      await espera(seg * 1000);
      continue;
    }
    throw new Error(`Azure ${r.status}: ${(await r.text()).slice(0, 150)}`);
  }
  throw new Error("Azure no respondió tras 6 intentos.");
}

let hechosAhora = 0, fallos = 0, bytesTotal = 0;
for (const [h, v] of pendientes) {
  const t0 = Date.now();
  try {
    const mp3 = await sintetizar(v);
    const subir = await fetch(`${SUPA_URL}/storage/v1/object/audio/azure/${VOZ_CLAVE}/${h}.mp3`, {
      method: "POST",
      headers: { ...cab, "Content-Type": "audio/mpeg", "x-upsert": "true" },
      body: mp3,
    });
    if (!subir.ok) throw new Error(`Storage ${subir.status}: ${(await subir.text()).slice(0, 150)}`);
    const reg = await fetch(`${SUPA_URL}/rest/v1/audios_voz`, {
      method: "POST",
      headers: { ...cab, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({ voz: VOZ_CLAVE, texto_hash: h, texto: v.texto, bytes: mp3.length }),
    });
    if (!reg.ok) throw new Error(`Tabla ${reg.status}: ${(await reg.text()).slice(0, 150)}`);
    hechosAhora++;
    bytesTotal += mp3.length;
    if (hechosAhora % 25 === 0 || hechosAhora === pendientes.length) console.log(`  ${hechosAhora}/${pendientes.length}`);
  } catch (e) {
    fallos++;
    console.error(`FALLÓ "${v.texto}" [${h}]: ${e.message}`);
    if (fallos >= 5) {
      console.error("Demasiados fallos seguidos: paro. Vuelve a ejecutar para reanudar.");
      break;
    }
  }
  const resto = intervalo - (Date.now() - t0);
  if (resto > 0) await espera(resto);
}
console.log(`\nListo: ${hechosAhora} generados, ${fallos} fallos, ${(bytesTotal / 1024).toFixed(0)} KB subidos.`);
process.exit(fallos ? 1 : 0);

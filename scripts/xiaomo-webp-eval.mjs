// Evalúa y aplica la compresión de los WebP animados de Xiaomo.
//
//   node scripts/xiaomo-webp-eval.mjs [animación…] [--out carpeta]
//       Evalúa variantes (recompresión, resolución, fotogramas) contra el original y
//       escribe los candidatos en la carpeta de salida. NO reemplaza nada.
//
//   node scripts/xiaomo-webp-eval.mjs [animación…] --publish [--quality 75]
//       Publica la recompresión: guarda el original aprobado (una sola vez) en
//       design/xiaomo/motion-originals/ y escribe la versión comprimida en public/.
//       Siempre parte del ORIGINAL (nunca recomprime una versión ya comprimida) y
//       aborta sin escribir nada si cambia la resolución, la transparencia, el
//       número de fotogramas, sus duraciones o el bucle, o si el PSNR mínimo < 40 dB.
//
// Sin nombres, usa las animaciones pesadas del manifest (usage "specific"). Usa
// `sharp`, que ya viene con Next: no añade dependencias. El PSNR es el del peor de tres
// fondos (oscuro, gris, claro), fotograma a fotograma y emparejando por tiempo. Una cifra
// no sustituye a mirar: comparar siempre a ojo (ver design/xiaomo/OPTIMIZACION.md).
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import sharp from "sharp";

const args = process.argv.slice(2);
const take = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const publishAt = args.indexOf("--publish");
const publish = publishAt >= 0;
if (publish) args.splice(publishAt, 1);
const quality = Number(take("--quality") ?? 75);
const out = take("--out") ?? "tests/.results/xiaomo-webp";
const MIN_PSNR = 40;

const manifest = JSON.parse(readFileSync("public/mascot/xiaomo/manifest.json", "utf8"));
const frameAnimations = manifest.motion.frameAnimations;
const names = args.length ? args : Object.keys(frameAnimations).filter((k) => frameAnimations[k].usage === "specific");
if (!publish) mkdirSync(out, { recursive: true });

async function decode(buf) {
  const { data, info } = await sharp(buf, { animated: true }).raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.pageHeight, n = info.pages, size = w * h * 4;
  const md = await sharp(buf, { animated: true }).metadata();
  return { frames: Array.from({ length: n }, (_, i) => ({ w, h, buf: data.subarray(i * size, (i + 1) * size) })), delay: md.delay, loop: md.loop ?? 0, alpha: md.hasAlpha };
}
const encode = (fs, delay, loop, opts) =>
  sharp(Buffer.concat(fs.map((f) => f.buf)), { raw: { width: fs[0].w, height: fs[0].h * fs.length, channels: 4, pageHeight: fs[0].h } })
    .webp({ ...opts, loop, delay, effort: 6, smartSubsample: true }).toBuffer();
const resize = (fs, px) => Promise.all(fs.map(async (f) => ({ w: px, h: px, buf: await sharp(f.buf, { raw: { width: f.w, height: f.h, channels: 4 } }).resize(px, px, { kernel: "lanczos3" }).raw().toBuffer() })));
function psnr(a, b, bg) {
  let se = 0;
  for (let i = 0; i < a.length; i += 4) {
    const x = a[i + 3] / 255, y = b[i + 3] / 255;
    for (let c = 0; c < 3; c++) se += (a[i + c] * x + bg * (1 - x) - (b[i + c] * y + bg * (1 - y))) ** 2;
  }
  const mse = se / ((a.length / 4) * 3);
  return mse === 0 ? 99 : 10 * Math.log10(65025 / mse);
}
const worst = (a, b) => Math.min(psnr(a, b, 30), psnr(a, b, 128), psnr(a, b, 245));
const starts = (d) => { let t = 0; return d.map((x) => { const s = t; t += x; return s; }); };
const quant = { quality, alphaQuality: 90 };

function measure(o, d, dec) {
  const os = starts(o.delay), ds = starts(d.delay);
  const at = (i) => { let k = 0; while (k + 1 < ds.length && ds[k + 1] <= os[i] + 1e-6) k++; return Math.min(k, dec.length - 1); };
  const ps = o.frames.map((f, i) => worst(f.buf, dec[at(i)].buf));
  return { mean: ps.reduce((s, x) => s + x, 0) / ps.length, min: Math.min(...ps) };
}

for (const name of names) {
  const target = frameAnimations[name].src.replace(/^\//, "public/");
  const designCopy = `design/xiaomo/motion-originals/${name}.webp`;
  // La fuente es siempre el original aprobado: el de design/ si ya está guardado.
  const source = existsSync(designCopy) ? designCopy : target;
  const orig = readFileSync(source);
  const o = await decode(orig);
  const n = o.frames.length, S = o.frames[0].w;

  if (publish) {
    const buf = await encode(o.frames, o.delay, o.loop, quant);
    const d = await decode(buf);
    const problems = [];
    if (d.frames.length !== n) problems.push(`fotogramas ${d.frames.length} ≠ ${n}`);
    if (d.frames[0].w !== S || d.frames[0].h !== o.frames[0].h) problems.push("cambió la resolución");
    if (JSON.stringify(d.delay) !== JSON.stringify(o.delay)) problems.push("cambiaron las duraciones de los fotogramas");
    if (d.loop !== o.loop) problems.push(`bucle ${d.loop} ≠ ${o.loop}`);
    if (!d.alpha) problems.push("se perdió la transparencia");
    const m = problems.length ? { mean: 0, min: 0 } : measure(o, d, d.frames);
    if (m.min < MIN_PSNR) problems.push(`PSNR mínimo ${m.min.toFixed(1)} dB < ${MIN_PSNR} dB`);
    if (problems.length) { console.error(`✗ ${name}: no se publica (${problems.join("; ")})`); process.exitCode = 1; continue; }
    if (!existsSync(designCopy)) { mkdirSync(dirname(designCopy), { recursive: true }); copyFileSync(target, designCopy); }
    writeFileSync(target, buf);
    console.log(`✓ ${name}: ${(orig.length / 1024).toFixed(0)} KB → ${(buf.length / 1024).toFixed(0)} KB (−${(100 - (buf.length / orig.length) * 100).toFixed(0)} %), ${n} fotogramas, ${S} px, PSNR medio ${m.mean.toFixed(1)} / mín. ${m.min.toFixed(1)} dB; original en ${designCopy}`);
    console.log(`  manifest: "bytes": ${buf.length}, "originalBytes": ${orig.length}`);
    continue;
  }

  const keep = o.frames.map((_, i) => i).filter((i) => i % 2 === 0 || i === n - 1);
  const halfDelay = keep.map((idx, k) => o.delay.slice(idx, keep[k + 1] ?? n).reduce((s, x) => s + x, 0));
  const variants = {
    "q85": { fs: o.frames, delay: o.delay, opts: { quality: 85, alphaQuality: 90 } },
    "q75": { fs: o.frames, delay: o.delay, opts: { quality: 75, alphaQuality: 90 } },
    "q65": { fs: o.frames, delay: o.delay, opts: { quality: 65, alphaQuality: 90 } },
    "384px": { fs: await resize(o.frames, 384), delay: o.delay, opts: { quality: 80, alphaQuality: 90 }, px: 384 },
    "256px": { fs: await resize(o.frames, 256), delay: o.delay, opts: { quality: 80, alphaQuality: 90 }, px: 256 },
    "mitad de fotogramas": { fs: keep.map((i) => o.frames[i]), delay: halfDelay, opts: { quality: 80, alphaQuality: 90 } },
  };
  console.log(`\n${name}: ${n} fotogramas, ${S}px, ${(orig.length / 1024).toFixed(0)} KB (original: ${source})`);
  console.log("variante".padEnd(22), "KB".padStart(6), "ahorro".padStart(7), "PSNR media".padStart(11), "PSNR mín".padStart(9));
  for (const [vn, v] of Object.entries(variants)) {
    const buf = await encode(v.fs, v.delay, o.loop, v.opts);
    const d = await decode(buf);
    const m = measure(o, d, v.px ? await resize(d.frames, S) : d.frames);
    console.log(vn.padEnd(22), (buf.length / 1024).toFixed(0).padStart(6), `${(100 - (buf.length / orig.length) * 100).toFixed(0)}%`.padStart(7), m.mean.toFixed(1).padStart(11), m.min.toFixed(1).padStart(9));
    writeFileSync(`${out}/${name}.${vn.replace(/[^a-z0-9]+/gi, "_")}.webp`, buf);
  }
}
if (!publish) console.log(`\nCandidatos en ${out}/ (no se reemplazó nada).`);

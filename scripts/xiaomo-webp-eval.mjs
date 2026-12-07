// Evalúa cuánto se podría aligerar un WebP animado de Xiaomo sin dañar su calidad.
// NO reemplaza nada: escribe los candidatos en una carpeta de salida y mide contra
// el original (PSNR del peor de tres fondos, emparejando fotogramas por tiempo).
// Uso:  node scripts/xiaomo-webp-eval.mjs [animación…] [--out carpeta]
// Sin nombres, evalúa las pesadas del manifest (usage "specific"). Usa `sharp`,
// que ya viene con Next; no añade dependencias. Referencia de lectura: PSNR ≥ 40 dB
// y diferencia amplificada sin estructura = indistinguible; comparar siempre a ojo.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const args = process.argv.slice(2);
const outAt = args.indexOf("--out");
const out = outAt >= 0 ? args.splice(outAt, 2)[1] : "tests/.results/xiaomo-webp";
const manifest = JSON.parse(readFileSync("public/mascot/xiaomo/manifest.json", "utf8"));
const frames = manifest.motion.frameAnimations;
const names = args.length ? args : Object.keys(frames).filter((k) => frames[k].usage === "specific");
mkdirSync(out, { recursive: true });

async function decode(buf) {
  const { data, info } = await sharp(buf, { animated: true }).raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.pageHeight, n = info.pages, size = w * h * 4;
  const md = await sharp(buf, { animated: true }).metadata();
  return { frames: Array.from({ length: n }, (_, i) => ({ w, h, buf: data.subarray(i * size, (i + 1) * size) })), delay: md.delay, loop: md.loop ?? 0 };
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

for (const name of names) {
  const file = frames[name].src.replace(/^\//, "public/");
  const orig = readFileSync(file);
  const o = await decode(orig);
  const n = o.frames.length, S = o.frames[0].w;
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
  console.log(`\n${name}: ${n} fotogramas, ${S}px, ${(orig.length / 1024).toFixed(0)} KB (original)`);
  console.log("variante".padEnd(22), "KB".padStart(6), "ahorro".padStart(7), "PSNR media".padStart(11), "PSNR mín".padStart(9));
  for (const [vn, v] of Object.entries(variants)) {
    const buf = await encode(v.fs, v.delay, o.loop, v.opts);
    const d = await decode(buf);
    const dec = v.px ? await resize(d.frames, S) : d.frames;
    const os = starts(o.delay), ds = starts(d.delay);
    const at = (i) => { let k = 0; while (k + 1 < ds.length && ds[k + 1] <= os[i] + 1e-6) k++; return Math.min(k, dec.length - 1); };
    const ps = o.frames.map((f, i) => worst(f.buf, dec[at(i)].buf));
    console.log(vn.padEnd(22), (buf.length / 1024).toFixed(0).padStart(6), `${(100 - (buf.length / orig.length) * 100).toFixed(0)}%`.padStart(7),
      (ps.reduce((s, x) => s + x, 0) / ps.length).toFixed(1).padStart(11), Math.min(...ps).toFixed(1).padStart(9));
    writeFileSync(`${out}/${name}.${vn.replace(/[^a-z0-9]+/gi, "_")}.webp`, buf);
  }
}
console.log(`\nCandidatos en ${out}/ (no se reemplazó nada).`);

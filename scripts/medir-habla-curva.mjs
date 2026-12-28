// Alternativa a Azure para el tono: alinea el audio con la referencia de Xiaoxiao por el timbre (log-mel + DTW)
// y compara la altura de la voz a lo largo de la alineación. Trabaja con los WAV de medir-habla-azure.mjs.
// Uso: node scripts/medir-habla-curva.mjs <carpeta>
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
const dir = process.argv[2], SR = 16000, HOP = 160, N = 512, B = 20;
const mel = (f) => 2595 * Math.log10(1 + f / 700), inv = (m) => 700 * (10 ** (m / 2595) - 1);
const edges = Array.from({ length: B + 2 }, (_, i) => inv(mel(100) + ((mel(7000) - mel(100)) * i) / (B + 1)) / (SR / N));
const cos = [], sin = []; for (let i = 0; i < N; i++) { cos.push(Math.cos((2 * Math.PI * i) / N)); sin.push(Math.sin((2 * Math.PI * i) / N)); }
function fft(re, im) {
  for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } }
  for (let len = 2; len <= N; len <<= 1) for (let i = 0; i < N; i += len) for (let k = 0; k < len / 2; k++) {
    const w = (k * N) / len, a = i + k, b = a + len / 2, x = re[b] * cos[w] + im[b] * sin[w], y = im[b] * cos[w] - re[b] * sin[w];
    re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; }
}
function analyse(path) {
  const b = readFileSync(path), x = Float32Array.from({ length: (b.length - 44) >> 1 }, (_, i) => b.readInt16LE(44 + i * 2) / 32768);
  const frames = [];
  for (let s = 0; s + 640 <= x.length; s += HOP) {
    const re = new Float64Array(N), im = new Float64Array(N); let e = 0;
    for (let i = 0; i < 400; i++) { re[i] = x[s + i] * (0.5 - 0.5 * cos[Math.round((i * N) / 400) % N]); e += x[s + i] ** 2; }
    fft(re, im);
    const m = []; for (let k = 0; k < B; k++) { let v = 1e-7; for (let f = Math.ceil(edges[k]); f < edges[k + 2]; f++) v += (re[f] ** 2 + im[f] ** 2) * (f < edges[k + 1] ? (f - edges[k]) / (edges[k + 1] - edges[k]) : (edges[k + 2] - f) / (edges[k + 2] - edges[k + 1])); m.push(Math.log(v)); }
    // Autocorrelación normalizada, 70–420 Hz; el primer pico casi tan alto como el mayor evita saltos de octava.
    let f0 = 0; if (e / 400 > 1e-5) {
      const c = []; let best = 0;
      for (let l = 38; l <= 228; l++) { let a = 0, p = 0, q = 0; for (let i = 0; i < 400; i++) { const u = x[s + i], v = x[s + i + l] ?? 0; a += u * v; p += u * u; q += v * v; } c[l] = a / Math.sqrt(p * q + 1e-12); best = Math.max(best, c[l]); }
      if (best > 0.6) for (let l = 39; l < 228; l++) if (c[l] > 0.88 * best && c[l] >= c[l - 1] && c[l] >= c[l + 1]) { f0 = SR / l; break; }
    }
    frames.push({ m, st: f0 ? 12 * Math.log2(f0 / 100) : null });
  }
  for (let k = 0; k < B; k++) { const mu = frames.reduce((a, f) => a + f.m[k], 0) / frames.length, sd = Math.sqrt(frames.reduce((a, f) => a + (f.m[k] - mu) ** 2, 0) / frames.length) || 1; frames.forEach((f) => (f.m[k] = (f.m[k] - mu) / sd)); }
  const v = frames.map((f) => f.st).filter((z) => z !== null).sort((a, b) => a - b), med = v[v.length >> 1], range = Math.max(4, v[Math.floor(v.length * 0.9)] - v[Math.floor(v.length * 0.1)]);
  return { frames, med, range };
}
// Diferencia media de altura (semitonos) en los cuadros alineados con voz, sin el desplazamiento entre voces.
function distance(ref, a) {
  const R = ref.frames, A = a.frames, D = R.map(() => new Float64Array(A.length).fill(Infinity)), P = R.map(() => new Uint8Array(A.length));
  for (let i = 0; i < R.length; i++) for (let j = 0; j < A.length; j++) {
    let d = 0; for (let k = 0; k < B; k++) d += (R[i].m[k] - A[j].m[k]) ** 2; d = Math.sqrt(d);
    if (!i && !j) { D[0][0] = d; continue; }
    const c = [i && j ? D[i - 1][j - 1] + d : Infinity, i ? D[i - 1][j] + d : Infinity, j ? D[i][j - 1] + d : Infinity], m = Math.min(...c); D[i][j] = m; P[i][j] = c.indexOf(m);
  }
  const pairs = []; for (let i = R.length - 1, j = A.length - 1; ; ) { if (R[i].st !== null && A[j].st !== null) pairs.push([R[i].st, A[j].st]); if (!i && !j) break; const p = P[i][j]; if (p !== 2) i--; if (p !== 1) j--; }
  if (pairs.length < 8) return Infinity;
  const diff = pairs.map(([r, s]) => r - s).sort((x, y) => x - y), off = diff[diff.length >> 1];
  return pairs.reduce((s, [r, q]) => s + Math.min(10, Math.abs(r - q - off)), 0) / pairs.length;
}
const files = readdirSync(dir).filter((f) => f.endsWith(".wav")), all = new Map(files.map((f) => [f.slice(0, -4), analyse(join(dir, f))]));
const REF = "Xiaoxiao", rows = [];
for (const [name, a] of all) {
  const [voice, word, variant] = name.split("-"); if (voice === REF) continue;
  const d = {}; for (const v of ["bien", "mal1", "mal2"]) if (all.has(`${REF}-${word}-${v}`)) d[v] = distance(all.get(`${REF}-${word}-${v}`), a);
  rows.push({ voice, word, variant, d, near: Object.entries(d).sort((x, y) => x[1] - y[1])[0][0] });
}
console.log("¿Xiaoxiao cambió el tono de verdad? distancia de cada variante a la buena:");
for (const [n, a] of all) { const [v, w, k] = n.split("-"); if (v === REF && k !== "bien") process.stdout.write(`${w} ${k} ${distance(all.get(`${REF}-${w}-bien`), a).toFixed(1)} · `); }
const ok = rows.filter((r) => r.variant === "bien"), bad = rows.filter((r) => r.variant !== "bien");
console.log("\n\nMétodo A, umbral sobre la distancia a la buena:");
for (const t of [1, 1.5, 2, 2.5, 3, 3.5, 4]) console.log(`  ${t}: buenas aceptadas ${ok.filter((r) => r.d.bien <= t).length}/${ok.length} · malas atrapadas ${bad.filter((r) => r.d.bien > t).length}/${bad.length}`);
console.log("Método B, la referencia más cercana (buena, tono 1 mal, tono 2 mal):");
for (const v of [...new Set(rows.map((r) => r.voice))]) { const o = ok.filter((r) => r.voice === v), b = bad.filter((r) => r.voice === v); console.log(`  ${v}: buenas ${o.filter((r) => r.near === "bien").length}/${o.length} · malas atrapadas ${b.filter((r) => r.near !== "bien").length}/${b.length} · sílaba exacta ${b.filter((r) => r.near === r.variant).length}/${b.length}`); }
console.log(`  total: buenas ${ok.filter((r) => r.near === "bien").length}/${ok.length} · malas ${bad.filter((r) => r.near !== "bien").length}/${bad.length} · sílaba exacta ${bad.filter((r) => r.near === r.variant).length}/${bad.length}`);
console.log("Errores de B:", rows.filter((r) => (r.near === "bien") !== (r.variant === "bien")).map((r) => `${r.voice}-${r.word}-${r.variant}`).join(" "));

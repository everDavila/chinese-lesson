// ¿Cuánto rinde comprobar lo que ya se sabe antes de enseñarlo? Compara formas de hacerlo con los mismos minutos,
// con las reglas reales de la clase y del repaso (BRIEF-PALABRAS-YA-SABIDAS.md). Modelo para comparar, no predicción.
// Uso: node --experimental-strip-types --no-warnings scripts/simular-comprobacion.mjs [días=90]
import { readFileSync } from "node:fs";
import { buildPlan } from "../src/lib/class-plan.ts";
import { nextState } from "../src/lib/srs.ts";
import { batchOf, inStudyOrder } from "../src/lib/study-order.ts";

const DAYS = Number(process.argv[2] ?? 90);
const DAY = 86_400_000;
const RUNS = 20;
/** Segundos por pregunta de comprobar. */
const CHECK = 8;
/** Acierta de suerte una que no sabe: 1 de 4, si la mitad de las veces no toca «No la sé». */
const LUCKY = 0.125;
const words = [1, 2, 3].flatMap((level) => {
  const file = JSON.parse(readFileSync(new URL(`../contenido/hsk3-level${level}.json`, import.meta.url), "utf8"));
  return inStudyOrder(file.words ?? file, (w) => w.sourceOrder).map((w) => ({ senseId: `${level}-${w.sourceOrder}`, level, batch: batchOf(w.sourceOrder) }));
});
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };

/** mode: "no" | "golpe" (todo HSK 1 a 3 los primeros días) | "poco" (unas pocas antes de las nuevas). back: días hasta que vuelve la acertada. */
function run({ minutes, knows, mode, back, seed }) {
  const random = rng(seed);
  const known = new Set(words.filter((w) => random() < knows[w.level - 1]).map((w) => w.senseId));
  const states = new Map();
  const missed = new Set();
  const lucky = new Set();
  let asked = 0, taught = 0, repeated = 0, found = 0, questions = 0;
  const perClass = minutes === 15 ? 12 : 24;
  const ask = (count, now) => {
    for (const w of words.filter((x) => !states.has(x.senseId) && !missed.has(x.senseId)).slice(0, count)) {
      questions++;
      const knew = known.has(w.senseId);
      if (!knew && random() >= LUCKY) { missed.add(w.senseId); continue; }
      if (!knew) lucky.add(w.senseId); else found++;
      states.set(w.senseId, { stage: "mastered", intervalDays: 30, lastOutcome: "known", dueAt: now + back * (0.8 + random() * 0.4) * DAY });
    }
  };
  for (let d = 0; d < DAYS; d++) {
    const now = (d + 1) * DAY + (random() - 0.5) * 3_600_000;
    if (mode === "golpe" && asked < words.length) { const n = Math.floor((minutes * 60) / CHECK); ask(n, now); asked += n; continue; }
    const due = [...states].filter(([, s]) => s.dueAt && s.dueAt <= now).sort((a, b) => a[1].dueAt - b[1].dueAt).map(([id]) => id);
    const plan0 = buildPlan({ minutes, overdue: due, fresh: words.filter((w) => !states.has(w.senseId)), recent: [], last: null, grammar: () => null, tasks: () => [] });
    const room = plan0.newSenses.length;
    let used = 0;
    if (mode === "poco" && room && missed.size < room) { const before = questions; ask(perClass, now); used = questions - before; }
    // Con «poco», las nuevas son solo las que falló al comprobar.
    const fresh = mode === "poco" ? words.filter((w) => missed.has(w.senseId)).slice(0, room).map((w) => w.senseId) : plan0.newSenses;
    // Todos gastan lo mismo: los minutos de comprobar que no se usan, y los de las nuevas que faltan, van a repaso.
    const base = plan0.blocks.find((b) => b.kind === "repaso")?.senses?.length ?? 0;
    const cards = base + Math.floor(((perClass - used) * CHECK + (room - fresh.length) * 40) / 20);
    for (const id of due.slice(0, cards)) {
      // La que ya sabía la marca «Ya la sé» en cuanto le sale; la que acertó de suerte la falla.
      const outcome = known.has(id) ? "known" : lucky.delete(id) ? "wrong" : random() < 0.8 ? "correct" : "wrong";
      const next = nextState(states.get(id), outcome, null, new Date(now));
      states.set(id, { ...next, dueAt: next.dueAt?.getTime() ?? null, lastOutcome: next.keepKnown ? "known" : outcome });
    }
    for (const id of fresh) { missed.delete(id); if (known.has(id)) repeated++; else taught++; states.set(id, { stage: "seen", intervalDays: 0, dueAt: now + (random() < 0.8 ? DAY : 0) }); }
  }
  return { aprendidasNuevas: taught, enseñadasQueYaSabía: repeated, reconocidas: found, preguntas: questions, suerteSinDetectar: lucky.size };
}

const rows = [];
for (const [name, knows] of [["casi nada", [0.2, 0.05, 0]], ["medio HSK 1", [0.5, 0.2, 0.05]], ["casi todo HSK 1, medio 2", [0.85, 0.5, 0.15]]])
  for (const minutes of [15, 30]) for (const [label, mode, back] of [["no", "no", 30], ["todo de golpe", "golpe", 30], ["de a pocas, vuelve a 30 d", "poco", 30], ["de a pocas, vuelve a 60 d", "poco", 60]]) {
    const all = Array.from({ length: RUNS }, (_, i) => run({ minutes, knows, mode, back, seed: i + 1 }));
    rows.push({ alumno: name, min: minutes, comprueba: label, ...Object.fromEntries(Object.keys(all[0]).map((k) => [k, Math.round(all.reduce((n, r) => n + r[k], 0) / RUNS)])) });
  }
console.log(`${DAYS} días, mismos minutos, media de ${RUNS} alumnos simulados`);
console.table(rows);

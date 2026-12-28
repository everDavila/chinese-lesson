// Simula «Tu clase de hoy» muchos días seguidos con las reglas reales (class-plan.ts y srs.ts), sin base ni red.
// Es un modelo: el alumno acierta al azar con una probabilidad fija y valora siempre «Bien». Sirve para comparar
// reglas (se cambia class-plan.ts o srs.ts y se vuelve a correr), no para predecir a una persona.
// Uso: node --experimental-strip-types --no-warnings scripts/simular-clases.mjs [días=90]
import { readFileSync } from "node:fs";
import { buildPlan } from "../src/lib/class-plan.ts";
import { nextState } from "../src/lib/srs.ts";
import { batchOf, inStudyOrder } from "../src/lib/study-order.ts";

const DAYS = Number(process.argv[2] ?? 90);
const DAY = 86_400_000;
const RUNS = 10;
const words = [1, 2, 3].flatMap((level) => {
  const file = JSON.parse(readFileSync(new URL(`../contenido/hsk3-level${level}.json`, import.meta.url), "utf8"));
  return inStudyOrder(file.words ?? file, (w) => w.sourceOrder).map((w) => ({ senseId: `${level}-${w.sourceOrder}`, level, batch: batchOf(w.sourceOrder) }));
});
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
const START = Date.parse("2027-01-04T13:00:00Z"); // 8:00 en Lima

function run({ minutes, accuracy, attend, seed }) {
  const random = rng(seed);
  const states = new Map();
  let reviews = 0, noNew = 0, peak = 0, classes = 0, first300 = null;
  for (let d = 0; d < DAYS; d++) {
    if (random() > attend) continue;
    classes++;
    const now = START + d * DAY + (random() - 0.5) * 3_600_000; // media hora antes o después
    const due = [...states].filter(([, s]) => s.dueAt && s.dueAt <= now).sort((a, b) => a[1].dueAt - b[1].dueAt).map(([id]) => id);
    peak = Math.max(peak, due.length);
    const plan = buildPlan({ minutes, overdue: due, fresh: words.filter((w) => !states.has(w.senseId)), recent: [], last: null, grammar: () => null, tasks: () => [] });
    const review = plan.blocks.find((b) => b.kind === "repaso")?.senses ?? [];
    let t = now;
    for (const id of review) {
      reviews++;
      t += 20_000;
      const next = nextState(states.get(id), random() < accuracy ? "correct" : "wrong", null, new Date(t));
      states.set(id, { ...next, dueAt: next.dueAt?.getTime() ?? null });
    }
    if (!plan.newSenses.length) noNew++;
    for (const senseId of plan.newSenses) { t += 40_000; states.set(senseId, { stage: "seen", intervalDays: 0, dueAt: random() < accuracy ? t + DAY : t }); }
    if (first300 === null && states.size >= 300) first300 = d + 1;
  }
  return { vistas: states.size, dominadas: [...states.values()].filter((s) => s.stage === "mastered").length, repasosPorClase: reviews / classes, clasesSinNuevas: noNew / classes, colaMaxima: peak, dia300: first300 ?? NaN };
}

const rows = [];
for (const minutes of [15, 30, 60]) for (const accuracy of [0.7, 0.85, 0.95]) for (const attend of [1, 0.7]) {
  const all = Array.from({ length: RUNS }, (_, i) => run({ minutes, accuracy, attend, seed: i + 1 }));
  const mean = (k) => { const v = all.map((r) => r[k]).filter(Number.isFinite); return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : "—"; };
  rows.push({ min: minutes, acierto: accuracy, asiste: attend, ...Object.fromEntries(Object.keys(all[0]).map((k) => [k, mean(k)])) });
}
console.log(`${DAYS} días, ${words.length} palabras, media de ${RUNS} alumnos simulados`);
console.table(rows);

// Simula «Tu clase de hoy» muchos días seguidos con las reglas reales (class-plan.ts y srs.ts), sin base ni red.
// Es un modelo: el alumno acierta al azar con una probabilidad fija y valora siempre «Bien». Sirve para comparar
// reglas (se cambia class-plan.ts o srs.ts y se vuelve a correr), no para predecir a una persona.
// Uso: node --experimental-strip-types --no-warnings scripts/simular-clases.mjs [días=90]
import { readFileSync } from "node:fs";
import { buildPlan, earQueue, JUST_LEARNED_DAYS, reviewQueue } from "../src/lib/class-plan.ts";
import { afterOtherMiss, nextState, NOT_READING } from "../src/lib/srs.ts";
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

function run({ minutes, accuracy, attend, backlog, seed }) {
  const random = rng(seed);
  const states = new Map();
  const firstReview = new Map();
  const heard = [], learned = new Map(), touched = new Map();
  // Como en class-data.ts: lo último que tocó primero, y al final lo que ya domina o dijo saber.
  const waiting = () => [...touched].sort((a, b) => Number(states.get(a[0]).stage === "mastered") - Number(states.get(b[0]).stage === "mastered") || b[1] - a[1]).map(([id]) => id);
  // Con `backlog`, empieza con palabras vistas hace tiempo y nunca oídas, y cada clase da por sabidas unas cuantas.
  for (let i = 0; i < backlog; i++) { states.set(`x${i}`, { stage: "fragile", intervalDays: 1, dueAt: START - (i + 1) * 3_600_000 }); touched.set(`x${i}`, START - 20 * DAY); }
  let lost = 0, resets = 0, reviews = 0, noNew = 0, peak = 0, classes = 0, first300 = null;
  for (let d = 0; d < DAYS; d++) {
    if (random() > attend) continue;
    classes++;
    const now = START + d * DAY + (random() - 0.5) * 3_600_000; // media hora antes o después
    // Con SOLO_ATRASO=1, lo más atrasado primero y nada más, como hasta el 2026-12-29.
    const justLearned = new Set(process.env.SOLO_ATRASO ? [] : [...learned].filter(([, l]) => l >= d - JUST_LEARNED_DAYS).map(([id]) => id));
    const due = reviewQueue([...states].flatMap(([id, s]) => (s.dueAt ? [{ id, dueAt: s.dueAt }] : [])), justLearned, now);
    if (backlog && d < 40) for (let i = 0; i < 9; i++) { const id = `k${d}-${i}`; states.set(id, { stage: "mastered", intervalDays: 30, dueAt: now + (24 + random() * 12) * DAY, lastOutcome: "known" }); touched.set(id, now); }
    peak = Math.max(peak, due.length);
    const plan = buildPlan({ minutes, overdue: due, fresh: words.filter((w) => !states.has(w.senseId)), recent: [...touched].filter(([, at]) => at > now - 7 * DAY).sort((a, b) => b[1] - a[1]).map(([id]) => id), ear: earQueue(waiting(), heard, now), last: null, grammar: () => null, tasks: () => [] });
    const review = plan.blocks.find((b) => b.kind === "repaso")?.senses ?? [];
    let t = now;
    for (const id of review) {
      if (learned.has(id) && !firstReview.has(id)) firstReview.set(id, d - learned.get(id));
      reviews++;
      touched.set(id, t);
      t += 20_000;
      const next = nextState(states.get(id), random() < accuracy ? "correct" : "wrong", null, new Date(t));
      states.set(id, { ...next, dueAt: next.dueAt?.getTime() ?? null });
    }
    if (!plan.newSenses.length) noNew++;
    for (const senseId of plan.newSenses) { t += 40_000; learned.set(senseId, d); touched.set(senseId, t); states.set(senseId, { stage: "seen", intervalDays: 0, dueAt: random() < accuracy ? t + DAY : t }); }
    // De oído acierta algo menos que leyendo.
    for (const b of plan.blocks) if (b.kind === "escuchar" || b.kind === "frases") for (const senseId of b.senses) {
      t += 15_000;
      const hit = random() < accuracy - 0.1;
      heard.push({ senseId, hit, at: new Date(t).toISOString(), d });
      const s = states.get(senseId);
      // Acertar algo vencido lo pasa a mañana (markStudied). Con FALLO_REINICIA=1, fallar de oído, al ordenar o al teclear reinicia la tarjeta de lectura, como al principio.
      if (hit) { if (s?.dueAt && s.dueAt <= t) states.set(senseId, { ...s, dueAt: t + DAY }); }
      else if (s) {
        const next = process.env.FALLO_REINICIA ? nextState(s, "wrong", null, new Date(t)) : afterOtherMiss(s, new Date(t));
        if (next && s.intervalDays >= 7) lost++;
        if (next) states.set(senseId, { ...next, dueAt: next.dueAt.getTime() });
      }
    }
    // Los que se responden sin oír: «Completar» es leerla y sí reinicia; «Ordenar» y «Teclear», no (NOT_READING).
    for (const b of plan.blocks) if (["completar", "ordenar", "teclear"].includes(b.kind)) for (const senseId of b.senses) {
      t += 20_000;
      const hit = random() < accuracy - 0.1;
      const s = states.get(senseId);
      if (hit) { if (s?.dueAt && s.dueAt <= t) states.set(senseId, { ...s, dueAt: t + DAY }); }
      else if (s) {
        const next = !process.env.FALLO_REINICIA && NOT_READING.includes(b.kind) ? afterOtherMiss(s, new Date(t)) : nextState(s, "wrong", null, new Date(t));
        if (next && s.intervalDays >= 1) resets++;
        if (next) states.set(senseId, { ...next, dueAt: next.dueAt.getTime() });
      }
    }
    if (first300 === null && states.size >= 300) first300 = d + 1;
  }
  // Las que aprendió hace dos semanas o más: cuántas volvió a oír otro día, y cuántas al menos dos días.
  const old = [...learned].filter(([, d]) => d <= DAYS - 14);
  const later = (id, d) => new Set(heard.filter((h) => h.senseId === id && h.d > d).map((h) => h.d)).size;
  const again = old.map(([id, d]) => later(id, d));
  const share = (n) => (100 * again.filter((x) => x >= n).length) / old.length;
  // Lo aprendido la primera semana, con la cola entera por delante: días hasta volver a verlo en la tarjeta.
  const early = [...learned].filter(([, l]) => l < 7).map(([id]) => firstReview.get(id) ?? DAYS);
  const mean = early.reduce((a, b) => a + b, 0) / early.length;
  return { reiniciosPorClase: resets / classes, primerRepaso: mean, alDiaSiguiente: (100 * early.filter((x) => x <= 1).length) / early.length, dominadasPerdidas: lost, oidasOtroDia: share(1), oidasDosDias: share(2), oidasTresDias: share(3), vistas: states.size, dominadas: [...states.values()].filter((s) => s.stage === "mastered").length, repasosPorClase: reviews / classes, clasesSinNuevas: noNew / classes, colaMaxima: peak, dia300: first300 ?? NaN };
}

const rows = [];
for (const minutes of [15, 30, 60]) for (const accuracy of [0.7, 0.85, 0.95]) for (const attend of [1, 0.7]) for (const backlog of [0, 96]) {
  const all = Array.from({ length: RUNS }, (_, i) => run({ minutes, accuracy, attend, backlog, seed: i + 1 }));
  const mean = (k) => { const v = all.map((r) => r[k]).filter(Number.isFinite); return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : "—"; };
  rows.push({ min: minutes, acierto: accuracy, asiste: attend, atraso: backlog, ...Object.fromEntries(Object.keys(all[0]).map((k) => [k, mean(k)])) });
}
console.log(`${DAYS} días, ${words.length} palabras, media de ${RUNS} alumnos simulados`);
console.table(rows);

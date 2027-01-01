import assert from "node:assert/strict";
import { test } from "node:test";
import level1 from "../../contenido/hsk3-level1.json" with { type: "json" };
import batches1 from "../../contenido/tandas-hsk1.json" with { type: "json" };
import { grammarPoint, toAnswerRow } from "../../src/lib/answer-memory.ts";
import { accuracyOnNew, buildPlan, CLASS_MINUTES, earQueue, isUnsettled, mixToAsk, newWordsToday, parsePlan, pickGrammar, pickNewWords, planMinutes, reviewedMs, reviewLimitMs, reviewQueue, settlePlan, sizeOf, unknownPieces, wordsToRetry, type ClassAnswer, type FreshWord, type PlanInput } from "../../src/lib/class-plan.ts";
import type { Task } from "../../src/lib/free-correction.ts";
import { questionsOf } from "../../src/lib/grammar-levels.ts";
import { batchOf } from "../../src/lib/study-order.ts";

const fresh = (n: number, from = 0): FreshWord[] => Array.from({ length: n }, (_, i) => ({ senseId: `w${from + i}`, level: 1, batch: { level: 1, number: Math.floor((from + i) / 10) + 1, title: `T${Math.floor((from + i) / 10) + 1}` } }));
const ids = (n: number, p: string) => Array.from({ length: n }, (_, i) => `${p}${i}`);
const task: Task = [{ hanzi: "读", pinyin: "dú", meaning: "leer" }, { hanzi: "书", pinyin: "shū", meaning: "libro" }];
const input = (over: Partial<PlanInput> = {}): PlanInput => ({ minutes: 30, overdue: [], fresh: fresh(40), recent: [], last: null, grammar: (_, n) => ({ title: "x", items: ids(n, "g"), why: "x" }), tasks: (_, n) => Array.from({ length: n }, () => task), ...over });
const kinds = (p: ReturnType<typeof buildPlan>) => p.blocks.map((b) => b.kind);

test("la clase de 30 trae una tanda entera y la de 15, media", () => {
  assert.equal(buildPlan(input()).newSenses.length, 10);
  assert.equal(buildPlan(input({ minutes: 15 })).newSenses.length, 5);
  assert.equal(buildPlan(input({ minutes: 60 })).newSenses.length, 10);
});

test("con todo lleno, cada clase cabe en lo que promete", () => {
  for (const minutes of CLASS_MINUTES) {
    const p = buildPlan(input({ minutes, overdue: ids(sizeOf(minutes, "repaso"), "o"), recent: ids(40, "r") }));
    assert.ok(planMinutes(p) <= minutes && planMinutes(p) >= minutes * 0.85, `${minutes}: ${planMinutes(p)}`);
  }
});

test("con mucho atraso la clase tampoco pasa de lo que promete", () => {
  for (const minutes of CLASS_MINUTES) for (const n of [1.5, 5]) {
    const p = buildPlan(input({ minutes, overdue: ids(sizeOf(minutes, "repaso") * n, "o"), recent: ids(40, "r") }));
    assert.ok(planMinutes(p) <= minutes && planMinutes(p) >= minutes * 0.85, `${minutes}, ${n}: ${planMinutes(p)}`);
  }
});

test("lo vencido manda: media tanda si no cabe, dos si pasa del doble, ninguna si ya no hay cómo alcanzarlo", () => {
  const at = (n: number) => buildPlan(input({ overdue: ids(n, "o") }));
  assert.equal(at(20).newSenses.length, 10);
  assert.equal(at(21).newSenses.length, 5);
  assert.match(at(31).note, /media tanda.*31 por repasar/);
  assert.equal(at(40).newSenses.length, 5);
  assert.equal(at(41).newSenses.length, 2);
  assert.match(at(41).note, /van solo 2 palabras nuevas, de .*tienes 41 por repasar/);
  assert.equal(at(300).newSenses.length, 2);
  assert.equal(at(301).newSenses.length, 0);
  assert.match(at(301).note, /no van palabras nuevas: tienes 301/);
  assert.equal(at(20).blocks[0].senses?.length, 20);
  // El rato de las nuevas que no van se va en repasar.
  assert.equal(at(35).blocks[0].senses?.length, 30);
  assert.equal(at(41).blocks[0].senses?.length, 36);
  assert.equal(at(301).blocks[0].senses?.length, 40);
  assert.ok(!kinds(at(301)).includes("nuevas"));
});

test("si en la última clase falló muchas nuevas, hoy va media; con pocas respuestas no se decide nada", () => {
  const at = (hits: number, total: number) => newWordsToday({ minutes: 30, overdue: 0, fresh: fresh(20), last: { hits, total } });
  assert.equal(at(5, 10).picked.length, 5);
  assert.match(at(5, 10).note, /5 de 10/);
  assert.equal(at(6, 10).picked.length, 10);
  assert.equal(at(0, 4).picked.length, 10);
});

test("media tanda se cierra antes de abrir otra, y un resto chico no va solo", () => {
  assert.deepEqual(pickNewWords(fresh(30, 5), 10).map((w) => w.senseId), ["w5", "w6", "w7", "w8", "w9"]);
  assert.equal(pickNewWords(fresh(30, 8), 10).length, 10);
  assert.equal(pickNewWords(fresh(3), 10).length, 3);
});

test("un bloque sin material no entra y no se rellena con nuevas", () => {
  const p = buildPlan(input({ fresh: [], recent: ids(3, "r"), grammar: () => null, tasks: () => [] }));
  assert.deepEqual(p.blocks, []);
  const q = buildPlan(input({ grammar: () => null, tasks: () => [] }));
  assert.deepEqual(kinds(q), ["nuevas", "escuchar", "completar", "ordenar", "fallos"]);
  assert.equal(q.newSenses.length, 10);
});

test("los ejercicios usan primero las de hoy y completan con la semana", () => {
  const p = buildPlan(input({ minutes: 60, recent: ids(8, "r") }));
  const fill = p.blocks.find((b) => b.kind === "completar");
  assert.equal(fill?.senses?.length, 15);
  assert.deepEqual(fill?.senses?.slice(0, 10), p.newSenses);
  assert.match(fill?.why ?? "", /Las 10 de hoy y 5 de esta semana/);
});

test("el plan guardado se vuelve a leer igual, y uno roto se rechaza", () => {
  const p = buildPlan(input({ overdue: ids(3, "o") }));
  assert.deepEqual(parsePlan(JSON.parse(JSON.stringify(p))), p);
  for (const bad of [null, {}, { ...p, blocks: [] }, { ...p, version: 2 }, { ...p, blocks: [{ kind: "otro", why: "", size: 1 }] }, { ...p, blocks: [{ kind: "frase", why: "", size: 1, tasks: [["读"]] }] }]) assert.equal(parsePlan(bad), null);
});

// ── Gramática con el contenido real ─────────────────────────────────────
const questions = questionsOf(1);
const after = (n: number) => new Set(batches1.tandas.slice(0, n).flatMap((b) => b.palabras));
const meanings = new Set(level1.words.map((w) => w.hanzi));
const grammar = (known: Set<string>, over = {}) => pickGrammar({ questions, known, explained: (p) => meanings.has(p), struggles: [], practiced: new Map(), solved: new Set(), ...over }, 4);

test("la gramática solo usa palabras que conoce, con una nueva como mucho y nunca la que se pregunta", () => {
  const found = [];
  for (let n = 1; n <= 30; n++) {
    const known = after(n);
    const g = grammar(known);
    if (!g) continue;
    found.push(n);
    assert.ok(g.items.length >= 2);
    for (const id of g.items) {
      const q = questions.find((x) => x.item.id === id);
      assert.ok(q);
      const unknown = unknownPieces(q, known);
      assert.ok(unknown.length <= 1, `${n} ${id} ${unknown}`);
      if (q.item.type === "elige") assert.ok(!unknown.includes(q.item.pieces[q.item.gap]) && !unknown.includes(q.item.wrong.piece), id);
    }
  }
  console.log(`   tandas con gramática posible: ${found.join(" ")}`);
  assert.equal(grammar(new Set()), null);
  assert.ok(found.includes(30));
});

test("manda el punto que más falla; si no, uno sin practicar; si no, el más antiguo", () => {
  const known = after(30);
  const all = [...new Set(questions.map((q) => q.point.id))];
  assert.ok(grammar(known, { struggles: ["orden-tiempo", "mei"] })?.items.every((i) => i.startsWith("mei-")));
  const practiced = new Map(all.filter((p) => p !== "dou").map((p) => [p, "2026-12-20T00:00:00Z"]));
  assert.ok(grammar(known, { practiced })?.items.every((i) => i.startsWith("dou-")));
  const old = new Map(all.map((p) => [p, p === "ma" ? "2026-12-01T00:00:00Z" : "2026-12-20T00:00:00Z"]));
  assert.ok(grammar(known, { practiced: old })?.items.every((i) => i.startsWith("ma-")));
});

test("lo ya acertado va al final", () => {
  const known = after(30);
  const one = grammar(known, { struggles: ["mei"] })?.items ?? [];
  const next = grammar(known, { struggles: ["mei"], solved: new Set(one) })?.items ?? [];
  assert.ok(next.some((i) => !one.includes(i)));
});

test("los ejercicios por niveles suman al mismo punto que los de Gramática", () => {
  for (const q of questions) assert.equal(grammarPoint(q.item.id), q.point.id);
  assert.equal(grammarPoint("xiang-yao-3"), "xiang-yao");
  assert.equal(grammarPoint("orden-tiempo"), "orden-tiempo");
});

test("fuera de una clase, la respuesta no nombra la columna nueva", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  const row = (classId?: string) => toAnswerRow({ exercise: "escuchar", sessionId: id, senseId: id, hit: true, classId }, id, "2026-12-27T10:00:00Z", new Date("2026-12-27T10:00:01Z"));
  assert.ok(row() && !("class_id" in (row() as object)));
  assert.equal(row(id)?.class_id, id);
});

// ── ¿Ya las sabes? ──────────────────────────────────────────────────────
const asking = (over: Partial<PlanInput> = {}) => input({ check: { pending: [], ask: ids(40, "w") }, grammar: () => null, recent: ids(40, "r"), ...over });

test("de cada cuatro que se preguntan, una es de los niveles que se salta", () => {
  assert.deepEqual(mixToAsk([1, 2, 3, 4, 5], [9, 8]), [1, 2, 3, 9, 4, 5, 8]);
  assert.deepEqual(mixToAsk([], [9, 8]), [9, 8]);
});

test("primero pregunta y las nuevas quedan por decidir; el plan se guarda y se lee igual", () => {
  for (const [minutes, asked, limit] of [[15, 12, 5], [30, 24, 10], [60, 24, 10]] as const) {
    const p = buildPlan(asking({ minutes, overdue: ids(sizeOf(minutes, "repaso"), "o") }));
    assert.deepEqual(kinds(p).slice(0, 3), ["repaso", "comprobar", "nuevas"]);
    assert.equal(p.blocks[1].senses?.length, asked);
    assert.deepEqual([p.blocks[2].size, p.blocks[2].senses, p.newSenses.length], [limit, undefined, 0]);
    assert.ok(isUnsettled(p) && isUnsettled(parsePlan(JSON.parse(JSON.stringify(p))) ?? { blocks: [] }));
    assert.ok(planMinutes(p) <= minutes + 1, `${minutes}: ${planMinutes(p)}`);
  }
});

test("no pregunta si hoy no van nuevas, si ya hay bastantes que no supo o si quedan muy pocas", () => {
  const late = buildPlan(asking({ minutes: 15, overdue: ids(151, "o") }));
  assert.ok(!kinds(late).includes("comprobar") && !kinds(late).includes("nuevas"));
  const pending = buildPlan(asking({ minutes: 15, check: { pending: fresh(7, 20), ask: ids(40, "w") } }));
  assert.deepEqual(pending.newSenses, ["w20", "w21", "w22", "w23", "w24"]);
  const behind = buildPlan(asking({ minutes: 15, overdue: ids(101, "o"), check: { pending: fresh(7, 20), ask: ids(40, "w") } }));
  assert.deepEqual(behind.newSenses, ["w20", "w21"]);
  assert.match(behind.note, /van solo 2 palabras nuevas.*101 por repasar/);
  assert.ok(!isUnsettled(pending) && !kinds(pending).includes("comprobar"));
  const few = buildPlan(asking({ minutes: 15, fresh: fresh(3), check: { pending: [], ask: ids(3, "w") } }));
  assert.deepEqual([few.newSenses, kinds(few).includes("comprobar")], [["w0", "w1", "w2"], false]);
});

test("al terminar, las que no supo son las nuevas, hasta el tope, y los ejercicios las usan", () => {
  const i = asking({ minutes: 15, overdue: ids(10, "o") });
  const p = settlePlan(buildPlan(i), { ...i, missed: fresh(7, 3) });
  assert.deepEqual(p.newSenses, ["w3", "w4", "w5", "w6", "w7"]);
  assert.deepEqual(kinds(p).slice(0, 4), ["repaso", "comprobar", "nuevas", "escuchar"]);
  assert.deepEqual(p.blocks[3].senses?.slice(0, 5), p.newSenses);
  assert.ok(!isUnsettled(p) && p.blocks.every((b) => b.kind !== "frase" || b.tasks?.length));
  assert.equal(settlePlan(p, { ...i, missed: fresh(2) }), p);
});

test("si sabía casi todas, el rato que sobra va en más repaso, sin repetir", () => {
  const i = asking({ minutes: 30, overdue: ids(20, "o") });
  const later = { ...i, overdue: ids(60, "o") };
  const p = settlePlan(buildPlan(i), { ...later, missed: fresh(4) });
  const [first, , second] = p.blocks;
  assert.deepEqual([second.kind, second.size], ["repaso", 12]);
  assert.ok(second.senses?.every((id) => !first.senses?.includes(id)));
  const none = settlePlan(buildPlan(i), { ...later, missed: [] });
  assert.ok(!kinds(none).includes("nuevas") && none.newSenses.length === 0 && none.note.startsWith("Hoy no hay palabras nuevas"));
  assert.ok(planMinutes(none) <= 30);
});

// ── Volver a oír ────────────────────────────────────────────────────────
const NOW = Date.parse("2027-01-20T13:00:00Z");
const heard = (senseId: string, day: number, hit = true, hour = 13) => ({ senseId, hit, at: `2027-01-${String(day).padStart(2, "0")}T${hour}:00:00Z` });

test("volver a oír: cada día acertado aleja la siguiente vez y un fallo la acerca", () => {
  const due = (...list: ReturnType<typeof heard>[]) => earQueue(["x"], list, NOW).length === 1;
  assert.ok(due() && due(heard("x", 19)) && !due(heard("x", 20)));
  assert.ok(!due(heard("x", 17), heard("x", 18)) && due(heard("x", 16), heard("x", 17)));
  assert.ok(!due(heard("x", 8), heard("x", 9), heard("x", 12)) && due(heard("x", 8), heard("x", 9), heard("x", 10)));
  assert.ok(due(heard("x", 8), heard("x", 9), heard("x", 19, false)));
  // Fallar y acertar el mismo día cuenta como fallo; acertar dos veces, como un solo día.
  assert.ok(due(heard("x", 18), heard("x", 19, false), heard("x", 19, true, 14)));
  assert.ok(due(heard("x", 19), heard("x", 19, true, 14)));
  // La clase de ayer fue más tarde que la de hoy: igual toca.
  assert.ok(due(heard("x", 19, true, 18)));
});

test("volver a oír: las vencidas y las nunca oídas se alternan, y no entra lo que no ha visto", () => {
  const list = [heard("a", 10), heard("b", 5), heard("ajena", 5)];
  assert.deepEqual(earQueue(["n1", "a", "n2", "b", "n3"], list, NOW), ["b", "n1", "a", "n2", "n3"]);
});

test("al escuchar va primero lo que toca volver a oír; lo de hoy llena lo que sobra", () => {
  const listen = (over: Partial<PlanInput>, kind = "escuchar") => buildPlan(input(over)).blocks.find((b) => b.kind === kind);
  assert.deepEqual(listen({ ear: ids(30, "e") })?.senses, ids(10, "e"));
  const mixed = listen({ ear: ["e0", "w3", "e1"] });
  assert.deepEqual(mixed?.senses, ["e0", "e1", ...ids(8, "w")]);
  assert.match(mixed?.why ?? "", /^2 que ya viste.*y 8 más/);
  assert.deepEqual(listen({})?.senses, ids(10, "w"));
  // En la de 60, el segundo bloque sigue donde quedó el primero.
  assert.deepEqual(listen({ minutes: 60, ear: ids(14, "e") }, "frases")?.senses, [...ids(14, "e").slice(10), ...ids(6, "w")]);
  assert.equal(new Set(listen({ minutes: 60, fresh: fresh(5), ear: ids(3, "e") }, "frases")?.senses).size, listen({ minutes: 60, fresh: fresh(5), ear: ids(3, "e") }, "frases")?.size);
});

// ── Lo que falló ────────────────────────────────────────────────────────
const a = (exercise: string, senseId: string | null, hit: boolean, minute: number, item: string | null = null): ClassAnswer => ({ exercise, senseId, item, hit, at: `2026-12-27T10:${String(minute).padStart(2, "0")}:00Z` });

test("vuelve lo fallado a la primera, lo más fallado antes, y luego lo que le cuesta", () => {
  const answers = [a("escuchar", "x", false, 1), a("completar", "y", false, 2), a("ordenar", "y", false, 3), a("escuchar", "x", true, 9), a("completar", "z", true, 4), a("completar", "z", false, 8), a("corregir", "c", false, 5), a("gramatica", null, false, 6, "mei-elige-1"), a("elegir", "e", false, 7)];
  assert.deepEqual(wordsToRetry(answers, ["h", "x"], 5), ["y", "x", "h"]);
  assert.deepEqual(wordsToRetry(answers, ["h"], 1), ["y"]);
  assert.deepEqual(wordsToRetry([], [], 5), []);
});

test("el acierto sobre las nuevas cuenta solo la primera respuesta y no el último bloque", () => {
  const answers = [a("escuchar", "n", false, 1), a("escuchar", "n", true, 2), a("completar", "n", true, 3), a("elegir", "n", true, 4), a("escuchar", "vieja", false, 5)];
  assert.deepEqual(accuracyOnNew(answers, ["n"]), { hits: 1, total: 2 });
});

test("cada palabra de HSK 1 a 3 sabe su tanda; las de HSK 4 no tienen", () => {
  assert.equal(level1.words.filter((w) => !batchOf(w.sourceOrder)).length, 0);
  assert.deepEqual(batchOf(464), { level: 2, number: 1, title: "Presentar a alguien" });
  assert.deepEqual(batchOf(509), { level: 3, number: 1, title: "Mudarse" });
  assert.equal(batchOf(1001), undefined);
});

test("lo aprendido ayer se repasa hoy, aunque haya cola y falten unos minutos para que venza", () => {
  const H = 3_600_000;
  const now = 100 * 24 * H;
  const old = ids(101, "o").map((id, i) => ({ id, dueAt: now - (i + 2) * 24 * H }));
  const yesterday = ids(4, "n").map((id) => ({ id, dueAt: now + H / 4 }));
  const learned = new Set(yesterday.map((w) => w.id));
  const queue = reviewQueue([...old, ...yesterday], learned, now);
  assert.equal(queue.length, 105);
  assert.deepEqual(queue.slice(0, 8).filter((id) => learned.has(id)).length, 4);
  assert.equal(queue[1], old[100].id, "lo más atrasado va alternado");
  // Lo que aún no toca no se adelanta: ni lo aprendido que vence mañana, ni una palabra de siempre que vence en un rato.
  assert.deepEqual(reviewQueue([{ id: "a", dueAt: now + 20 * H }, { id: "b", dueAt: now + H }], new Set(["a"]), now), []);
  // Sin nada recién aprendido, como siempre: por atraso.
  assert.deepEqual(reviewQueue(old, new Set(), now), [...old].reverse().map((w) => w.id));
  const plan = buildPlan(input({ overdue: queue, justLearned: learned }));
  assert.match(plan.blocks[0].why, /^Repasas lo de tus últimas clases y las palabras que llevas más tiempo sin repasar\. Otras \d+ quedan para las próximas clases\.$/);
  assert.match(buildPlan(input({ overdue: ids(101, "o"), justLearned: learned })).blocks[0].why, /^Empezamos por las palabras que llevas más tiempo sin repasar\. Otras \d+ quedan para las próximas clases\.$/);
  const one = Array.from({ length: 101 }, (_, n) => buildPlan(input({ overdue: ids(n + 1, "o") })).blocks[0]).find((b, n) => b.size === n)!;
  assert.match(one.why, /^Empezamos por .+ Otra queda para la próxima clase\.$/);
});

test("Repasar dura como mucho un tercio de la clase, y nunca menos de lo que anuncia", () => {
  const block = (size: number) => ({ kind: "repaso" as const, size, why: "" });
  assert.equal(reviewLimitMs({ minutes: 15, blocks: [block(3)] }), 300_000);
  assert.equal(reviewLimitMs({ minutes: 15, blocks: [block(16)] }), 320_000);
  assert.equal(reviewLimitMs({ minutes: 30, blocks: [block(20)] }), 600_000);
  assert.equal(reviewLimitMs({ minutes: 60, blocks: [block(30)] }), 1_200_000);
  assert.equal(reviewLimitMs({ minutes: 15, blocks: [] }), 0);
});

test("en el laboratorio la clase abre con frases ya vistas, sin adelantar las del repaso y sin durar más", () => {
  for (const [minutes, open] of [[15, 5], [30, 5], [60, 10]] as const) {
    const overdue = ids(sizeOf(minutes, "repaso") * 5, "o");
    const i = asking({ minutes, overdue, ear: [...overdue, ...ids(30, "e")], openWithPhrases: true });
    // Sin pedirlo, como en Inicio, empieza por el repaso.
    assert.equal(buildPlan({ ...i, openWithPhrases: false }).blocks[0].kind, "repaso");
    const p = buildPlan(i);
    assert.deepEqual(kinds(p).slice(0, 4), ["frases", "repaso", "comprobar", "nuevas"]);
    assert.equal(p.blocks[0].size, open);
    assert.ok(p.blocks[0].senses?.every((id) => !p.blocks[1].senses?.includes(id)));
    assert.ok(planMinutes(p) <= minutes + 1, `${minutes}: ${planMinutes(p)}`);
    const done = settlePlan(p, { ...i, missed: fresh(2) });
    assert.deepEqual(kinds(done), kinds(p));
    // Lo que se oye después no repite lo del principio, y solo hay un bloque de frases.
    const listen = done.blocks.find((b) => b.kind === "escuchar");
    assert.equal(Boolean(listen), minutes !== 15);
    assert.ok(!listen?.senses?.some((id) => p.blocks[0].senses?.includes(id)));
    assert.equal(kinds(done).filter((k) => k === "frases").length, 1);
  }
});

test("sin cuatro palabras que oír fuera del repaso, la clase va como siempre", () => {
  const p = buildPlan(input({ minutes: 15, openWithPhrases: true, overdue: ids(10, "o"), ear: [...ids(10, "o"), ...ids(3, "e")] }));
  assert.deepEqual(kinds(p).slice(0, 3), ["repaso", "nuevas", "escuchar"]);
  assert.ok(!kinds(p).includes("frases"));
});

test("al retomar, el tiempo de las frases no se le cuenta al repaso", () => {
  const blocks = [{ kind: "frases" as const, size: 5, why: "" }, { kind: "repaso" as const, size: 16, why: "" }];
  assert.equal(reviewedMs({ blocks }, 0, 60_000), 0);
  assert.equal(reviewedMs({ blocks }, 1, 160_000), 60_000);
  assert.equal(reviewedMs({ blocks }, 1, 50_000), 0);
  assert.equal(reviewedMs({ blocks: blocks.slice(1) }, 0, 60_000), 60_000);
});

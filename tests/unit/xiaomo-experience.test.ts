// npm run test:unit
// Reglas de experiencia de Xiaomo (pack v0.9): contrato contra el manifest real,
// i18n completo y comportamiento del motor con reloj controlado.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  EXPERIENCE_EVENTS, EXPERIENCE_EVENT_IDS, EXPERIENCE_RULES, RATING_EVENTS, XiaomoExperience,
  OBJECTIVE_ONLY, loadingPhase, priorityOf, ratingEvent, type ExperienceContext,
} from "../../src/components/mascot/experience.ts";

const manifest = JSON.parse(readFileSync("public/mascot/xiaomo/manifest.json", "utf8"));
const messages = Object.fromEntries(["es", "en", "zh"].map((l) => [l, JSON.parse(readFileSync(`messages/${l}.json`, "utf8"))]));
const get = (obj: unknown, path: string) => path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], obj);

const student: ExperienceContext = { role: "student", cardId: "c1", practiceId: "p1", achievementId: "a1", objectiveResult: true };
const make = (persistence = true) => {
  let now = 1_000_000;
  const store = new Set<string>();
  const x = new XiaomoExperience({ now: () => now, persistence: persistence ? { has: (k) => store.has(k), add: (k) => void store.add(k) } : undefined });
  return { x, advance: (ms: number) => (now += ms) };
};

test("hay 17 comportamientos y cada uno usa recursos que existen en el manifest", () => {
  assert.equal(EXPERIENCE_EVENT_IDS.length, 17);
  for (const id of EXPERIENCE_EVENT_IDS) {
    const b = EXPERIENCE_EVENTS[id];
    assert.ok(b.expression in manifest.assets, `${id}: pose «${b.expression}» no existe`);
    if (b.animation !== "none") {
      const css = b.animation in manifest.motion.animations, frame = b.animation in manifest.motion.frameAnimations;
      assert.ok(css || frame, `${id}: animación «${b.animation}» no existe`);
      if (frame) assert.equal(manifest.motion.frameAnimations[b.animation].usage === "specific", b.allowHeavy, `${id}: allowHeavy no coincide con la política del manifest`);
    } else assert.equal(b.allowHeavy, false, `${id}: allowHeavy sin animación`);
    assert.ok(b.size >= EXPERIENCE_RULES.minimumIllustrationPx, `${id}: ${b.size} px < mínimo`);
    assert.ok(priorityOf(id) >= 0, `${id}: sin prioridad`);
  }
});

test("una animación CSS lleva su propia pose; el evento que fija otra pose lo hace a propósito", () => {
  for (const id of EXPERIENCE_EVENT_IDS) {
    const b = EXPERIENCE_EVENTS[id];
    const css = manifest.motion.animations[b.animation];
    if (css && css.expression !== b.expression) console.log(`  aviso: ${id} usa «${b.expression}» con ${b.animation} (pose propia: ${css.expression})`);
    const frame = manifest.motion.frameAnimations[b.animation];
    if (frame) assert.equal(b.expression, "default", `${id}: los WebP por fotogramas llevan la pose default`);
    if (frame) assert.ok(b.motionMaxMs >= frame.durationMs, `${id}: motionMaxMs menor que la duración del WebP`);
  }
});

test("textos: los 17 mensajes existen en es, en y zh, y la frase en chino lleva hanzi y pinyin", () => {
  for (const l of ["es", "en", "zh"]) {
    for (const id of EXPERIENCE_EVENT_IDS) {
      const m = get(messages[l].XiaomoExperience, EXPERIENCE_EVENTS[id].messageKey);
      assert.ok(typeof m === "string" && m.length > 0, `${l}: falta ${id}`);
    }
  }
  for (const id of EXPERIENCE_EVENT_IDS) {
    const p = get(messages.zh.XiaomoPhrase, EXPERIENCE_EVENTS[id].messageKey) as { hanzi: string; pinyin: string };
    assert.match(p.hanzi, /\p{Script=Han}/u, id);
    assert.ok(p.pinyin.length > 0, id);
  }
  for (const k of ["title", "hint", "request"]) {
    for (const l of ["es", "en", "zh"]) assert.ok(messages[l].Lab.items.xiaomo.exp[k], `${l}: Lab.exp.${k}`);
  }
});

test("etiquetas de valoración unificadas en messages/*.json (No la sé · Me costó · Bien · Fácil)", () => {
  const es = ["No la sé", "Me costó", "Bien", "Fácil"];
  assert.deepEqual(Object.values(messages.es.Ratings), es);
  for (const l of ["es", "en", "zh"]) assert.deepEqual(Object.keys(messages[l].Ratings), ["unknown", "hard", "good", "easy"]);
  // La votación de clase (idioma del contenido) usa las mismas palabras.
  assert.ok(readFileSync("src/lib/student-labels.ts", "utf8").includes('ratings: ["No la sé", "Me costó", "Bien", "Fácil"]'));
});

test("practice.incorrect no promete pistas ni reintentos que la app no tiene", () => {
  for (const l of ["es", "en", "zh"]) {
    const m = String(get(messages[l].XiaomoExperience, "practice.incorrect"));
    assert.doesNotMatch(m, /pista|hint|intent|try again|再试|提示|重试/i, `${l}: «${m}»`);
  }
  const p = get(messages.zh.XiaomoPhrase, "practice.incorrect") as { hanzi: string };
  assert.doesNotMatch(p.hanzi, /再试/);
});

test("una autoevaluación nunca dispara «correcto» ni «incorrecto»: exigen resultado objetivo", () => {
  assert.deepEqual(OBJECTIVE_ONLY, ["practice.correct", "practice.incorrect"]);
  for (const id of OBJECTIVE_ONLY) {
    const d = make().x.request(id, { ...student, objectiveResult: false });
    assert.deepEqual([d.show, !d.show && d.reason], [false, "not-objective"]);
    assert.equal(make().x.request(id, { ...student, objectiveResult: true }).show, true);
  }
  for (const r of [1, 2, 3, 4] as const) assert.ok(!OBJECTIVE_ONLY.includes(ratingEvent(r)));
});

test("las cuatro valoraciones son eventos distintos y ninguno habla de acierto o error", () => {
  assert.deepEqual(Object.values(RATING_EVENTS), ["practice.rating.unknown", "practice.rating.hard", "practice.rating.good", "practice.rating.easy"]);
  assert.equal(ratingEvent(3), "practice.rating.good");
  for (const id of Object.values(RATING_EVENTS)) {
    for (const l of ["es", "en"]) {
      const m = String(get(messages[l].XiaomoExperience, EXPERIENCE_EVENTS[id].messageKey));
      assert.doesNotMatch(m, /correct|incorrect|wrong|error|equivoc/i, `${l}/${id}: «${m}»`);
    }
  }
});

test("frecuencia: una vez por tarjeta, práctica y sesión; el identificador nuevo vuelve a permitirlo", () => {
  const { x } = make();
  assert.equal(x.request("practice.rating.good", student).show, true);
  x.dismiss(); // la pantalla ya retiró a Xiaomo: pedirlo otra vez en la misma tarjeta es repetir
  const again = x.request("practice.rating.good", student);
  assert.deepEqual([again.show, !again.show && again.reason], [false, "frequency"]);
  assert.equal(x.request("practice.rating.good", { ...student, cardId: "c2" }).show, true);
  x.dismiss();
  assert.equal(x.request("practice.start", student).show, true);
  x.dismiss();
  assert.equal(x.request("practice.start", student).show, false, "misma práctica");
  assert.equal(x.request("practice.start", { ...student, practiceId: "p2" }).show, true);
  const noScope = x.request("practice.hint", { role: "student" });
  assert.deepEqual([noScope.show, !noScope.show && noScope.reason], [false, "missing-scope"]);
});

test("once_account usa la persistencia; sin ella se degrada a la sesión y lo dice", () => {
  const withP = make(true);
  assert.equal(withP.x.request("welcome.first", student).show, true);
  withP.x.newSession();
  assert.equal(withP.x.request("welcome.first", student).show, false, "la cuenta lo recuerda aunque cambie la sesión");

  const without = make(false);
  const first = without.x.request("welcome.first", student);
  assert.ok(first.show && first.degraded);
  without.x.newSession();
  assert.equal(without.x.request("welcome.first", student).show, true, "sin persistencia no se promete memoria entre sesiones");
});

test("cooldown global de 15 s: dentro, pose estática con su texto; pasado, vuelve el movimiento", () => {
  const { x, advance } = make();
  const a = x.request("practice.correct", student);
  assert.ok(a.show && a.animation === "jump");
  advance(5_000);
  const b = x.request("practice.correct", { ...student, cardId: "c2" });
  assert.ok(b.show && b.animation === "none" && b.notes.includes("cooldown"));
  advance(EXPERIENCE_RULES.globalMotionCooldownMs);
  const c = x.request("practice.correct", { ...student, cardId: "c3" });
  assert.ok(c.show && c.animation === "jump");
});

test("una sola mascota: la de mayor prioridad reemplaza o descarta, y no se encola", () => {
  const { x } = make();
  x.request("loading.long", student);
  const complete = x.request("practice.complete", student);
  assert.ok(complete.show && complete.replaces === "loading.long");
  const low = x.request("home.return", student);
  assert.deepEqual([low.show, !low.show && low.reason], [false, "lower-priority"]);
  const err = x.request("error.recoverable", student);
  assert.ok(err.show && err.replaces === "practice.complete");
  x.dismiss();
  assert.equal(x.request("home.return", student).show, true, "nada quedó en cola; al retirarse, lo bajo se acepta");
});

test("rerender, tema o idioma: la misma instancia no se repite ni anima de nuevo", () => {
  const { x } = make();
  const a = x.request("practice.complete", student);
  assert.ok(a.show && a.animation === "celebrate");
  const b = x.request("practice.complete", student);
  assert.ok(b.show && b.repeat && b.animation === "none");
  x.dismiss();
  const s1 = x.request("empty.student", student);
  const s2 = x.request("empty.student", student);
  assert.ok(s1.show && s2.show && s2.repeat);
});

test("movimiento reducido: sin animación en ningún evento", () => {
  for (const id of EXPERIENCE_EVENT_IDS) {
    const { x } = make();
    const role = EXPERIENCE_EVENTS[id].role === "teacher" ? "teacher" : "student";
    const d = x.request(id, { ...student, role, reducedMotion: true, achievementConfirmed: true });
    assert.ok(d.show, id);
    assert.equal(d.animation, "none", id);
    assert.equal(d.allowHeavy, false, id);
  }
});

test("animación pesada: solo con logro confirmado, sin ahorro de datos y sin movimiento reducido", () => {
  const cases: [Partial<ExperienceContext>, string, boolean][] = [
    [{}, "none", false],
    [{ achievementConfirmed: true }, "ink-reassemble", true],
    [{ achievementConfirmed: true, saveData: true }, "none", false],
    [{ achievementConfirmed: true, reducedMotion: true }, "none", false],
  ];
  for (const [extra, animation, heavy] of cases) {
    const d = make().x.request("achievement.milestone", { ...student, ...extra });
    assert.ok(d.show);
    assert.equal(d.animation, animation, JSON.stringify(extra));
    assert.equal(d.allowHeavy, heavy, JSON.stringify(extra));
    assert.equal(d.expression, "default");
  }
  for (const id of EXPERIENCE_EVENT_IDS.filter((i) => i !== "achievement.milestone")) assert.equal(EXPERIENCE_EVENTS[id].allowHeavy, false, id);
});

test("contextos sin mascota (presentación, audio, trazos) y rol equivocado", () => {
  for (const blocked of ["presentation", "audio", "strokes"] as const) {
    for (const id of EXPERIENCE_EVENT_IDS) {
      const d = make().x.request(id, { ...student, blocked });
      assert.deepEqual([d.show, !d.show && d.reason], [false, "blocked-context"], `${blocked}/${id}`);
    }
  }
  const wrong = make().x.request("empty.teacher", student);
  assert.deepEqual([wrong.show, !wrong.show && wrong.reason], [false, "role"]);
  assert.equal(make().x.request("empty.teacher", { ...student, role: "teacher" }).show, true);
});

test("carga: nada antes de 800 ms, animada hasta los 5 s siguientes y luego estática", () => {
  assert.equal(loadingPhase(0), "hidden");
  assert.equal(loadingPhase(799), "hidden");
  assert.equal(loadingPhase(800), "animated");
  assert.equal(loadingPhase(5_799), "animated");
  assert.equal(loadingPhase(5_800), "static");
});

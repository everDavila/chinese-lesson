import "server-only";

import { randomInt } from "node:crypto";
import { limaDay } from "./answer-memory";
import { accuracyOnNew, askedLimit, BLOCK_TITLE, buildAskedPlan, buildPlan, earQueue, isUnsettled, JUST_LEARNED_DAYS, mixToAsk, reviewQueue, settlePlan, CLASS_MINUTES, firstAnswers, HALF_BATCH, RETRY_EXERCISE, isClassMinutes, isStartLevel, parsePlan, pickGrammar, planMinutes, sizeOf, unknownPieces, wordsToRetry, type ClassAnswer, type ClassBlock, type ClassMinutes, type ClassPlan, type FreshWord, type PlanInput, type StartLevel } from "./class-plan";
import { buildQuestions } from "./choose";
import { usefulFirst, type TopicCard } from "./class-request";
import { TOPICS, topicById } from "./class-topics";
import { buildClassTasks, levelWord, withSenses } from "./correction-data";
import type { Task } from "./free-correction";
import { questionsOf, type Question } from "./grammar-levels";
import { allPages } from "./in-chunks";
import { getPracticeLesson } from "./lessons";
import type { Lesson } from "./lesson-types";
import { buildQuestionsFor as buildSentenceQuestions, type SentenceQuestion } from "./listen-sentence";
import type { ListenCard } from "./listening";
import { memo } from "./memo";
import { orderItemsOf, type OrderItem } from "./order";
import { ORDER_ADJUSTS, ORDER_NOTES } from "./order-adjusts";
import { seededRng, shuffled } from "./pairing";
import { entriesOfLesson } from "./practice-sentences";
import { getEntries, getSyllables, withCharNotes } from "./practice-sentences-data";
import { fitSentences } from "./sentence-fit";
import { getClozeMaterial, getLexicon, getSeenWords, getSoundAlikes, getWrittenIds, skillStates, type ClozeMaterial } from "./student-practice";
import { getBookmarkIds, getSentenceBookmarkIds } from "./student-progress";
import { getStruggles } from "./student-struggles";
import { batchOf, inStudyOrder } from "./study-order";
import { createClient } from "./supabase/server";
import { buildQuestionsFor as buildTypeQuestions, type TypeQuestion } from "./type-word";

// Lo que «Clase de hoy» necesita de la base: los datos con los que se decide el plan, la clase guardada,
// el material de cada bloque y el cierre. Las reglas están en class-plan.ts. RLS limita todo a lo propio.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = 24 * 3600_000;
const WEEK = 7 * DAY;

type CatalogWord = { senseId: string; level: number; official: number; hanzi: string };

/** Las palabras de HSK 1–3 en orden de estudio. No dependen del alumno. */
const loadCatalog = () => memo("class-catalog", 10 * 60_000, async (): Promise<CatalogWord[]> => {
  const supabase = await createClient();
  type Row = { sense_id: string; level: number; source_order: number; words: { hanzi: string } };
  const rows = await allPages<Row>((from, to) =>
    supabase.from("word_levels").select("sense_id, level, source_order, words!inner(hanzi)").eq("standard", "hsk-3.0").lte("level", 3).not("sense_id", "is", null).order("source_order").range(from, to) as unknown as PromiseLike<{ data: Row[] | null; error: unknown }>,
  );
  const all = rows.map((r) => ({ senseId: r.sense_id, level: r.level, official: r.source_order, hanzi: r.words.hanzi }));
  return [1, 2, 3].flatMap((level) => inStudyOrder(all.filter((w) => w.level === level), (w) => w.official));
});

type AnswerRow = { exercise: string; sense_id: string | null; item: string | null; hit: boolean; at: string };
const toAnswer = (r: AnswerRow): ClassAnswer => ({ exercise: r.exercise, senseId: r.sense_id, item: r.item, hit: r.hit, at: r.at });

/** «¿Ya las sabes?» no es una prueba: no cuenta en el acierto de la clase ni en «Lo que falló». */
export const CHECK_EXERCISE = "comprobar";

async function answersOf(classId: string): Promise<ClassAnswer[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("student_answers").select("exercise, sense_id, item, hit, at").eq("class_id", classId).neq("exercise", CHECK_EXERCISE).order("at").limit(1000);
  if (error) throw error;
  return (data as AnswerRow[]).map(toAnswer);
}

// ── Ajustes y clase guardada ────────────────────────────────────────────

export type ClassSettings = { minutes: ClassMinutes; /** null: aún no se le ha preguntado. */ startLevel: StartLevel | null };

export async function getClassSettings(): Promise<ClassSettings> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("student_settings").select("class_minutes, start_level").maybeSingle();
  if (error) throw error;
  return { minutes: isClassMinutes(data?.class_minutes) ? data.class_minutes : 30, startLevel: isStartLevel(data?.start_level) ? data.start_level : null };
}

export type StoredClass = { id: string; /** El día de Lima en que empezó. */ day: string; plan: ClassPlan; block: number; activeMs: number; createdAt: string; finished: boolean; finishedAt: string | null };
type ClassRow = { id: string; day: string; plan: unknown; block: number; active_ms: number; created_at: string; finished_at: string | null };
const CLASS_COLUMNS = "id, day, plan, block, active_ms, created_at, finished_at";

const toClass = (r: ClassRow | null): StoredClass | null => {
  const parsed = r && parsePlan(r.plan);
  const plan = parsed && [...parsed.newSenses, ...parsed.blocks.flatMap((b) => b.senses ?? [])].every((id) => UUID.test(id)) ? parsed : null;
  return r && plan ? { id: r.id, day: r.day, plan, block: r.block, activeMs: r.active_ms, createdAt: r.created_at, finished: r.finished_at !== null, finishedAt: r.finished_at } : null;
};

/** La última clase de hoy, abierta o terminada. */
export async function getTodayClass(): Promise<StoredClass | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("student_classes").select(CLASS_COLUMNS).eq("day", limaDay(new Date().toISOString())).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return toClass(data as ClassRow | null);
}

export async function getClass(id: string): Promise<StoredClass | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("student_classes").select(CLASS_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw error;
  return toClass(data as ClassRow | null);
}

// ── El plan ─────────────────────────────────────────────────────────────

/** Todo lo que las reglas miran del alumno en este momento, menos la duración. */
async function planInput(startLevel: StartLevel, drafts: boolean): Promise<Omit<PlanInput, "minutes">> {
  const supabase = await createClient();
  const [catalog, states, seenHanzi, struggles, grammarRows, classRows, asked, heard] = await Promise.all([
    loadCatalog(),
    skillStates("recognize"),
    getSeenWords(),
    getStruggles(),
    supabase.from("student_answers").select("exercise, sense_id, item, hit, at").eq("exercise", "gramatica").order("at", { ascending: false }).limit(1000),
    supabase.from("student_classes").select(CLASS_COLUMNS).order("created_at", { ascending: false }).limit(12),
    allPages<{ sense_id: string }>((from, to) => supabase.from("student_answers").select("sense_id").eq("exercise", CHECK_EXERCISE).eq("hit", false).order("at").order("id").range(from, to)),
    // Lo que respondió de oído, en la clase o fuera de ella.
    allPages<AnswerRow>((from, to) => supabase.from("student_answers").select("exercise, sense_id, item, hit, at").in("exercise", ["escuchar", "frases"]).not("sense_id", "is", null).order("at").order("id").range(from, to)),
  ]);
  if (grammarRows.error) throw grammarRows.error;
  if (classRows.error) throw classRows.error;

  const now = Date.now();
  const live = [...states].filter(([, s]) => s.stage !== "dismissed");
  const at = (iso: string | null | undefined) => (iso ? Date.parse(iso) : 0);
  const classes = (classRows.data as ClassRow[]).map(toClass);
  // Lo de hoy no: una segunda clase el mismo día no vuelve a preguntar lo que acaba de enseñar.
  const [today, since] = [limaDay(new Date(now).toISOString()), limaDay(new Date(now - JUST_LEARNED_DAYS * DAY).toISOString())];
  const justLearned = new Set(classes.flatMap((c) => (c && c.day < today && c.day >= since ? c.plan.newSenses : [])));
  const overdue = reviewQueue(live.flatMap(([id, s]) => (s.dueAt ? [{ id, dueAt: at(s.dueAt) }] : [])), justLearned, now);
  // Lo de la semana: primero lo frágil, al final lo que ya domina o dijo saber, y dentro de eso lo más reciente.
  const rank = (stage: string) => (stage === "fragile" ? 0 : stage === "mastered" ? 2 : 1);
  const newest = (a: (typeof live)[number], b: (typeof live)[number]) => at(b[1].updatedAt) - at(a[1].updatedAt);
  const recent = live
    .filter(([, s]) => at(s.updatedAt) > now - WEEK)
    .sort((a, b) => rank(a[1].stage) - rank(b[1].stage) || newest(a, b))
    .map(([id]) => id);
  // Para oír: lo último que vio, y al final lo que ya domina o dijo saber.
  const waiting = [...live].sort((a, b) => Number(a[1].stage === "mastered") - Number(b[1].stage === "mastered") || newest(a, b)).map(([id]) => id);
  const ear = earQueue(waiting, heard.flatMap((r) => (r.sense_id ? [{ senseId: r.sense_id, hit: r.hit, at: r.at }] : [])), now);
  const missed = new Set(asked.map((r) => r.sense_id));
  const toFresh = (w: CatalogWord): FreshWord => ({ senseId: w.senseId, level: w.level, batch: batchOf(w.official) });
  const unseen = catalog.filter((w) => !states.has(w.senseId));
  // Lo que no supo se le enseña aunque sea de un nivel que se salta.
  const fresh = unseen.filter((w) => w.level >= startLevel || missed.has(w.senseId)).map(toFresh);
  const askable = unseen.filter((w) => !missed.has(w.senseId));
  const check = {
    pending: unseen.filter((w) => missed.has(w.senseId)).map(toFresh),
    // De lo que se salta, primero lo último que se estudia: es donde es más fácil que falte algo.
    ask: mixToAsk(askable.filter((w) => w.level >= startLevel), askable.filter((w) => w.level < startLevel).reverse()).map((w) => w.senseId),
  };

  const [lastClass] = classes;
  const last = lastClass?.plan.newSenses.length ? accuracyOnNew(await answersOf(lastClass.id), lastClass.plan.newSenses) : null;

  const hanziOf = new Map(catalog.map((w) => [w.senseId, w.hanzi]));
  const names = (ids: readonly string[]) => ids.flatMap((id) => hanziOf.get(id) ?? []);
  // Lo de los niveles anteriores al suyo se da por sabido, sin marcarlo como dominado.
  const base = new Set([...seenHanzi, ...catalog.filter((w) => w.level < startLevel).map((w) => w.hanzi)]);
  const past = (grammarRows.data as AnswerRow[]).map(toAnswer);
  const questions = questionsOf(1);
  const pointOfItem = new Map(questions.map((q) => [q.item.id, q.point.id]));
  const practiced = new Map<string, string>();
  // De lo más reciente a lo más antiguo: se queda la primera fecha de cada punto.
  for (const a of past) {
    const point = a.item && pointOfItem.get(a.item);
    if (point && !practiced.has(point)) practiced.set(point, a.at);
  }
  const solved = new Set(past.filter((a) => a.hit).flatMap((a) => a.item ?? []));
  const hard = (struggles?.struggles ?? []).flatMap((s) => (s.type === "grammar" && s.point ? [s.point] : []));

  const seed = randomInt(2 ** 30);
  return {
    overdue,
    justLearned,
    fresh,
    recent,
    ear,
    last,
    // Con gramática no queda rato para preguntar: la clase del laboratorio sigue como antes.
    ...(drafts ? { openWithPhrases: true } : { check }),
    grammar: (newSenses, n) => !drafts ? null : pickGrammar({ questions, known: new Set([...base, ...names(newSenses)]), explained: (piece) => Boolean(levelWord(piece)?.meaning), struggles: hard, practiced, solved }, n),
    tasks: (newSenses, n) => buildClassTasks(names(newSenses), names(recent), n, seededRng(seed)),
  };
}

/** Pone los sentidos de «Tu frase», con una sola consulta para todos los planes. */
async function withTaskSenses(plans: ClassPlan[]): Promise<ClassPlan[]> {
  const tasks = plans.flatMap((p) => p.blocks.flatMap((b) => b.tasks ?? []));
  if (tasks.length) {
    const resolved = await withSenses(tasks);
    let i = 0;
    for (const p of plans) for (const b of p.blocks) if (b.tasks) b.tasks = b.tasks.map(() => resolved[i++]);
  }
  return plans;
}

/**
 * El plan de hoy para cada duración pedida, con los datos del alumno en este momento. `drafts`: lo que está en prueba
 * (gramática en borrador y abrir con frases de oído); solo el laboratorio lo pide.
 */
export async function planToday(startLevel: StartLevel, minutes: readonly ClassMinutes[] = CLASS_MINUTES, drafts = false): Promise<ClassPlan[]> {
  const input = await planInput(startLevel, drafts);
  return withTaskSenses(minutes.map((m) => buildPlan({ ...input, minutes: m })));
}

/** El plan de una clase abierta, ya con sus palabras nuevas: las que no supo en «¿Ya las sabes?». */
export async function settledPlan(plan: ClassPlan, startLevel: StartLevel): Promise<ClassPlan> {
  const input = await planInput(startLevel, false);
  const [settled] = await withTaskSenses([settlePlan(plan, { ...input, missed: input.check?.pending ?? [] })]);
  return settled;
}

// ── «Pide tu clase» ─────────────────────────────────────────────────────

type TopicSense = { senseId: string; official: number; hanzi: string; pinyin: string; meaning: string };
/** Las palabras de HSK 1–3 con su significado. No dependen del alumno. */
const loadTopicSenses = () => memo("class-topics", 10 * 60_000, async (): Promise<TopicSense[]> => {
  const supabase = await createClient();
  type Row = { sense_id: string; source_order: number; words: { hanzi: string }; senses: { pinyin: string; meaning_es: string | null } };
  const rows = await allPages<Row>((from, to) =>
    supabase.from("word_levels").select("sense_id, source_order, words!inner(hanzi), senses!inner(pinyin, meaning_es)").eq("standard", "hsk-3.0").lte("level", 3).not("sense_id", "is", null).order("source_order").range(from, to) as unknown as PromiseLike<{ data: Row[] | null; error: unknown }>,
  );
  return inStudyOrder(rows, (r) => r.source_order).map((r) => ({ senseId: r.sense_id, official: r.source_order, hanzi: r.words.hanzi, pinyin: r.senses.pinyin, meaning: r.senses.meaning_es ?? "" }));
});

/** Los 100 temas con sus palabras y cuáles ya vio este alumno. */
export async function getTopicCards(): Promise<TopicCard[]> {
  const [senses, states] = await Promise.all([loadTopicSenses(), skillStates("recognize")]);
  const byBatch = new Map<string, TopicCard["words"]>();
  for (const { official, ...w } of senses) {
    const batch = batchOf(official);
    if (!batch) continue;
    const key = `${batch.level}-${batch.number}`;
    byBatch.set(key, [...(byBatch.get(key) ?? []), { ...w, seen: states.has(w.senseId) }]);
  }
  return TOPICS.flatMap(({ id, level, number, title }) => {
    const words = byBatch.get(`${level}-${number}`);
    return words ? [{ id, level, title, words }] : [];
  });
}

/** Cuántas palabras nuevas llevaría hoy una clase pedida, para cada duración. */
export async function getAskedLimits(startLevel: StartLevel): Promise<Record<ClassMinutes, number>> {
  const { overdue, last } = await planInput(startLevel, false);
  return Object.fromEntries(CLASS_MINUTES.map((minutes) => [minutes, askedLimit({ minutes, overdue: overdue.length, last })])) as Record<ClassMinutes, number>;
}

/** El plan de una clase sobre un tema. `useful`: las palabras que más le sirven, según la IA. null si el tema no existe. */
export async function planTopic(startLevel: StartLevel, minutes: ClassMinutes, topicId: number, useful: readonly string[]): Promise<ClassPlan | null> {
  if (!topicById(topicId)) return null;
  const [input, cards] = await Promise.all([planInput(startLevel, false), getTopicCards()]);
  const card = cards.find((c) => c.id === topicId);
  if (!card) return null;
  const ordered = usefulFirst(card.words, useful);
  const ids = (seen: boolean) => ordered.filter((w) => w.seen === seen).map((w) => w.senseId);
  const [plan] = await withTaskSenses([buildAskedPlan({ ...input, minutes }, { title: card.title, fresh: ids(false), seen: ids(true) })]);
  return plan;
}

// ── La tarjeta de Inicio ────────────────────────────────────────────────

export type HomePlan = { minutes: ClassMinutes; /** Lo que calculan las reglas, no lo que dice el botón. */ total: number; note: string; words: string[]; blocks: { kind: ClassBlock["kind"]; size: number }[] };
export type HomeClass =
  /** Falta saber desde qué nivel empieza. */
  | { state: "level" }
  | { state: "open"; /** Lleva gramática en borrador: se empezó en el laboratorio y sigue allí. */ lab: boolean; block: number; left: number; plan: HomePlan }
  | { state: "start"; startLevel: StartLevel; minutes: ClassMinutes; plans: HomePlan[]; /** La de hoy, si ya hizo una. */ done: { id: string; words: string[]; hits: number; total: number; minutes: number; reviewed: number; dueTomorrow: number; split: boolean } | null };

/** Lo justo de «Clase de hoy» para la tarjeta de Inicio: sin ids ni material. */
export async function getHomeClass(): Promise<HomeClass> {
  const [settings, stored] = await Promise.all([getClassSettings(), getTodayClass()]);
  const toHome = async (plans: readonly ClassPlan[]): Promise<HomePlan[]> => {
    const hanziOf = new Map((await loadCatalog()).map((w) => [w.senseId, w.hanzi]));
    return plans.map((p) => ({ minutes: p.minutes, total: planMinutes(p), note: p.note, words: p.newSenses.flatMap((id) => hanziOf.get(id) ?? []), blocks: p.blocks.map(({ kind, size }) => ({ kind, size })) }));
  };
  if (stored && !stored.finished) {
    const [plan] = await toHome([stored.plan]);
    return { state: "open", lab: hasDrafts(stored.plan), block: stored.block, left: planMinutes(stored.plan, stored.block), plan };
  }
  if (!settings.startLevel) return { state: "level" };
  const [plans, closing] = await Promise.all([planToday(settings.startLevel).then(toHome), stored ? closingOf(stored) : null]);
  return {
    state: "start",
    startLevel: settings.startLevel,
    minutes: settings.minutes,
    plans,
    done: stored && closing && { id: stored.id, words: closing.learned.map((w) => w.hanzi), hits: closing.hits, total: closing.total, minutes: closing.minutes, reviewed: closing.reviewed, dueTomorrow: closing.dueTomorrow, split: closing.split },
  };
}

/** La gramática de la clase sigue sin revisar: una clase que la lleve no sale del laboratorio. */
export const hasDrafts = (plan: ClassPlan) => plan.blocks.some((b) => b.kind === "gramatica");

// ── El material de un bloque ────────────────────────────────────────────

/** Una palabra de Gramática que aún no vio, con su significado a la vista. */
export type Gloss = { hanzi: string; pinyin: string; meaning: string };

/** Una pregunta de «¿Ya las sabes?». `rank`: su puesto en el orden de estudio, con el que se eligen las de hoy. */
export type CheckWord = { id: string; hanzi: string; pinyin: string; meaning: string; rank: number };
export type CheckQuestion = CheckWord & { options: { id: string; meaning: string }[] };

export type LoadedBlock =
  | { kind: "check"; questions: CheckQuestion[]; /** Las que no supo en otra clase y siguen esperando. */ pending: CheckWord[]; /** Cuántas nuevas van hoy, como mucho. */ limit: number }
  /** No quedó nada que hacer: `reason` se le dice al alumno. */
  | { kind: "empty"; reason: string }
  | { kind: "lesson"; block: ClassBlock["kind"]; lesson: Lesson; seed: number; ask?: string[]; /** Si al armarlo cambió el motivo que decía el plan. */ why?: string; bookmarks: string[]; favorites: string[]; order?: OrderItem[]; sentences?: SentenceQuestion[]; typing?: TypeQuestion[]; /** Escuchar: ya vistas que suenan parecido. */ others?: ListenCard[]; /** Escuchar: ya va por HSK 2, pueden salir parejas de solo tono. */ tones?: boolean; /** Escribir: las que ya escribió alguna vez. */ written?: string[]; /** Completar: el tipo de cada palabra y otras ya vistas del mismo. */ cloze?: ClozeMaterial }
  | { kind: "grammar"; questions: { question: Question; glosses: Gloss[] }[] }
  | { kind: "own"; tasks: Task[] };

/** Las preguntas de «¿Ya las sabes?»: ver la palabra, sin pinyin ni audio, y elegir qué significa. */
async function loadCheck(stored: StoredClass, block: ClassBlock): Promise<LoadedBlock> {
  const supabase = await createClient();
  const [catalog, { startLevel }] = await Promise.all([loadCatalog(), getClassSettings()]);
  const { check } = await planInput(startLevel ?? 1, false);
  const rankOf = new Map(catalog.map((w, i) => [w.senseId, i]));
  const levelOf = new Map(catalog.map((w) => [w.senseId, w.level]));
  const ask = block.senses ?? [];
  const pending = (check?.pending ?? []).map((w) => w.senseId).filter((id) => !ask.includes(id)).slice(0, HALF_BATCH * 2);
  const rng = seededRng(randomInt(2 ** 30));
  // Opciones falsas de los mismos niveles, además de las otras preguntadas: si no, se responde por descarte.
  const levels = new Set(ask.map((id) => levelOf.get(id)));
  const others = shuffled(catalog.filter((w) => levels.has(w.level) && !ask.includes(w.senseId)), rng).slice(0, 60).map((w) => w.senseId);
  const { data, error } = await supabase.from("senses").select("id, pinyin, meaning_es, words(hanzi)").in("id", [...ask, ...pending, ...others]);
  if (error) throw error;
  const cards = new Map((data as unknown as { id: string; pinyin: string; meaning_es: string | null; words: { hanzi: string } }[]).map((s) => [s.id, { id: s.id, hanzi: s.words.hanzi, pinyin: s.pinyin, meaning: s.meaning_es ?? "", rank: rankOf.get(s.id) ?? 0 }]));
  const pick = (ids: readonly string[]) => ids.flatMap((id) => cards.get(id) ?? []);
  const questions = buildQuestions(pick([...ask, ...others]), rng)
    .filter((q) => ask.includes(q.card.id) && q.options.length >= 4)
    .flatMap((q) => { const card = cards.get(q.card.id); return card ? [{ ...card, options: q.options.map(({ id, meaning }) => ({ id, meaning })) }] : []; });
  return { kind: "check", questions, pending: pick(pending), limit: stored.plan.blocks.find((b) => b.kind === "nuevas")?.size ?? 0 };
}

/** Qué palabras lleva el bloque en este momento: al retomar, sin las que ya se repasaron o conocieron. */
async function sensesOf(stored: StoredClass, block: ClassBlock): Promise<{ senses: string[]; ask?: string[]; why?: string; reason: string }> {
  if (block.kind === "repaso" || block.kind === "nuevas") {
    const states = await skillStates("recognize");
    const since = Date.parse(stored.createdAt);
    const left = (block.senses ?? []).filter((id) => {
      const s = states.get(id);
      return block.kind === "nuevas" ? !s : !!s && Date.parse(s.updatedAt ?? "") < since;
    });
    return { senses: left, reason: block.kind === "nuevas" ? "Ya conociste las palabras de hoy." : "Ya repasaste lo de hoy." };
  }
  if (block.kind === "frases" && stored.plan.blocks[0].kind === "frases") {
    // Es lo primero de la clase: al salir y volver, sigue en la que iba.
    const heard = new Set((await answersOf(stored.id)).filter((a) => a.exercise === "frases").map((a) => a.senseId));
    return { senses: (block.senses ?? []).filter((id) => !heard.has(id)), reason: "Ya oíste las frases de hoy." };
  }
  if (block.kind === "fallos") {
    const [answers, struggles] = await Promise.all([answersOf(stored.id), getStruggles()]);
    const hard = (struggles?.struggles ?? []).flatMap((s) => (s.type === "grammar" ? [] : s.words.map((w) => w.senseId)));
    const ask = wordsToRetry(answers, hard, block.size);
    const today = wordsToRetry(answers, [], block.size).length;
    const why = today === 0 ? "Hoy no falló ninguna palabra: van las que más se te repiten." : today < ask.length ? "Lo que falló hoy, preguntado de otra forma, y lo que más se te repite." : undefined;
    // Las demás palabras de la clase solo dan las opciones falsas.
    const others = stored.plan.blocks.flatMap((b) => (b.kind === "comprobar" ? [] : b.senses ?? [])).filter((id) => !ask.includes(id));
    return { senses: ask.length ? [...new Set([...ask, ...others])].slice(0, ask.length + 2 * HALF_BATCH) : [], ask, why, reason: "Hoy no falló ninguna palabra en los ejercicios: no hay nada que volver a preguntar." };
  }
  return { senses: block.senses ?? [], reason: "" };
}

export async function loadBlock(stored: StoredClass, index: number): Promise<LoadedBlock> {
  const block = stored.plan.blocks[index];
  const none = (reason = "Este bloque se quedó sin material.") => ({ kind: "empty", reason }) as const;
  if (!block) return none();
  if (block.kind === "comprobar") {
    if (!isUnsettled(stored.plan)) return none("Ya me dijiste cuáles sabes.");
    const check = await loadCheck(stored, block);
    return check.kind === "check" && !check.questions.length ? none("Hoy no pude preguntarte: seguimos con las palabras nuevas.") : check;
  }
  if (block.kind === "frase") return block.tasks?.length ? { kind: "own", tasks: block.tasks } : none();
  if (block.kind === "gramatica") {
    const byId = new Map(questionsOf(1).map((q) => [q.item.id, q]));
    const picked = (block.items ?? []).flatMap((id) => byId.get(id) ?? []);
    if (!picked.length) return none();
    const [seen, catalog, { startLevel }] = await Promise.all([getSeenWords(), loadCatalog(), getClassSettings()]);
    const known = new Set([...seen, ...catalog.filter((w) => w.level < (startLevel ?? 1) || stored.plan.newSenses.includes(w.senseId)).map((w) => w.hanzi)]);
    return {
      kind: "grammar",
      questions: picked.map((question) => ({
        question,
        glosses: unknownPieces(question, known).flatMap((h) => { const w = levelWord(h); return w ? [{ hanzi: h, pinyin: w.pinyin, meaning: w.meaning }] : []; }),
      })),
    };
  }

  const { senses, ask, why, reason } = await sensesOf(stored, block);
  if (!senses.length) return none(reason);
  const [base, seen, bookmarks, favorites] = await Promise.all([getPracticeLesson(BLOCK_TITLE[block.kind], senses), getSeenWords().catch(() => new Set<string>()), getBookmarkIds(), getSentenceBookmarkIds()]);
  if (!base) return none();
  const lesson = fitSentences(base, seen);
  const seed = randomInt(2 ** 30);
  const out = { kind: "lesson", block: block.kind, lesson, seed, ask, why, bookmarks, favorites } as const;
  if (block.kind === "escuchar") return { ...out, ...(await getSoundAlikes(lesson, seededRng(seed))) };
  if (block.kind === "escribir") return { ...out, written: await getWrittenIds(senses) };
  if (block.kind === "completar") return { ...out, cloze: await getClozeMaterial(lesson, seededRng(seed)) };
  if (block.kind === "ordenar") {
    const order = orderItemsOf(lesson, await getLexicon(), ORDER_ADJUSTS, ORDER_NOTES);
    return order.length ? { ...out, order } : none();
  }
  if (block.kind === "frases" || block.kind === "teclear") {
    const entries = entriesOfLesson(lesson, await getLexicon());
    if (block.kind === "frases") {
      const sentences = buildSentenceQuestions(entries, [...getEntries(), ...entries.flat()], seededRng(seed));
      return sentences.length ? { ...out, sentences } : none();
    }
    const typing = withCharNotes(buildTypeQuestions(entries, getSyllables(), seededRng(seed)));
    return typing.length ? { ...out, typing } : none();
  }
  return out;
}

// ── El cierre ───────────────────────────────────────────────────────────

export type ClosingWord = { senseId: string; hanzi: string; pinyin: string; meaning: string };
export type ClassClosing = {
  minutes: number;
  /** Las nuevas que de verdad vio. */
  learned: ClosingWord[];
  /** A la primera, en todos los ejercicios que corrigen. */
  hits: number;
  total: number;
  missed: ClosingWord[];
  /** El punto de gramática que no salió entero. */
  missedPoint: string | null;
  /** Cuántas palabras le tocan de aquí al final de mañana. */
  dueTomorrow: number;
  /** Cuántas palabras repasó con la tarjeta en esta clase. */
  reviewed: number;
  /** Lo que le toca no cabe en una clase como esta: se reparte. */
  split: boolean;
};

/** Las palabras de «Repasar» que respondió en la tarjeta durante la clase, no las que traía el plan. */
async function reviewedIn(stored: StoredClass): Promise<number> {
  const ids = [...new Set(stored.plan.blocks.filter((b) => b.kind === "repaso").flatMap((b) => b.senses ?? []))];
  if (!ids.length) return 0;
  const supabase = await createClient();
  // Fallar en otro ejercicio también deja un evento de la tarjeta, pero sin nota (use-practice-session.ts).
  // La hora la pone el dispositivo y puede ir algo adelantada o atrasada: diez minutos de margen.
  const clock = (iso: string, side: number) => new Date(Date.parse(iso) + side * 600_000).toISOString();
  let query = supabase.from("student_events").select("sense_id").eq("exercise", "card").in("sense_id", ids).or("rating.not.is.null,outcome.eq.known").gte("at", clock(stored.createdAt, -1));
  if (stored.finishedAt) query = query.lte("at", clock(stored.finishedAt, 1));
  const { data, error } = await query;
  if (error) throw error;
  return new Set(data.map((r) => r.sense_id)).size;
}

export async function closingOf(stored: StoredClass): Promise<ClassClosing> {
  const supabase = await createClient();
  const endOfTomorrow = new Date(Date.parse(`${limaDay(new Date().toISOString())}T05:00:00Z`) + 2 * DAY).toISOString();
  const [answers, states, reviewed] = await Promise.all([answersOf(stored.id), skillStates("recognize"), reviewedIn(stored)]);
  const dueTomorrow = [...states.values()].filter((s) => s.stage !== "dismissed" && s.dueAt !== null && s.dueAt !== undefined && Date.parse(s.dueAt) < Date.parse(endOfTomorrow)).length;
  // «Lo que falló» es aparte: no cambia el resultado de los otros bloques.
  const first = firstAnswers(answers).filter((a) => a.exercise !== RETRY_EXERCISE);
  const learned = stored.plan.newSenses.filter((id) => states.has(id));
  const missed = wordsToRetry(answers, [], 60);
  const ids = [...new Set([...learned, ...missed])];
  const words = new Map<string, ClosingWord>();
  if (ids.length) {
    const { data, error } = await supabase.from("senses").select("id, pinyin, meaning_es, words(hanzi)").in("id", ids);
    if (error) throw error;
    for (const s of data as unknown as { id: string; pinyin: string; meaning_es: string | null; words: { hanzi: string } }[]) words.set(s.id, { senseId: s.id, hanzi: s.words.hanzi, pinyin: s.pinyin, meaning: s.meaning_es ?? "" });
  }
  const failedItem = first.find((a) => a.exercise === "gramatica" && !a.hit)?.item;
  return {
    minutes: Math.max(1, Math.round(stored.activeMs / 60_000)),
    learned: learned.flatMap((id) => words.get(id) ?? []),
    hits: first.filter((a) => a.hit).length,
    total: first.length,
    missed: missed.flatMap((id) => words.get(id) ?? []),
    missedPoint: questionsOf(1).find((q) => q.item.id === failedItem)?.point.title ?? null,
    dueTomorrow,
    reviewed,
    split: dueTomorrow > sizeOf(stored.plan.minutes, "repaso"),
  };
}

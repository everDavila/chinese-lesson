import "server-only";

import type { Skill } from "@/actions/student";
import { allPages } from "./in-chunks";
import { resolveThemeIcon, type ThemeIconName } from "./theme-icons.ts";
import { difficultyOf, isFrequencyCollection, isRadicalCollection, parseAmount, parseSource, pickForPractice, pickNew, pickSeen, progressOf, themeGroup, type Difficulty, type PickState, type SourceProgress, type ThemeGroup } from "./practice-pick";
import type { Lesson } from "./lesson-types";
import { listenCards, soundAlikes, TONES_FROM, type ListenCard } from "./listening";
import { clozeExtras, type ClozeCard } from "./cloze";
import { memo } from "./memo";
import { inStudyOrder, isReordered } from "./study-order";
import { createClient } from "./supabase/server";
import { classesOf } from "./word-classes-data";

// Material de práctica del alumno: el del sistema (niveles HSK y temas). El
// alumno elige la fuente y cuántas palabras; aquí se deciden cuáles.

/** Los temas son las plantillas del sistema (colecciones sin dueño), sin las de nivel HSK. */
export type Theme = { id: string; title: string; description: string | null; words: number; group: ThemeGroup };

export async function listThemes(): Promise<Theme[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("collections")
    .select("id, title, description, source_note, lessons(archived_at, lesson_items(count))")
    .is("owner_id", null)
    .order("title");
  if (error) throw error;
  type Row = { id: string; title: string; description: string | null; source_note: string | null; lessons: { archived_at: string | null; lesson_items: { count: number }[] }[] };
  return (data as unknown as Row[]).flatMap((c) => {
    const group = themeGroup(c.source_note);
    const words = c.lessons.filter((l) => !l.archived_at).reduce((n, l) => n + (l.lesson_items[0]?.count ?? 0), 0);
    return group && words > 0 && !isFrequencyCollection(c.title) && !isRadicalCollection(c.title) ? [{ id: c.id, title: c.title, description: c.description, words, group }] : [];
  });
}

/** Un tema con cuánto lleva el alumno: dominadas y en progreso (reconocer) sobre el total de palabras distintas. */
export type ThemeProgress = Theme & { icon: ThemeIconName; mastered: number; inProgress: number; /** Última actividad del alumno en este tema (ISO), null si no ha empezado. */ lastAt: string | null; difficulty: Difficulty | null };

type ThemeRow = { id: string; title: string; description: string | null; source_note: string | null };

// Lo que no depende del alumno (títulos, grupos, íconos de los temas): en memoria, como el resto del catálogo.
const loadThemeCatalog = () => memo("theme-catalog", CATALOG_TTL, async () => {
  const supabase = await createClient();
  const [{ data, error }, stored] = await Promise.all([
    supabase.from("collections").select("id, title, description, source_note").is("owner_id", null).order("title"),
    // Aparte y sin exigirlo: si la columna `icon` aún no existe en la base, el título decide.
    supabase.from("collections").select("id, icon").is("owner_id", null),
  ]);
  if (error) throw error;
  return { rows: data as unknown as ThemeRow[], storedIcons: stored.error ? [] : ((stored.data ?? []) as { id: string; icon: string | null }[]) };
});

export async function listThemesWithProgress(): Promise<ThemeProgress[]> {
  const supabase = await createClient();
  const [catalog, progress] = await Promise.all([
    loadThemeCatalog(),
    // El conteo lo hace la base (migración 20261208000000): antes se traían todas las palabras de todos los temas.
    // Es lo único que cambia con el alumno, así que va siempre fresco.
    supabase.rpc("student_theme_progress"),
  ]);
  if (progress.error) throw progress.error;
  type Stat = { collection_id: string; words: number; mastered: number; in_progress: number; last_at: string | null; avg_level: number | string | null };
  const storedIcon = new Map(catalog.storedIcons.map((r) => [r.id, r.icon]));
  const stats = new Map(((progress.data ?? []) as Stat[]).map((r) => [r.collection_id, r]));
  return catalog.rows.flatMap((c) => {
    const group = themeGroup(c.source_note);
    const stat = stats.get(c.id);
    if (!group || !stat || stat.words === 0 || isFrequencyCollection(c.title) || isRadicalCollection(c.title)) return [];
    return [{
      id: c.id, title: c.title, description: c.description, words: stat.words, group,
      mastered: stat.mastered, inProgress: stat.in_progress, lastAt: stat.last_at,
      difficulty: difficultyOf(stat.avg_level === null ? null : Number(stat.avg_level)),
      icon: resolveThemeIcon(c.title, group, storedIcon.get(c.id)),
    }];
  });
}

/** Bloques de una colección del sistema con pestaña propia (cada lección es un tramo), en orden. */
export type FrequencyBlock = { id: string; title: string; words: number };

export const listFrequencyBlocks = () => listBlocks("Alta frecuencia%");
export const listRadicalBlocks = () => listBlocks("Radicales%");

const CATALOG_TTL = 10 * 60 * 1000;

const listBlocks = (titlePattern: string): Promise<FrequencyBlock[]> => memo(`blocks:${titlePattern}`, CATALOG_TTL, () => loadBlocks(titlePattern));

async function loadBlocks(titlePattern: string): Promise<FrequencyBlock[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("collections")
    .select("title, lessons(id, title, position, archived_at, lesson_items(count))")
    .is("owner_id", null)
    .ilike("title", titlePattern)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return [];
  type Row = { lessons: { id: string; title: string; position: number; archived_at: string | null; lesson_items: { count: number }[] }[] };
  return (data as unknown as Row).lessons
    .filter((l) => !l.archived_at)
    .sort((a, b) => a.position - b.position)
    .map((l) => ({ id: l.id, title: l.title, words: l.lesson_items[0]?.count ?? 0 }))
    .filter((l) => l.words > 0);
}

/** Lo que lleva el alumno en cada bloque de frecuencia y de radicales (id de lección → avance). */
export async function getBlockProgress(): Promise<Record<string, SourceProgress>> {
  const [frequency, radicals] = await Promise.all([listFrequencyBlocks(), listRadicalBlocks()]);
  const ids = [...frequency, ...radicals].map((b) => b.id);
  if (!ids.length) return {};
  const [items, states] = await Promise.all([
    memo(`block-items:${ids.join(",")}`, CATALOG_TTL, async () => {
      const supabase = await createClient();
      return allPages<{ lesson_id: string; sense_id: string }>((from, to) => supabase.from("lesson_items").select("lesson_id, sense_id").in("lesson_id", ids).order("lesson_id").order("position").range(from, to));
    }),
    skillStates("recognize"),
  ]);
  const byLesson = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (const i of items) byLesson.get(i.lesson_id)?.push(i.sense_id);
  const now = new Date();
  return Object.fromEntries([...byLesson].map(([id, senses]) => [id, progressOf(senses, states, now)]));
}

// Las palabras del catálogo (solo el hanzi, ~11 000), para partir las frases de «Ordenar».
// Se guardan en memoria unos minutos: el catálogo casi no cambia y pedirlas cuesta una
// docena de consultas.
let lexiconCache: { at: number; words: Set<string> } | null = null;
const LEXICON_TTL_MS = 10 * 60 * 1000;

export async function getLexicon(): Promise<Set<string>> {
  if (lexiconCache && Date.now() - lexiconCache.at < LEXICON_TTL_MS) return lexiconCache.words;
  const supabase = await createClient();
  const rows = await allPages<{ hanzi: string }>(
    (from, to) => supabase.from("words").select("hanzi").order("hanzi").range(from, to) as unknown as PromiseLike<{ data: { hanzi: string }[] | null; error: unknown }>,
  );
  const words = new Set(rows.map((r) => r.hanzi));
  lexiconCache = { at: Date.now(), words };
  return words;
}

export async function skillStates(skill: Skill): Promise<Map<string, PickState>> {
  const supabase = await createClient();
  const rows = await allPages<{ sense_id: string; stage: string; due_at: string | null; updated_at: string | null }>(
    (from, to) => supabase.from("student_word_state").select("sense_id, stage, due_at, updated_at").eq("skill", skill).range(from, to) as unknown as PromiseLike<{ data: { sense_id: string; stage: string; due_at: string | null; updated_at: string | null }[] | null; error: unknown }>,
  );
  return new Map(rows.map((r) => [r.sense_id, { stage: r.stage, dueAt: r.due_at, updatedAt: r.updated_at }]));
}

/** De estas palabras, las que ya escribió alguna vez. Si no se puede saber, ninguna: salen con la guía. */
export async function getWrittenIds(senseIds: readonly string[]): Promise<string[]> {
  const states = await skillStates("write").catch(() => new Map<string, PickState>());
  return senseIds.filter((id) => states.has(id));
}

/** Las palabras que el alumno ya vio alguna vez, en cualquier destreza: para elegir frases que las reutilicen. */
export async function getSeenWords(): Promise<Set<string>> {
  const supabase = await createClient();
  type Row = { senses: { words: { hanzi: string } | null } | null };
  const rows = await allPages<Row>(
    (from, to) => supabase.from("student_word_state").select("senses(words(hanzi))").order("sense_id").order("skill").range(from, to) as unknown as PromiseLike<{ data: Row[] | null; error: unknown }>,
  );
  return new Set(rows.flatMap((r) => r.senses?.words?.hanzi ?? []));
}

/** Lo ya visto con su sonido y su significado, una vez cada palabra aunque tenga varias destrezas. */
async function getSeenCards() {
  const supabase = await createClient();
  type Row = { sense_id: string; senses: { pinyin: string | null; meaning_es: string | null; words: { hanzi: string } | null; word_levels: { level: number; standard: string }[] } | null };
  const rows = await allPages<Row>(
    (from, to) => supabase.from("student_word_state").select("sense_id, senses(pinyin, meaning_es, words(hanzi), word_levels(level, standard))").order("sense_id").order("skill").range(from, to) as unknown as PromiseLike<{ data: Row[] | null; error: unknown }>,
  );
  const seen = new Map<string, ListenCard>(rows.flatMap((r) => (r.senses?.words ? [[r.sense_id, { id: r.sense_id, hanzi: r.senses.words.hanzi, pinyin: r.senses.pinyin ?? "", meaning: r.senses.meaning_es ?? "" }] as const] : [])));
  return { rows, seen: [...seen.values()] };
}

/** Lo que «Completar» necesita del servidor: el tipo de cada palabra de la tanda y otras ya vistas del mismo tipo. */
export type ClozeMaterial = { classes: Record<string, string[]>; extras: ClozeCard[] };

/** Si la consulta de lo ya visto falla, la práctica sigue con las palabras de la tanda. */
export async function getClozeMaterial(lesson: Lesson, rng: () => number): Promise<ClozeMaterial> {
  const cards = listenCards(lesson).map((c) => ({ ...c, sentences: [], classes: classesOf(c.hanzi, c.pinyin) }));
  const classes = Object.fromEntries(cards.map((c) => [c.id, c.classes]));
  try {
    const { seen } = await getSeenCards();
    return { classes, extras: clozeExtras(cards, seen.map((c) => ({ ...c, sentences: [], classes: classesOf(c.hanzi, c.pinyin) })), rng) };
  } catch (error) {
    console.error("Completar, palabras del mismo tipo:", error instanceof Error ? error.message : "error de la base");
    return { classes, extras: [] };
  }
}

/**
 * Las palabras ya vistas que suenan como las de esta lección, para las opciones de «Escuchar» y, con `reading`, de «¿Cómo se lee?» (ahí el tono se ve escrito: siempre valen parejas de solo tono). Solo
 * viajan esas pocas, no todo lo visto. `tones`: ya va por HSK 2 y pueden salir parejas de solo tono. Si la consulta falla, la práctica sigue con las de la tanda.
 */
export async function getSoundAlikes(lesson: Lesson, rng: () => number, reading = false): Promise<{ others: ListenCard[]; tones: boolean }> {
  try {
    const { rows, seen } = await getSeenCards();
    const beyond = new Set(rows.filter((r) => r.senses?.word_levels.some((l) => l.standard === "hsk-3.0" && l.level >= 2)).map((r) => r.sense_id));
    const tones = reading || beyond.size >= TONES_FROM;
    return { others: soundAlikes(listenCards(lesson), seen, rng, tones), tones };
  } catch (error) {
    console.error("Palabras que suenan parecido:", error instanceof Error ? error.message : "error de la base");
    return { others: [], tones: false };
  }
}

export type PracticePlan = { title: string; senseIds: string[]; /** La fuente no tiene palabras nuevas ni por repasar. */ done: boolean };

/** Arma la práctica de `n` palabras de una fuente (`hsk-3`, `tema-<id>`, `frecuencia-<id de lección>`, `radicales-<id de lección>`). null si la fuente no es válida. */
export async function planPractice(sourceParam: string | undefined, amountParam: string | undefined, skill: Skill, reviewOnly = false, newOnly = false, seenOnly = false): Promise<PracticePlan | null> {
  const source = parseSource(sourceParam);
  if (!source) return null;
  const n = parseAmount(amountParam);
  const supabase = await createClient();
  const states = await skillStates(skill);
  const now = new Date();
  // «Estudiar» enseña solo lo nuevo; los demás ejercicios, primero lo vencido y luego lo nuevo.
  const pick = (ids: string[]) => (seenOnly ? pickSeen(ids, states, n) : newOnly ? pickNew(ids, states, n) : pickForPractice(ids, states, n, now, reviewOnly));

  if (source.kind === "hsk") {
    // En el orden del temario, página a página, hasta tener suficientes palabras nuevas. Un nivel con
    // orden de estudio propio (HSK 1 a 3, study-order.ts) se trae entero para poder ordenarlo.
    const reordered = isReordered(source.level);
    const size = reordered ? 1000 : 200;
    const seen: string[] = [];
    for (let from = 0; ; from += size) {
      const { data, error } = await supabase
        .from("word_levels")
        .select("sense_id, source_order")
        .eq("standard", "hsk-3.0")
        .eq("level", source.level)
        .not("sense_id", "is", null)
        .order("source_order", { ascending: true })
        .range(from, from + size - 1);
      if (error) throw error;
      const rows = (data ?? []) as { sense_id: string; source_order: number }[];
      seen.push(...(reordered ? inStudyOrder(rows, (r) => r.source_order) : rows).map((r) => r.sense_id));
      const picked = pick(seen);
      const nowIso = now.toISOString();
      // Sin nuevas, lo que hay que juntar son las vencidas; con nuevas, las que aún no se han visto.
      const enough = seenOnly
        ? picked.length
        : reviewOnly
        ? seen.filter((id) => { const st = states.get(id); return !!st && st.stage !== "dismissed" && !!st.dueAt && st.dueAt <= nowIso; }).length
        : seen.filter((id) => !states.has(id)).length;
      if (enough >= n || rows.length < size) {
        return { title: `${source.level === 7 ? "HSK 7–9" : `HSK ${source.level}`} · ${picked.length}`, senseIds: picked, done: picked.length === 0 };
      }
    }
  }

  if (source.kind === "frequency" || source.kind === "radicals") {
    const { data: lesson, error: le } = await supabase
      .from("lessons")
      .select("title, archived_at, collection_id, lesson_items(position, sense_id)")
      .eq("id", source.id)
      .maybeSingle();
    if (le) throw le;
    if (!lesson || lesson.archived_at) return null;
    const { data: col, error: ce } = await supabase.from("collections").select("title").eq("id", lesson.collection_id).is("owner_id", null).maybeSingle();
    if (ce) throw ce;
    if (!col || !(source.kind === "frequency" ? isFrequencyCollection(col.title) : isRadicalCollection(col.title))) return null;
    const ordered = [...(lesson.lesson_items as { position: number; sense_id: string }[])].sort((a, b) => a.position - b.position).map((i) => i.sense_id);
    const picked = pick(ordered);
    return { title: `${lesson.title} · ${picked.length}`, senseIds: picked, done: picked.length === 0 };
  }

  const { data, error } = await supabase
    .from("collections")
    .select("title, lessons(position, archived_at, lesson_items(position, sense_id))")
    .eq("id", source.id)
    .is("owner_id", null)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  type Row = { title: string; lessons: { position: number; archived_at: string | null; lesson_items: { position: number; sense_id: string }[] }[] };
  const row = data as unknown as Row;
  const ordered = row.lessons
    .filter((l) => !l.archived_at)
    .sort((a, b) => a.position - b.position)
    .flatMap((l) => [...l.lesson_items].sort((a, b) => a.position - b.position).map((i) => i.sense_id));
  const picked = pick(ordered);
  return { title: `${row.title} · ${picked.length}`, senseIds: picked, done: picked.length === 0 };
}

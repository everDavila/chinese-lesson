import "server-only";

import level1 from "../../contenido/hsk3-level1.json";
import level2 from "../../contenido/hsk3-level2.json";
import level3 from "../../contenido/hsk3-level3.json";
import meanings1 from "../../contenido/significados-hsk1-sin-curar.json";
import meanings2 from "../../contenido/significados-hsk2-sin-curar.json";
import meanings3 from "../../contenido/significados-hsk3-sin-curar.json";
import batches from "../../contenido/tandas-hsk1.json";
import characters from "../../data/characters.json";
import { tasksFromBatches, tasksFromSentences, wordsTogether, type LevelWord } from "./correction-tasks";
import type { Task } from "./free-correction";
import { getEntries, type LabLevel } from "./practice-sentences-data";
import type { Readings } from "./sentence-pinyin";
import { createClient } from "./supabase/server";

// Datos de «Corregir mi chino»: las palabras de HSK 1–3 (JSON del repo) y, con sesión, su sentido en la base.

/** Lo que se sabe de una palabra de HSK 1–3; undefined si no es de esos niveles. */
export const levelWord = (hanzi: string): LevelWord | undefined => getWords().get(hanzi);

let words: Map<string, LevelWord> | null = null;
/** Hanzi → palabra. Una forma repetida (得 de / dé) se queda con la del nivel más bajo. */
function getWords(): Map<string, LevelWord> {
  if (words) return words;
  words = new Map();
  for (const [level, meanings] of [[level1, meanings1], [level2, meanings2], [level3, meanings3]] as const) {
    const meaningOf = new Map(meanings.meanings.map((m) => [m.hanzi, m.meaningEs ?? ""]));
    for (const w of level.words) if (!words.has(w.hanzi)) words.set(w.hanzi, { hanzi: w.hanzi, pinyin: w.pinyin, meaning: meaningOf.get(w.hanzi) ?? "", pos: w.partOfSpeech ?? "" });
  }
  return words;
}

let readings: Readings | null = null;
export function getReadings(): Readings {
  return (readings ??= {
    words: new Map([...getWords()].map(([h, w]) => [h, w.pinyin])),
    chars: new Map(Object.entries(characters as Record<string, { pinyin: string[] }>).flatMap(([c, i]) => (i.pinyin[0] ? [[c, i.pinyin[0]] as const] : []))),
  });
}

let together: ReturnType<typeof wordsTogether> | null = null;
export function buildTasks(level: LabLevel, seen: ReadonlySet<string>, n: number, rng: () => number): Task[] {
  return level === 1 ? tasksFromBatches(batches.tandas.map((b) => b.palabras), getWords(), seen, (together ??= wordsTogether(getEntries())), n, rng) : tasksFromSentences(getEntries(), level, getWords(), seen, n, rng);
}

/** «Tu frase» de la clase: parejas de las palabras de hoy y, si no alcanzan, de las de la semana. HSK 3 no tiene tandas: van las que ya salen juntas en una frase. */
export function buildClassTasks(today: readonly string[], week: readonly string[], n: number, rng: () => number): Task[] {
  const linked = (together ??= wordsTogether(getEntries()));
  const mine = new Set(today);
  const third = today.length > 0 && today.every((h) => level3.words.some((w) => w.hanzi === h));
  const first = third
    ? tasksFromSentences(getEntries().filter((e) => mine.has(e.hanzi)), 3, getWords(), mine, n, rng)
    : tasksFromBatches([today], getWords(), mine, linked, n, rng);
  if (first.length >= n) return first;
  const used = new Set(first.flatMap((t) => t.map((w) => w.hanzi)));
  const rest = week.filter((h) => !used.has(h)).slice(0, 30);
  return [...first, ...tasksFromBatches([rest], getWords(), new Set(rest), linked, n - first.length, rng)];
}

/** Pone a cada palabra su sentido en la base, para que la memoria sepa de cuál se habla. Sin él, no se guarda. */
export async function withSenses(tasks: readonly Task[]): Promise<Task[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("word_levels")
    .select("sense_id, source_order, words!inner(hanzi)")
    .eq("standard", "hsk-3.0")
    .lte("level", 3)
    .not("sense_id", "is", null)
    .in("words.hanzi", tasks.flatMap((t) => t.map((w) => w.hanzi)))
    .order("source_order", { ascending: false });
  if (error) console.error("Corregir mi chino, sentidos:", error.message);
  // De mayor a menor: gana el del nivel más bajo, como en getWords.
  const senseOf = new Map(((data ?? []) as unknown as { sense_id: string; words: { hanzi: string } }[]).map((r) => [r.words.hanzi, r.sense_id]));
  return tasks.map((t) => t.map((w) => ({ ...w, senseId: senseOf.get(w.hanzi) })) as Task);
}

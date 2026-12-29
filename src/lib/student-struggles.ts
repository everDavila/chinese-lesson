import "server-only";

import { cache } from "react";

import { findStruggles, grammarPoint, type AnswerExercise, type ErrorKind, type PastAnswer, type Struggle } from "./answer-memory";
import { GRAMMAR_POINTS, isGrammarPoint, PRACTICABLE_POINTS } from "./grammar-points";
import { tonePair } from "./sounds";
import { createClient } from "./supabase/server";

// «Lo que te cuesta» (Diagnóstico): lee la memoria de respuestas y le pone nombre a lo que se repite.
// RLS ya limita las filas a las del propio alumno.

const WINDOW_DAYS = 60;
const MAX_ANSWERS = 1000;
const RECENT = 5;

export type StruggleWord = { senseId: string; hanzi: string; pinyin: string; meaningEs: string };
export type StruggleView = Omit<Struggle, "senses"> & { words: StruggleWord[]; /** Las dos palabras del par suenan igual salvo el tono. */ toneOnly: boolean; pointTitle?: string; href: string };
export type RecentMiss = { key: string; exercise: AnswerExercise; word?: StruggleWord; chosen?: string; pointTitle?: string };
export type StrugglesView = { answers: number; struggles: StruggleView[]; recent: RecentMiss[] };

type Row = { exercise: string; sense_id: string | null; item: string | null; hit: boolean; error_kind: string | null; chosen_sense: string | null; chosen: string | null; expected: string | null; at: string };
type SenseRow = { id: string; pinyin: string; meaning_es: string | null; words: { hanzi: string } | { hanzi: string }[] | null };

const pointTitle = (point: string) => (isGrammarPoint(point) ? GRAMMAR_POINTS[point] : undefined);

/** A dónde lleva «Practicar esto». Las que fallan en un ejercicio que se arma con una sola palabra van a ese; el resto, a tarjetas. */
function practiceHref(s: Struggle): string {
  if (s.type === "grammar") return s.point && PRACTICABLE_POINTS.has(s.point) ? "/estudiante?ejercicio=gramatica" : "/lab/corregir-mi-chino";
  const exercise = ["tonos", "pinyin", "ordenar"].includes(s.exercise) && s.type !== "pair" ? s.exercise : "tarjeta";
  return `/estudiante?repaso=estas&palabras=${s.senses.slice(0, 20).join(",")}&ejercicio=${exercise}`;
}

/** La memoria de respuestas de los 60 días anteriores a `until` (ISO; hoy si falta), de lo más nuevo a lo más viejo. null si no se pudo leer. */
export const loadAnswers = cache(async (until?: string): Promise<PastAnswer[] | null> => {
  const supabase = await createClient();
  const end = until ? new Date(until) : new Date();
  const since = new Date(end.getTime() - WINDOW_DAYS * 24 * 3600_000).toISOString();
  const { data, error } = await supabase
    .from("student_answers")
    .select("exercise, sense_id, item, hit, error_kind, chosen_sense, chosen, expected, at")
    // «¿Ya las sabes?» pregunta por palabras que aún no se enseñan: no saberlas no es un error.
    .neq("exercise", "comprobar")
    .gte("at", since)
    // Sin `until` entra todo, también una respuesta con el reloj del celular algo adelantado.
    .lt("at", until ?? "9999-01-01")
    .order("at", { ascending: false })
    .limit(MAX_ANSWERS);
  if (error) {
    console.error("Memoria de respuestas:", error.message);
    return null;
  }
  return (data as Row[]).map((r) => ({
    exercise: r.exercise as AnswerExercise, senseId: r.sense_id, item: r.item, hit: r.hit, kind: r.error_kind as ErrorKind | null,
    chosenSense: r.chosen_sense, chosen: r.chosen, expected: r.expected, at: r.at,
  }));
});

async function loadWords(ids: readonly string[]): Promise<Map<string, StruggleWord>> {
  const words = new Map<string, StruggleWord>();
  if (!ids.length) return words;
  const supabase = await createClient();
  const { data: senses } = await supabase.from("senses").select("id, pinyin, meaning_es, words(hanzi)").in("id", ids);
  for (const s of (senses ?? []) as unknown as SenseRow[]) {
    const w = Array.isArray(s.words) ? s.words[0] : s.words;
    if (w) words.set(s.id, { senseId: s.id, hanzi: w.hanzi, pinyin: s.pinyin, meaningEs: s.meaning_es ?? "" });
  }
  return words;
}

const idsOf = (struggles: readonly Struggle[]) => struggles.flatMap((s) => s.senses.slice(0, 20));

function withWords(struggles: readonly Struggle[], words: ReadonlyMap<string, StruggleWord>): StruggleView[] {
  return struggles.map(({ senses, ...s }) => {
    const list = senses.flatMap((id) => words.get(id) ?? []);
    return { ...s, words: list, toneOnly: s.type === "pair" && list.length === 2 && tonePair(list[0].pinyin, list[1].pinyin) !== null, pointTitle: s.point && pointTitle(s.point), href: practiceHref({ senses, ...s }) };
  }).filter((s) => (s.type === "grammar" ? s.pointTitle : s.type === "pair" ? s.words.length === 2 : s.words.length > 0));
}

/** Les pone nombre: las palabras, el título del punto y a dónde ir a practicarlo. */
export const describeStruggles = async (struggles: readonly Struggle[]) => withWords(struggles, await loadWords([...new Set(idsOf(struggles))]));

/** null si no se pudo leer: la página sigue sin esta sección. */
export async function getStruggles(): Promise<StrugglesView | null> {
  const answers = await loadAnswers();
  if (!answers) return null;
  const struggles = findStruggles(answers).slice(0, RECENT);
  // Lo último que falló, una vez cada cosa: es lo que se muestra mientras no hay nada que se repita. Un fallo de «Responde» no es de una palabra ni de un punto.
  const recentRows = struggles.length ? [] : [...new Map(answers.filter((a) => !a.hit && a.exercise !== "responde").reverse().map((a) => [a.senseId ?? a.item, a])).values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, RECENT);

  const words = await loadWords([...new Set([...idsOf(struggles), ...recentRows.flatMap((a) => (a.senseId ? [a.senseId] : []))])]);
  return {
    answers: answers.length,
    struggles: withWords(struggles, words),
    recent: recentRows.flatMap((a) => {
      const title = a.item ? pointTitle(grammarPoint(a.item)) : undefined;
      // En «Corregir mi chino», si hay punto de gramática, eso es lo que falló y no la palabra.
      const word = a.senseId && !(a.exercise === "corregir" && title) ? words.get(a.senseId) : undefined;
      // En Tonos y Ordenar lo respondido no se entiende suelto («2-4»): solo se dice el ejercicio.
      const chosen = a.exercise === "tonos" || a.exercise === "ordenar" ? undefined : (a.chosen ?? undefined);
      return word || title ? [{ key: `${a.at}${a.senseId ?? a.item}`, exercise: a.exercise, word, chosen, pointTitle: title }] : [];
    }),
  };
}

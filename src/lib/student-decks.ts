import "server-only";

import { createClient } from "./supabase/server";

// Mazos del alumno: listas de palabras con nombre (tablas student_decks y
// student_deck_words; RLS deja ver solo los propios). Se arman en el rastreador HSK
// y se practican desde Aprende.

/** Topes que también pone la base (migración 20261228000000_mazos_alumno). */
export const MAX_DECKS = 30;
export const MAX_DECK_WORDS = 60;
export const MAX_DECK_NAME = 40;

export type Deck = { id: string; name: string; senseIds: string[] };

type Row = { id: string; name: string; student_deck_words: { sense_id: string; added_at: string }[] | null };

const toDeck = (r: Row): Deck => ({
  id: r.id,
  name: r.name,
  senseIds: (r.student_deck_words ?? []).toSorted((a, b) => a.added_at.localeCompare(b.added_at)).map((w) => w.sense_id),
});

/** Los mazos del alumno, del más nuevo al más viejo. */
export async function getDecks(): Promise<Deck[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("student_decks").select("id, name, student_deck_words(sense_id, added_at)").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return ((data ?? []) as Row[]).map(toDeck);
}

/** Un mazo del alumno, o null si no existe o no es suyo. */
export async function getDeck(id: string): Promise<Deck | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("student_decks").select("id, name, student_deck_words(sense_id, added_at)").eq("id", id).maybeSingle();
  return data ? toDeck(data as Row) : null;
}

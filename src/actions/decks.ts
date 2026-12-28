"use server";

import { MAX_DECK_NAME, MAX_DECK_WORDS } from "@/lib/student-decks";
import { createClient } from "@/lib/supabase/server";

// Mazos del alumno (src/lib/student-decks.ts). RLS y los topes de la base hacen
// cumplir que cada mazo sea del propio alumno; aquí se valida la forma.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type DeckResult = { ok: true; id: string; added: number } | { ok: false; error: "session" | "name" | "words" | "full" | "decks" | "failed" };

const cleanName = (name: unknown) => (typeof name === "string" ? name.replace(/\s+/g, " ").trim() : "");
const cleanIds = (ids: unknown) => (Array.isArray(ids) ? [...new Set(ids.filter((x): x is string => typeof x === "string" && UUID.test(x)))] : []);

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, id: (data?.claims.sub as string | undefined) ?? null };
}


/** Crea un mazo con esas palabras (hasta 60). */
export async function createDeck(name: string, senseIds: string[]): Promise<DeckResult> {
  const title = cleanName(name);
  const ids = cleanIds(senseIds);
  if (!title || title.length > MAX_DECK_NAME) return { ok: false, error: "name" };
  if (!ids.length || ids.length > MAX_DECK_WORDS) return { ok: false, error: "words" };
  const { supabase, id } = await session();
  if (!id) return { ok: false, error: "session" };
  const { data, error } = await supabase.from("student_decks").insert({ student_id: id, name: title }).select("id").single();
  if (error || !data) return { ok: false, error: error?.code === "23514" ? "decks" : "failed" };
  const { error: wordsError } = await supabase.from("student_deck_words").insert(ids.map((sense_id) => ({ deck_id: data.id, sense_id })));
  if (wordsError) {
    await supabase.from("student_decks").delete().eq("id", data.id);
    return { ok: false, error: "failed" };
  }
  return { ok: true, id: data.id, added: ids.length };
}

/** Suma palabras a un mazo; las que ya estaban no cuentan. Si no caben todas, no suma ninguna. */
export async function addToDeck(deckId: string, senseIds: string[]): Promise<DeckResult> {
  const ids = cleanIds(senseIds);
  if (!UUID.test(deckId) || !ids.length) return { ok: false, error: "words" };
  const { supabase, id } = await session();
  if (!id) return { ok: false, error: "session" };
  const { data: current, error } = await supabase.from("student_deck_words").select("sense_id").eq("deck_id", deckId);
  if (error) return { ok: false, error: "failed" };
  const have = new Set((current ?? []).map((r) => r.sense_id as string));
  const fresh = ids.filter((x) => !have.has(x));
  if (have.size + fresh.length > MAX_DECK_WORDS) return { ok: false, error: "full" };
  if (fresh.length) {
    const { error: insertError } = await supabase.from("student_deck_words").insert(fresh.map((sense_id) => ({ deck_id: deckId, sense_id })));
    if (insertError) return { ok: false, error: insertError.code === "23514" ? "full" : "failed" };
    await supabase.from("student_decks").update({ updated_at: new Date().toISOString() }).eq("id", deckId);
  }
  return { ok: true, id: deckId, added: fresh.length };
}

export async function renameDeck(deckId: string, name: string): Promise<boolean> {
  const title = cleanName(name);
  if (!UUID.test(deckId) || !title || title.length > MAX_DECK_NAME) return false;
  const { supabase, id } = await session();
  if (!id) return false;
  const { data, error } = await supabase.from("student_decks").update({ name: title, updated_at: new Date().toISOString() }).eq("id", deckId).select("id");
  if (error || !data?.length) return false;
  return true;
}

export async function deleteDeck(deckId: string): Promise<boolean> {
  if (!UUID.test(deckId)) return false;
  const { supabase, id } = await session();
  if (!id) return false;
  const { data, error } = await supabase.from("student_decks").delete().eq("id", deckId).select("id");
  if (error || !data?.length) return false;
  return true;
}

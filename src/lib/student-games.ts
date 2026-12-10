import "server-only";
import { RADIO_EPISODE, RADIO_GAME, type LevelStars } from "./radio-levels.ts";
import { createClient } from "./supabase/server";

/** Las mejores estrellas del alumno en cada nivel de La radio (lo que no ha jugado no aparece). Falla si la tabla no responde. */
export async function getRadioStars(): Promise<LevelStars> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("game_level_results").select("level, stars").eq("game", RADIO_GAME).eq("episode", RADIO_EPISODE);
  if (error) throw error;
  return new Map((data ?? []).map((r) => [r.level as number, r.stars as number]));
}

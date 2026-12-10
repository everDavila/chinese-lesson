"use server";

import { LEVEL_COUNT, RADIO_EPISODE, RADIO_GAME } from "@/lib/radio-levels";
import { createClient } from "@/lib/supabase/server";

// Resultados de los juegos (tabla game_level_results). Sin sesión no se guarda nada. RLS
// obliga a que cada fila sea del propio alumno; aquí solo se valida la forma.

/** Anota una partida de un nivel de La radio: suma una jugada y conserva la mejor marca. */
export async function saveRadioResult(level: number, stars: number): Promise<boolean> {
  if (!Number.isInteger(level) || level < 1 || level > LEVEL_COUNT) return false;
  if (!Number.isInteger(stars) || stars < 0 || stars > 3) return false;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return false;
  const { error } = await supabase.rpc("record_game_result", { p_game: RADIO_GAME, p_episode: RADIO_EPISODE, p_level: level, p_stars: stars });
  if (error) {
    console.error("Resultado de juego:", error.message);
    return false;
  }
  return true;
}

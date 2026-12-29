import "server-only";

import { createClient } from "./supabase/server";

/** El id de la cuenta con sesión, sin leer su perfil; null si no hay. */
export async function getAccountId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims.sub ?? null;
}

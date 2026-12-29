import "server-only";

// Memoria de corta vida para datos del catálogo que son iguales para todos los alumnos
// (conteos por nivel, bloques de frecuencia y radicales). Vive en la instancia del
// servidor: cada pantalla de Practicar se ahorra consultas a Supabase. Nunca para datos
// del alumno (progreso, repaso): esos van siempre frescos.
const store = new Map<string, { at: number; value: unknown }>();

export async function memo<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const value = await load();
  store.set(key, { at: Date.now(), value });
  return value;
}

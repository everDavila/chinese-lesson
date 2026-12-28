import type { Level } from "@/lib/grammar-levels";
import { EMPTY_SAVED, parseSaved, type Saved, type TopicKey } from "@/lib/grammar-topics";

// Avance del piloto de Gramática por temas: solo en este navegador, sin base ni cuenta. Store externo
// para useSyncExternalStore (en el servidor siempre está vacío, sin desajustes de hidratación).
const KEY = "renshi:lab-gramatica";
const listeners = new Set<() => void>();
let cache: Saved | null = null;

function read(): Saved {
  if (cache) return cache;
  try {
    cache = parseSaved(localStorage.getItem(KEY));
  } catch {
    cache = EMPTY_SAVED;
  }
  return cache;
}

function write(next: Saved) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  listeners.forEach((l) => l());
}

export const grammarProgressStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: read,
  getServerSnapshot: () => EMPTY_SAVED,
  setLevel: (level: Level) => write({ ...read(), level }),
  record: (key: TopicKey, right: number, total: number) => write({ ...read(), progress: { ...read().progress, [key]: [right, total] } }),
};

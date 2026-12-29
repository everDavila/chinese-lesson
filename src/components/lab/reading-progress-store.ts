import { EMPTY_READINGS, parseReadings, type ReadingLevel, type SavedReadings } from "@/lib/reading-list";

// Avance del piloto de lecturas: solo en este navegador, sin base ni cuenta. Store externo para
// useSyncExternalStore (en el servidor siempre está vacío, sin desajustes de hidratación).
const KEY = "renshi:lab-lecturas";
const listeners = new Set<() => void>();
let cache: SavedReadings | null = null;

function read(): SavedReadings {
  if (cache) return cache;
  try {
    cache = parseReadings(localStorage.getItem(KEY));
  } catch {
    cache = EMPTY_READINGS;
  }
  return cache;
}

function write(next: SavedReadings) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  listeners.forEach((l) => l());
}

export const readingProgressStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: read,
  getServerSnapshot: () => EMPTY_READINGS,
  setLevel: (level: ReadingLevel) => read().level !== level && write({ ...read(), level }),
  record: (id: string, right: number, total: number) => write({ ...read(), progress: { ...read().progress, [id]: [right, total] } }),
};

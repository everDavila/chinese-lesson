// ¿Cambió algo que el inicio muestra desde que se armó su foto? Las prácticas avisan aquí
// cuando guardan algo; el inicio (HomeRefresher) compara con la hora de su foto y, si hay
// algo más nuevo, espera a que lo guardado llegue al servidor y pide la foto nueva.

const KEY = "renshi:inicio-cambio";
const pending = new Set<Promise<unknown>>();
const listeners = new Set<() => void>();

/**
 * Anota que algo del inicio cambió; si se pasa la escritura en curso, el inicio la espera.
 * Devuelve la misma escritura, para encadenar: `await noteHomeChange(clearKnown(id))`.
 */
export function noteHomeChange(): void;
export function noteHomeChange<T>(write: Promise<T>): Promise<T>;
export function noteHomeChange<T>(write?: Promise<T>): Promise<T> | void {
  try {
    localStorage.setItem(KEY, String(Date.now()));
  } catch {
    // Sin almacenamiento: el inicio se pondrá al día cuando venza su foto (HOME_MEMORY).
  }
  if (write) {
    pending.add(write);
    void write.catch(() => {}).finally(() => pending.delete(write));
  }
  listeners.forEach((l) => l());
  return write;
}

/** Hora (ms) del último cambio anotado; 0 si no hay. */
export function lastHomeChange(): number {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
}

export function subscribeHomeChange(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Espera las escrituras en curso (aciertos, tiempo de sesión, palabras sabidas). */
export async function settleHomeWrites(): Promise<void> {
  await Promise.allSettled([...pending]);
}

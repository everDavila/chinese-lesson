import { unstable_isUnrecognizedActionError } from "next/navigation";

// Al publicar una versión nueva de Renshi, una página que ya estaba abierta sigue siendo la anterior y el servidor no
// reconoce lo que pide. Se arregla recargando, pero solo en un momento en que no se pierda nada: quien llama elige
// cuándo. Lo respondido espera en la cola del dispositivo (outbox.ts), que sobrevive a la recarga.

const LAST = "renshi:recarga";
/** Si acaba de recargar y sigue igual, no insiste: que el alumno vea el mensaje. */
const PAUSE_MS = 30_000;
let outdated = false;

/** Anota si `error` es de una página más vieja que el servidor. No recarga. */
export function noteOutdated(error: unknown): void {
  if (unstable_isUnrecognizedActionError(error)) outdated = true;
}

/** Recarga si la página se quedó vieja; antes corre `keep`, para guardar por dónde iba. Devuelve si va a recargar. */
export function reloadIfOutdated(keep?: () => void): boolean {
  if (!outdated) return false;
  try {
    if (Date.now() - Number(sessionStorage.getItem(LAST) ?? 0) < PAUSE_MS) return false;
    sessionStorage.setItem(LAST, String(Date.now()));
    keep?.();
  } catch {
    return false;
  }
  location.reload();
  return true;
}

/** Deja un recado para esta misma pestaña. Sin almacenamiento, no pasa nada. */
export function leaveNote(key: string, value: unknown): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Solo se pierde la comodidad.
  }
}

/** Recoge el recado: se lee una sola vez. */
export function takeNote(key: string): unknown {
  try {
    const saved = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    return JSON.parse(saved ?? "null");
  } catch {
    return null;
  }
}

/** Empezar la clase de estos minutos en cuanto Inicio vuelva a cargar. */
export const START_NOTE = "renshi:empezar";
/** Mostrar en Inicio la clase siguiente, aunque hoy ya hizo una. */
export const AGAIN_NOTE = "renshi:otra-clase";
/** Por dónde iba la clase y lo que faltaba guardar de ella. */
export const CLASS_NOTE = "renshi:clase-a-medias";

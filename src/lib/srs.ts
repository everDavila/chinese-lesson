// Repetición espaciada del alumno (docs/DISENO-AVANCE-ESTUDIANTE.md). Función
// pura: dado el estado previo de una palabra y lo que acaba de pasar, dice la
// etapa y cuándo vuelve. El estado se puede recalcular desde los eventos.
//
// Escalera de intervalos en días: acertar sube un peldaño (dos si se valoró
// «Fácil»); fallar o rendirse la devuelve a repasar en minutos.
//
// «Ya la sé» abre otra escalera, más corta: la palabra sale de la cola diaria y
// vuelve a los 30 días; si al volver se vuelve a decir «Ya la sé» (o se valora
// «Bien» o «Fácil») vuelve a los 60 días más (el día 90); a la tercera se
// retira del todo. Fallarla («Otra vez», «Me costó») reinicia la escalera.
// Se sabe que una palabra va por esa escalera porque su última marca es
// «known»; no hace falta columna nueva.

export type Stage = "seen" | "fragile" | "mastered" | "dismissed";
export type SrsOutcome = "correct" | "wrong" | "gave_up" | "known";
export type SrsState = { stage: Stage; intervalDays: number; /** Último resultado guardado; «known» = va por la escalera de «Ya la sé». */ lastOutcome?: string | null };
export type SrsNext = { stage: Stage; intervalDays: number; dueAt: Date | null; /** Conserva «known» como última marca, para seguir en la escalera de «Ya la sé». */ keepKnown?: boolean };

export const LADDER = [0, 1, 3, 7, 16, 35, 80, 180];
/** «Ya la sé»: días hasta que vuelve la 1.ª y la 2.ª vez; a la 3.ª se retira. */
export const KNOWN_GAPS_DAYS = [30, 60];
/** Intervalo acumulado que se guarda en cada peldaño de «Ya la sé» (30, 90) y al retirarla. */
export const KNOWN_INTERVALS = [30, 90];
export const KNOWN_RETIRED_DAYS = 180;
export const RETRY_MINUTES = 10;
/** Desde este intervalo la palabra se considera dominada. */
export const MASTERED_FROM_DAYS = 7;

const DAY = 24 * 3600 * 1000;

function stepAfter(days: number, skip: number): number {
  const idx = LADDER.findIndex((d) => d > days);
  const target = (idx === -1 ? LADDER.length - 1 : idx) + skip;
  return LADDER[Math.min(target, LADDER.length - 1)];
}

export function nextState(prev: SrsState | null, outcome: SrsOutcome, rating: number | null, now: Date): SrsNext {
  if (prev?.stage === "dismissed" && outcome !== "known") return { stage: "dismissed", intervalDays: prev.intervalDays, dueAt: null };

  if (outcome === "wrong" || outcome === "gave_up") {
    return { stage: "fragile", intervalDays: 0, dueAt: new Date(now.getTime() + RETRY_MINUTES * 60_000) };
  }

  const onKnownLadder = prev?.stage === "mastered" && prev.lastOutcome === "known";
  // Cuando una palabra de la escalera vuelve, acertarla («Bien», «Fácil») vale como decir «Ya la sé».
  if (outcome === "known" || (outcome === "correct" && onKnownLadder)) return knownStep(onKnownLadder ? prev : null, now);

  // correct
  const days = stepAfter(prev?.intervalDays ?? 0, rating === 4 ? 1 : 0);
  const stage: Stage = days >= MASTERED_FROM_DAYS ? "mastered" : prev ? "fragile" : "seen";
  return { stage, intervalDays: days, dueAt: new Date(now.getTime() + days * DAY) };
}

/**
 * Ejercicios que piden otra cosa que reconocer la palabra al leerla: oírla, ordenar la frase o escribirla. «Completar»
 * no está: ahí se lee y se elige la palabra.
 */
export const NOT_READING: readonly string[] = ["escuchar", "frases", "ordenar", "teclear"];

/**
 * Fallar en uno de esos no dice que se olvidó al leerla: la tarjeta que ya se ganó algún día se queda como está (null).
 * De volver a oírla se encarga su propia cuenta (earQueue, class-plan.ts), y en la clase lo fallado se pregunta de nuevo
 * en «Lo que falló», que sí es leerla. La que apenas empieza vuelve en minutos.
 */
export function afterOtherMiss(prev: SrsState | null, now: Date): SrsNext | null {
  return prev && (prev.intervalDays >= 1 || prev.stage === "dismissed") ? null : nextState(prev, "wrong", null, now);
}

/** Siguiente peldaño de «Ya la sé»: 30 días, luego 60 más, y a la tercera se retira. */
function knownStep(prev: SrsState | null, now: Date): SrsNext {
  const rung = !prev ? 0 : prev.intervalDays <= KNOWN_INTERVALS[0] ? 1 : prev.intervalDays <= KNOWN_INTERVALS[1] ? 2 : 3;
  if (rung >= 2) return { stage: "mastered", intervalDays: KNOWN_RETIRED_DAYS, dueAt: null, keepKnown: true };
  return { stage: "mastered", intervalDays: KNOWN_INTERVALS[rung], dueAt: new Date(now.getTime() + KNOWN_GAPS_DAYS[rung] * DAY), keepKnown: true };
}

/** «No me la preguntes más»: sale de la cola y no vuelve. */
export function dismissedState(prev: SrsState | null): SrsNext {
  return { stage: "dismissed", intervalDays: prev?.intervalDays ?? 0, dueAt: null };
}

/** Estrellas de dominio de una palabra, de 0 (sin empezar) a 3. Derivado de la etapa y el intervalo. */
export function masteryStars(state: SrsState | null): 0 | 1 | 2 | 3 {
  if (!state || state.stage === "dismissed") return 0;
  if (state.stage !== "mastered") return 1;
  return state.intervalDays >= 35 ? 3 : 2;
}

// Ejercicio «Emparejar»: unir cada palabra con su significado. Lógica pura (sin
// React ni red) para poder probarla: arma las rondas, baraja con semilla y
// decide el resultado de cada toque.

export type PairCard = { id: string; hanzi: string; meaning: string; /** Para repasar la ronda al terminarla; no entra en el emparejado. */ pinyin?: string };

export const ROUND_SIZE = 5;
const MIN_ROUND = 3;

/** Generador pseudoaleatorio con semilla (mulberry32): el servidor y el cliente barajan igual, sin desajuste de hidratación. */
export function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Semilla estable a partir de un texto (los ids de la práctica). */
export function seedFrom(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const norm = (s: string) => s.trim().toLowerCase();

/**
 * Rondas de `size` pares. Se descartan las palabras cuyo hanzi o significado ya
 * salió (dos columnas con la misma respuesta no tienen solución única). Si la
 * última ronda queda con menos de 3 pares, se suma a la anterior. Sin al menos 2
 * pares distintos no hay ejercicio: devuelve [].
 */
export function buildRounds(cards: readonly PairCard[], size = ROUND_SIZE): PairCard[][] {
  const hanzi = new Set<string>();
  const meanings = new Set<string>();
  const unique = cards.filter((c) => {
    const m = norm(c.meaning);
    if (!m || hanzi.has(c.hanzi) || meanings.has(m)) return false;
    hanzi.add(c.hanzi);
    meanings.add(m);
    return true;
  });
  if (unique.length < 2) return [];
  const rounds: PairCard[][] = [];
  for (let i = 0; i < unique.length; i += size) rounds.push(unique.slice(i, i + size));
  if (rounds.length > 1 && rounds[rounds.length - 1].length < MIN_ROUND) {
    const last = rounds.pop() as PairCard[];
    rounds[rounds.length - 1].push(...last);
  }
  return rounds;
}

/** Orden de las dos columnas de una ronda: la derecha nunca queda igual que la izquierda. */
export function layoutRound(round: readonly PairCard[], rng: () => number): { left: PairCard[]; right: PairCard[] } {
  const left = shuffled(round, rng);
  let right = shuffled(round, rng);
  if (round.length > 1 && right.every((c, i) => c.id === left[i].id)) right = [...right.slice(1), right[0]];
  return { left, right };
}

export type Pick = { side: "left" | "right"; id: string } | null;
export type Tap = { pick: Pick; matched?: string; mistake?: string };

/**
 * Un toque. Sin selección previa, selecciona. Mismo lado: cambia la selección (o
 * la quita al tocar la misma). Lado contrario: si es la misma palabra, acierto;
 * si no, error, que se le cuenta a la palabra del primer toque.
 */
export function tap(pick: Pick, side: "left" | "right", id: string): Tap {
  if (!pick) return { pick: { side, id } };
  if (pick.side === side) return { pick: pick.id === id ? null : { side, id } };
  return pick.id === id ? { pick: null, matched: id } : { pick: null, mistake: pick.id };
}

/**
 * Tras acertar `id`, su significado pasa a la fila de su hanzi: se intercambia
 * con el que ocupaba esa fila. Devuelve el nuevo orden de la columna derecha.
 */
export function alignMatch(left: readonly PairCard[], right: readonly string[], id: string): string[] {
  const row = left.findIndex((c) => c.id === id);
  const from = right.indexOf(id);
  if (row < 0 || from < 0 || row === from) return [...right];
  const next = [...right];
  [next[row], next[from]] = [next[from], next[row]];
  return next;
}

/**
 * Rondas de «Practicar errores»: solo `targets`, repartidas parejo en rondas de hasta
 * `size` (6 → 3 + 3, no 5 + 1). Con una o dos se completa hasta tres pares con otras ya
 * practicadas, para que la respuesta no salga por descarte.
 */
export function buildReinforcement(targets: readonly PairCard[], practiced: readonly PairCard[], rng: () => number, size = ROUND_SIZE): PairCard[][] {
  if (targets.length === 0) return [];
  const ids = new Set(targets.map((c) => c.id));
  const others = shuffled(practiced.filter((c) => !ids.has(c.id)), rng);
  const cards = [...targets, ...others.slice(0, Math.max(0, MIN_ROUND - targets.length))];
  const count = Math.ceil(cards.length / size);
  const rounds: PairCard[][] = [];
  for (let i = 0, from = 0; i < count; i++) {
    const to = from + Math.ceil((cards.length - from) / (count - i));
    rounds.push(cards.slice(from, to));
    from = to;
  }
  return rounds;
}

/** El significado como se muestra en la ficha: «querer; deber» → «Querer · deber». El contenido no cambia. */
export function displayMeaning(meaning: string): string {
  const text = meaning.split(";").map((part) => part.trim()).filter(Boolean).join(" · ");
  return text.charAt(0).toLocaleUpperCase("es") + text.slice(1);
}

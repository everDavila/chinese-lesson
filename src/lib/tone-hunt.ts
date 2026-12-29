import { toneItem, TWO_READINGS, type Tone } from "./tone-quiz.ts";

// Piloto «Cazador de tonos»: suena una sílaba y hay que cazar su tono antes de
// que se acabe el tiempo. Lógica pura, probable sin navegador.

export type HuntTone = 1 | 2 | 3 | 4;
export const HUNT_TONES: readonly HuntTone[] = [1, 2, 3, 4];

export type HuntItem = {
  hanzi: string;
  /** Sílaba sin marca de tono («shū» → «shu»). */
  syllable: string;
  /** Pinyin con marca, para mostrarlo al corregir. */
  pinyin: string;
  tone: HuntTone;
  /** Significado corto en español, si hay (borrador sin revisar: se avisa en pantalla). */
  meaning?: string;
};

export const LIVES = 3;
export const ROUND_SIZE = 15;
/** Cada tantos aciertos seguidos se recupera un corazón. */
export const HEAL_EVERY = 3;

/** Vidas tras un acierto que deja la racha en `streak`: +1 cada `HEAL_EVERY`, sin pasar del máximo. */
export function nextLives(lives: number, streak: number): number {
  return streak > 0 && streak % HEAL_EVERY === 0 ? Math.min(LIVES, lives + 1) : lives;
}

// Caracteres que la voz del navegador, al leerlos sueltos, puede decir con otra
// lectura que la de la lista (只 zhī/zhǐ, 还 hái/huán, 都 dōu/dū, 和 hé/hè/huò) o
// que traen dos pinyin (谁 shéi/shuí). Una pregunta que se oye distinto del
// pinyin escrito engaña, así que no entran.
// Tampoco 一 y 不, que cambian de tono según lo que sigue.
const AMBIGUOUS: ReadonlySet<string> = new Set([...TWO_READINGS, "一", "不"]);

/**
 * Palabras de un solo carácter con tono 1–4 y una única lectura. Se usan los
 * caracteres sueltos porque así la voz los dice en su tono de diccionario, sin
 * los cambios de tono que ocurren dentro de una palabra.
 */
export function huntItems(words: readonly { hanzi: string; pinyin: string; meaning?: string }[]): HuntItem[] {
  const seen = new Set<string>();
  return words.flatMap((w) => {
    if ([...w.hanzi].length !== 1 || AMBIGUOUS.has(w.hanzi) || seen.has(w.hanzi)) return [];
    const q = toneItem({ id: w.hanzi, hanzi: w.hanzi, meaning: "", pinyin: w.pinyin });
    const tone: Tone | undefined = q?.answer[0];
    if (!q || q.answer.length !== 1 || !tone || tone === 5) return [];
    seen.add(w.hanzi);
    return [{ hanzi: w.hanzi, syllable: q.syllables[0], pinyin: q.pinyin, tone, ...(w.meaning ? { meaning: w.meaning } : {}) }];
  });
}

function shuffle<T>(list: readonly T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * La ronda: `size` caracteres distintos con los cuatro tonos repartidos casi por
 * igual (si no, el tono 4, que es el más común, ganaría siempre al adivinar) y
 * en orden mezclado. Si un tono se queda sin palabras, el resto lo cubre.
 */
export function buildRound(items: readonly HuntItem[], size: number, random: () => number): HuntItem[] {
  const pools = HUNT_TONES.map((t) => shuffle(items.filter((i) => i.tone === t), random));
  const picked: HuntItem[] = [];
  for (let turn = 0; picked.length < size && pools.some((p) => p.length); turn++) {
    const pool = pools[turn % pools.length];
    const next = pool.pop();
    if (next) picked.push(next);
  }
  return shuffle(picked, random);
}

// El reloj corre desde que termina el audio, así que el tiempo es solo para decidir.
export const START_MS = 6000;
export const MIN_MS = 3500;
const STEP_MS = 150;

/** Tiempo para contestar después de oír: baja con cada acierto hasta un mínimo. */
export const timeLimitMs = (hits: number) => Math.max(MIN_MS, START_MS - hits * STEP_MS);

export const MAX_MULTIPLIER = 2;

/** Puntos de un acierto: 100 base + hasta 50 por rapidez, con +0,2 por cada acierto seguido (tope ×2). */
export function pointsFor(remainingMs: number, limitMs: number, streak: number): number {
  const speed = Math.round(50 * Math.min(1, Math.max(0, remainingMs / limitMs)));
  const multiplier = Math.min(MAX_MULTIPLIER, 1 + 0.2 * streak);
  return Math.round((100 + speed) * multiplier);
}

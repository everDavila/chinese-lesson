import { pinyinSegments, splitPinyin, toneOf, toneless } from "./pinyin.ts";
import { shuffled } from "./pairing.ts";
import { toneVariants } from "./quiz.ts";

// Práctica «¿Cómo se lee?» (antes «Sonidos»): pinyin → hanzi («bǎi», ¿cuál es?) y
// hanzi → pinyin (¿cómo se lee 百?), mezcladas al azar. Mide lectura, no oído: el
// audio suena solo después de elegir. Las opciones suenan parecido: primero palabras de la propia
// práctica con el mismo sonido y otro tono (bǎi / bái), luego las que comparten
// sílabas o letras, y en la pregunta de pinyin se completa con la misma sílaba
// en otros tonos. Lógica pura: arma las preguntas y sus distractores.

export type SoundCard = {
  id: string;
  hanzi: string;
  pinyin: string;
  meaning: string;
  /** Oración de ejemplo de la palabra, para verla en contexto al responder. */
  sentence?: { zh: string; pinyin: string; es: string };
};
export type SoundDirection = "pinyin-hanzi" | "hanzi-pinyin";
export type SoundQuestion = {
  card: SoundCard;
  direction: SoundDirection;
  /** Barajadas; incluyen la respuesta. En «hanzi-pinyin» `id` es "tono:<pinyin>" si no es de una palabra de la práctica. */
  options: SoundCard[];
};

export const OPTION_COUNT = 4;
/** Con menos de tres opciones la pregunta es una moneda al aire: se omite. */
const MIN_OPTIONS = 3;

const syllables = (pinyin: string) => splitPinyin(pinyin).map(toneless);

/** Cuánto se parece el sonido de `other` al de `card`: mismo sonido sin tono > sílabas iguales > inicio y final. */
export function similarity(card: SoundCard, other: SoundCard): number {
  const a = syllables(card.pinyin);
  const b = syllables(other.pinyin);
  if (a.join("") === b.join("")) return 100;
  const sameSyllables = a.filter((s, i) => b[i] === s).length;
  const ja = a.join("");
  const jb = b.join("");
  const sameStart = ja[0] === jb[0] ? 1 : 0;
  const sameEnd = ja.slice(-2) === jb.slice(-2) ? 1 : 0;
  const sameLength = a.length === b.length ? 1 : 0;
  return sameSyllables * 10 + sameStart * 3 + sameEnd * 3 + sameLength;
}

/** Las palabras de `pool` que más suenan como `card`, de más a menos parecidas (desempate al azar). */
function bySimilarity(card: SoundCard, pool: readonly SoundCard[], rng: () => number): SoundCard[] {
  return shuffled(pool, rng)
    .map((c) => ({ c, s: similarity(card, c) }))
    .sort((x, y) => y.s - x.s)
    .map((x) => x.c);
}

/**
 * Una pregunta por palabra, con las dos direcciones mezcladas al azar (mitad y
 * mitad, sin orden fijo: el alumno no puede adivinar cuál viene). En «pinyin-hanzi» ninguna opción tiene el mismo pinyin exacto que la
 * respuesta (con solo el pinyin a la vista habría dos correctas). En
 * «hanzi-pinyin» las opciones son pinyin distintos entre sí. Una palabra sin
 * pinyin, o sin opciones suficientes, se omite.
 */
export function buildQuestions(cards: readonly SoundCard[], rng: () => number, count = OPTION_COUNT, only?: ReadonlySet<string>): SoundQuestion[] {
  const seen = new Set<string>();
  const unique = cards.filter((c) => {
    if (!c.pinyin.trim() || splitPinyin(c.pinyin).length === 0 || seen.has(c.hanzi)) return false;
    seen.add(c.hanzi);
    return true;
  });
  // `only`: preguntar solo esas palabras (por hanzi), con distractores de toda la práctica.
  const asked = only ? unique.filter((c) => only.has(c.hanzi)) : unique;
  const directions = shuffled(asked.map((_, i): SoundDirection => (i % 2 === 0 ? "pinyin-hanzi" : "hanzi-pinyin")), rng);
  const out: SoundQuestion[] = [];
  for (const [i, card] of asked.entries()) {
    const direction = directions[i];
    const others = unique.filter((c) => c.hanzi !== card.hanzi && c.pinyin !== card.pinyin);
    const ranked = bySimilarity(card, others, rng);
    if (direction === "pinyin-hanzi") {
      // Sin dos opciones con el mismo pinyin (百 y 摆 son bǎi): ningún par de homófonos entre las opciones.
      const seenPinyin = new Set([card.pinyin]);
      const picked = ranked.filter((c) => !seenPinyin.has(c.pinyin) && !!seenPinyin.add(c.pinyin)).slice(0, count - 1);
      if (picked.length + 1 < MIN_OPTIONS) continue;
      out.push({ card, direction, options: shuffled([card, ...picked], rng) });
      continue;
    }
    // hanzi → pinyin: como mucho dos pinyin de otras palabras; el resto, la misma sílaba en otros tonos.
    const distractors: SoundCard[] = [];
    const taken = new Set([card.pinyin]);
    for (const c of ranked) {
      if (distractors.length >= 2) break;
      if (taken.has(c.pinyin)) continue;
      taken.add(c.pinyin);
      distractors.push(c);
    }
    for (const v of toneVariants(card.pinyin, rng) ?? []) {
      if (distractors.length >= count - 1) break;
      if (taken.has(v)) continue;
      taken.add(v);
      distractors.push({ id: `tono:${v}`, hanzi: "", pinyin: v, meaning: "" });
    }
    for (const c of ranked) {
      if (distractors.length >= count - 1) break;
      if (taken.has(c.pinyin)) continue;
      taken.add(c.pinyin);
      distractors.push(c);
    }
    if (distractors.length + 1 < MIN_OPTIONS) continue;
    out.push({ card, direction, options: shuffled([card, ...distractors], rng) });
  }
  return out;
}


const MARKED = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/;

/** El pinyin en trozos: la vocal que lleva la marca de tono va aparte, con su tono (para pintarla); el resto, sin tono. */
export function markedParts(pinyin: string): { text: string; tone: 1 | 2 | 3 | 4 | null }[] {
  const out: { text: string; tone: 1 | 2 | 3 | 4 | null }[] = [];
  for (const seg of pinyinSegments(pinyin)) {
    const at = seg.text.search(MARKED);
    if (at < 0 || seg.tone === null || seg.tone === 5) {
      out.push({ text: seg.text, tone: null });
      continue;
    }
    if (at > 0) out.push({ text: seg.text.slice(0, at), tone: null });
    out.push({ text: seg.text[at], tone: seg.tone });
    if (at + 1 < seg.text.length) out.push({ text: seg.text.slice(at + 1), tone: null });
  }
  return out;
}

/** Si `a` y `b` suenan igual salvo el tono, los dos tonos de la primera sílaba distinta (menor primero); si no, null. */
export function tonePair(a: string, b: string): [number, number] | null {
  const sa = splitPinyin(a);
  const sb = splitPinyin(b);
  if (sa.length === 0 || sa.length !== sb.length) return null;
  if (sa.map(toneless).join(" ") !== sb.map(toneless).join(" ")) return null;
  for (let i = 0; i < sa.length; i++) {
    const ta = toneOf(sa[i]);
    const tb = toneOf(sb[i]);
    if (ta !== tb) return ta < tb ? [ta, tb] : [tb, ta];
  }
  return null;
}

/** El par de tonos que más se confundió (lo elegido contra lo correcto), o null si ningún fallo fue solo de tono. */
export function hardestTonePair(misses: readonly { right: string; chosen: string }[]): { tones: [number, number]; count: number } | null {
  const counts = new Map<string, number>();
  for (const m of misses) {
    const p = tonePair(m.right, m.chosen);
    if (p) counts.set(p.join("-"), (counts.get(p.join("-")) ?? 0) + 1);
  }
  let best: { tones: [number, number]; count: number } | null = null;
  for (const [k, count] of counts) {
    if (!best || count > best.count) best = { tones: k.split("-").map(Number) as [number, number], count };
  }
  return best;
}

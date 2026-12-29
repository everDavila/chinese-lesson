import { alsoReads, readingKey } from "./char-readings.ts";
import { toneRivals } from "./listening.ts";
import { shuffled } from "./pairing.ts";
import { pinyinSegments, splitPinyin, toneOf, toneless, withTone } from "./pinyin.ts";
import { ALIKE, likeness } from "./sound-likeness.ts";

// Práctica «¿Cómo se lee?» (antes «Sonidos»): pinyin → hanzi («bǎi», ¿cuál es?) y
// hanzi → pinyin (¿cómo se lee 百?), mezcladas al azar. Mide lectura, no oído: el
// audio suena solo después de elegir. Las opciones no delatan la respuesta (Ever, 2026-12-29):
// al elegir el pinyin van dos parejas que solo cambian de tono (jiǔ, jiù, qiú, qiù), y al elegir el
// hanzi, palabras que suenan parecido, de la práctica o ya vistas. Lógica pura.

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
  /** Barajadas; incluyen la respuesta. En «hanzi-pinyin» `id` es "tono:<pinyin>" si esa lectura no es de una palabra conocida. */
  options: SoundCard[];
};

export const OPTION_COUNT = 4;
/** Con menos de tres opciones la pregunta es una moneda al aire: se omite. */
const MIN_OPTIONS = 3;
/** Entre cuántas de las más parecidas se sortea, para que no salgan siempre las mismas. */
const NEAREST = 5;

const count = (pinyin: string) => splitPinyin(pinyin).length;
const base = (pinyin: string) => splitPinyin(pinyin).map(toneless).join("").toLowerCase();
/** Una lectura que no es de ninguna palabra conocida. */
const invented = (pinyin: string): SoundCard => ({ id: `tono:${pinyin}`, hanzi: "", pinyin, meaning: "" });

type Change = { at: number; tone: 1 | 2 | 3 | 4 };
/**
 * Los cambios de un solo tono que dejan una lectura falsa de verdad: no toca 一 ni 不, que cambian de tono al
 * hablar, ni el tono neutro (míngbai / míngbái valen las dos), ni un tercero que sonaría igual.
 */
function toneChanges(card: SoundCard): Change[] {
  const tones = splitPinyin(card.pinyin).map(toneOf);
  const all = Array.from(card.hanzi);
  // El 儿 del erhua no es una sílaba (一点儿, yìdiǎnr).
  const chars = all.length === tones.length ? all : all.filter((c) => c !== "儿");
  if (all.length > 0 && chars.length !== tones.length) return [];
  return tones.flatMap((_, at) => ([1, 2, 3, 4] as const).flatMap((tone) => {
    if (chars[at] === "一" || chars[at] === "不") return [];
    const pinyin = apply(card.pinyin, [{ at, tone }]);
    return toneRivals(card.pinyin, pinyin) && !alsoReads(card.hanzi, pinyin) ? [{ at, tone }] : [];
  }));
}

function apply(pinyin: string, changes: readonly Change[]): string {
  let at = -1;
  return pinyinSegments(pinyin).map((s) => {
    if (s.tone === null) return s.text;
    at++;
    const change = changes.find((c) => c.at === at);
    return change ? withTone(s.text, change.tone) : s.text;
  }).join("");
}

/** Las de `pool` de la que más se parece a `card` a la que menos: primero unas pocas cercanas, sorteadas. */
function nearest(card: SoundCard, pool: readonly SoundCard[], rng: () => number): SoundCard[] {
  const length = Array.from(card.hanzi).length;
  const ranked = shuffled(pool, rng)
    // A igual parecido, del mismo largo: si no, la buena se delata sin leer.
    .map((c) => ({ c, near: likeness(card.pinyin, c.pinyin), fit: Array.from(c.hanzi).length === length ? 1 : 0 }))
    .sort((a, b) => b.near + b.fit - a.near - a.fit);
  const alike = ranked.slice(0, NEAREST).filter((r) => r.near >= ALIKE);
  return [...shuffled(alike, rng), ...ranked.filter((r) => !alike.includes(r))].map((r) => r.c);
}

/** Pinyin → hanzi: palabras que suenan parecido. Ninguna se lee también como el pinyin que se ve. */
function hanziOptions(card: SoundCard, pool: readonly SoundCard[], rng: () => number): SoundCard[] {
  const usable = pool.filter((c) => !alsoReads(c.hanzi, card.pinyin) && (base(c.pinyin) !== base(card.pinyin) || toneRivals(card.pinyin, c.pinyin)));
  const taken = new Set<string>();
  return nearest(card, usable, rng).filter((c) => !taken.has(readingKey(c.pinyin)) && !!taken.add(readingKey(c.pinyin))).slice(0, OPTION_COUNT - 1);
}

/** Hanzi → pinyin: la buena con su hermana de tono y otra pareja que se le parece. */
function pinyinOptions(card: SoundCard, pool: readonly SoundCard[], rng: () => number): SoundCard[] {
  const usable = pool.filter((c) => !alsoReads(card.hanzi, c.pinyin));
  // La hermana es una palabra de verdad si la hay (买 / 卖); si no, la misma lectura con otro tono.
  const sister = (of: SoundCard): SoundCard | undefined => {
    const real = shuffled(usable.filter((c) => c.hanzi !== of.hanzi && toneRivals(of.pinyin, c.pinyin) && !alsoReads(of.hanzi, c.pinyin)), rng)[0];
    if (real) return real;
    const changed = shuffled(toneChanges(of), rng).map((c) => apply(of.pinyin, [c])).find((p) => !alsoReads(card.hanzi, p));
    return changed ? invented(changed) : undefined;
  };
  const others = nearest(card, usable.filter((c) => base(c.pinyin) !== base(card.pinyin)), rng);
  const own = sister(card);
  if (own) {
    // Del mismo número de sílabas: con otro, la pareja se descarta de un vistazo.
    for (const other of others.filter((c) => count(c.pinyin) === count(card.pinyin))) {
      const pair = sister(other);
      if (pair) return [own, other, pair];
    }
    const changes = shuffled(toneChanges(card), rng);
    const first = changes[0];
    const second = changes.find((c) => c.at !== first?.at);
    // Sin otra palabra así: dos sílabas, cada una con dos tonos. Las cuatro se parecen igual entre sí.
    if (first && second) return [[first], [second], [first, second]].map((c) => invented(apply(card.pinyin, c)));
    if (changes.length >= MIN_OPTIONS - 1) return changes.slice(0, OPTION_COUNT - 1).map((c) => invented(apply(card.pinyin, [c])));
  }
  // Partículas sin tono (吗, 了): lecturas de otras palabras, también sin tono; si no, la buena sería la única sin tilde.
  const bare = splitPinyin(card.pinyin).every((syllable) => toneOf(syllable) === 5);
  const taken = new Set<string>();
  return others
    .filter((c) => !taken.has(base(c.pinyin)) && !!taken.add(base(c.pinyin)))
    .slice(0, OPTION_COUNT - 1)
    .map((c) => (bare && splitPinyin(c.pinyin).some((s) => toneOf(s) !== 5) ? invented(pinyinSegments(c.pinyin).map((s) => (s.tone === null ? s.text : withTone(s.text, 5))).join("")) : c));
}

/**
 * Una pregunta por palabra, con las dos direcciones mezcladas al azar (mitad y mitad, sin orden fijo: el alumno
 * no puede adivinar cuál viene). `others`: palabras ya vistas, solo para las opciones. No hay dos opciones con la
 * misma lectura ni otra lectura válida del carácter. Una palabra sin pinyin, o sin opciones suficientes, se omite.
 */
export function buildQuestions(cards: readonly SoundCard[], rng: () => number, others: readonly SoundCard[] = []): SoundQuestion[] {
  const seen = new Set<string>();
  const fresh = (c: SoundCard) => count(c.pinyin) > 0 && !seen.has(c.hanzi) && !!seen.add(c.hanzi);
  const asked = cards.filter(fresh);
  const all = [...asked, ...others.filter(fresh)];
  const directions = shuffled(asked.map((_, i): SoundDirection => (i % 2 === 0 ? "pinyin-hanzi" : "hanzi-pinyin")), rng);
  return asked.flatMap((card, i) => {
    const direction = directions[i];
    const pool = all.filter((c) => c.hanzi !== card.hanzi && readingKey(c.pinyin) !== readingKey(card.pinyin));
    const wrong = direction === "pinyin-hanzi" ? hanziOptions(card, pool, rng) : pinyinOptions(card, pool, rng);
    return wrong.length + 1 < MIN_OPTIONS ? [] : [{ card, direction, options: shuffled([card, ...wrong], rng) }];
  });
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

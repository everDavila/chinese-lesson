import type { Lesson } from "./lesson-types.ts";
import { shuffled } from "./pairing.ts";
import { splitPinyin } from "./pinyin.ts";

// Ejercicio «Ordenar la frase»: las palabras de una frase de ejemplo llegan
// desordenadas y se ponen en orden. Las frases no guardan segmentación, así que
// se parten aquí: por la palabra más larga del catálogo que quepa en cada punto
// (lo que no está en el catálogo queda en piezas de un carácter), con el pinyin
// guardado como comprobación y para poner el pinyin a cada pieza. Lógica pura.

export type OrderSentence = { zh: string; pinyin: string; es: string };
export type OrderTile = { id: number; zh: string; pinyin: string };
export type OrderQuestion = {
  /** Las piezas en su orden correcto. */
  tiles: OrderTile[];
  /** Puntuación final de la frase (se muestra al resolver, no es una pieza). */
  tail: string;
  es: string;
  /** Otros órdenes que también son correctos (el texto de cada pieza, en orden). */
  others?: string[][];
};

/** Ajuste revisado de una frase: su corte en piezas y otros órdenes válidos. */
export type OrderAdjust = { piezas?: string[]; otrosOrdenes?: string[][] };
export type OrderAdjusts = Readonly<Record<string, OrderAdjust>>;

export const MIN_TILES = 3;
export const MAX_TILES = 8;
/** Palabra más larga que se busca en el catálogo. */
const MAX_WORD = 4;

const CJK = /[㐀-鿿]/;
const PUNCT = /[\s，。！？、；：,.!?;:"“”‘’'()（）…—-]/;

/**
 * Parte una frase en palabras. Cada pieza lleva su pinyin, repartido por sílabas.
 * null si el pinyin no encaja con el chino (distinto número de sílabas que de
 * caracteres, p. ej. con erhua 儿 o cifras): sin esa comprobación no hay forma de
 * saber si el corte y el pinyin hablan de lo mismo.
 */
export function segment(zh: string, pinyin: string, lexicon: ReadonlySet<string>): { tiles: OrderTile[]; tail: string } | null {
  const han = [...zh];
  const syllables = pinyin.toLowerCase().split(/\s+/).flatMap((t) => splitPinyin(t.replace(/[^\p{L}']/gu, "")));
  if (han.filter((c) => CJK.test(c)).length !== syllables.length) return null;
  if (han.some((c) => !CJK.test(c) && !PUNCT.test(c))) return null;

  const tiles: OrderTile[] = [];
  let tail = "";
  let syl = 0;
  let i = 0;
  while (i < han.length) {
    if (!CJK.test(han[i])) {
      // Puntuación: al final de la frase se guarda aparte; en medio se omite.
      if (tiles.length > 0 && han.slice(i).every((c) => !CJK.test(c))) tail = han.slice(i).join("").trim();
      i = tiles.length > 0 && tail ? han.length : i + 1;
      continue;
    }
    let run = 0;
    while (i + run < han.length && CJK.test(han[i + run])) run++;
    let len = Math.min(MAX_WORD, run);
    while (len > 1 && !lexicon.has(han.slice(i, i + len).join(""))) len--;
    tiles.push({ id: tiles.length, zh: han.slice(i, i + len).join(""), pinyin: syllables.slice(syl, syl + len).join("") });
    syl += len;
    i += len;
  }
  return { tiles: refine(tiles, pinyin), tail };
}

/**
 * Parte una frase con un corte ya revisado (`pieces`, sin puntuación). Reparte el
 * pinyin por sílabas igual que segment. null si las piezas no forman la frase o el
 * pinyin no encaja.
 */
export function cutWith(zh: string, pinyin: string, pieces: readonly string[]): { tiles: OrderTile[]; tail: string } | null {
  const han = [...zh];
  if (han.some((c) => !CJK.test(c) && !PUNCT.test(c))) return null;
  const chars = han.filter((c) => CJK.test(c));
  if (pieces.join("") !== chars.join("")) return null;
  const syllables = pinyin.toLowerCase().split(/\s+/).flatMap((t) => splitPinyin(t.replace(/[^\p{L}']/gu, "")));
  if (syllables.length !== chars.length) return null;
  let last = han.length;
  while (last > 0 && !CJK.test(han[last - 1])) last--;
  let syl = 0;
  const tiles = pieces.map((zhPiece, id) => {
    const len = [...zhPiece].length;
    const tile = { id, zh: zhPiece, pinyin: syllables.slice(syl, syl + len).join("") };
    syl += len;
    return tile;
  });
  return { tiles, tail: han.slice(last).join("").trim() };
}

/**
 * Ajusta el corte del catálogo con los espacios del pinyin guardado: una pieza de
 * tres o más caracteres que cruza un espacio se parte ahí («每个学生» → «每个», «学生»), y
 * los caracteres sueltos que el pinyin escribe juntos se unen (西 蓝 花 → «西蓝花»,
 * hasta tres). Una pieza de dos caracteres del catálogo no se toca.
 */
function refine(tiles: OrderTile[], pinyin: string): OrderTile[] {
  const sizes = pinyin.split(/\s+/).map((t) => splitPinyin(t.replace(/[^\p{L}']/gu, "")).length).filter((n) => n > 0);
  const bounds = new Set<number>();
  sizes.reduce((acc, n) => (bounds.add(acc + n), acc + n), 0);
  const cut: OrderTile[] = [];
  let at = 0;
  for (const t of tiles) {
    const chars = [...t.zh];
    const syl = splitPinyin(t.pinyin);
    const inside = chars.length >= 3 ? [...Array(chars.length - 1).keys()].map((k) => k + 1).filter((k) => bounds.has(at + k)) : [];
    let from = 0;
    for (const k of [...inside, chars.length]) {
      cut.push({ id: 0, zh: chars.slice(from, k).join(""), pinyin: syl.slice(from, k).join("") });
      from = k;
    }
    at += chars.length;
  }
  const out: (OrderTile & { merged: boolean })[] = [];
  at = 0;
  for (const t of cut) {
    const len = [...t.zh].length;
    const prev = out[out.length - 1];
    const prevLen = prev ? [...prev.zh].length : 0;
    const joined = prev && len === 1 && prevLen < 3 && !bounds.has(at) && (prevLen === 1 || prev.merged);
    if (joined) {
      prev.zh += t.zh;
      prev.pinyin += t.pinyin;
      prev.merged = true;
    } else out.push({ ...t, merged: false });
    at += len;
  }
  return out.map(({ zh, pinyin: p }, id) => ({ id, zh, pinyin: p }));
}

/** ¿Tiene un número de piezas con el que vale la pena ordenar? */
export const usable = (tiles: readonly OrderTile[]) => tiles.length >= MIN_TILES && tiles.length <= MAX_TILES;

export type OrderCard = { id: string; hanzi: string; pinyin: string; meaning: string; sentences: readonly (OrderSentence & { master?: boolean })[] };
export type OrderItem = OrderQuestion & { id: string; hanzi: string; pinyin: string; meaning: string };

/** Las piezas de «Ordenar» para una práctica: una frase por palabra. */
export const orderItemsOf = (lesson: Pick<Lesson, "items">, lexicon: ReadonlySet<string>, adjusts: OrderAdjusts = {}): OrderItem[] =>
  buildQuestions(
    lesson.items.map((it, i) => {
      const sense = it.word.senses[it.senseIndex];
      return { id: it.senseId ?? `n${i}`, hanzi: it.word.hanzi, pinyin: sense?.pinyin ?? "", meaning: sense?.meaning.es ?? "", sentences: sense?.sentences ?? [] };
    }),
    lexicon,
    adjusts,
  );

/**
 * Una pregunta por palabra: su frase maestra si sirve, si no la primera que se deje
 * partir en 3 a 8 piezas. Una frase con dos piezas iguales se descarta (el orden
 * correcto sería ambiguo). Una palabra sin frase que sirva se omite.
 */
export function buildQuestions(cards: readonly OrderCard[], lexicon: ReadonlySet<string>, adjusts: OrderAdjusts = {}): OrderItem[] {
  const seen = new Set<string>();
  return cards.flatMap((card) => {
    if (seen.has(card.hanzi)) return [];
    seen.add(card.hanzi);
    const options = card.sentences.flatMap((s) => {
      const adjust = adjusts[s.zh];
      const seg = (adjust?.piezas && cutWith(s.zh, s.pinyin, adjust.piezas)) || segment(s.zh, s.pinyin, lexicon);
      if (!seg || !usable(seg.tiles) || new Set(seg.tiles.map((t) => t.zh)).size !== seg.tiles.length) return [];
      const others = (adjust?.otrosOrdenes ?? []).filter((o) => isPermutation(o, seg.tiles));
      const item: OrderItem = { id: card.id, hanzi: card.hanzi, pinyin: card.pinyin, meaning: card.meaning, tiles: seg.tiles, tail: seg.tail, es: s.es };
      return [{ master: s.master === true, item: others.length ? { ...item, others } : item }];
    });
    const pick = options.find((o) => o.master) ?? options[0];
    return pick ? [pick.item] : [];
  });
}

/** Las piezas de una pregunta, barajadas y nunca en el orden correcto. */
export function scramble(tiles: readonly OrderTile[], rng: () => number): OrderTile[] {
  for (let tries = 0; tries < 10; tries++) {
    const mixed = shuffled(tiles, rng);
    if (mixed.some((t, i) => t.id !== i)) return mixed;
  }
  return [...tiles].reverse();
}

/** ¿`order` usa exactamente las piezas de la frase, en otro orden? */
const isPermutation = (order: readonly string[], tiles: readonly OrderTile[]) => {
  const own = tiles.map((t) => t.zh);
  return order.length === own.length && [...order].sort().join("|") === [...own].sort().join("|") && order.join("|") !== own.join("|");
};

/** Todos los órdenes válidos de una pregunta, como piezas: el principal primero. */
export function validOrders(answer: readonly OrderTile[], others: readonly (readonly string[])[] = []): OrderTile[][] {
  const byZh = new Map(answer.map((t) => [t.zh, t]));
  const rest = others.flatMap((o) => {
    const tiles = o.map((zh) => byZh.get(zh));
    return tiles.every((t): t is OrderTile => t !== undefined) && tiles.length === answer.length ? [tiles] : [];
  });
  return [[...answer], ...rest];
}

/** ¿Las piezas, en el orden puesto, forman la frase (en su orden o en otro válido)? Piezas con el mismo texto valen igual. */
export const isCorrect = (placed: readonly OrderTile[], answer: readonly OrderTile[], others: readonly (readonly string[])[] = []) =>
  validOrders(answer, others).some((order) => placed.length === order.length && placed.every((t, i) => t.zh === order[i].zh));

export type OrderDiagnosis =
  /** Dos piezas están cambiadas entre sí. */
  | { kind: "swap"; a: string; b: string }
  /** Con mover una sola pieza queda bien: qué pieza y entre cuáles va (null = no hay vecina ahí). */
  | { kind: "moved"; tile: string; after: string | null; before: string | null }
  /** Más de un desajuste; `first` es la pieza con la que empieza la frase si la primera estaba mal. */
  | { kind: "other"; wrong: number; total: number; first: string | null };

export type OrderCheck = {
  /** El orden válido más cercano al puesto: contra él se marca y se muestra. */
  answer: OrderTile[];
  /** Por posición: ¿la pieza puesta es la que va ahí? */
  fits: boolean[];
  /** Qué falló, sin juicio gramatical; null si el orden es el correcto. */
  diagnosis: OrderDiagnosis | null;
};

/**
 * Compara el orden puesto con la respuesta y dice qué piezas están en su sitio y
 * qué tipo de error es (intercambio, una pieza movida u otro). Lógica pura: no
 * sabe de gramática, solo de posiciones. Las piezas se comparan por su texto
 * (buildQuestions descarta las frases con piezas repetidas).
 */
export function checkOrder(placed: readonly OrderTile[], answer: readonly OrderTile[], others: readonly (readonly string[])[] = []): OrderCheck {
  // Con varios órdenes válidos, se compara con el que tiene más piezas en su sitio (empate: el principal).
  const closest = validOrders(answer, others).reduce((best, order) => {
    const hits = (o: OrderTile[]) => o.filter((t, i) => placed[i]?.zh === t.zh).length;
    return hits(order) > hits(best) ? order : best;
  });
  return { answer: closest, ...checkAgainst(placed, closest) };
}

function checkAgainst(placed: readonly OrderTile[], answer: readonly OrderTile[]): Omit<OrderCheck, "answer"> {
  const fits = answer.map((t, i) => placed[i]?.zh === t.zh);
  const wrong = fits.flatMap((ok, i) => (ok ? [] : [i]));
  if (wrong.length === 0 && placed.length === answer.length) return { fits, diagnosis: null };

  if (wrong.length === 2) {
    const [i, j] = wrong;
    if (placed[i].zh === answer[j].zh && placed[j].zh === answer[i].zh) return { fits, diagnosis: { kind: "swap", a: placed[i].zh, b: placed[j].zh } };
  }

  const target = answer.map((t) => t.zh);
  for (let k = 0; k < placed.length; k++) {
    const rest = placed.filter((_, i) => i !== k).map((t) => t.zh);
    for (let p = 0; p <= rest.length; p++) {
      const tried = [...rest.slice(0, p), placed[k].zh, ...rest.slice(p)];
      if (tried.length === target.length && tried.every((z, i) => z === target[i])) {
        return { fits, diagnosis: { kind: "moved", tile: placed[k].zh, after: target[p - 1] ?? null, before: target[p + 1] ?? null } };
      }
    }
  }

  return { fits, diagnosis: { kind: "other", wrong: wrong.length, total: answer.length, first: fits[0] ? null : (answer[0]?.zh ?? null) } };
}

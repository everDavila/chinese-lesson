import type { Lesson } from "./lesson-types.ts";
import { shuffled } from "./pairing.ts";
import { splitPinyin } from "./pinyin.ts";

// Ejercicio «Ordenar la frase»: las palabras de una frase de ejemplo llegan
// desordenadas y se ponen en orden. Las frases no guardan segmentación, así que
// se parten aquí: por la palabra más larga del catálogo que quepa en cada punto
// (lo que no está en el catálogo queda en piezas de un carácter), con el pinyin
// guardado como comprobación y para poner el pinyin a cada pieza. Lógica pura.
// Al fallar se señala solo lo que hay que mover, no todo lo que quedó corrido (D36).

export type OrderSentence = { zh: string; pinyin: string; es: string };
export type OrderTile = { id: number; zh: string; pinyin: string; /** Signo que la sigue dentro de la frase («，»): se ve al corregir. */ mark?: string };
export type OrderQuestion = {
  /** Las piezas en su orden correcto. */
  tiles: OrderTile[];
  /** Puntuación final de la frase (se muestra al resolver, no es una pieza). */
  tail: string;
  es: string;
  /** Otros órdenes que también son correctos (el texto de cada pieza, en orden). */
  others?: string[][];
  /** Por qué va así (contenido/ordenar-notas.json): solo se enseña si habla de lo que falló (orderWhy). */
  note?: string;
};

/** Ajuste revisado de una frase: su corte en piezas y otros órdenes válidos. */
export type OrderAdjust = { piezas?: string[]; otrosOrdenes?: string[][] };
export type OrderAdjusts = Readonly<Record<string, OrderAdjust>>;
/** El porqué de cada frase; la clave son sus piezas en orden, separadas por espacios. */
export type OrderNotes = Readonly<Record<string, string>>;

export const MIN_TILES = 3;
export const MAX_TILES = 8;
/** Desde este nivel se prefiere una frase de LONG_TILES piezas o más: con tres casi no hay orden que pensar (D36). */
const LONG_FROM_HSK = 2;
const LONG_TILES = 4;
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

/** Las piezas con el signo que sigue a cada una dentro de la frase (el del final va aparte, en `tail`). */
function withMarks(zh: string, tiles: readonly OrderTile[]): OrderTile[] {
  const han = [...zh];
  let i = 0;
  return tiles.map((tile, k) => {
    for (let left = [...tile.zh].length; left > 0; i++) if (CJK.test(han[i])) left--;
    let mark = "";
    while (i < han.length && !CJK.test(han[i])) mark += han[i++];
    mark = mark.replace(/[\s"“”‘’]/g, "");
    return mark && k < tiles.length - 1 ? { ...tile, mark } : tile;
  });
}

/** Un orden escrito: los signos de dentro solo se ponen si la pieza sigue teniendo detrás la misma que en la frase original. */
export const writeOrder = (order: readonly OrderTile[], tail: string): string[] =>
  order.map((t, i) => t.zh + (i === order.length - 1 ? tail : t.mark && order[i + 1].id === t.id + 1 ? t.mark : ""));

/** ¿Tiene un número de piezas con el que vale la pena ordenar? */
export const usable = (tiles: readonly OrderTile[]) => tiles.length >= MIN_TILES && tiles.length <= MAX_TILES;

export type OrderCard = { id: string; hanzi: string; pinyin: string; meaning: string; /** Nivel de la palabra. */ hsk?: number; sentences: readonly (OrderSentence & { master?: boolean; unseen?: number })[] };
export type OrderItem = OrderQuestion & { id: string; hanzi: string; pinyin: string; meaning: string };

/** Las piezas de «Ordenar» para una práctica: una frase por palabra. */
export const orderItemsOf = (lesson: Pick<Lesson, "items">, lexicon: ReadonlySet<string>, adjusts: OrderAdjusts = {}, notes: OrderNotes = {}): OrderItem[] =>
  buildQuestions(
    lesson.items.map((it, i) => {
      const sense = it.word.senses[it.senseIndex];
      return { id: it.senseId ?? `n${i}`, hanzi: it.word.hanzi, pinyin: sense?.pinyin ?? "", meaning: sense?.meaning.es ?? "", hsk: it.word.hsk, sentences: sense?.sentences ?? [] };
    }),
    lexicon,
    adjusts,
    notes,
  );

/**
 * Una pregunta por palabra: su frase maestra si sirve, si no la primera que se deje
 * partir en 3 a 8 piezas. Desde HSK 2, si esa es de tres, la primera de cuatro o más que no traiga
 * más palabras sin ver (la maestra se respeta: la eligió el admin). Una frase con dos piezas iguales se descarta (el orden
 * correcto sería ambiguo). Una palabra sin frase que sirva se omite.
 */
export function buildQuestions(cards: readonly OrderCard[], lexicon: ReadonlySet<string>, adjusts: OrderAdjusts = {}, notes: OrderNotes = {}): OrderItem[] {
  const seen = new Set<string>();
  return cards.flatMap((card) => {
    if (seen.has(card.hanzi)) return [];
    seen.add(card.hanzi);
    const options = card.sentences.flatMap((s) => {
      const adjust = adjusts[s.zh];
      const seg = (adjust?.piezas && cutWith(s.zh, s.pinyin, adjust.piezas)) || segment(s.zh, s.pinyin, lexicon);
      if (!seg || !usable(seg.tiles) || new Set(seg.tiles.map((t) => t.zh)).size !== seg.tiles.length) return [];
      const others = (adjust?.otrosOrdenes ?? []).filter((o) => isPermutation(o, seg.tiles));
      const note = notes[seg.tiles.map((t) => t.zh).join(" ")];
      const item: OrderItem = { id: card.id, hanzi: card.hanzi, pinyin: card.pinyin, meaning: card.meaning, tiles: withMarks(s.zh, seg.tiles), tail: seg.tail, es: s.es, ...(others.length > 0 && { others }), ...(note && { note }) };
      return [{ master: s.master === true, unseen: s.unseen ?? 0, item }];
    });
    const first = options.find((o) => o.master) ?? options[0];
    const short = first && !first.master && (card.hsk ?? 1) >= LONG_FROM_HSK && first.item.tiles.length < LONG_TILES;
    const pick = (short && options.find((o) => o.item.tiles.length >= LONG_TILES && o.unseen <= first.unseen)) || first;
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
  /** Con mover una pieza (o varias que van juntas) queda bien: cuál y entre cuáles va (null = no hay vecina ahí). */
  | { kind: "moved"; tile: string; after: string | null; before: string | null }
  /** Más de un desajuste; `first` es la pieza con la que empieza la frase si la primera estaba mal. */
  | { kind: "other"; wrong: number; total: number; first: string | null };

export type OrderCheck = {
  /** El orden válido más cercano al puesto: contra él se marca y se muestra. */
  answer: OrderTile[];
  /** Las piezas que hay que mover (sus id): las menos posibles para llegar a `answer`. */
  moved: ReadonlySet<number>;
  /** Qué falló, sin juicio gramatical; null si el orden es el correcto. */
  diagnosis: OrderDiagnosis | null;
};

/** Las piezas de la frase que nombra una nota: cada tramo de hanzi debe ser una o varias piezas seguidas («在球场» = 在 + 球场). */
function namedIn(text: string, tiles: readonly OrderTile[]): Set<number> {
  const out = new Set<number>();
  for (const run of text.match(/\p{Script=Han}+/gu) ?? []) {
    for (let from = 0; from < tiles.length; from++) {
      let zh = "";
      let to = from;
      while (to < tiles.length && zh.length < run.length) zh += tiles[to++].zh;
      if (zh !== run) continue;
      for (const t of tiles.slice(from, to)) out.add(t.id);
      break;
    }
  }
  return out;
}

/**
 * Las menos piezas que hay que mover para llegar a `goal`: todas menos la cadena más larga que ya va en
 * orden. Si hay varias formas (en «A B» puesto «B A» vale mover cualquiera), la que nombra la nota y,
 * si no, la que señala más piezas fuera de su puesto. Son 8 piezas como mucho: se prueban todas.
 */
function toMove(placed: readonly OrderTile[], goal: readonly OrderTile[], preferred: ReadonlySet<number>): Set<number> {
  const at = placed.map((t) => goal.findIndex((g) => g.id === t.id));
  let best = placed.map((t) => t.id);
  let score = [best.length, 0, 0];
  for (let keep = 0; keep < 1 << placed.length; keep++) {
    let last = -1;
    const moved: number[] = [];
    const inOrder = at.every((goalAt, i) => {
      if (!((keep >> i) & 1)) return moved.push(i);
      const ok = goalAt > last;
      last = goalAt;
      return ok;
    });
    if (!inOrder) continue;
    const next = [moved.length, -moved.filter((i) => preferred.has(placed[i].id)).length, -moved.filter((i) => at[i] !== i).length];
    const k = next.findIndex((n, i) => n !== score[i]);
    if (k >= 0 && next[k] < score[k]) [best, score] = [moved.map((i) => placed[i].id), next];
  }
  return new Set(best);
}

/**
 * Compara el orden puesto con la respuesta: qué piezas hay que mover y qué tipo de error es. Lógica
 * pura: no sabe de gramática, solo de posiciones. `note` solo desempata qué pieza se señala. Con varios
 * órdenes válidos se compara con el que pide mover menos (empate: el principal).
 */
export function checkOrder(placed: readonly OrderTile[], answer: readonly OrderTile[], others: readonly (readonly string[])[] = [], note = ""): OrderCheck {
  const subject = namedIn(note.split(" va ")[0], answer);
  const [best] = validOrders(answer, others)
    .map((order) => ({ answer: order, moved: toMove(placed, order, subject) }))
    .sort((a, b) => a.moved.size - b.moved.size);
  return { ...best, diagnosis: diagnose(placed, best.answer, best.moved) };
}

function diagnose(placed: readonly OrderTile[], answer: readonly OrderTile[], moved: ReadonlySet<number>): OrderDiagnosis | null {
  if (moved.size === 0) return null;
  const spots = answer.flatMap((t, i) => (moved.has(t.id) ? [i] : []));
  const [from, to] = [spots[0], spots[spots.length - 1]];
  if (to - from === spots.length - 1) {
    return { kind: "moved", tile: answer.slice(from, to + 1).map((t) => t.zh).join(""), after: answer[from - 1]?.zh ?? null, before: answer[to + 1]?.zh ?? null };
  }
  if (spots.length === 2 && placed[from].id === answer[to].id && placed[to].id === answer[from].id) return { kind: "swap", a: placed[from].zh, b: placed[to].zh };
  return { kind: "other", wrong: moved.size, total: answer.length, first: placed[0].id === answer[0].id ? null : answer[0].zh };
}

/**
 * La nota de la frase, si explica lo que falló: nombra una pieza movida que quedó en orden equivocado (o
 * separada) respecto a otra que también nombra, o que va en una punta. Si no, null y se dice la posición.
 */
export function orderWhy(note: string | undefined, placed: readonly OrderTile[], { answer, moved }: Pick<OrderCheck, "answer" | "moved">): string | null {
  if (!note) return null;
  const named = namedIn(note, answer);
  const goal = (id: number) => answer.findIndex((t) => t.id === id);
  const put = (id: number) => placed.findIndex((t) => t.id === id);
  const explains = [...moved].some((id) => {
    if (!named.has(id)) return false;
    if (goal(id) === 0 || goal(id) === answer.length - 1) return true;
    return [...named].some((other) => {
      const [want, got] = [goal(other) - goal(id), put(other) - put(id)];
      return want * got < 0 || (Math.abs(want) === 1 && want !== got);
    });
  });
  return explains ? note : null;
}

// Piloto «Ensambla el hanzi»: dado un carácter, se eligen entre varias fichas las
// piezas que lo forman y se colocan en su sitio. Lógica pura, probable sin navegador.
// Los datos salen de data/characters.json (Make Me a Hanzi, LGPL-3.0-or-later).

export type Role = "semantic" | "phonetic" | "other";
export type Layout = "lr" | "tb"; // izquierda-derecha (⿰) o arriba-abajo (⿱)

export type Part = { char: string; role: Role; pinyin: string | null; meaning?: string };
export type AssembleChar = {
  char: string;
  /** Pinyin con marcas, el primero si hay varios. */
  pinyin: string;
  meaning?: string;
  layout: Layout;
  /** En orden de colocación: izquierda→derecha o arriba→abajo. */
  parts: [Part, Part];
};

/** Lo mínimo que se lee de cada entrada de data/characters.json. */
export type RawEntry = {
  pinyin: string[];
  decomposition: string;
  components: { char: string; role: string; pinyin: string | null }[];
};

export function layoutOf(decomposition: string): Layout | null {
  const op = [...decomposition][0];
  return op === "⿰" ? "lr" : op === "⿱" ? "tb" : null;
}

const isHan = (s: string) => [...s].length === 1 && /\p{Script=Han}/u.test(s);

/**
 * Los caracteres que se pueden armar con claridad: dos piezas, de izquierda a derecha
 * o de arriba a abajo, y cada pieza es un solo carácter (no una estructura anidada
 * que no se vería como ficha), con la descomposición completa (sin «？»).
 */
export function assembleChars(
  entries: Readonly<Record<string, RawEntry>>,
  wanted: readonly string[],
  meaningOf: (char: string) => string | undefined,
  pieceMeaning: (char: string) => string | undefined,
): AssembleChar[] {
  return wanted.flatMap((char) => {
    const e = entries[char];
    const layout = e && !e.decomposition.includes("？") ? layoutOf(e.decomposition) : null;
    if (!e || !layout || e.components.length !== 2 || !e.components.every((c) => isHan(c.char))) return [];
    const role = (r: string): Role => (r === "semantic" || r === "phonetic" ? r : "other");
    const part = (c: RawEntry["components"][number]): Part => ({
      char: c.char,
      role: role(c.role),
      pinyin: c.pinyin,
      ...(pieceMeaning(c.char) ? { meaning: pieceMeaning(c.char) } : {}),
    });
    const [a, b] = e.components;
    return [{ char, pinyin: e.pinyin[0] ?? "", ...(meaningOf(char) ? { meaning: meaningOf(char) } : {}), layout, parts: [part(a), part(b)] }];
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

export const DISTRACTORS = 3;

/** Las fichas de la bandeja: las dos piezas correctas más algunas de relleno de otros caracteres, mezcladas. */
export function buildTray(target: AssembleChar, pool: readonly string[], random: () => number, extra = DISTRACTORS): string[] {
  const own = new Set(target.parts.map((p) => p.char));
  const fillers = shuffle([...new Set(pool)].filter((c) => !own.has(c) && c !== target.char), random).slice(0, extra);
  return shuffle([...target.parts.map((p) => p.char), ...fillers], random);
}

export const ROUND_SIZE = 8;

/** La ronda: caracteres distintos, mezclados. */
export function buildRound(all: readonly AssembleChar[], size: number, random: () => number): AssembleChar[] {
  return shuffle(all, random).slice(0, size);
}

export type SlotGrade = "right" | "wrong" | "empty";

/** Cada hueco: bien, mal o vacío. Gana cuando los dos están bien. */
export function gradeSlots(target: AssembleChar, slots: readonly (string | null)[]): SlotGrade[] {
  return target.parts.map((p, i) => (slots[i] == null ? "empty" : slots[i] === p.char ? "right" : "wrong"));
}
export const solved = (grade: readonly SlotGrade[]) => grade.length > 0 && grade.every((g) => g === "right");

/** Pone la ficha en un hueco libre (el indicado o, si no, el primero) sin duplicarla. Devuelve los huecos nuevos. */
export function place(slots: readonly (string | null)[], piece: string, at?: number): (string | null)[] {
  if (slots.includes(piece)) return [...slots];
  const free = at !== undefined && slots[at] == null ? at : slots.findIndex((s) => s == null);
  if (free < 0) return [...slots];
  return slots.map((s, i) => (i === free ? piece : s));
}

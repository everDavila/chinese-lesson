import { splitMeaning } from "./choose-text.ts";
import { splitPinyin, toneOf, withTone } from "./pinyin.ts";
import { ALONE, isTone, soundsHere, whyTone, wordUnits, type Unit } from "./pinyin-answer.ts";

// Ejercicio «Tonos»: se oye una palabra y se elige el tono de cada sílaba.
// Lógica pura, probable sin navegador.

export type Tone = 1 | 2 | 3 | 4 | 5;
export const TONES: readonly Tone[] = [1, 2, 3, 4, 5];

export type ToneItem = {
  id: string;
  hanzi: string;
  meaning: string;
  /** Pinyin completo con marcas, para mostrarlo al corregir. */
  pinyin: string;
  /** Cada sílaba con sus caracteres y sus marcas. */
  units: Unit[];
  /** Sílabas sin marca de tono («rén shi» → «ren», «shi»). */
  syllables: string[];
  /** El tono correcto de cada sílaba. */
  answer: Tone[];
};

const MAX_SYLLABLES = 4;

/** 一 y 不 van escritos como suenan: 4.º o 2.º tono según lo que sigue. Lo dudoso (一月 yīyuè, un ordinal) queda fuera. */
function writtenAsHeard(units: readonly Unit[]): boolean {
  return units.every((u, i) => {
    const next = units[i + 1];
    if (!next || !(u.zh in ALONE)) return true;
    const [tone, after] = [toneOf(u.pinyin), toneOf(next.pinyin)];
    if (tone === 5) return true;
    if (u.zh === "一" && after === 5) return tone === 2 || tone === 4;
    return tone === (after === 4 ? 2 : 4);
  });
}

/**
 * La palabra como pregunta de tonos, o null si no sirve: sin sílabas o con más de cuatro, con dos
 * tonos 3 seguidos (el primero suena como 2) o con un 一 o 不 que no está escrito como suena. En esos
 * casos lo que se oye no coincide con el pinyin y la pregunta engañaría. De dos lecturas («shéi/shuí»), la primera.
 */
export function toneItem(input: { id: string; hanzi: string; meaning: string; pinyin: string }): ToneItem | null {
  const [pinyin] = input.pinyin.split("/");
  const count = splitPinyin(pinyin).length;
  if (count === 0 || count > MAX_SYLLABLES) return null;
  const units = wordUnits(input.hanzi, pinyin);
  const answer = units.map((u) => toneOf(u.pinyin));
  if (answer.some((t, i) => t === 3 && answer[i + 1] === 3) || !writtenAsHeard(units)) return null;
  return { ...input, units, syllables: units.map((u) => withTone(u.pinyin, 5)), answer };
}

/** Qué sílabas acertó: una por sílaba. Una sílaba sin elegir cuenta como fallo. */
export function gradeTones(answer: readonly Tone[], given: readonly (Tone | null)[]): boolean[] {
  return answer.map((t, i) => given[i] === t);
}

export const allRight = (grade: readonly boolean[]) => grade.length > 0 && grade.every(Boolean);

/** Qué tenía cada sílaba fallada, de las dos primeras. Vacío si acertó. */
export function toneWhy({ units, answer }: ToneItem, given: readonly (Tone | null)[]): string {
  const why = units.flatMap((u, i) => {
    const got = given[i];
    if (!got || got === answer[i]) return [];
    // Marcó el tono que 一 o 不 tienen solas: aquí no suena así.
    if (u.zh in ALONE && got === toneOf(ALONE[u.zh])) return [soundsHere(u, units[i + 1])];
    return [got === 5 ? `${u.zh || u.pinyin} sí lleva tono: ${isTone(u.pinyin)}.` : whyTone(u, got)];
  });
  return why.slice(0, 2).join(" ");
}

// ── La otra palabra: 买 mǎi, comprar / 卖 mài, vender ──────────────────

export type ToneTwin = { hanzi: string; pinyin: string; meaning: string };
/** Por palabra preguntada (su id), la palabra real que sale con cada tono equivocado. */
export type ToneTwins = Readonly<Record<string, Partial<Record<Tone, ToneTwin>>>>;

/** Caracteres con otra lectura corriente: la voz, al leerlos sueltos, puede decir la que no toca. */
export const TWO_READINGS: ReadonlySet<string> = new Set(["只", "谁", "还", "和", "都"]);

/** Las palabras de una sílaba por cómo suenan («mài»); si dos suenan igual, gana la primera de la lista. */
export function indexMonosyllables(words: readonly ToneTwin[]): ReadonlyMap<string, ToneTwin> {
  const readings = new Map<string, Set<string>>();
  for (const w of words) readings.set(w.hanzi, (readings.get(w.hanzi) ?? new Set()).add(w.pinyin));
  const out = new Map<string, ToneTwin>();
  for (const w of words) {
    if (!w.meaning || w.pinyin.includes("/") || TWO_READINGS.has(w.hanzi) || readings.get(w.hanzi)!.size > 1 || splitPinyin(w.pinyin).length !== 1) continue;
    if (!out.has(w.pinyin)) out.set(w.pinyin, { hanzi: w.hanzi, pinyin: w.pinyin, meaning: splitMeaning(w.meaning).main });
  }
  return out;
}

/** Solo para palabras de una sílaba con tono: el neutro suelto casi no se oye. */
export function toneTwins(items: readonly ToneItem[], index: ReadonlyMap<string, ToneTwin>): ToneTwins {
  return Object.fromEntries(
    items.flatMap((item) => {
      if (item.answer.length !== 1 || item.answer[0] === 5) return [];
      const found = ([1, 2, 3, 4] as const).flatMap((t) => {
        const twin = t === item.answer[0] ? undefined : index.get(withTone(item.syllables[0], t));
        return twin && twin.hanzi !== item.hanzi ? [[t, twin] as const] : [];
      });
      return found.length ? [[item.id, Object.fromEntries(found)]] : [];
    }),
  );
}

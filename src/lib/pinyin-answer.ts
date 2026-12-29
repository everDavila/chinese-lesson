import { pinyinSegments, toneOf, withTone } from "./pinyin.ts";

// Ejercicio «Pinyin»: se ve la palabra y se escribe su pinyin. Lógica pura: pone los tonos mientras se
// escribe («hao3» → «hǎo», v → ü) y corrige sílaba por sílaba, diciendo cuál falló y por qué (D39).

type Tone = 1 | 2 | 3 | 4 | 5;
/** La sílaba sin su tono. A diferencia de `toneless`, conserva la ü: «nu» y «nü» no son lo mismo. */
const plain = (s: string) => withTone(s, 5);

const VOWEL = "aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ";
const SYLLABLE = new RegExp(`(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?([${VOWEL}]+)(?:ng(?![${VOWEL}])|n(?![${VOWEL}])|r(?![${VOWEL}]))?`, "g");
const FINALS = new Set("a o e i u ü ai ei ao ou ia ie iao iu ua uo uai ui üe ue".split(" "));

/** La última sílaba escrita. «nüer» son dos: acaba donde las vocales dejan de formar una final o la marca no va en su sitio. */
function lastSyllable(text: string): { text: string; index: number } | null {
  const m = [...text.matchAll(SYLLABLE)].at(-1);
  if (!m) return null;
  let s = m[0];
  let index = m.index;
  for (;;) {
    const from = [...s].findIndex((c) => VOWEL.includes(c));
    const run = s.slice(from).match(new RegExp(`^[${VOWEL}]+`))![0];
    const fits = (n: number) => {
      const vowels = run.slice(0, n);
      const syllable = n === run.length ? s : s.slice(0, from + n);
      return FINALS.has(plain(vowels)) && (toneOf(vowels) === 5 || withTone(syllable, toneOf(vowels)) === syllable);
    };
    let n = run.length;
    while (n > 1 && !fits(n)) n--;
    if (n === run.length) return { text: s, index };
    s = s.slice(from + n);
    index += from + n;
  }
}

/** Pone (o quita, con 5) el tono de la última sílaba escrita. */
export function setLastTone(text: string, tone: Tone): string {
  const last = lastSyllable(text);
  return last ? text.slice(0, last.index) + withTone(last.text, tone) + text.slice(last.index + last.text.length) : text;
}

/** El tono de la sílaba que se está escribiendo; null si el texto no acaba en una (la «r» de 点儿 cuenta como parte de ella). */
export function currentTone(text: string): Tone | null {
  const last = lastSyllable(text);
  return last && /^r?$/.test(text.slice(last.index + last.text.length)) ? toneOf(last.text) : null;
}

/** Lo escrito, con los números hechos marcas y la v hecha ü: «ni3hao3» → «nǐhǎo», «lv4» → «lǜ». */
export function typePinyin(input: string): string {
  let out = "";
  for (const c of input.normalize("NFC").toLowerCase().replaceAll("v", "ü")) out = /[1-5]/.test(c) ? setLastTone(out, Number(c) as Tone) : out + c;
  return out;
}

/** Solo las sílabas: «xī'ān», «xī ān» y «xīān» son lo mismo, y «dì-yī» es «dìyī». */
export const squash = (s: string) => s.replace(/['’ʼ`´\s.-]+/g, "");

export type Unit = { /** Los caracteres que lleva la sílaba: uno, o dos con erhua (点儿 diǎnr). Vacío si no cuadran. */ zh: string; pinyin: string };

/** La palabra en sílabas, cada una con sus caracteres. */
export function wordUnits(hanzi: string, pinyin: string): Unit[] {
  const syllables: string[] = [];
  for (const { text, tone } of pinyinSegments(pinyin.normalize("NFC"))) {
    if (tone) syllables.push(text);
    else if (syllables.length) syllables[syllables.length - 1] += text.replace(/[^\p{L}]/gu, ""); // la «r» del erhua
  }
  if (!syllables.length) return [{ zh: hanzi, pinyin: pinyin.trim() }]; // 嗯 ǹg
  const chars = hanzi.match(/\p{Script=Han}/gu) ?? [];
  const zh: string[] = [];
  chars.forEach((c, i) => {
    if (c === "儿" && zh.length && chars.length - i > syllables.length - zh.length) zh[zh.length - 1] += c;
    else zh.push(c);
  });
  return syllables.map((s, i) => ({ zh: zh.length === syllables.length ? zh[i] : "", pinyin: s }));
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** Reparte lo escrito entre las sílabas esperadas, con las menos letras distintas posible. */
function deal(text: string, expected: readonly string[]): { cost: number; parts: string[] } {
  const memo = new Map<string, { cost: number; parts: string[] }>();
  const from = (at: number, k: number): { cost: number; parts: string[] } => {
    const key = `${at},${k}`;
    const known = memo.get(key);
    if (known) return known;
    const want = plain(expected[k]);
    let best = { cost: Infinity, parts: [] as string[] };
    for (let end = k === expected.length - 1 ? text.length : at; end <= text.length; end++) {
      const part = text.slice(at, end);
      const rest = k === expected.length - 1 ? { cost: 0, parts: [] } : from(end, k + 1);
      const letters = distance(plain(part), want);
      // A igual número de letras, mejor pocas sílabas mal: si falta «zū», falta entera.
      const cost = letters + (letters ? 0.01 : 0) + rest.cost;
      if (cost < best.cost) best = { cost, parts: [part, ...rest.parts] };
    }
    memo.set(key, best);
    return best;
  };
  return from(0, 0);
}

/** «right»: igual, tonos incluidos. «tones»: las letras están pero algún tono no. «wrong»: otras letras. */
export type PinyinVerdict = "right" | "tones" | "wrong";
export type PinyinSyllable = Unit & {
  typed: string;
  /** «alone»: escribió 一 o 不 con el tono que tienen solas (yī, bù). Vale. */
  state: "right" | "alone" | "wrong";
};
export type PinyinResult = { verdict: PinyinVerdict; syllables: PinyinSyllable[]; /** Qué falló, o cómo suena aquí; vacío si no hay nada que decir. */ why: string };

/** 一 y 不 cambian de tono según lo que sigue: así suenan solas. */
export const ALONE: Readonly<Record<string, string>> = { 一: "yī", 不: "bù" };
/** «1.er tono»… por número. */
export const TONE = ["", "1.er tono", "2.º tono", "3.er tono", "4.º tono"];

/** «眼 va en 3.er tono, no en 2.º.»: las letras están bien y el tono no (`got` de 1 a 4). */
export function whyTone({ zh, pinyin }: Unit, got: Tone): string {
  const want = toneOf(pinyin);
  if (want === 5) return `${zh || pinyin} no lleva tono aquí: es neutro, ${pinyin}.`;
  return `${zh || pinyin} va en ${TONE[want]}, no en ${TONE[got].replace(" tono", "")}.`;
}
/** «es wǒ, 3.er tono» */
export const isTone = (pinyin: string) => `es ${pinyin}, ${TONE[toneOf(pinyin)]}`;

function judgeReading(typed: string, hanzi: string, pinyin: string): PinyinResult & { cost: number } {
  const units = wordUnits(hanzi, pinyin);
  const { cost, parts } = deal(squash(typePinyin(typed)), units.map((u) => u.pinyin.toLowerCase()));
  const syllables = units.map((u, i): PinyinSyllable => {
    const want = u.pinyin.toLowerCase();
    const got = parts[i];
    // Sin vocal (嗯 ǹg) no hay dónde poner el tono: bastan las letras.
    const same = toneFree(got) === toneFree(want) && (toneOf(got) === toneOf(want) || !hasVowel(want));
    return { ...u, typed: got, state: same ? "right" : got === ALONE[u.zh] ? "alone" : "wrong" };
  });
  const missed = syllables.filter((s) => s.state === "wrong");
  const verdict = !missed.length ? "right" : missed.every((s) => plain(s.typed) === toneFree(s.pinyin.toLowerCase())) ? "tones" : "wrong";
  const why = missed.length ? missed.map(whyWrong) : syllables.flatMap((s, i) => (s.state === "alone" ? [`${soundsHere(s, syllables[i + 1])} Las dos valen.`] : []));
  return { verdict, syllables, why: why.slice(0, 2).join(" "), cost };
}

const hasVowel = (s: string) => [...s].some((c) => VOWEL.includes(c));
const toneFree = (s: string) => (hasVowel(s) ? plain(s) : s.normalize("NFD").replace(/\p{Diacritic}/gu, ""));

function whyWrong({ zh, pinyin, typed }: PinyinSyllable): string {
  const want = pinyin.toLowerCase();
  if (!typed) return zh ? `Falta ${zh}: es ${pinyin}.` : `Falta ${pinyin}.`;
  if (plain(typed) !== toneFree(want)) {
    const not = typed.length > 8 ? "" : `, no ${typed}`; // un texto larguísimo no aclara nada
    const umlaut = /[üǖǘǚǜ]/.test(want) && !/[üǖǘǚǜ]/.test(typed) ? " La ü se escribe con la v." : "";
    return `${zh ? `${zh} se escribe` : "Se escribe"} ${pinyin}${not}.${umlaut}`;
  }
  const got = toneOf(typed);
  return got === 5 ? `Falta el tono de ${zh || pinyin}: ${isTone(pinyin)}.` : whyTone({ zh, pinyin }, got);
}

/** «一 sola es yī; aquí, delante de 点, suena yì.» */
export function soundsHere({ zh, pinyin }: Unit, next: Unit | undefined): string {
  const here = toneOf(pinyin) === 5 ? `aquí suena neutro, ${pinyin}` : `aquí${next?.zh ? `, delante de ${[...next.zh][0]},` : ""} suena ${pinyin}`;
  return `${zh} sola es ${ALONE[zh]}; ${here}.`;
}

/** Corrige lo escrito. Si el catálogo guarda dos lecturas («shéi/shuí»), vale cualquiera y se compara con la más cercana. */
export function judgePinyin(typed: string, { hanzi, pinyin }: { hanzi: string; pinyin: string }): PinyinResult {
  const readings = pinyin.split("/").map((r) => r.trim()).filter(Boolean);
  const order = { right: 0, tones: 1, wrong: 2 };
  const judged = readings.map((r) => ({ r, ...judgeReading(typed, hanzi, r) })).sort((a, b) => order[a.verdict] - order[b.verdict] || a.cost - b.cost);
  const { r, verdict, syllables, why } = judged[0];
  const others = readings.filter((x) => x !== r);
  return { verdict, syllables, why: others.length ? `${why} También se lee ${others.join(" o ")}.`.trim() : why };
}

export type PinyinCard = { id: string; hanzi: string; pinyin: string; meaning: string };

/** Una pregunta por palabra, sin repetir hanzi; una palabra sin pinyin se omite. */
export function buildQuestions(cards: readonly PinyinCard[]): PinyinCard[] {
  const seen = new Set<string>();
  return cards.filter((c) => {
    if (!c.pinyin.trim() || seen.has(c.hanzi)) return false;
    seen.add(c.hanzi);
    return true;
  });
}

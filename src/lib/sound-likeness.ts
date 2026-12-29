import { pinyinSegments, splitPinyin, toneless, toneOf } from "./pinyin.ts";

// Cuánto se parecen dos palabras al oído y en qué se distinguen. Lo usa «Escuchar» para elegir las
// opciones y para explicar el fallo. Todo sale del pinyin: no hay textos escritos a mano por palabra.

/** Inicio y final tal como suenan: la i de «si» no es la de «ni», la u de «ju» es ü, e y- y w- son vocales. */
export function soundParts(syllable: string): [initial: string, final: string] {
  // toneless quita también la diéresis: aquí hace falta para no confundir «lü» con «lu».
  const s = syllable.normalize("NFD").replace(/u([\u0300-\u0304\u030c]*)\u0308/g, "v$1").replace(/\p{M}/gu, "").toLowerCase();
  let initial = s.match(/^(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw]?)/)![0];
  let final = s.slice(initial.length);
  if (initial === "y") [initial, final] = ["", final[0] === "u" ? `v${final.slice(1)}` : final[0] === "i" ? final : `i${final}`];
  else if (initial === "w") [initial, final] = ["", final === "u" ? final : `u${final}`];
  else if (/^[jqx]$/.test(initial) && final[0] === "u") final = `v${final.slice(1)}`;
  else if (/^(?:zh|ch|sh|[rzcs])$/.test(initial) && final === "i") final = "-i";
  return [initial, { ui: "uei", iu: "iou", un: "uen" }[final] ?? final];
}

// Inicios que un hispanohablante confunde: retroflejas, aspiradas y sonidos vecinos.
const NEAR_INITIALS = new Set("z-zh c-ch s-sh j-zh q-ch x-sh b-p d-t g-k z-c zh-ch j-q n-l l-r s-x h-k f-h".split(" "));
const nearInitial = (a: string, b: string) => NEAR_INITIALS.has(`${a}-${b}`) || NEAR_INITIALS.has(`${b}-${a}`);
const sameTail = (a: string, b: string, cut: RegExp, to: string) => a.replace(cut, to) === b.replace(cut, to);
/** -n y -ng, o el mismo final con y sin vocal delante (-ao, -iao). */
const nearFinal = (a: string, b: string) => sameTail(a, b, /ng$/, "n") || sameTail(a, b, /^[iuv](?=.)/, "");

function syllableLikeness(a: string, b: string): number {
  const [i, f] = soundParts(a);
  const [j, g] = soundParts(b);
  // Dos sílabas sin consonante no se parecen por eso: suma poco.
  const initial = i === j ? (i ? 2 : 0.5) : nearInitial(i, j) ? 1 : 0;
  const final = f === g ? 2 : nearFinal(f, g) ? 1 : 0;
  return initial + final + (toneOf(a) === toneOf(b) ? 0.5 : 0);
}

/** Desde aquí dos palabras suenan parecido: comparten el comienzo o el final de cada sílaba, o casi los dos. */
export const ALIKE = 2;

/** Parecido de 0 a 4,5: media por sílaba. Con distinto número de sílabas vale la mitad: se nota al primer golpe. */
export function likeness(a: string, b: string): number {
  const [short, long] = [splitPinyin(a), splitPinyin(b)].sort((x, y) => x.length - y.length);
  if (!short.length) return 0;
  const from = (offset: number) => short.reduce((sum, s, i) => sum + syllableLikeness(s, long[i + offset]), 0) / long.length;
  return short.length === long.length ? from(0) : Math.max(from(0), from(long.length - short.length)) / 2;
}

const spelled = (s: string): [string, string] => {
  const initial = s.match(/^(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw]?)/i)![0];
  return [initial, s.slice(initial.length)];
};
function difference(a: string, b: string) {
  const [i, f] = soundParts(a);
  const [j, g] = soundParts(b);
  // Sin consonante, «yǒu» y «wǒ» empiezan distinto, pero eso ya lo dice el final.
  return { initial: i !== j, final: f !== g, tone: toneOf(a) !== toneOf(b) };
}

export type InkPart = { text: string; ink: boolean };

/** El pinyin partido en lo que lo distingue de `other` (en tinta) y lo común. Si no se comparan sílaba a sílaba, todo en tinta. */
export function inkParts(pinyin: string, other?: string): InkPart[] {
  const others = other ? splitPinyin(other) : [];
  if (splitPinyin(pinyin).length !== others.length) return [{ text: pinyin, ink: true }];
  const parts: InkPart[] = [];
  const add = (text: string, ink: boolean) => {
    const last = parts.at(-1);
    if (last && last.ink === ink) last.text += text;
    else if (text) parts.push({ text, ink });
  };
  let at = 0;
  for (const seg of pinyinSegments(pinyin)) {
    if (seg.tone === null) {
      add(seg.text, false);
      continue;
    }
    const d = difference(seg.text, others[at]);
    const [initial, final] = spelled(seg.text);
    const theirs = spelled(others[at])[1];
    at++;
    add(initial, d.initial);
    if (d.final || !d.tone) add(final, d.final);
    else {
      // Solo cambia el tono: en tinta, la vocal que lo lleva (la del otro, si aquí es neutro).
      const mark = (s: string) => [...s].findIndex((c) => toneOf(c) !== 5);
      const vowel = mark(final) >= 0 ? mark(final) : Math.min(mark(theirs), final.length - 1);
      [...final].forEach((c, i) => add(c, i === vowel));
    }
  }
  return parts;
}

const COUNT = ["", "una sílaba", "dos sílabas", "tres sílabas", "cuatro sílabas", "cinco sílabas"];

/** Qué decir al fallar: en qué se distinguen. Los trozos `sound` son pinyin. */
export function soundHelp(right: string, chosen: string): { text: string; sound: boolean }[] {
  const say = (...bits: string[]) => bits.map((text, i) => ({ text, sound: i % 2 === 1 })).filter((b) => b.text);
  const a = splitPinyin(right);
  const b = splitPinyin(chosen);
  if (a.length !== b.length && COUNT[a.length] && COUNT[b.length]) return say(`${a.length > 1 ? "Sonaron" : "Sonó"} ${COUNT[a.length]}; la tuya tiene ${COUNT[b.length].split(" ")[0]}.`);
  const compare = say("Compáralas: ", right, " y ", chosen, ".");
  const changed = a.flatMap((s, i) => (s.toLowerCase() === b[i]?.toLowerCase() ? [] : [i]));
  if (a.length !== b.length || changed.length !== 1) return compare;
  const [x, y] = [a[changed[0]], b[changed[0]]];
  const d = difference(x, y);
  if (d.initial && d.final) return compare;
  if (!d.initial && !d.final) return say("Cambia el tono: ", x, " y ", y, ".");
  const tail = d.tone ? "; también el tono." : ".";
  if (d.final) return say("Cambia el final: ", `-${toneless(spelled(x)[1])}`, " y ", `-${toneless(spelled(y)[1])}`, tail);
  const [i, j] = [spelled(x)[0], spelled(y)[0]];
  if (!i || !j) return say("Cambia el comienzo: ", x, " y ", y, tail);
  return say("Cambia el comienzo: ", `${i}-`, " y ", `${j}-`, tail);
}

/** Lo mismo al leer («¿Cómo se lee?»): solo si se puede decir en qué cambian; si no, null y basta con ver las dos. */
export function readHelp(right: string, chosen: string) {
  const help = soundHelp(right, chosen);
  return help[0]?.text.startsWith("Cambia") ? help : null;
}

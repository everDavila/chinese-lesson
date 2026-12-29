// Textos de «Elegir»: cómo se parte un significado para que se lea de un vistazo y qué se dice
// al fallar. Lógica pura; el contenido (significados y matices) ya está escrito, aquí no se inventa nada.

/** Primera acepción (lo grande) y el resto, con las aclaraciones entre paréntesis (lo de apoyo). */
export function splitMeaning(meaning: string): { main: string; rest: string } {
  const [first = "", ...others] = meaning.split(/[;；]/).map((s) => s.trim()).filter(Boolean);
  const note = first.match(/^(.+?) (\(.+\))$/);
  return { main: note ? note[1] : first, rest: [note?.[2], ...others].filter(Boolean).join("; ") };
}

/** Tamaño de un significado en su casilla del cuaderno, según lo largo que es. */
export const meaningSize = (text: string) => (text.length > 38 ? "xlong" : text.length > 26 ? "long" : text.length > 14 ? "mid" : undefined);

/** Lo más largo que cabe en el panel de abajo a 360 px sin que crezca. */
const HELP_MAX = 64;
/** Frases del matiz que callan de quién hablan («Es más enfático que 很»): se les pone la palabra delante. */
const NO_SUBJECT = /^(Es|También|Suele|Puede|Con|No|Introduce|Contrasta|Expresa|Forma)\s/;

/** La frase del matiz que nombra a la otra palabra suelta (en 不是 no cuenta como 是). */
function fromNuance(word: string, other: string, nuance: string | undefined): string | null {
  const phrase = (nuance ?? "").split(/(?<=[;.])\s*/).find((p) => Array.from(p.matchAll(/\p{Script=Han}+/gu), (m) => m[0]).includes(other));
  if (!phrase) return null;
  const clean = phrase.replace(/[;.]\s*$/, "").trim();
  const text = NO_SUBJECT.test(clean) ? `${word}: ${clean[0].toLowerCase()}${clean.slice(1)}` : `${clean[0].toUpperCase()}${clean.slice(1)}`;
  return text.length < HELP_MAX ? `${text}.` : null;
}

/** El trozo más largo que comparten dos palabras; vacío si no comparten nada. */
function shared(a: string, b: string): string {
  const chars = Array.from(a);
  let best = "";
  for (let i = 0; i < chars.length; i++)
    for (let j = i + 1; j <= chars.length; j++) {
      const piece = chars.slice(i, j).join("");
      if (b.includes(piece) && j - i > Array.from(best).length) best = piece;
    }
  return best;
}

type HelpWord = { hanzi: string; meaning: string };

/**
 * Qué decir al fallar, algo que enseñe y no solo «mal»: 1) la frase del matiz (de la palabra, o de la
 * que se eligió) que las compara; 2) el hanzi que comparten; 3) qué era.
 */
export function missHelp(word: HelpWord, picked: HelpWord, nuance?: string, pickedNuance?: string): string {
  const compared = fromNuance(word.hanzi, picked.hanzi, nuance) ?? fromNuance(picked.hanzi, word.hanzi, pickedNuance);
  if (compared) return compared;
  const same = shared(word.hanzi, picked.hanzi);
  if (same) return `Se parecen: las dos llevan ${same}.`;
  const { main } = splitMeaning(word.meaning);
  return `${word.hanzi} es «${main.length > 38 ? `${main.slice(0, main.lastIndexOf(" ", 34))}…` : main}».`;
}

/**
 * Una acepción sin su artículo ni signos, para comparar: «la luna» (月亮) y «luna» (月) dicen lo mismo.
 * «el más» y «un poco» lo conservan: no son «más» ni «poco».
 */
export const bareSense = (sense: string) =>
  sense.toLowerCase().replace(/[¿?¡!)]/g, "").trim().replace(/^(?:el|la|los|las|un|una|unos|unas) (?!más|poc)/, "");

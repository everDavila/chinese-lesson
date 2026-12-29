import { normalize } from "./grammar-check.ts";

// Qué cambia entre la frase que escribió el alumno en Gramática y la correcta, carácter a carácter: lo que sobra, lo que
// falta y dónde (D46). La pantalla lo pinta encima de lo escrito y `diffTitle` lo dice en pocas palabras. Lógica pura.

/** ¿Cuenta al comparar? Los espacios y la puntuación, no. */
export const countsInDiff = (char: string): boolean => normalize(char) !== "";

/** En la posición `at` de lo escrito (ya sin puntuación) sobra `del` y falta `ins`. */
export type Change = { at: number; del: string; ins: string };
type Diff = { changes: Change[]; kept: number };

/** `insertFirst`: ante dos maneras de contarlo, prefiere la que pone antes a la que quita antes. */
function diff(from: string[], to: string[], insertFirst: boolean): Diff {
  const len = Array.from({ length: from.length + 1 }, () => new Array<number>(to.length + 1).fill(0));
  for (let i = from.length - 1; i >= 0; i--)
    for (let j = to.length - 1; j >= 0; j--) len[i][j] = from[i] === to[j] ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
  const changes: Change[] = [];
  let [i, j] = [0, 0];
  while (i < from.length || j < to.length) {
    const change = { at: i, del: "", ins: "" };
    while (i < from.length || j < to.length) {
      if (i < from.length && j < to.length && from[i] === to[j]) break;
      const remove = j >= to.length || (i < from.length && (insertFirst ? len[i + 1][j] > len[i][j + 1] : len[i + 1][j] >= len[i][j + 1]));
      if (remove) change.del += from[i++];
      else change.ins += to[j++];
    }
    if (change.del || change.ins) changes.push(change);
    else { i++; j++; }
  }
  return { changes, kept: len[0][0] };
}

/** Una sola pieza que cambió de sitio. */
const movedPiece = (changes: readonly Change[]): string | null => {
  if (changes.length !== 2) return null;
  const [a, b] = changes;
  if (a.del && !a.ins && b.ins === a.del && !b.del) return a.del;
  return a.ins && !a.del && b.del === a.ins && !b.ins ? a.ins : null;
};

/** `hint`: la pista de la consigna. Si «是 va después» y «都 va antes» cuentan lo mismo, manda la pieza que se practica. */
export function sentenceDiff(typed: string, answer: string, hint = ""): Diff {
  const [from, to] = [Array.from(normalize(typed)), Array.from(normalize(answer))];
  const [a, b] = [diff(from, to, false), diff(from, to, true)];
  const practised = [a, b].find((d) => { const piece = movedPiece(d.changes); return piece !== null && hint.includes(piece); });
  return practised ?? (b.changes.length < a.changes.length ? b : a);
}

/** La respuesta que menos se aparta de lo escrito, y en qué se aparta. A igual distancia, la primera. */
export function closestAnswer(typed: string, answers: readonly string[], hint = ""): Diff & { answer: string } {
  const size = (s: string) => Array.from(normalize(s)).length;
  const all = answers.map((answer) => ({ answer, ...sentenceDiff(typed, answer, hint) }));
  const distance = (d: Diff & { answer: string }) => size(typed) + size(d.answer) - 2 * d.kept;
  return all.reduce((best, d) => (distance(d) < distance(best) ? d : best));
}

/** ¿Se parecen lo bastante para corregir encima? Si casi todo cambia, las marcas no enseñan: basta la respuesta. */
export const isMarkable = (typed: string, d: Diff): boolean => d.changes.length > 0 && d.changes.length <= 3 && d.kept * 2 >= Array.from(normalize(typed)).length;

/** «Sobra 是», «Falta 了», «Va 没, no 不», «都 va en otro sitio»; con varios cambios, null. */
export function diffTitle(changes: readonly Change[]): string | null {
  if (changes.length === 1) {
    const { del, ins } = changes[0];
    return del && ins ? `Va ${ins}, no ${del}` : del ? `Sobra ${del}` : `Falta ${ins}`;
  }
  const piece = movedPiece(changes);
  return piece ? `${piece} va en otro sitio` : null;
}

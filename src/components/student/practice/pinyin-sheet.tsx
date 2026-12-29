import "./pinyin-sheet.css";
import { Check, X } from "lucide-react";
import { NotebookCells } from "./notebook";

// El pinyin sobre la hoja de cuaderno, común a «Pinyin» (D39) y «Tonos» (D40): la palabra en casillas con
// su significado y el renglón de cuatro líneas (四线三格), cada sílaba bajo sus caracteres.
// La pantalla pone --big (lo más grande que puede ser una casilla) y el ancho sale de su contenedor.

type Vars = React.CSSProperties & Record<`--${string}`, string | number>;
export const vars = (v: Vars) => v;

/** Cuántas casillas ocupa una sílaba: 点儿 «diǎnr» son dos. */
export const unitWidth = (zh: string) => Math.max(1, Array.from(zh).length);
/** Letras por casilla en la sílaba más apretada: de ahí sale el tamaño, el mismo en todos los renglones. */
export const lineFit = (units: readonly { zh: string; letters: number }[]) => Math.max(...units.map((u) => u.letters / unitWidth(u.zh)));

export function PinyinWord({ hanzi, meaning }: { hanzi: string; meaning: string }) {
  return (
    <section className="pin-word">
      <NotebookCells hanzi={hanzi} />
      {meaning && <p className="pin-es" data-long={meaning.length > 55 || undefined}>{meaning}</p>}
    </section>
  );
}

export type LineSyllable = { zh: string; text: string; state?: "right" | "wrong" };

/** Un renglón ya corregido: lo que respondiste (`mine`, con ✓ o ✗) o cómo es. */
export function PinyinLine({ label, syllables, fit, mine = false }: { label: string; syllables: readonly LineSyllable[]; fit: number; mine?: boolean }) {
  return (
    <p className="pin-line pin-syls" lang="zh-Latn" style={vars({ "--fit": fit })}>
      <span className="sr-only" lang="es">{label} </span>
      {syllables.map(({ zh, text, state }, i) => (
        <span key={i} className="pin-syl" data-state={state} style={vars({ "--w": unitWidth(zh) })}>
          <span>{text || "·"}</span>
          {mine && state && <span className="pin-mark" aria-hidden>{state === "wrong" ? <X strokeWidth={4} /> : <Check strokeWidth={4} />}</span>}
          {mine && state === "wrong" && <span className="sr-only" lang="es"> (incorrecta)</span>}{" "}
        </span>
      ))}
    </p>
  );
}

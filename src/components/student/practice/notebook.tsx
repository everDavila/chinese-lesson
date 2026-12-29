import "./notebook.css";
import { Check, Volume2, X } from "lucide-react";
import { RiceLines } from "@/components/hanzi/calligraphy-grid";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import type { AnswerState } from "./answer-option";

// La hoja de cuaderno: pregunta arriba (en escritorio, a la izquierda) y las respuestas en una
// cuadrícula 田 con bordes compartidos, sin tarjetas. Hoy la usan «Elegir» y «¿Ya las sabes?» (en la clase); el ejercicio pone la
// pregunta y el contenido de cada casilla, y aquí van la forma, los estados y los tamaños.

type Vars = React.CSSProperties & Record<`--${string}`, string | number>;
const vars = (v: Vars) => v;

export function NotebookSheet({ done, ask, options, children }: {
  /** Ya respondida: la pregunta se compacta para dejar sitio a la oración. */
  done: boolean;
  ask: React.ReactNode;
  /** Cuántas respuestas hay y, si son hanzi, cuántos caracteres tiene la más larga. */
  options: { count: number; longest?: number };
  children: React.ReactNode;
}) {
  return (
    <main className={cn("cua", done && "cua-done")}>
      <section className="cua-ask">{done ? ask : <div className="cua-fill">{ask}</div>}</section>
      <ul className="cua-opts" style={vars({ "--rows": Math.ceil(options.count / 2), "--max": Math.max(options.longest ?? 2, 2) })}>{children}</ul>
    </main>
  );
}

/** La palabra en casillas 米字格; con `empty`, sigue el renglón vacío a los lados, y con `trail`, solo detrás. */
export function NotebookCells({ hanzi, empty = 0, trail = 0 }: { hanzi: string; empty?: number; trail?: number }) {
  const chars = Array.from(hanzi);
  const blank = (side: string) => Array.from({ length: empty }, (_, i) => <span key={`${side}${i}`} className="cua-cell cua-cell-empty" aria-hidden />);
  return (
    <div lang="zh-Hans" className="cua-row" style={vars({ "--n": chars.length })}>
      {blank("a")}
      {chars.map((c, i) => <span key={i} className="cua-cell"><RiceLines /><span>{c}</span></span>)}
      {blank("b")}
      {Array.from({ length: trail }, (_, i) => <span key={`t${i}`} className="cua-cell cua-cell-empty" aria-hidden><RiceLines /></span>)}
    </div>
  );
}

/** Una respuesta. El círculo dice que se toca; al corregir, ahí cae ✓ o ✗ (y en texto para lectores de pantalla). */
export function NotebookOption({ state, pressed, onClick, hanzi = false, children }: {
  state: AnswerState;
  pressed: boolean;
  onClick: () => void;
  /** La respuesta es una palabra china: centrada. */
  hanzi?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button type="button" className={cn("cua-opt", hanzi && "cua-opt-zh")} data-state={state} aria-pressed={pressed} disabled={state !== "idle" && state !== "selected"} onClick={onClick} lang={hanzi ? "zh-Hans" : "es"}>
      {children}
      <span className="cua-mark" aria-hidden>
        {state === "right" && <Check strokeWidth={3.5} />}
        {state === "wrong" && <X strokeWidth={3.5} />}
      </span>
      {(state === "right" || state === "wrong") && <span className="sr-only" lang="es">{state === "right" ? "(la correcta)" : "(tu respuesta, incorrecta)"}</span>}
    </button>
  );
}

/** Oír la palabra o la frase, ya corregida. Neutro: el audio no lleva rojo (regla del rojo, 2026-12-28). */
export function NotebookSay({ text, label }: { text: string; label: string }) {
  return (
    <button type="button" className="cua-say" aria-label={label} onClick={() => speakChinese(text)}>
      <Volume2 className="size-5" aria-hidden />
    </button>
  );
}

/** Los hanzi de un texto en español, marcados con su idioma y sin partirse entre renglones. */
export function MixedText({ text }: { text: string }) {
  return text.split(/(\p{Script=Han}+)/u).map((part, i) => (i % 2 ? <span key={i} lang="zh-Hans" className="cua-zh">{part}</span> : part));
}

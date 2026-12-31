import "./class-sheet.css";
import { Check } from "lucide-react";
import { RiceLines } from "@/components/hanzi/calligraphy-grid";
import { CLASS_MINUTES, type BlockKind, type ClassMinutes } from "@/lib/class-plan";
import { PRACTICE_EXERCISES } from "@/lib/practice-dimensions";
import type { ExerciseId } from "@/lib/practice-pick";

// La hoja de «Clase de hoy»: una fila por parte, con su carácter en gris hasta que se termina y pasa a tinta.
// La usan la portada de Inicio (today-class.tsx) y la parada entre ejercicios (class-today.tsx). Los textos llegan
// ya escritos: Inicio los traduce y la clase va en español.

const glyphOf = (id: ExerciseId) => PRACTICE_EXERCISES.find((e) => e.id === id)?.glyph ?? "";
/** El carácter de cada parte: el mismo que lleva su ejercicio en «Practicar», si lo tiene. */
const BLOCK_GLYPH: Record<BlockKind, string> = {
  repaso: glyphOf("tarjeta"),
  comprobar: "认",
  nuevas: "新",
  escuchar: glyphOf("escuchar"),
  frases: glyphOf("frases"),
  completar: glyphOf("completar"),
  ordenar: glyphOf("ordenar"),
  teclear: glyphOf("teclear"),
  gramatica: glyphOf("gramatica"),
  escribir: glyphOf("escribir"),
  frase: "造",
  fallos: "错",
};

/** Un carácter en su casilla de cuaderno. `fresh`: se está pasando a tinta. */
export function InkCell({ children, fresh = false }: { children: string; fresh?: boolean }) {
  return (
    <span lang="zh-Hans" aria-hidden className="cla-z">
      <RiceLines />
      <span>{children}</span>
      {fresh && <span className="cla-ink">{children}</span>}
    </span>
  );
}
export const BlockGlyph = ({ kind }: { kind: BlockKind }) => <InkCell>{BLOCK_GLYPH[kind]}</InkCell>;

export type SheetBlock = { kind: BlockKind; name: string; /** «10 palabras · 3 min». */ amount: string };

/**
 * `done`: cuántas van hechas. `fresh`: la que se acaba de terminar, que se escribe a la vista.
 * `now`: lo que va dentro de la parte que toca, abierta en su sitio; sin él, todas las filas son iguales.
 */
export function ClassSheet({ blocks, done = 0, fresh, now, doneLabel, nowLabel }: { blocks: readonly SheetBlock[]; done?: number; fresh?: number; now?: React.ReactNode; doneLabel: string; nowLabel?: string }) {
  return (
    <ol className="cla-sheet">
      {blocks.map(({ kind, name, amount }, i) => {
        const state = i < done ? (i === fresh ? "recien" : "hecha") : now && i === done ? "toca" : "falta";
        return (
          <li key={i} className="cla-row" data-s={state} aria-current={i === done && (now || done > 0) ? "step" : undefined}>
            <span className="cla-cell"><InkCell fresh={state === "recien"}>{BLOCK_GLYPH[kind]}</InkCell></span>
            {state === "toca" && now}
            <span className="cla-name">{name}</span>
            <span className="cla-amount">{i < done ? <><Check className="mr-1 inline size-3.5 align-[-2px]" aria-hidden />{doneLabel}</> : state === "toca" ? nowLabel : amount}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Cuánto va hecho, para quien no ve la hoja. */
export function ClassProgress({ label, done, count }: { label: string; done: number; count: number }) {
  return <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={count} aria-valuenow={done} className="sr-only" />;
}

/** «¿Cuántos minutos?»: el tiempo elegido va en tinta; el rojo es solo de «Empezar la clase». */
export function ClassLength({ legend, value, options = CLASS_MINUTES, disabled, label, onChange }: { legend: string; value: ClassMinutes; options?: readonly ClassMinutes[]; disabled?: boolean; label: (minutes: ClassMinutes) => string; onChange: (minutes: ClassMinutes) => void }) {
  return (
    <fieldset className="cla-min">
      <legend>{legend}</legend>
      <div className="cla-seg">
        {options.map((m) => (
          // «30» a la vista y «30 min» para el lector de pantalla.
          <label key={m}>
            <input type="radio" name="minutos" className="sr-only" checked={m === value} disabled={disabled} onChange={() => onChange(m)} />
            <span>{m}<span className="sr-only">{label(m).replace(String(m), "")}</span></span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

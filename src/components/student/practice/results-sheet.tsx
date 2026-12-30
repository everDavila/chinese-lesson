"use client";

import { useState } from "react";
import { Check, ChevronRight, RotateCcw, X } from "lucide-react";
import type { LessonItem } from "@/lib/lesson-types";
import { displayMeaning } from "@/lib/pairing";
import { cn } from "@/lib/utils";
import { ToneText } from "../tone-text";
import { NotebookCells } from "./notebook";
import { WordSheet } from "./word-sheet";

// La hoja de cuaderno del final (D30, D25): grupos de renglones, en tinta lo logrado y hueco lo que falta.
// La comparten todos los cierres de Practicar y el de «Clase de hoy». Los estilos están en practice-results.css.

export type SheetRow = {
  /** Único en la hoja. */
  id: string;
  /** Vacío en un punto de gramática: solo lleva su nombre. */
  hanzi: string;
  pinyin?: string;
  meaning: string;
  /** `hanzi` es una frase entera: va a lo ancho, no en el recuadro. */
  wide?: boolean;
  /** Detalle propio del ejercicio, p. ej. lo que elegiste en su lugar. */
  note?: React.ReactNode;
  /** Lo que respondiste mal, con la ✕ delante. */
  wrong?: React.ReactNode;
  /** Todavía falta: el carácter va hueco. */
  hollow?: boolean;
  /** Cómo quedó. `shown` si hay que escribirlo; si no, lo dice solo el lector de pantalla. */
  state?: { label: string; pending: boolean; shown: boolean };
  /** A la derecha: de qué ejercicio era. */
  kind?: string;
  /** Con su contenido completo, tocar el renglón abre la ficha. */
  item?: LessonItem;
};

export type SheetGroup = {
  title: string;
  /** El signo de la valoración, antes del título. */
  sign?: React.ReactNode;
  hint?: string;
  rows: readonly SheetRow[];
};

export function ResultsSheet({ groups, actions }: { groups: readonly SheetGroup[]; /** Acciones sobre la palabra en su ficha (Escribir: «Ya la sé»). */ actions?: (item: LessonItem) => React.ReactNode }) {
  const [open, setOpen] = useState<number | null>(null);
  const shown = groups.filter((g) => g.rows.length > 0);
  if (!shown.length) return null;
  const rows = shown.flatMap((g) => g.rows);
  // La ficha recorre lo que se ve, en el mismo orden.
  const sheet = rows.filter((r) => r.item);
  // Todas las tiras miden lo mismo: las casillas de la palabra más larga, entre dos y cuatro.
  const cols = Math.min(4, Math.max(2, ...rows.filter((r) => !r.wide).map((r) => Array.from(r.hanzi).length)));
  return (
    <>
      <div className="fin-sheet" style={{ ["--cols" as string]: cols }}>
        {shown.map((g) => (
          <section key={g.title}>
            <h2>{g.sign}{g.title} <span>· {g.rows.length}</span></h2>
            {g.hint && <p className="fin-hint">{g.hint}</p>}
            <ul>
              {g.rows.map((r) => (
                <li key={r.id}><Row row={r} cols={cols} onOpen={r.item ? () => setOpen(sheet.indexOf(r)) : undefined} /></li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <WordSheet items={sheet.flatMap((r) => r.item ?? [])} index={open} onIndexChange={setOpen} actions={actions} />
    </>
  );
}

function Row({ row, cols, onOpen }: { row: SheetRow; cols: number; onOpen?: () => void }) {
  const length = Array.from(row.hanzi).length;
  const body = (
    <>
      {!row.wide && row.hanzi && (
        <>
          <span lang="zh-Hans" className="sr-only">{row.hanzi}</span>
          <span className="fin-cells" style={{ ["--n" as string]: Math.max(cols, length) }} aria-hidden><NotebookCells hanzi={row.hanzi} trail={Math.max(0, cols - length)} /></span>
        </>
      )}
      <span className="fin-text">
        {row.wide && <span lang="zh-Hans" className="fin-sentence">{row.hanzi}</span>}
        {!row.wide && row.pinyin && <ToneText pinyin={row.pinyin} colored className="fin-pinyin" />}
        {/* El punto que separa acepciones no empieza renglón. */}
        <span className="fin-meaning">{displayMeaning(row.meaning).replaceAll(" · ", "\u00a0· ")}</span>
        {row.wrong && <span className="fin-wrong"><X aria-hidden /><span>{row.wrong}</span></span>}
        {row.note && <span className="fin-note">{row.note}</span>}
        {row.state && (
          <span className={row.state.shown ? "fin-state" : "sr-only"} data-status={row.state.pending ? "pending" : undefined}>
            {row.state.pending ? <RotateCcw aria-hidden /> : <Check aria-hidden />}
            {row.state.label}
          </span>
        )}
      </span>
      {row.kind && <span className="fin-kind">{row.kind}</span>}
      {onOpen && <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
    </>
  );
  const look = cn("fin-row", row.hollow && "fin-hollow");
  if (!onOpen) return <div className={look}>{body}</div>;
  return <button type="button" aria-haspopup="dialog" onClick={onOpen} className={look}>{body}</button>;
}

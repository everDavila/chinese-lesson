"use client";

import "./writing-paper.css";
import { useState, type Ref } from "react";
import { countsInDiff, type Change } from "@/lib/sentence-diff";
import { cn } from "@/lib/utils";

// Papel de redacción chino (作文纸): una casilla por carácter y una franja libre sobre cada renglón, donde corrige la
// profesora. El campo es uno solo, con el paso de letra igual a la casilla, así que el teclado chino funciona como
// siempre. Al corregir, cada carácter queda en la misma casilla y la corrección va encima (D46). Hoy lo usa «Gramática».

/** Casillas por renglón, en todos los anchos: así una frase se parte igual al escribirla y al corregirla. */
const COLS = 8;

export function WritingPaper({ value, onChange, onSubmit, label, busy = false, checked = false, right = false, changes = [], fieldRef }: {
  value: string;
  onChange: (value: string) => void;
  /** Enter, salvo mientras el teclado chino está eligiendo caracteres. */
  onSubmit: () => void;
  label: string;
  busy?: boolean;
  /** Ya corregida: la frase pasa a las casillas, con sus marcas. */
  checked?: boolean;
  /** Toda la frase está bien. */
  right?: boolean;
  /** Lo que sobra y lo que falta (posiciones sin contar la puntuación). */
  changes?: readonly Change[];
  fieldRef?: Ref<HTMLTextAreaElement>;
}) {
  // Renglones que pide el campo: a medio escribir, el pinyin ocupa más que los caracteres.
  const [used, setUsed] = useState(1);
  const chars = Array.from(value);
  const needed = Math.max(1, Math.ceil(chars.length / COLS), checked ? 1 : used);
  const rows = Math.max(2, needed);

  // Posición de cada carácter que cuenta y, por casilla, qué se tacha y qué se pone encima.
  const places = chars.flatMap((c, i) => (countsInDiff(c) ? [i] : []));
  const removed = new Set<number>();
  const added = new Map<number, { text: string; between: boolean }>();
  if (checked) for (const { at, del, ins } of changes) {
    Array.from(del).forEach((_, k) => removed.add(places[at + k]));
    if (ins) added.set(places[at] ?? (places.at(-1) ?? -1) + 1, { text: ins, between: !del });
  }

  return (
    <div className="hoja" data-busy={busy || undefined} lang="zh-Hans">
      <div aria-hidden>
        {Array.from({ length: rows }, (_, r) => (
          <div key={r} className={cn("hoja-line", r >= needed && "hoja-spare")}>
            {Array.from({ length: COLS }, (_, c) => {
              const i = r * COLS + c;
              const fix = added.get(i);
              const char = checked ? chars[i] : undefined;
              return (
                <span key={c} className="hoja-cell" data-state={removed.has(i) ? "wrong" : right && char && countsInDiff(char) ? "right" : undefined}>
                  {char}
                  {fix && <span className="hoja-fix" data-between={fix.between || undefined} data-edge={c === 0 ? "start" : c === COLS - 1 ? "end" : undefined}>{fix.text}</span>}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      {checked ? <p className="sr-only"><span lang="es">Tu frase: </span>{value || <span lang="es">sin escribir</span>}</p> : (
        <textarea
          ref={fieldRef}
          aria-label={label}
          value={value}
          rows={1}
          maxLength={60}
          readOnly={busy}
          autoFocus
          enterKeyHint="done"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            const el = e.target;
            onChange(el.value.replace(/\n/g, ""));
            el.style.height = "0";
            setUsed(Math.max(1, Math.round(el.scrollHeight / parseFloat(getComputedStyle(el).lineHeight))));
            el.style.height = "";
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229) return;
            e.preventDefault();
            onSubmit();
          }}
        />
      )}
    </div>
  );
}

"use client";

import "./sentence-structure.css";
import { useLayoutEffect, useRef, useState } from "react";
import { Check, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pinyinOf, sentenceOf, type GrammarItem } from "@/lib/grammar-levels";
import { blocksOf, breakdownOf, changedPart, examplesOf, familyOf, reminderOf, shortMeaning, type Breakdown, type BreakdownPiece, type GrammarFamily } from "@/lib/sentence-breakdown";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { ANSWER_TONE } from "./answer-tone";

// «Estructura de la frase»: las palabras agrupadas por su papel (那本书 + 非常 + 好看), una explicación a la vez,
// «Recuerda» con la regla del punto y otras frases con la misma estructura. Los hanzi van en tinta; el color de la
// línea bajo cada palabra dice qué hace, y por eso aquí el pinyin va en gris, sin los colores de los tonos. Nunca
// informa solo: cada bloque lleva su papel escrito y cada palabra, su clase.

const HANZI = /(\p{Script=Han}+)/u;
/** Texto en español con hanzi dentro, cada parte en su letra. */
export function Mixed({ text }: { text: string }) {
  return text.split(HANZI).map((part, i) => (i % 2 ? <span key={i} lang="zh-Hans" className="font-hanzi text-[1.1em]">{part}</span> : part));
}

const FAMILY_COLOR: Record<GrammarFamily, string> = {
  thing: "[--c:var(--grammar-thing)]",
  action: "[--c:var(--grammar-action)]",
  nuance: "[--c:var(--grammar-nuance)]",
  link: "[--c:var(--grammar-link)]",
};
const colorOf = (clase: string) => FAMILY_COLOR[familyOf(clase) ?? "thing"];

/** La respuesta como la puso el alumno (o la que era), con el resultado escrito arriba. Con `onPick`, tocar una ficha la explica. */
export function AnswerRow({ result, title, pieces, onPick }: { result: "right" | "wrong"; title: string; pieces: { zh: string; /** Su lugar en la frase correcta; null si no es de ella. */ index: number | null; fits: boolean }[]; onPick?: (index: number) => void }) {
  return (
    <section aria-label={title} className={cn("flex flex-col gap-2.5 rounded-2xl border-2 p-3", ANSWER_TONE[result].surface)}>
      <p className="flex items-center gap-2 text-[15px] font-semibold">
        <span aria-hidden className={cn("flex size-5.5 items-center justify-center rounded-full", ANSWER_TONE[result].solid)}>
          {result === "right" ? <Check className="size-3.5" strokeWidth={3} /> : <X className="size-3.5" strokeWidth={3} />}
        </span>
        {title}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {pieces.map(({ zh, index, fits }, i) => (
          <button
            key={i}
            type="button"
            disabled={!onPick || index === null}
            aria-label={`${zh}${fits ? "" : index === null ? ": sobra" : ": fuera de su sitio"}${onPick && index !== null ? ". Ver qué hace" : ""}`}
            onClick={() => index !== null && onPick?.(index)}
            className={cn("min-h-11 rounded-lg border-2 bg-card px-2 font-hanzi text-xl transition-colors enabled:hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none", fits ? "border-border" : ANSWER_TONE.wrong.border)}
          >
            <span lang="zh-Hans">{zh}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** Lo que dice la nota de una palabra: qué es y qué hace en esta frase. */
function NoteText({ piece }: { piece: BreakdownPiece }) {
  return (
    <>
      <b lang="zh-Hans" className="fra-note-hanzi" data-long={piece.zh.length > 2 || undefined}>{piece.zh}</b>
      <div className="min-w-0">
        <p className="fra-serif fra-note-what">
          {piece.significa.replace(/^\((.*)\)$/, "$1")}
          {!piece.significa.startsWith(`(${piece.clase}`) && <span className="font-normal text-muted-foreground"> · {piece.clase}</span>}
        </p>
        <p className="mt-0.5 text-[15px] leading-normal"><Mixed text={piece.aqui} /></p>
      </div>
    </>
  );
}

export function SentenceStructure({ item, breakdown, selected, onSelect }: { item: GrammarItem; breakdown: Breakdown; selected: number; onSelect: (index: number) => void }) {
  const [more, setMore] = useState(false);
  const sentence = useRef<HTMLDivElement>(null);
  const note = useRef<HTMLDivElement>(null);
  const piece = breakdown.piezas[selected];
  const blocks = blocksOf(breakdown);
  const reminder = reminderOf(item.id);
  const examples = examplesOf(breakdown);

  // La punta de la nota, bajo el centro de la palabra elegida, también si la frase se reacomoda.
  useLayoutEffect(() => {
    const point = () => {
      const word = sentence.current?.querySelector('[aria-pressed="true"]')?.getBoundingClientRect();
      if (word && note.current) note.current.style.setProperty("--x", `${word.left + word.width / 2 - note.current.getBoundingClientRect().left}px`);
    };
    point();
    const watch = new ResizeObserver(point);
    sentence.current?.querySelectorAll("button").forEach((b) => watch.observe(b));
    if (sentence.current) watch.observe(sentence.current);
    return () => watch.disconnect();
  }, [selected, breakdown]);

  return (
    <section aria-label="Descompón" className="fra">
      <h2 className="fra-serif fra-title">Estructura de la frase</h2>
      <p className="text-[15px] text-muted-foreground">Toca una palabra para ver qué hace.</p>
      <div ref={sentence} className="fra-sentence">
        {blocks.map((block, b) => (
          <div key={b} className="fra-group">
            <div className="fra-words">
              {block.piezas.map(({ piece: p, index }) => !p.etiqueta ? <span key={index} lang="zh-Hans" className="fra-mark">{p.zh}</span> : (
                <button
                  key={index}
                  type="button"
                  aria-pressed={index === selected}
                  onClick={() => {
                    onSelect(index);
                    speakChinese(p.zh);
                  }}
                  className={cn("fra-word", colorOf(p.clase))}
                >
                  <span lang="zh-Latn" className="fra-pinyin">{item.pinyin[index]}</span>
                  <span lang="zh-Hans" className="fra-hanzi">{p.zh}</span>
                  <span className="fra-meaning">{shortMeaning(p.significa)}</span>
                </button>
              ))}
            </div>
            <p data-papel className="fra-serif fra-role">{block.papel}</p>
          </div>
        ))}
      </div>

      <div ref={note} className={cn("fra-note", colorOf(piece.clase))}>
        {breakdown.piezas.map((p, i) => p.etiqueta && i !== selected && <div key={i} aria-hidden className="fra-note-text fra-note-ghost"><NoteText piece={p} /></div>)}
        <div aria-live="polite" className="fra-note-text"><NoteText piece={piece} /></div>
        <Button size="icon-lg" variant="ghost" className="col-start-2 row-start-1 size-12 rounded-full" aria-label={`Oír: ${piece.zh}`} onClick={() => speakChinese(piece.zh)}><Volume2 aria-hidden className="size-5" /></Button>
      </div>

      <p className="fra-serif fra-why"><Mixed text={breakdown.porque} /></p>

      {reminder && (
        <div className="fra-reminder">
          <h2 className="fra-serif">Recuerda</h2>
          <div>
            <p className="fra-serif fra-rule"><Mixed text={reminder.rule} /></p>
            {reminder.note && <p className="text-[15px] text-muted-foreground"><Mixed text={reminder.note} /></p>}
            <ul className="fra-pair">
              <li className="flex items-center gap-2.5 text-muted-foreground">
                <X aria-hidden className={cn("size-4.5 shrink-0", ANSWER_TONE.wrong.text)} />
                <span className="sr-only">No se dice:</span>
                {/* Sin tachar: la línea cae justo sobre 一 y lo borra. */}
                <span lang="zh-Hans">{reminder.wrong}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check aria-hidden className={cn("size-4.5 shrink-0", ANSWER_TONE.right.text)} />
                <span className="sr-only">Se dice:</span>
                <span lang="zh-Hans"><Changed right={reminder.right} wrong={reminder.wrong} /></span>
              </li>
            </ul>
            <p className="text-[15px] text-muted-foreground">{reminder.es}</p>
          </div>
        </div>
      )}

      {examples.length > 0 && (
        <div className="mt-6.5">
          <Button size="lg" variant="outline" className="h-12 w-full border-input text-[15px]" aria-expanded={more} onClick={() => setMore(!more)}>Más frases con esta estructura</Button>
          {more && (
            <ul className="mt-2 flex flex-col divide-y divide-border">
              {examples.map((e) => {
                const parts = breakdownOf(e.id);
                return (
                  <li key={e.id} data-ejemplo className="flex items-center gap-2 py-3.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap gap-x-3.5 gap-y-1">
                        {parts && blocksOf(parts).map((block, b) => (
                          <div key={b}>
                            <p lang="zh-Hans" className="fra-example-zh">
                              {block.piezas.map(({ piece: p, index }) => <span key={index} className={cn(p.etiqueta && colorOf(p.clase))}>{p.zh}</span>)}
                            </p>
                            <p className="fra-serif mt-0.5 text-center text-[13px]">{block.papel}</p>
                          </div>
                        ))}
                      </div>
                      <p className="mt-1.5 text-[15px] text-muted-foreground">{pinyinOf(e.pinyin)}</p>
                      <p className="text-[15px]">{e.es}</p>
                    </div>
                    <Button size="icon-lg" variant="ghost" className="size-12 shrink-0 rounded-full" aria-label={`Oír: ${e.es}`} onClick={() => speakChinese(sentenceOf(e))}><Volume2 aria-hidden className="size-5" /></Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
      {(breakdown.status === "draft" || reminder?.status === "draft") && <p className="mt-4.5 text-xs text-muted-foreground">Borrador: falta que lo revise una persona que sepa bien chino.</p>}
    </section>
  );
}

/** La frase correcta, con lo que le faltaba a la otra subrayado. */
function Changed({ right, wrong }: { right: string; wrong: string }) {
  const [before, changed, after] = changedPart(right, wrong);
  return <>{before}{changed && <mark>{changed}</mark>}{after}</>;
}

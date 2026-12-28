"use client";

import { useState } from "react";
import { Check, Lightbulb, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pinyinOf, sentenceOf, type GrammarItem } from "@/lib/grammar-levels";
import { blocksOf, breakdownOf, examplesOf, familyOf, reminderOf, shortMeaning, type Breakdown, type GrammarFamily } from "@/lib/sentence-breakdown";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { ANSWER_TONE } from "./answer-tone";

// «Estructura de la frase»: las palabras agrupadas por su papel (那本书 + 非常 + 好看), una explicación a la vez,
// «Recuerda» con la regla del punto y otras frases con la misma estructura, en columnas. El color de cada hanzi
// dice qué hace la palabra; por eso aquí el pinyin va en gris, sin los colores de los tonos. Nunca informa solo:
// cada bloque lleva su papel escrito y cada palabra, su clase.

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

const longestWord = (text: string) => Math.max(...text.split(" ").map((w) => w.length));
/** Ancho que pide una ficha, en px. El significado largo («ir a la escuela») pasa a otra línea; una palabra nunca se parte. */
const tileWidth = (zh: string, pinyin: string, meaning: string) => Math.max(44, zh.length * 27, pinyin.length * 7 + 3, longestWord(meaning) * 7 + 3);

export function SentenceStructure({ item, breakdown, selected, onSelect }: { item: GrammarItem; breakdown: Breakdown; selected: number; onSelect: (index: number) => void }) {
  const [more, setMore] = useState(false);
  const piece = breakdown.piezas[selected];
  const blocks = blocksOf(breakdown);
  const reminder = reminderOf(item.id);
  const examples = examplesOf(breakdown);
  return (
    <section aria-label="Descompón" className="flex flex-col gap-4 pb-6">
      <div>
        <h2 className="text-[15px] font-semibold">Estructura de la frase</h2>
        <p className="text-sm text-muted-foreground">Toca una palabra para ver qué hace.</p>
        <div className="mt-2 flex flex-wrap gap-x-1.5 gap-y-3">
          {blocks.map((block, b) => {
            const tiles = block.piezas.map(({ piece: p, index }) => ({ p, index, meaning: shortMeaning(p.significa), width: tileWidth(p.zh, item.pinyin[index], shortMeaning(p.significa)) }));
            // Crece para llenar la fila, con tope: una partícula sola en la segunda fila no se estira entera.
            const width = Math.max(tiles.reduce((sum, t) => sum + t.width, 0), (block.papel.length <= 9 ? block.papel.length : longestWord(block.papel)) * 7.5 + 8);
            return (
              <div key={b} className="flex min-w-0 flex-col" style={{ flex: `${width} 1 ${width + 8}px`, maxWidth: width * 1.8 }}>
                <div className="flex flex-1 rounded-xl border border-border bg-card p-0.75">
                  {tiles.map(({ p, index, meaning, width: w }) => !p.etiqueta ? <span key={index} lang="zh-Hans" className="self-center font-hanzi text-2xl text-muted-foreground">{p.zh}</span> : (
                    <button
                      key={index}
                      type="button"
                      aria-pressed={index === selected}
                      onClick={() => {
                        onSelect(index);
                        speakChinese(p.zh);
                      }}
                      style={{ flex: `${w} 1 0` }}
                      className={cn(
                        "flex min-w-0 flex-col items-center rounded-lg py-2 text-center text-xs leading-tight transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                        colorOf(p.clase),
                        index === selected ? "bg-(--c)/15 inset-ring-2 inset-ring-(--c)" : "hover:bg-muted",
                      )}
                    >
                      <span lang="zh-Latn" className="whitespace-nowrap text-muted-foreground">{item.pinyin[index]}</span>
                      <span lang="zh-Hans" className="font-hanzi text-[25px] leading-normal font-semibold whitespace-nowrap text-(--c)">{p.zh}</span>
                      <span>{meaning}</span>
                    </button>
                  ))}
                </div>
                <p data-papel className="mx-1 text-balance mt-1.5 border-t-2 border-border pt-1.5 text-center text-[13px] leading-tight font-semibold">{block.papel}</p>
              </div>
            );
          })}
        </div>
      </div>

      <div className={cn("flex min-h-26 items-center gap-1.5 rounded-2xl border border-border bg-card py-3 pr-1.5 pl-3.5", colorOf(piece.clase))}>
        <div aria-live="polite" className="min-w-0 flex-1">
          <p className="text-[13px] text-muted-foreground">
            <b lang="zh-Hans" className="mr-1.5 font-hanzi text-[22px] font-semibold text-(--c)">{piece.zh}</b>
            {piece.significa.replace(/^\((.*)\)$/, "$1")}{!piece.significa.startsWith(`(${piece.clase}`) && ` · ${piece.clase}`}
          </p>
          <p className="text-[15px] leading-relaxed"><Mixed text={piece.aqui} /></p>
        </div>
        <Button size="icon-lg" variant="ghost" className="shrink-0 rounded-full" aria-label={`Oír: ${piece.zh}`} onClick={() => speakChinese(piece.zh)}><Volume2 aria-hidden /></Button>
      </div>

      <p className="text-[15px] leading-relaxed"><Mixed text={breakdown.porque} /></p>

      {reminder && (
        <div className="rounded-2xl bg-gold/12 p-3.5">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold"><Lightbulb aria-hidden className="size-5 text-gold" />Recuerda</h2>
          <p className="mt-1 text-[15px]"><Mixed text={reminder.rule} /></p>
          {reminder.note && <p className="text-sm text-muted-foreground"><Mixed text={reminder.note} /></p>}
          <ul className="mt-2 flex flex-col gap-1 font-hanzi text-[21px]">
            <li className="flex items-center gap-2.5 text-muted-foreground">
              <X aria-hidden className={cn("size-5 shrink-0", ANSWER_TONE.wrong.text)} />
              <span className="sr-only">No se dice:</span>
              {/* Sin tachar: la línea cae justo sobre 一 y lo borra. */}
              <span lang="zh-Hans">{reminder.wrong}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Check aria-hidden className={cn("size-5 shrink-0", ANSWER_TONE.right.text)} />
              <span className="sr-only">Se dice:</span>
              <span lang="zh-Hans">{reminder.right}</span>
            </li>
          </ul>
          <p className="mt-1 text-sm text-muted-foreground">{reminder.es}</p>
        </div>
      )}

      {examples.length > 0 && (
        <div>
          <Button size="lg" variant="outline" className="w-full" aria-expanded={more} onClick={() => setMore(!more)}>Más frases con esta estructura</Button>
          {more && (
            <ul className="mt-3 flex flex-col divide-y divide-border">
              {examples.map((e) => {
                const parts = breakdownOf(e.id);
                return (
                  <li key={e.id} data-ejemplo className="flex items-center gap-2 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap gap-x-4 gap-y-1">
                        {parts && blocksOf(parts).map((block, b) => (
                          <div key={b}>
                            <p className="text-xs font-semibold text-muted-foreground">{block.papel}</p>
                            <p lang="zh-Hans" className="font-hanzi text-xl">
                              {block.piezas.map(({ piece: p, index }) => <span key={index} className={cn("text-(--c)", colorOf(p.clase))}>{p.zh}</span>)}
                            </p>
                          </div>
                        ))}
                      </div>
                      <p className="mt-0.5 text-sm text-muted-foreground">{pinyinOf(e.pinyin)}</p>
                      <p className="text-sm">{e.es}</p>
                    </div>
                    <Button size="icon-lg" variant="ghost" className="shrink-0 rounded-full" aria-label={`Oír: ${e.es}`} onClick={() => speakChinese(sentenceOf(e))}><Volume2 aria-hidden /></Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
      {(breakdown.status === "draft" || reminder?.status === "draft") && <p className="text-xs text-muted-foreground">Borrador: falta que lo revise una persona que sepa bien chino.</p>}
    </section>
  );
}

"use client";

import { Volume2 } from "lucide-react";
import { ToneText } from "@/components/student/tone-text";
import { Button } from "@/components/ui/button";
import { pinyinOf, sentenceOf, type GrammarItem } from "@/lib/grammar-levels";
import { examplesOf, isGrammarLabel, type Breakdown } from "@/lib/sentence-breakdown";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";

// «Descompón»: la frase ya respondida, pieza por pieza. Cada ficha lleva su significado y su papel;
// al tocarla se oye y se explica debajo. El verde marca las piezas de gramática (las que en español
// no existen o van en otro sitio); el resto va neutro, para no chocar con los colores de los tonos.

const HANZI = /(\p{Script=Han}+)/u;
/** Texto en español con hanzi dentro, cada parte en su letra. */
export function Mixed({ text }: { text: string }) {
  return text.split(HANZI).map((part, i) => (i % 2 ? <span key={i} lang="zh-Hans" className="font-hanzi text-[1.1em]">{part}</span> : part));
}

export function SentenceBreakdown({ item, breakdown, selected, onSelect }: { item: GrammarItem; breakdown: Breakdown; selected: number; onSelect: (index: number) => void }) {
  const piece = breakdown.piezas[selected];
  return (
    <section aria-label="Descompón" className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap gap-2">
        {breakdown.piezas.map((p, i) => {
          if (!p.etiqueta) return <span key={i} lang="zh-Hans" className="self-center font-hanzi text-2xl text-muted-foreground">{p.zh}</span>;
          const grammar = isGrammarLabel(p.etiqueta);
          return (
            <button
              key={i}
              type="button"
              aria-pressed={i === selected}
              onClick={() => {
                onSelect(i);
                speakChinese(p.zh);
              }}
              className={cn(
                "flex min-w-16 max-w-28 flex-col items-center rounded-xl border-2 px-2 py-2 text-center transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                i === selected ? "border-foreground" : "border-border",
              )}
            >
              <ToneText pinyin={item.pinyin[i]} colored className="text-xs" />
              <span lang="zh-Hans" className="font-hanzi text-2xl">{p.zh}</span>
              <span className="text-xs leading-tight">{p.significa}</span>
              <span className={cn("mt-auto pt-1.5 text-xs font-semibold", grammar ? "text-(--dim-ctx)" : "text-muted-foreground")}>{p.etiqueta}</span>
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="text-[15px] leading-relaxed">
        <b lang="zh-Hans" className="font-hanzi text-lg font-semibold">{piece.zh}</b> <span className="text-muted-foreground">({piece.clase})</span> <Mixed text={piece.aqui} />
      </p>
      <div className="border-t border-border pt-4">
        <h2 className="text-sm font-semibold">¿Por qué así?</h2>
        <p className="mt-1 text-[15px] leading-relaxed"><Mixed text={breakdown.porque} /></p>
      </div>
      <div className="border-t border-border pt-4">
        <h2 className="text-sm font-semibold">Estructura</h2>
        <p className="mt-1 text-[15px] font-medium text-(--dim-ctx)"><Mixed text={breakdown.molde} /></p>
        {breakdown.ejemplos.length > 0 && <ul className="mt-3 flex flex-col gap-3">
          {examplesOf(breakdown).map((e) => (
            <li key={e.id} className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p lang="zh-Hans" className="font-hanzi text-xl">{sentenceOf(e)}</p>
                <p className="text-sm text-muted-foreground">{pinyinOf(e.pinyin)}</p>
                <p className="text-sm">{e.es}</p>
              </div>
              <Button size="icon-lg" variant="ghost" className="shrink-0 rounded-full" aria-label={`Oír: ${e.es}`} onClick={() => speakChinese(sentenceOf(e))}><Volume2 aria-hidden /></Button>
            </li>
          ))}
        </ul>}
      </div>
      {breakdown.status === "draft" && <p className="text-xs text-muted-foreground">Borrador: falta que lo revise una persona que sepa bien chino.</p>}
    </section>
  );
}

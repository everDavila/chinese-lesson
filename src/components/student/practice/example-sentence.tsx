"use client";

import { Volume2 } from "lucide-react";
import type { Sentence } from "@/lib/lesson-types";
import { findHanzi, findPinyin, findTranslation, type Mark, type Span } from "@/lib/sentence-highlight";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { NotebookSay } from "./notebook";

/** La oración que se enseña con la palabra: la maestra si la hay, si no la primera. */
export type Example = { zh: string; pinyin: string; es: string; mark?: Mark };

export function pickExample(sentences: readonly Sentence[] | undefined): Example | undefined {
  const s = sentences?.find((x) => x.master) ?? sentences?.[0];
  return s?.zh ? { zh: s.zh, pinyin: s.pinyin, es: s.es, mark: s.mark } : undefined;
}

/**
 * La palabra en una oración de ejemplo, al responder (acierto o fallo): cierra el
 * círculo de reconocerla a entenderla en contexto. Regla de Ever (2026-12-26): al
 * responder, siempre la palabra en contexto. Va resaltada en hanzi, pinyin y
 * traducción; la frase suena solo si se toca.
 */
export function ExampleSentence({
  word,
  sentence,
  markClassName = "text-primary",
  audioClassName,
  className,
  notebook = false,
  label = "En contexto",
  action,
}: {
  word: { hanzi: string; pinyin: string; meaning: string };
  sentence: Example;
  /** Color del resalte (Practicar: primary; «¿Cómo se lee?»: el color del modo). */
  markClassName?: string;
  audioClassName?: string;
  className?: string;
  /** En la hoja de cuaderno: a la izquierda, con el audio en su columna y la palabra en tinta. */
  notebook?: boolean;
  /** Nombre para lectores de pantalla, si hay varias juntas. */
  label?: string;
  /** Junto al audio, en la hoja de cuaderno (guardar la frase). */
  action?: React.ReactNode;
}) {
  if (notebook) {
    const mark = "text-foreground";
    return (
      <section aria-label={label} className={cn("cua-line text-sm leading-normal text-muted-foreground lg:text-[17px]", className)}>
        <div>
          <p lang="zh-Hans" className="font-hanzi text-[22px] leading-[1.3] lg:text-[28px]"><Marked text={sentence.zh} span={findHanzi(sentence.zh, word.hanzi)} className={mark} /></p>
          {sentence.pinyin && <p lang="zh-Latn"><Marked text={sentence.pinyin} span={findPinyin(sentence.pinyin, word.pinyin)} className={mark} /></p>}
          {sentence.es && <p lang="es"><Marked text={sentence.es} span={findTranslation(sentence, word.meaning)} className={mark} /></p>}
        </div>
        {action ? <div className="flex flex-col items-center gap-1"><NotebookSay text={sentence.zh} label="Oír la frase" />{action}</div> : <NotebookSay text={sentence.zh} label="Oír la frase" />}
      </section>
    );
  }
  return (
    <section aria-label={label} className={cn("flex w-full flex-col items-center gap-0.5 text-center", className)}>
      <div className="flex items-center gap-2">
        <p lang="zh-Hans" className="font-hanzi text-xl leading-snug text-hanzi-ink">
          <Marked text={sentence.zh} span={findHanzi(sentence.zh, word.hanzi)} className={markClassName} />
        </p>
        <button
          type="button"
          aria-label="Oír la frase"
          onClick={() => speakChinese(sentence.zh)}
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-card/90 text-primary transition-colors hover:bg-muted",
            audioClassName,
          )}
        >
          <Volume2 aria-hidden className="size-4" />
        </button>
      </div>
      {sentence.pinyin && (
        <p lang="zh-Latn" className="text-sm text-muted-foreground">
          <Marked text={sentence.pinyin} span={findPinyin(sentence.pinyin, word.pinyin)} className={markClassName} />
        </p>
      )}
      {sentence.es && (
        <p lang="es" className="text-sm text-muted-foreground">
          <Marked text={sentence.es} span={findTranslation(sentence, word.meaning)} className={markClassName} />
        </p>
      )}
    </section>
  );
}

/** El texto con la palabra resaltada; sin tramo, el texto tal cual. */
export function Marked({ text, span, className }: { text: string; span: Span | null; className: string }) {
  if (!span) return <>{text}</>;
  return (
    <>
      {text.slice(0, span.start)}
      <strong className={cn("font-semibold", className)}>{text.slice(span.start, span.end)}</strong>
      {text.slice(span.end)}
    </>
  );
}

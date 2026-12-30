"use client";

import { Volume2 } from "lucide-react";
import type { LessonItem } from "@/lib/lesson-types";
import { findHanzi, findPinyin, findTranslation } from "@/lib/sentence-highlight";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { Marked, pickExample } from "./practice/example-sentence";

// La respuesta corta de «Repasar»: lo justo para comprobar si era eso, sin salir de la palabra.
// La ficha entera (CardBack) queda a un toque.

const KEY = "text-keyword-text";

function Say({ text, label }: { text: string; label: string }) {
  return (
    <button type="button" aria-label={label} onClick={() => speakChinese(text)} className="grid size-12 shrink-0 place-items-center rounded-full border border-border bg-card outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
      <Volume2 className="size-5" aria-hidden />
    </button>
  );
}

export function StudyAnswer({ item, listenWord, listenSentence }: { item: LessonItem; listenWord: string; listenSentence: string }) {
  const { word, senseIndex } = item;
  const sense = word.senses[senseIndex];
  const example = pickExample(sense.sentences);
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p lang="zh-Latn" className="font-display text-[26px] leading-tight text-muted-foreground wrap-anywhere">{sense.pinyin}</p>
          <p lang="es" className={cn("font-display leading-tight font-semibold text-balance", sense.meaning.es.length > 26 ? "text-[21px] lg:text-[27px]" : "text-[26px] lg:text-[34px]")}>{sense.meaning.es}</p>
        </div>
        <Say text={word.hanzi} label={listenWord} />
      </div>
      {example && (
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-2.5">
          <div className="min-w-0 font-display text-[15px] leading-snug text-muted-foreground lg:text-[17px]">
            <p lang="zh-Hans" className="font-hanzi text-[23px] leading-tight text-foreground lg:text-[27px]"><Marked text={example.zh} span={findHanzi(example.zh, word.hanzi)} className={cn(KEY, "font-normal")} /></p>
            {example.pinyin && <p lang="zh-Latn"><Marked text={example.pinyin} span={findPinyin(example.pinyin, sense.pinyin)} className={KEY} /></p>}
            {example.es && <p lang="es"><Marked text={example.es} span={findTranslation(example, sense.meaning.es)} className={KEY} /></p>}
          </div>
          <Say text={example.zh} label={listenSentence} />
        </div>
      )}
    </>
  );
}

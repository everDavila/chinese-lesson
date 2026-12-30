"use client";

import { Volume2 } from "lucide-react";
import type { QuestionResult } from "@/actions/word-question";
import { ReportButton } from "@/components/student/practice/report-button";
import { ToneText } from "@/components/student/tone-text";
import { Button } from "@/components/ui/button";
import { speakChinese } from "@/lib/speech";
import { splitHanzi } from "@/lib/word-question";

// Lo que responde la IA en la ficha: texto, ejemplos con audio, el aviso y la bandera de reportar.
// Lo comparten «Preguntar» y «Explicar».

export type Answer = Extract<QuestionResult, { kind: "answer" }>;

export function Mixed({ text }: { text: string }) {
  return splitHanzi(text).map((p, i) => (p.zh ? <span key={i} lang="zh-Hans" className="font-hanzi">{p.text}</span> : p.text));
}

/** `label`: qué se pidió, para el reporte. */
export function AiAnswer({ order, label, answer, signedIn }: { order: number; label: string; answer: Answer; signedIn: boolean }) {
  return (
    <>
      <p className="leading-relaxed whitespace-pre-line wrap-anywhere"><Mixed text={answer.text} /></p>
      {answer.examples.length > 0 && (
        <ul className="flex flex-col gap-3" aria-label="Ejemplos">
          {answer.examples.map((e) => (
            <li key={e.zh} className="flex items-start gap-2">
              <Button variant="ghost" size="icon-lg" className="size-11 shrink-0 rounded-full" aria-label={`Escuchar ${e.zh}`} onClick={() => speakChinese(e.zh)}>
                <Volume2 aria-hidden className="size-5" />
              </Button>
              <div className="min-w-0">
                <p lang="zh-Hans" className="font-hanzi text-xl">{e.zh}</p>
                {e.pinyin && <ToneText pinyin={e.pinyin} colored className="text-sm" />}
                <p className="text-sm text-muted-foreground">{e.es}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {!answer.sure && <p className="text-sm font-medium">La IA no está segura de esta respuesta. Confírmala con tu profesora o con un nativo.</p>}
      <div className="flex items-center justify-between gap-2 border-t border-border">
        <p className="text-sm text-muted-foreground">Respuesta de IA · puede equivocarse</p>
        <ReportButton
          signedIn={signedIn}
          target={{ exercise: "preguntar", itemId: String(order), question: label, expected: [answer.text, ...answer.examples.map((e) => e.zh)].join(" · "), answer: "", correct: false }}
        />
      </div>
    </>
  );
}

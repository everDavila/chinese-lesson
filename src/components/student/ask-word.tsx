"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { askAboutWord, type QuestionResult } from "@/actions/word-question";
import { ReportButton } from "@/components/student/practice/report-button";
import { ToneText } from "@/components/student/tone-text";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { questionProblem, splitHanzi, suggestionsFor, type QuestionProblem } from "@/lib/word-question";

// «Preguntar» al pie de la ficha de una palabra (BRIEF-PREGUNTAR-IA.md): una duda, una respuesta corta de la IA.
// Sin conversación: «Preguntar otra cosa» empieza de nuevo. Quien lo use pone key={order} para que cada
// palabra arranque limpia.

const PROBLEM: Record<QuestionProblem, string> = {
  empty: "Escribe tu pregunta.",
  long: "Es muy larga. Pregunta una cosa a la vez.",
  personal: "Quita correos, enlaces y teléfonos: la pregunta sale a una IA externa.",
};
const FAILED = "No pude responder ahora. Tu pregunta sigue aquí: intenta de nuevo en un rato.";

type Answer = Extract<QuestionResult, { kind: "answer" }>;

function Mixed({ text }: { text: string }) {
  return splitHanzi(text).map((p, i) => (p.zh ? <span key={i} lang="zh-Hans" className="font-hanzi">{p.text}</span> : p.text));
}

/** `titled`: con su título y su línea. En la ficha real no hace falta: los pone el plegable que lo abre. */
export function AskWord({ order, hanzi, signedIn, titled = true }: { order: number; hanzi: string; signedIn: boolean; titled?: boolean }) {
  const id = useId();
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  // La respuesta reemplaza al formulario: el foco va con ella, también para el lector de pantalla.
  useEffect(() => {
    if (answer) answerRef.current?.focus();
  }, [answer]);

  const ask = async () => {
    if (busy) return;
    const problem = questionProblem(question);
    if (problem) return setWarning(PROBLEM[problem]);
    setBusy(true);
    setWarning("");
    const result = await askAboutWord(order, question).catch((): QuestionResult => ({ kind: "unavailable" }));
    setBusy(false);
    if (result.kind === "answer") return setAnswer(result);
    setWarning(
      result.kind === "off-topic" ? `Aquí solo respondo dudas de chino sobre ${hanzi}.`
      : result.kind === "signin" ? "Tu sesión se cerró. Entra de nuevo para preguntar."
      : result.kind === "invalid" ? "Esa pregunta no se puede enviar. Escríbela de otra forma."
      : FAILED,
    );
  };

  return (
    <section aria-label="Preguntar" data-testid="ask" className={cn("flex flex-col gap-3", titled && "border-t border-border pt-5")}>
      {titled && <h2 className="text-lg font-semibold">Preguntar</h2>}
      {!signedIn ? (
        <div className="flex flex-col items-start gap-3">
          <p>Entra con tu cuenta para preguntar sobre esta palabra.</p>
          <Link href="/login" className={buttonVariants({ size: "lg" })}>Entrar</Link>
        </div>
      ) : answer ? (
        <div ref={answerRef} tabIndex={-1} data-testid="ask-answer" className="flex flex-col gap-4 outline-none">
          <p className="max-w-[85%] self-end rounded-2xl rounded-br-sm border border-input bg-muted px-4 py-2.5 wrap-anywhere"><Mixed text={question} /></p>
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
              target={{ exercise: "preguntar", itemId: String(order), question: `${hanzi} · ${question}`, expected: [answer.text, ...answer.examples.map((e) => e.zh)].join(" · "), answer: "", correct: false }}
            />
          </div>
          <Button
            variant="outline"
            size="lg"
            onClick={() => {
              setAnswer(null);
              setQuestion("");
              requestAnimationFrame(() => fieldRef.current?.focus());
            }}
          >
            Preguntar otra cosa
          </Button>
        </div>
      ) : (
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void ask(); }}>
          <label htmlFor={id} className={cn("text-sm text-muted-foreground", !titled && "sr-only")}>¿Qué duda tienes sobre <span lang="zh-Hans" className="font-hanzi text-base text-foreground">{hanzi}</span>?</label>
          <textarea
            ref={fieldRef}
            id={id}
            rows={3}
            value={question}
            readOnly={busy}
            placeholder="Por ejemplo: ¿puedo decir…?"
            aria-describedby={`${id}-nota`}
            onChange={(e) => { setQuestion(e.target.value); setWarning(""); }}
            className="w-full resize-none rounded-xl border border-input bg-card px-4 py-3 text-base focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          />
          <div className="flex flex-wrap gap-2">
            {suggestionsFor(hanzi).map((s) => (
              <Button key={s} type="button" variant="outline" disabled={busy} className="min-h-11 rounded-full px-4 font-normal" onClick={() => { setQuestion(s); setWarning(""); }}>
                <span><Mixed text={s} /></span>
              </Button>
            ))}
          </div>
          {warning && <p role="alert" className="text-sm text-destructive">{warning}</p>}
          <Button type="submit" size="lg" disabled={busy || !question.trim()}>{busy ? "Pensando la respuesta…" : "Preguntar"}</Button>
          <p id={`${id}-nota`} className="text-xs text-muted-foreground">
            Responde una IA externa (DeepSeek, que procesa los datos en China) y puede equivocarse. Van tu pregunta y esta palabra, sin tu nombre. Renshi guarda la pregunta y la respuesta, sin decir de quién son, para responder a otros que pregunten lo mismo. No escribas datos personales.
          </p>
        </form>
      )}
    </section>
  );
}

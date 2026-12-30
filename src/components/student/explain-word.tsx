"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { explainWord, type QuestionResult } from "@/actions/word-question";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EXPLAIN_LABEL } from "@/lib/word-question";
import { AiAnswer, type Answer } from "./ai-answer";

// «Explicar», bajo las frases de la ficha (idea de Ever, 2026-12-29): cuando los ejemplos no bastan. Si la
// palabra ya tiene su matiz escrito, sale ese, sin IA. Si no, lo escribe la IA la primera vez que alguien lo
// pide y queda guardado para todos. Quien lo use pone key por palabra.
// `sheet`: en la hoja de la ficha es un renglón que se abre, como los demás apartados (D48).
export function ExplainWord({ order, hanzi, written, sheet = false }: { order: number; hanzi: string; written?: React.ReactNode; sheet?: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);

  const toggle = async () => {
    if (busy) return;
    if (open || written || answer) return setOpen(!open);
    setBusy(true);
    setWarning("");
    const result = await explainWord(order).catch((): QuestionResult => ({ kind: "unavailable" }));
    setBusy(false);
    if (result.kind === "answer") {
      setAnswer(result);
      setOpen(true);
    } else setWarning(result.kind === "signin" ? "Tu sesión se cerró. Entra de nuevo para ver la explicación." : "No pude explicarla ahora. Intenta de nuevo en un rato.");
  };

  return (
    <section aria-label={EXPLAIN_LABEL} data-testid="explain" className={cn(!sheet && "flex flex-col items-start gap-3")}>
      {sheet ? (
        <button type="button" className="fic-toggle fic-title" aria-expanded={open} aria-controls={id} aria-disabled={busy} onClick={() => void toggle()}>
          <span>{busy ? "Pensando la explicación…" : <>Explicar <span lang="zh-Hans" className="font-hanzi">{hanzi}</span></>}</span>
          {!busy && <span className="fic-sign" aria-hidden />}
        </button>
      ) : (
        <Button variant="outline" className="min-h-11 px-4" aria-expanded={open} aria-controls={id} aria-disabled={busy} onClick={() => void toggle()}>
          {busy ? "Pensando la explicación…" : open ? "Ocultar explicación" : <span>Explicar <span lang="zh-Hans" className="font-hanzi text-base">{hanzi}</span></span>}
          {!busy && <ChevronDown aria-hidden className={cn("size-4 transition-transform", open && "rotate-180")} />}
        </Button>
      )}
      {/* Siempre montado: el lector de pantalla anuncia lo que llega. */}
      <div id={id} aria-live="polite" className={sheet ? "fic-body" : "w-full"}>
        {busy && <p className="text-sm text-muted-foreground">Puede tardar unos segundos.</p>}
        {warning && <p className="text-sm text-destructive">{warning}</p>}
        {open && (written ? <div className="leading-relaxed">{written}</div> : answer && (
          <div data-testid="explain-answer" className="flex max-w-prose flex-col gap-4">
            <AiAnswer order={order} label={`${hanzi} · ${EXPLAIN_LABEL}`} answer={answer} signedIn />
          </div>
        ))}
      </div>
    </section>
  );
}

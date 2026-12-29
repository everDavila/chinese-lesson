"use client";

import { useRef, useState } from "react";
import { recordSessionTime } from "@/actions/student";
import { noteHomeChange } from "@/lib/home-freshness";
import { Button } from "@/components/ui/button";
import type { ErrorKind } from "@/lib/answer-memory";
import { enqueueAnswer } from "@/lib/outbox";
import type { GrammarAiResult } from "@/actions/grammar-ai";
import { aiVerdictTitle, needsAi } from "@/lib/grammar-ai";
import { checkSentence, type CheckResult } from "@/lib/grammar-check";
import type { GrammarItem } from "@/lib/grammar-practice";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { usePracticeClock } from "./use-practice-clock";
import { ANSWER_TONE } from "./practice/answer-tone";
import { AI_VERDICT_TONE, GrammarAiLoading, GrammarAiSource, GrammarAiSuggested } from "./practice/grammar-ai-feedback";
import { useGrammarAi, type GrammarAiCalls } from "./practice/use-grammar-ai";
import { PracticeFinished } from "./practice/practice-results";
import { stepPosition, type MixedStep, type StepOutcome } from "./practice/mixed-step";
import { PracticeBody, PracticeEmpty, PracticeFrame, PracticeHeader, nextLabel } from "./practice/practice-shell";

// Ejercicio «Gramática»: se lee una consigna en español y se escribe la frase en
// chino con el punto de gramática pedido (teclado pinyin). La revisión es
// mínima: compara con las respuestas modelo y busca las piezas del patrón, así
// que «usa la estructura» no es acierto ni fallo. No toca el repaso de
// palabras; solo suma tiempo a la sesión. Sin cola ni reintentos: avanza en
// línea. La cabecera, el final y los colores vienen de practice/.
// Con sesión, si la frase no coincide con la base ni es un error típico escrito, la revisa la IA
// como en el piloto /lab/gramatica (BRIEF-GRAMATICA-IA.md; practice/use-grammar-ai.ts). Su
// veredicto es la respuesta de esa consigna (10 son 10: nada vuelve a la tanda). Si la IA no
// responde, sigue con el mensaje de siempre. Sin sesión no se llama a la IA, salvo que el banco
// de pruebas pase `ai` con llamadas simuladas.

type Verdict = Exclude<CheckResult["kind"], "empty" | "not-hanzi">;

const PANEL = { match: "right", pattern: "neutral", avoid: "wrong", missing: "wrong", gave: "wrong" } as const;
// Color del campo según el veredicto: igual que el panel (verde, ámbar, rojo).
const FIELD = { match: "right", pattern: "partial", avoid: "wrong", missing: "wrong", gave: "wrong" } as const;
const TITLE = {
  match: "¡Bien!",
  pattern: "Usa la estructura",
  avoid: "Cuidado con esto",
  missing: "Falta una pieza",
  gave: "Esta era una respuesta",
} as const;
// Veredicto de la IA en el panel: «Bien dicho, pero usa 想» y «Casi» van en neutro con el campo
// ámbar, como «Usa la estructura»; «Bien dicho, pero…» cuenta como acierto en el resumen (Ever, 2026-12-27).
const AI_PANEL = { right: "right", pattern: "neutral", meaning: "neutral", wrong: "wrong" } as const;

type AiVerdictResult = Extract<GrammarAiResult, { kind: "verdict" }>;

export function GrammarGame({ items, signedIn = false, ai: aiCalls, step }: { items: GrammarItem[]; signedIn?: boolean; ai?: GrammarAiCalls; step?: MixedStep }) {
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [verdict, setVerdict] = useState<(Verdict | "gave") | null>(null);
  const [detail, setDetail] = useState("");
  const [aiVerdict, setAiVerdict] = useState<AiVerdictResult | null>(null);
  const [aiDown, setAiDown] = useState(false);
  const [warn, setWarn] = useState(false);
  const [tally, setTally] = useState({ good: 0, pattern: 0, wrong: 0 });
  const [finished, setFinished] = useState(false);
  const sessionId = useRef<string | null>(step?.sessionId ?? null);
  // Cómo salió cada consigna, para el final de una práctica mezclada.
  const outcomes = useRef<StepOutcome[]>([]);
  const saves = useRef<Promise<unknown>>(Promise.resolve());
  const { touch, activeMs } = usePracticeClock(() => {});
  const aiOn = signedIn || aiCalls !== undefined;
  const ai = useGrammarAi(aiCalls);

  const item = items[index] as GrammarItem | undefined;
  if (!item) return <PracticeEmpty title="No hay consignas" />;
  const { point, prompt } = item;
  const count = items.length;
  const shown = stepPosition(step, index, count);
  const checked = verdict !== null;
  const reviewing = ai.state?.kind === "loading";

  const saveTime = () => {
    if (!signedIn) return;
    sessionId.current ??= crypto.randomUUID();
    const input = { sessionId: sessionId.current, activeMs: activeMs() };
    saves.current = saves.current.then(() => recordSessionTime(input)).catch(() => false);
      noteHomeChange(saves.current);
  };

  // La memoria guarda la consigna y el tipo de error, nunca la frase. «Usa la estructura» sin veredicto
  // de la IA no se guarda: no se sabe si estaba bien.
  const remember = (v: Verdict | "gave", byAi: AiVerdictResult | null) => {
    if (!signedIn || !prompt.id || (v === "pattern" && !byAi)) return;
    const kind: ErrorKind | null = byAi
      ? byAi.verdict === "meaning" ? "meaning" : byAi.verdict === "wrong" ? "incorrect" : null
      : v === "match" ? null : v === "avoid" ? "typical" : v === "gave" ? "gave_up" : "missing_piece";
    sessionId.current ??= crypto.randomUUID();
    enqueueAnswer({ exercise: "gramatica", sessionId: sessionId.current, item: prompt.id, hit: kind === null, detail: kind ? { kind } : undefined });
  };

  const settle = (v: Verdict | "gave", why = "", byAi: AiVerdictResult | null = null) => {
    setVerdict(v);
    setDetail(why);
    setAiVerdict(byAi);
    const bucket = byAi ? (byAi.verdict === "right" || byAi.verdict === "pattern" ? "good" : "wrong") : v === "match" ? "good" : v === "pattern" ? "pattern" : "wrong";
    setTally((t) => ({ ...t, [bucket]: t[bucket] + 1 }));
    outcomes.current[index] = { id: prompt.id ?? `${point.id}-${index}`, hit: bucket === "good" ? true : bucket === "wrong" ? false : null };
    remember(v, byAi);
    saveTime();
  };

  // La IA decide si es chino correcto y si dice lo pedido; el patrón ya lo decidió checkSentence.
  const review = async (code: "pattern" | "missing", why: string) => {
    const r = await ai.ask(prompt.id ?? "", typed);
    if (!r) return;
    if (r.kind === "verdict") return settle(code, "", r);
    setAiDown(r.kind === "unavailable");
    settle(code, why);
  };

  const check = () => {
    if (checked || reviewing || !typed.trim()) return;
    touch();
    const r = checkSentence(typed, prompt);
    if (r.kind === "empty") return;
    if (r.kind === "not-hanzi") {
      setWarn(true);
      return;
    }
    const why = r.kind === "avoid" ? r.why : r.kind === "missing" ? `Falta «${r.piece}» o está en otro orden.` : "";
    if ((r.kind === "pattern" || r.kind === "missing") && aiOn && prompt.id && needsAi(typed, prompt)) return void review(r.kind, why);
    settle(r.kind, why);
  };

  const give = () => {
    touch();
    settle("gave");
  };

  const next = () => {
    touch();
    if (index === count - 1) {
      saveTime();
      if (step) return step.onFinish(outcomes.current.filter(Boolean));
      setFinished(true);
      return;
    }
    setIndex(index + 1);
    setTyped("");
    setVerdict(null);
    setDetail("");
    setWarn(false);
    setAiVerdict(null);
    setAiDown(false);
    ai.reset();
  };

  if (finished) {
    const summary = `${tally.good} de ${count} bien${tally.pattern > 0 ? `, ${tally.pattern} usan la estructura` : ""}${tally.wrong > 0 ? `, ${tally.wrong} para repasar` : ""}.`;
    return <PracticeFinished summary={summary} primary={{ href: "/estudiante?ejercicio=gramatica&n=10", label: "Otra ronda" }} />;
  }

  return (
    <PracticeFrame>
      <PracticeHeader title={step?.title ?? "Gramática · HSK 1"} index={shown.index} count={shown.count} />
      <PracticeBody prompt="Arma la frase en chino" className="gap-5">
        <div className="rounded-xl border border-border bg-card px-4 py-6">
          <p className="text-sm text-muted-foreground">
            {point.title}
            {point.pattern && <span lang="zh-Hans" className="ml-2 font-hanzi">{point.pattern}</span>}
          </p>
          <p className="mt-2 text-2xl font-medium">{prompt.es}</p>
          <p className="mt-1 text-sm text-muted-foreground">{prompt.hint}</p>
        </div>
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            check();
          }}
        >
          <label htmlFor="grammar-answer" className="sr-only">Tu frase en chino</label>
          <input
            id="grammar-answer"
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              setWarn(false);
            }}
            readOnly={checked || reviewing}
            lang="zh-Hans"
            autoFocus
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            placeholder="我…"
            className={cn(
              "min-h-14 w-full rounded-xl border-2 bg-card px-4 text-center font-hanzi text-2xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              !checked && "border-input",
              checked && ANSWER_TONE[aiVerdict ? AI_VERDICT_TONE[aiVerdict.verdict] : FIELD[verdict]].surface,
            )}
          />
          {warn && <p role="alert" className="text-center text-sm text-destructive">Escríbela en caracteres: en el celular, con el teclado de chino pinyin.</p>}
          {reviewing && (
            <div aria-live="polite">
              <GrammarAiLoading className="flex items-center justify-center gap-2 text-sm text-muted-foreground" />
            </div>
          )}
          {!checked && (
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="lg" onClick={give} disabled={reviewing}>No sé</Button>
              <Button type="submit" size="lg" className="flex-1" disabled={!typed.trim() || reviewing}>Comprobar</Button>
            </div>
          )}
          {aiOn && !checked && (
            <p className="text-center text-xs text-muted-foreground">
              Si tu frase no está entre las respuestas modelo, la revisa una IA externa (DeepSeek, que la procesa en China) sin tu nombre. No escribas datos personales.
            </p>
          )}
        </form>
      </PracticeBody>
      {checked && (
        <FeedbackPanel
          result={aiVerdict ? AI_PANEL[aiVerdict.verdict] : PANEL[verdict]}
          title={aiVerdict ? aiVerdictTitle(aiVerdict.verdict, prompt.hint) : TITLE[verdict]}
          actionLabel={nextLabel(shown.isLast)}
          onAction={next}
          report={{
            signedIn,
            target: {
              exercise: "gramatica",
              itemId: prompt.id ?? point.id,
              question: `${prompt.es} (${prompt.hint})`,
              expected: prompt.answers.join(" / "),
              answer: verdict === "gave" ? "" : typed,
              correct: aiVerdict ? aiVerdict.verdict === "right" || aiVerdict.verdict === "pattern" : verdict === "match",
            },
          }}
        >
          {aiVerdict ? (
            <div className="flex flex-col gap-1 text-sm">
              <p>{aiVerdict.explanation}</p>
              <GrammarAiSuggested verdict={aiVerdict.verdict} suggested={aiVerdict.suggested} />
              <GrammarAiSource reviewed={aiVerdict.reviewed} disputed={ai.disputed} onDispute={() => ai.dispute(prompt.id ?? "", typed)} />
            </div>
          ) : (
            <>
              {detail && <p className="text-sm">{detail}</p>}
              {verdict === "pattern" && <p className="text-sm">No coincide con las respuestas que tengo, pero puede estar bien. Compárala con el modelo.</p>}
              {aiDown && <p className="text-sm text-muted-foreground">No pude revisarla con IA ahora.</p>}
            </>
          )}
          <p className="mt-1 text-sm text-muted-foreground">
            {aiVerdict && aiVerdict.verdict !== "wrong" ? "Otras formas" : prompt.answers.length > 1 ? "Respuestas modelo" : "Respuesta modelo"}
          </p>
          <ul lang="zh-Hans" className="font-hanzi text-2xl">
            {prompt.answers.map((a) => <li key={a}>{a}</li>)}
          </ul>
          <p className="mt-2 text-sm">{point.explanation}</p>
          <p className="mt-1 text-sm">
            <span lang="zh-Hans" className="font-hanzi text-base">{point.example.zh}</span>{" "}
            <span className="text-muted-foreground">{point.example.es}</span>
          </p>
        </FeedbackPanel>
      )}
    </PracticeFrame>
  );
}

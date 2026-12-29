"use client";

import { useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { correctSentence, type CorrectionResult } from "@/actions/free-correction";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { bare, cleanIntent, diffSentences, hideAnswer, INTENT_MAX, SENTENCE_MAX, sentenceProblem, type DiffPart, type Task } from "@/lib/free-correction";
import { enqueueAnswer } from "@/lib/outbox";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { ANSWER_TONE } from "./practice/answer-tone";
import { useClassFlow } from "./practice/class-flow";
import { ResultsLayout } from "./practice/practice-results";
import { PracticeBody, PracticeEmpty, PracticeFrame, PracticeHeader, nextLabel } from "./practice/practice-shell";
import { ToneText } from "./tone-text";

// «Corregir mi chino» (BRIEF-CORREGIR-MI-CHINO.md): el alumno escribe su propia frase con dos palabras, la IA
// dice qué falló y por qué, y él la escribe de nuevo con la corrección tapada. Reescribir se comprueba aquí,
// sin otra llamada. En la memoria quedan las palabras, el punto de gramática y el tipo de error; la frase no.

type Verdict = Extract<CorrectionResult, { kind: "verdict" }>;
/** write: escribe · checking: espera a la IA · verdict: lee la corrección · rewrite: la repite tapada · fixed: la repitió bien. */
type Phase = "write" | "checking" | "verdict" | "rewrite" | "fixed";

const FIELD = "min-h-14 w-full rounded-xl border-2 border-input bg-card px-4 text-center font-hanzi text-2xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

function HanziInput({ id, label, ...props }: { id: string; label: string } & React.ComponentProps<"input">) {
  return (
    <>
      <label htmlFor={id} className="sr-only">{label}</label>
      <input id={id} lang="zh-Hans" autoFocus autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} className={FIELD} {...props} />
    </>
  );
}

/** La frase con lo que cambia marcado: tachado en la suya, subrayado en la corregida. No depende solo del color. */
export function Marked({ parts, as, className }: { parts: DiffPart[]; as: "del" | "ins"; className?: string }) {
  const Tag = as;
  return (
    <p lang="zh-Hans" className={cn("font-hanzi text-2xl wrap-break-word", className)}>
      {parts.map((p, i) => (p.changed ? <Tag key={i} className={cn("decoration-2 underline-offset-4", as === "del" ? "text-rating-1 line-through" : "font-semibold text-rating-3 underline")}>{p.text}</Tag> : <span key={i}>{p.text}</span>))}
    </p>
  );
}

function Reasons({ verdict, hidden = false }: { verdict: Verdict; /** Al reescribir: sin la frase corregida. */ hidden?: boolean }) {
  const { reasons, corrected } = verdict.correction;
  return <ul className="flex flex-col gap-2">{reasons.map((r) => <li key={r.text}>{hidden ? hideAnswer(r.text, corrected) : r.text}</li>)}</ul>;
}

export function FreeCorrectionGame({ tasks, signedIn, more }: { tasks: Task[]; signedIn: boolean; more?: React.ReactNode }) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("write");
  const [typed, setTyped] = useState("");
  const [intent, setIntent] = useState("");
  const [again, setAgain] = useState("");
  const [warning, setWarning] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [tally, setTally] = useState({ right: 0, corrected: 0 });
  const [finished, setFinished] = useState(false);
  const sessionId = useRef<string | null>(null);
  const flow = useClassFlow();
  const classId = flow?.classId;
  // La IA no respondió: en la clase, «Saltar» deja el bloque entero y no frase por frase.
  const [down, setDown] = useState(false);

  const task = tasks[index] as Task | undefined;
  if (!task) return <PracticeEmpty />;
  const last = index === tasks.length - 1;

  const next = () => {
    if (last) return setFinished(true);
    setIndex(index + 1);
    setPhase("write");
    setTyped("");
    setIntent("");
    setAgain("");
    setWarning("");
    setVerdict(null);
  };

  const remember = ({ correction }: Verdict) => {
    const [a, b] = task;
    const kind = correction.reasons[0]?.kind;
    if (!a.senseId && !correction.point) return;
    sessionId.current ??= crypto.randomUUID();
    enqueueAnswer({
      exercise: "corregir",
      sessionId: sessionId.current,
      senseId: a.senseId,
      item: correction.point ?? undefined,
      hit: correction.correct,
      classId,
      detail: kind && { kind, expected: `${a.hanzi} + ${b.hanzi}` },
    });
  };

  const review = async () => {
    if (phase !== "write") return;
    const problem = sentenceProblem(typed, task);
    if (problem) {
      if (problem.kind === "not-hanzi") setWarning("Escríbela solo en caracteres chinos, sin letras ni números.");
      if (problem.kind === "long") setWarning(`Que no pase de ${SENTENCE_MAX} caracteres: mejor una idea por frase.`);
      if (problem.kind === "missing") setWarning(`Falta usar ${problem.word}.`);
      return;
    }
    if (cleanIntent(intent) === null) return setWarning("En «¿Qué quisiste decir?» no pongas correos, enlaces ni teléfonos.");
    setWarning("");
    setPhase("checking");
    const r = await correctSentence(typed, task.map((w) => w.hanzi), intent).catch((): CorrectionResult => ({ kind: "unavailable" }));
    if (r.kind !== "verdict") {
      setPhase("write");
      setDown(r.kind === "unavailable");
      setWarning(r.kind === "signin" ? "Tu sesión se cerró. Entra de nuevo para que la revise." : r.kind === "invalid" ? "No puedo revisar esa frase. Prueba con otra." : "No pude revisarla ahora. Tu frase sigue aquí: prueba de nuevo o salta a la siguiente.");
      return;
    }
    setVerdict(r);
    setPhase("verdict");
    setTally((t) => (r.correction.correct ? { ...t, right: t.right + 1 } : { ...t, corrected: t.corrected + 1 }));
    remember(r);
  };

  const compare = () => {
    if (!verdict || !again.trim()) return;
    if (bare(again) === bare(verdict.correction.corrected)) {
      setWarning("");
      setPhase("fixed");
    } else setWarning("Todavía no es igual a la corregida. Inténtalo otra vez o vuelve a verla.");
  };

  if (finished) {
    const done = tally.right + tally.corrected;
    const summary = done === 0 ? "Esta vez no revisamos ninguna frase." : `${done} ${done === 1 ? "frase tuya" : "frases tuyas"}: ${[tally.right && `${tally.right} bien a la primera`, tally.corrected && `${tally.corrected} con corrección`].filter(Boolean).join(" y ")}.`;
    return <ResultsLayout summary={summary} bar={<>{more}<Link href="/estudiante" className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>Ir a Practicar</Link></>} />;
  }

  const corrected = verdict?.correction.corrected ?? "";
  const diff = verdict && !verdict.correction.correct ? diffSentences(typed.trim(), corrected) : null;
  const reading = verdict && (
    <div className="flex items-center gap-2">
      <Button type="button" variant="outline" size="icon-lg" aria-label="Escuchar la frase" onClick={() => speakChinese(corrected)}><Volume2 /></Button>
      <p className="min-w-0"><ToneText pinyin={verdict.pinyin} colored /></p>
    </div>
  );
  const report = verdict && {
    signedIn,
    target: {
      exercise: "corregir" as const,
      itemId: verdict.correction.point ?? task.map((w) => w.hanzi).join("+"),
      question: `Una frase con ${task.map((w) => w.hanzi).join(" y ")}${intent.trim() ? `. Quiso decir: ${intent.trim()}` : ""}`,
      expected: [corrected, ...verdict.correction.reasons.map((r) => r.text)].join(" · "),
      answer: typed,
      correct: verdict.correction.correct,
    },
  };

  return (
    <PracticeFrame>
      <PracticeHeader title="Corregir mi chino" index={index} count={tasks.length} />
      <PracticeBody prompt={phase === "rewrite" || phase === "fixed" ? "Escríbela de nuevo, sin mirar" : phase === "verdict" ? `Tu frase con ${task[0].hanzi} y ${task[1].hanzi}` : "Escribe una frase tuya con estas dos palabras"} className="gap-5">
        {(phase === "write" || phase === "checking") && (
          <ul className="grid grid-cols-2 gap-3">
            {task.map((w) => (
              <li key={w.hanzi} className="flex flex-col items-center gap-1 rounded-xl border border-border bg-card px-3 py-4 text-center">
                <span lang="zh-Hans" className="font-hanzi text-4xl">{w.hanzi}</span>
                <ToneText pinyin={w.pinyin} colored />
                <span className="line-clamp-2 text-sm text-muted-foreground">{w.meaning}</span>
              </li>
            ))}
          </ul>
        )}

        {!signedIn && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card p-4 text-center">
            <p>Entra con tu cuenta para que revise tus frases.</p>
            <Link href="/login" className={buttonVariants({ size: "lg" })}>Entrar</Link>
          </div>
        )}

        {signedIn && (phase === "write" || phase === "checking") && (
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void review(); }}>
            <HanziInput key={index} id="own-sentence" label="Tu frase en chino" placeholder="我…" value={typed} readOnly={phase === "checking"} onChange={(e) => { setTyped(e.target.value); setWarning(""); }} />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="own-intent" className="text-sm">¿Qué quisiste decir? <span className="text-muted-foreground">En español, si quieres.</span></label>
              <input id="own-intent" lang="es" autoComplete="off" maxLength={INTENT_MAX} value={intent} readOnly={phase === "checking"} onChange={(e) => { setIntent(e.target.value); setWarning(""); }} className="min-h-11 w-full rounded-xl border border-input bg-card px-4 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50" />
            </div>
            {warning && <p role="alert" className="text-sm text-destructive">{warning}</p>}
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="lg" onClick={flow && down ? flow.finish : next} disabled={phase === "checking"}>{flow && down ? "Seguir con la clase" : "Saltar"}</Button>
              <Button type="submit" size="lg" className="flex-1" disabled={!typed.trim() || phase === "checking"}>{phase === "checking" ? "Leyendo tu frase…" : "Revisar"}</Button>
            </div>
            <p className="text-xs text-muted-foreground">
              La revisa una IA externa (DeepSeek, que la procesa en China) sin tu nombre. No escribas datos personales. Renshi no guarda tu frase.
            </p>
          </form>
        )}

        {phase === "verdict" && verdict && (
          <div className="flex flex-col gap-4">
            {diff ? (
              <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
                <div><p className="text-sm text-muted-foreground">Tú escribiste</p><Marked parts={diff.from} as="del" /></div>
                <div><p className="text-sm text-muted-foreground">Corregida</p><Marked parts={diff.to} as="ins" /></div>
                {reading}
              </div>
            ) : (
              <div className={cn("flex flex-col gap-3 rounded-xl border-2 p-4", ANSWER_TONE.right.surface)}>
                <p lang="zh-Hans" className="font-hanzi text-2xl wrap-break-word">{corrected}</p>
                {reading}
              </div>
            )}
            {diff && <Reasons verdict={verdict} />}
            <p className="text-xs text-muted-foreground">Revisada con IA: puede equivocarse. Si algo no cuadra, repórtalo con la bandera y le llega tu frase al equipo.</p>
          </div>
        )}

        {phase === "rewrite" && verdict && (
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); compare(); }}>
            <div className="rounded-xl border border-border bg-card p-4"><Reasons verdict={verdict} hidden /></div>
            <HanziInput key="again" id="own-again" label="Tu frase corregida" placeholder="…" value={again} onChange={(e) => { setAgain(e.target.value); setWarning(""); }} />
            {warning && <p role="alert" className="text-sm text-destructive">{warning}</p>}
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="lg" onClick={() => { setWarning(""); setPhase("verdict"); }}>Ver la corrección</Button>
              <Button type="submit" size="lg" className="flex-1" disabled={!again.trim()}>Comprobar</Button>
            </div>
            <Button type="button" variant="ghost" size="lg" onClick={next}>Seguir sin reescribirla</Button>
          </form>
        )}

        {phase === "fixed" && (
          <div className={cn("flex flex-col gap-3 rounded-xl border-2 p-4", ANSWER_TONE.right.surface)}>
            <p lang="zh-Hans" className="font-hanzi text-2xl wrap-break-word">{corrected}</p>
            {reading}
          </div>
        )}
      </PracticeBody>
      {phase === "verdict" && verdict && report && (
        <FeedbackPanel
          result={verdict.correction.correct ? "right" : "wrong"}
          title={verdict.correction.correct ? "¡Bien!" : "Hay algo que corregir"}
          actionLabel={verdict.correction.correct ? nextLabel(last) : "Escríbela de nuevo"}
          onAction={verdict.correction.correct ? next : () => { setAgain(""); setPhase("rewrite"); }}
          report={report}
        />
      )}
      {phase === "fixed" && <FeedbackPanel result="right" title="¡Ahora sí!" actionLabel={nextLabel(last)} onAction={next} />}
    </PracticeFrame>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { addLookup, countRight, helpSummary, unbreakable, wordAt, type LookedUp, type Reading, type ReadingLine } from "@/lib/reading";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { AnswerMark, AnswerNote, AnswerOption, answerState } from "./practice/answer-option";
import { ANSWER_TONE } from "./practice/answer-tone";
import { ResultsLayout } from "./practice/practice-results";
import { nextLabel, PracticeActionBar, PracticeBody, PracticeFrame, PracticeHeader } from "./practice/practice-shell";
import { ToneText } from "./tone-text";

// «Lee un texto corto» (BRIEF-LEE-TEXTOS.md): primero el texto solo, sin pinyin ni traducción; luego las preguntas,
// con el texto a la vista. Tocar una palabra da su pinyin y lo que significa ahí, y cuenta como ayuda. Al corregir
// se resalta la línea donde estaba la respuesta, y al terminar se abre todo.

const HANZI = /(\p{Script=Han}+)/u;
/** Español con hanzi dentro, cada parte en su letra. */
function Mixed({ text }: { text: string }) {
  return text.split(HANZI).map((part, i) => (i % 2 ? <span key={i} lang="zh-Hans" className="font-hanzi text-[1.1em]">{part}</span> : part));
}

/** La palabra tocada: línea del texto y posición en ella. */
type Spot = { line: number; piece: number };

export function ReadingGame({ text, next }: { text: Reading; next?: { href: string; label: string } }) {
  // 0 es leer; de 1 en adelante, las preguntas.
  const [step, setStep] = useState(0);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [looked, setLooked] = useState<readonly LookedUp[]>([]);
  const [translated, setTranslated] = useState<ReadonlySet<number>>(new Set());
  const [answers, setAnswers] = useState<readonly number[]>([]);
  const frame = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const prompt = useRef<HTMLHeadingElement>(null);

  const count = text.questions.length;
  const current = step - 1;
  const question = text.questions[current];
  const checked = answers.length > current && step > 0;
  const word = spot && wordAt(text.lines[spot.line], spot.piece);

  // Al corregir, la línea de la respuesta entra en el recuadro del texto (solo se mueve el recuadro, no la página).
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const mark = checked ? el.querySelector<HTMLElement>("[data-answer]") : null;
    el.scrollTo({ top: mark ? mark.offsetTop - 12 : 0 });
  }, [checked, step]);
  // El botón pulsado desaparece al cambiar de paso: el foco va a la pregunta. La página baja hasta el ejercicio para
  // que en el celular quepan juntos el texto, la pregunta y sus opciones.
  useEffect(() => {
    if (step === 0) return;
    frame.current?.scrollIntoView({ block: "start" });
    prompt.current?.focus({ preventScroll: true });
  }, [step]);

  const touch = (line: number, piece: number) => {
    const w = wordAt(text.lines[line], piece);
    if (!w) return;
    setSpot({ line, piece });
    setLooked(addLookup(looked, w));
  };
  const go = (to: number) => {
    setStep(to);
    setSpot(null);
  };
  const restart = () => {
    setLooked([]);
    setTranslated(new Set());
    setAnswers([]);
    go(0);
    window.scrollTo({ top: 0 });
  };

  if (step > count) return <ReadingResults text={text} answers={answers} looked={looked} translated={translated.size} next={next} onRestart={restart} />;

  const marked = checked ? question.lines : [];
  const lines = text.lines.map((l, i) => <Line key={i} line={l} small={step > 0} marked={marked.includes(i + 1)} selected={spot?.line === i ? spot.piece : null} onTouch={(piece) => touch(i, piece)} />);
  const hint = (
    <div role="status" className={cn("flex items-center justify-center text-center text-sm", step > 0 ? "min-h-11" : "min-h-14")}>
      {word ? (
        <p>
          <span lang="zh-Hans" className="font-hanzi text-xl">{word.zh}</span> <ToneText pinyin={word.pinyin} colored className="text-base font-medium" /> <span className="text-muted-foreground">·</span> <Mixed text={word.gloss} />
        </p>
      ) : (
        <p className="text-muted-foreground">¿No sabes una palabra? Tócala.</p>
      )}
    </div>
  );
  const header = <PracticeHeader title={`HSK ${text.level} · ${step === 0 ? "Lectura" : "Preguntas"}`} index={step} count={count + 1} />;

  if (step === 0) {
    return (
      <PracticeFrame>
        {header}
        <PracticeBody prompt="Lee el texto" className="gap-4">
          <article className="flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-5 sm:px-6">
            <h2 lang="zh-Hans" className="font-hanzi text-xl font-semibold">{text.title}</h2>
            {lines}
          </article>
        </PracticeBody>
        <PracticeActionBar className="flex-col items-stretch gap-1">
          {hint}
          <Button size="lg" onClick={() => go(1)}>Ir a las preguntas</Button>
        </PracticeActionBar>
      </PracticeFrame>
    );
  }

  const chosen = answers[current];
  const right = chosen === question.answer;
  const inChinese = !!question.questionEs;
  const inSpanish = inChinese && (checked || translated.has(current));
  return (
    <div ref={frame} className="flex min-h-0 flex-1 flex-col">
      {header}
      <PracticeBody prompt="Responde según el texto" promptHidden className="gap-3">
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {/* Con desplazamiento propio: el texto y la pregunta se ven a la vez en el celular. */}
          <div ref={box} role="region" aria-label="Texto" tabIndex={0} className="relative flex max-h-[30svh] flex-col gap-1 overflow-y-auto px-4 py-3 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset sm:px-6">
            {lines}
          </div>
          <div className="border-t border-border px-4">{hint}</div>
        </div>
        <div>
          <h2 ref={prompt} tabIndex={-1} lang={inChinese ? "zh-Hans" : undefined} className={cn("outline-none", inChinese ? "font-hanzi text-xl" : "text-lg font-medium")}>{question.question}</h2>
          {inSpanish ? (
            <p className="text-sm text-muted-foreground">{question.questionEs}</p>
          ) : (
            inChinese && <Button variant="ghost" className="-ml-3" onClick={() => setTranslated(new Set([...translated, current]))}>Traducir la pregunta</Button>
          )}
        </div>
        <ul className="flex flex-col gap-2">
          {question.options.map((o, i) => {
            const state = answerState({ checked, isAnswer: i === question.answer, chosen: chosen === i });
            return (
              <li key={o}>
                <AnswerOption state={state} pressed={chosen === i} onClick={() => !checked && setAnswers([...answers, i])} className="min-h-12 px-9 py-1.5 text-center">
                  <span lang={inChinese ? "zh-Hans" : undefined} className={cn(inChinese && "font-hanzi text-lg")}>{o}</span>
                  {inSpanish && <AnswerNote>{question.optionsEs?.[i]}</AnswerNote>}
                  <AnswerMark state={state} />
                </AnswerOption>
              </li>
            );
          })}
        </ul>
      </PracticeBody>
      {checked && (
        <FeedbackPanel result={right ? "right" : "wrong"} title={right ? "¡Bien!" : "No era esa"} actionLabel={nextLabel(step === count)} onAction={() => go(step + 1)}>
          {/* El panel tapa las opciones: al fallar, la respuesta va también aquí. */}
          {!right && <p className="mb-1 font-medium">Era: <Mixed text={question.options[question.answer]} />{question.optionsEs && ` · ${question.optionsEs[question.answer]}`}</p>}
          <p className="text-[15px]"><Mixed text={question.why} /></p>
        </FeedbackPanel>
      )}
    </div>
  );
}

/** Una oración: cada palabra se toca; los signos, no. Con la respuesta dentro, va resaltada. */
function Line({ line, small, marked, selected, onTouch }: { line: ReadingLine; small: boolean; marked: boolean; selected: number | null; onTouch: (piece: number) => void }) {
  return (
    <p lang="zh-Hans" data-answer={marked || undefined} className={cn("font-hanzi leading-relaxed text-hanzi-ink", small ? "text-xl" : "text-2xl", marked && "-mx-2 rounded-lg bg-primary/10 px-2 ring-1 ring-primary/40")}>
      {marked && <span lang="es" className="sr-only">(Aquí está la respuesta) </span>}
      {unbreakable(line).map((group) => (
        <span key={group[0]} className="inline-block whitespace-nowrap">
          {group.map((i) =>
            line.glosses[i] ? (
              <button
                key={i}
                type="button"
                aria-pressed={selected === i}
                onClick={() => onTouch(i)}
                className={cn("cursor-pointer rounded-sm py-0.5 transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none", selected === i ? "bg-primary/20" : "hover:bg-muted")}
              >
                {line.pieces[i]}
              </button>
            ) : (
              <span key={i} data-sign>{line.pieces[i]}</span>
            ),
          )}
        </span>
      ))}
    </p>
  );
}

function ReadingResults({ text, answers, looked, translated, next, onRestart }: { text: Reading; answers: readonly number[]; looked: readonly LookedUp[]; translated: number; next?: { href: string; label: string }; onRestart: () => void }) {
  const right = countRight(text.questions, answers);
  return (
    <ResultsLayout
      title="¡Texto terminado!"
      summary={`${right} de ${text.questions.length} preguntas bien`}
      detail={helpSummary(looked.length, translated)}
      bar={
        <>
          {next && <Link href={next.href} className={cn(buttonVariants({ size: "lg" }))}>{next.label}</Link>}
          <Button size="lg" variant={next ? "outline" : "default"} onClick={onRestart}>Leerlo otra vez</Button>
        </>
      }
    >
      <section className="flex flex-col">
        <h2 className="border-b border-border pb-2 font-medium">Preguntas</h2>
        <ul>
          {text.questions.map((q, i) => {
            const ok = answers[i] === q.answer;
            const Icon = ok ? Check : X;
            return (
              <li key={q.question} className="flex items-start gap-3 border-b border-border py-3">
                <Icon className={cn("mt-0.5 size-5 shrink-0", ANSWER_TONE[ok ? "right" : "wrong"].text)} aria-hidden />
                <div className="min-w-0">
                  <span className="sr-only">{ok ? "Bien: " : "Fallada: "}</span>
                  <p><Mixed text={q.question} /></p>
                  <p className="text-sm text-muted-foreground"><Mixed text={q.options[q.answer]} />{q.optionsEs && ` · ${q.optionsEs[q.answer]}`}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      {looked.length > 0 && (
        <section className="flex flex-col">
          <h2 className="border-b border-border pb-2 font-medium">Palabras que miraste · {looked.length}</h2>
          <ul className="md:grid md:grid-cols-2 md:gap-x-10">
            {looked.map((w) => (
              <li key={w.zh} className="flex items-center gap-3 border-b border-border py-2">
                <span lang="zh-Hans" className="shrink-0 font-hanzi text-2xl whitespace-nowrap">{w.zh}</span>
                <span className="flex min-w-0 flex-col text-sm">
                  <ToneText pinyin={w.pinyin} colored className="font-medium" />
                  <span><Mixed text={w.gloss} /></span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="flex flex-col gap-4">
        <h2 className="border-b border-border pb-2 font-medium">El texto completo</h2>
        <h3><span lang="zh-Hans" className="font-hanzi text-xl font-semibold">{text.title}</span> <span className="text-muted-foreground">{text.titleEs}</span></h3>
        {text.lines.map((l, i) => (
          <div key={i}>
            <p lang="zh-Hans" className="font-hanzi text-xl leading-relaxed text-hanzi-ink">{l.pieces.join("")}</p>
            <p lang="zh-Latn" className="text-sm text-muted-foreground">{l.pinyin.filter(Boolean).join(" ")}</p>
            <p className="text-sm">{l.es}</p>
          </div>
        ))}
        {text.status === "draft" && <p className="text-xs text-muted-foreground">Borrador: falta que lo revise una persona que sepa bien chino.</p>}
      </section>
    </ResultsLayout>
  );
}

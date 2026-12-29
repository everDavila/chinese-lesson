"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { GrammarItem } from "@/lib/grammar-practice";
import type { Lesson, LessonItem } from "@/lib/lesson-types";
import { rivalQuestion, type MistakeCard, type MistakeStep } from "@/lib/mistakes-practice";
import { seededRng } from "@/lib/pairing";
import { toneItem, type ToneTwins } from "@/lib/tone-quiz";
import { cn } from "@/lib/utils";
import { ChooseGame } from "./choose-game";
import { GrammarGame } from "./grammar-game";
import { ListeningGame } from "./listening-game";
import { ToneText } from "./tone-text";
import { TonePractice } from "./tone-practice";
import type { StepOutcome } from "./practice/mixed-step";
import { ANSWER_TONE } from "./practice/answer-tone";
import { ResultsLayout } from "./practice/practice-results";
import { PracticeEmpty } from "./practice/practice-shell";

// «Mis errores»: una sola tanda con preguntas de varios ejercicios (src/lib/mistakes-practice.ts).
// Las preguntas seguidas de un mismo ejercicio forman un tramo; cada tramo es el ejercicio de siempre
// con `step` (practice/mixed-step.ts), que avisa al terminar y este monta el siguiente. Todas las
// respuestas van a la memoria con la misma sesión, así que acertar aquí también saca de «te cuesta».

type Question =
  | { kind: "choose" | "listen"; step: MistakeStep; q: { card: MistakeCard; options: MistakeCard[] } }
  | { kind: "tones"; step: MistakeStep; item: LessonItem }
  | { kind: "grammar"; step: MistakeStep; item: GrammarItem };

const TITLE = "Mis errores";

export function MistakesPractice({ lesson, steps, grammar, twins, seed, round }: {
  lesson: Lesson;
  steps: MistakeStep[];
  grammar: Record<number, GrammarItem>;
  /** Las palabras con que se confunde cada una si se cambia el tono (Tonos). */
  twins?: ToneTwins;
  seed: number;
  /** Para que «Otra ronda» sea otra URL y el servidor arme la tanda de nuevo. */
  round: number;
}) {
  const questions = useMemo<Question[]>(() => {
    const rng = seededRng(seed);
    const items = new Map(lesson.items.flatMap((it) => (it.senseId ? [[it.senseId, it] as const] : [])));
    const cardOf = (it: LessonItem): MistakeCard => {
      const sense = it.word.senses[it.senseIndex];
      return { id: it.senseId ?? "", hanzi: it.word.hanzi, pinyin: sense?.pinyin ?? "", meaning: sense?.meaning.es ?? "" };
    };
    const pool = lesson.items.map(cardOf).filter((c) => c.meaning && c.pinyin);
    return steps.flatMap((step, i): Question[] => {
      if (step.kind === "grammar") return grammar[i] ? [{ kind: "grammar", step, item: grammar[i] }] : [];
      const it = items.get(step.senseId);
      if (!it) return [];
      if (step.kind === "tones") {
        const sense = it.word.senses[it.senseIndex];
        return sense && toneItem({ id: step.senseId, hanzi: it.word.hanzi, meaning: sense.meaning.es, pinyin: sense.pinyin }) ? [{ kind: "tones", step, item: it }] : [];
      }
      const rival = step.rival ? items.get(step.rival) : undefined;
      const q = rivalQuestion(cardOf(it), rival && cardOf(rival), pool, step.kind === "listen", rng);
      return q ? [{ kind: step.kind, step, q }] : [];
    });
  }, [lesson, steps, grammar, seed]);

  // Los tramos: preguntas seguidas del mismo ejercicio.
  const segments = useMemo(() => {
    const out: { kind: Question["kind"]; from: number; list: Question[] }[] = [];
    questions.forEach((q, i) => {
      const last = out[out.length - 1];
      if (last && last.kind === q.kind) last.list.push(q);
      else out.push({ kind: q.kind, from: i, list: [q] });
    });
    // Lo que recibe cada ejercicio, armado una vez. Elegir alterna: el hanzi y se elige el significado, o al revés.
    return out.map((seg) => ({
      ...seg,
      grammar: seg.list.flatMap((q) => (q.kind === "grammar" ? [q.item] : [])),
      tones: seg.list.flatMap((q) => (q.kind === "tones" ? [q.item] : [])),
      listen: seg.list.flatMap((q) => (q.kind === "listen" ? [q.q] : [])),
      choose: seg.list.flatMap((q, i) => (q.kind === "choose" ? [{ ...q.q, direction: (seg.from + i) % 2 === 0 ? ("hanzi-meaning" as const) : ("meaning-hanzi" as const) }] : [])),
    }));
  }, [questions]);

  const [sessionId] = useState(() => crypto.randomUUID());
  const [current, setCurrent] = useState(0);
  const [outcomes, setOutcomes] = useState<StepOutcome[]>([]);
  const done = current >= segments.length;

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [current]);

  if (!questions.length) return <PracticeEmpty xiaomo title="No hay errores para practicar" reason="Lo que fallaste ya no está en el catálogo. Practica otra cosa y vuelve." />;
  if (done) return <MistakesResults questions={questions} outcomes={outcomes} round={round} />;

  const seg = segments[current];
  const step = {
    offset: seg.from,
    total: questions.length,
    title: TITLE,
    sessionId,
    onFinish: (o: StepOutcome[]) => {
      setOutcomes((prev) => [...prev, ...o]);
      setCurrent((c) => c + 1);
    },
  };
  const titled = { ...lesson, title: TITLE };
  if (seg.kind === "grammar") return <GrammarGame key={current} items={seg.grammar} signedIn step={step} />;
  if (seg.kind === "tones") return <TonePractice key={current} lesson={{ ...titled, items: seg.tones }} twins={twins} signedIn step={step} />;
  if (seg.kind === "listen") return <ListeningGame key={current} lesson={titled} questions={seg.listen} signedIn step={step} />;
  return <ChooseGame key={current} lesson={titled} questions={seg.choose} signedIn step={step} />;
}

const KIND_NAME = { choose: "Elegir", listen: "Escuchar", tones: "Tonos", grammar: "Gramática" } as const;

function MistakesResults({ questions, outcomes, round }: { questions: Question[]; outcomes: StepOutcome[]; round: number }) {
  const right = outcomes.filter((o) => o.hit === true).length;
  return (
    <ResultsLayout
      summary={`${right} de ${questions.length} bien a la primera.`}
      detail="Lo que aciertes tres veces seguidas sale de «Lo que te cuesta»."
      bar={
        <>
          <Link href={`/estudiante?repaso=errores&ronda=${round + 1}`} className={cn(buttonVariants({ size: "lg" }))}>Otra ronda</Link>
          <Link href="/estudiante" className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>Elegir otra práctica</Link>
        </>
      }
    >
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {questions.map((q, i) => {
          const hit = outcomes[i]?.hit;
          return (
            <li key={i} className="flex items-center gap-3 px-4 py-3">
              <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", hit === true ? ANSWER_TONE.right.solid : hit === false ? ANSWER_TONE.wrong.solid : "bg-muted text-muted-foreground")}>
                {hit === true ? <Check className="size-4" aria-label="Bien" /> : hit === false ? <X className="size-4" aria-label="Mal" /> : <span aria-label="Sin juzgar">·</span>}
              </span>
              <div className="min-w-0 flex-1">{rowText(q)}</div>
              <span className="text-sm text-muted-foreground">{KIND_NAME[q.kind]}</span>
            </li>
          );
        })}
      </ul>
    </ResultsLayout>
  );
}

function rowText(q: Question) {
  if (q.kind === "grammar") return <span>{q.item.point.title}</span>;
  const word = q.kind === "tones" ? { hanzi: q.item.word.hanzi, pinyin: q.item.word.senses[q.item.senseIndex]?.pinyin ?? "" } : q.q.card;
  const rival = q.kind !== "tones" && q.step.kind !== "grammar" && q.step.kind !== "tones" && q.step.rival ? q.q.options.find((o) => o.id === (q.step as { rival?: string }).rival) : undefined;
  return (
    <>
      <span lang="zh-Hans" className="font-hanzi text-xl">{word.hanzi}</span> <ToneText pinyin={word.pinyin} colored className="text-sm text-muted-foreground" />
      {rival && (
        <p className="text-sm text-muted-foreground">
          la confundías con <span lang="zh-Hans" className="font-hanzi">{rival.hanzi}</span> {rival.pinyin}
        </p>
      )}
      {q.kind === "tones" && q.step.kind === "tones" && q.step.tones && <p className="text-sm text-muted-foreground">tonos {q.step.tones[0]} y {q.step.tones[1]}</p>}
    </>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { GrammarItem } from "@/lib/grammar-practice";
import type { Lesson, LessonItem } from "@/lib/lesson-types";
import { rivalQuestion, type MistakeCard, type MistakeStep } from "@/lib/mistakes-practice";
import { seededRng } from "@/lib/pairing";
import { toneItem, type ToneTwins } from "@/lib/tone-quiz";
import { resultMood } from "@/lib/result-mood";
import { cn } from "@/lib/utils";
import { ChooseGame } from "./choose-game";
import { GrammarGame } from "./grammar-game";
import { ListeningGame } from "./listening-game";
import { TonePractice } from "./tone-practice";
import type { StepOutcome } from "./practice/mixed-step";
import { OTHER, ResultsLayout } from "./practice/practice-results";
import { ResultsSheet, type SheetRow } from "./practice/results-sheet";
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
  if (done) return <MistakesResults lesson={lesson} questions={questions} outcomes={outcomes} round={round} />;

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

function MistakesResults({ lesson, questions, outcomes, round }: { lesson: Lesson; questions: Question[]; outcomes: StepOutcome[]; round: number }) {
  const items = new Map(lesson.items.flatMap((it) => (it.senseId ? [[it.senseId, it] as const] : [])));
  const rowsOf = (hit: boolean | null) => questions.flatMap((q, i) => ((outcomes[i]?.hit ?? null) === hit ? [rowOf(q, i, hit === false, items)] : []));
  const [missed, right, unsure] = [rowsOf(false), rowsOf(true), rowsOf(null)];
  return (
    <ResultsLayout
      summary={`${right.length} de ${questions.length} a la primera`}
      detail="A la tercera vez seguida, salen de «Lo que te cuesta»."
      mood={resultMood(right.length, right.length + missed.length)}
      bar={
        <>
          <Link href={`/estudiante?repaso=errores&ronda=${round + 1}`} className={cn(buttonVariants({ size: "lg" }))}>Otra ronda</Link>
          <Link href={OTHER.href} className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>{OTHER.label}</Link>
        </>
      }
      aside={null}
    >
      <ResultsSheet groups={[{ title: "Todavía te cuestan", rows: missed }, { title: "Sin confirmar", rows: unsure }, { title: "Esta vez te salieron", rows: right }]} />
    </ResultsLayout>
  );
}

/** Un renglón por pregunta: la palabra, o el punto de gramática, y con qué la confundías si aún te cuesta. */
function rowOf(q: Question, i: number, missed: boolean, items: ReadonlyMap<string, LessonItem>): SheetRow {
  const base = { id: `${i}`, kind: KIND_NAME[q.kind], hollow: missed };
  if (q.kind === "grammar") return { ...base, hanzi: "", meaning: q.item.point.title };
  if (q.kind === "tones") {
    const sense = q.item.word.senses[q.item.senseIndex];
    const tones = q.step.kind === "tones" ? q.step.tones : undefined;
    return { ...base, hanzi: q.item.word.hanzi, pinyin: sense?.pinyin, meaning: sense?.meaning.es ?? "", item: q.item, note: missed && tones ? `Tonos ${tones[0]} y ${tones[1]}` : undefined };
  }
  const { card, options } = q.q;
  const rivalId = "rival" in q.step ? q.step.rival : undefined;
  const rival = rivalId ? options.find((o) => o.id === rivalId) : undefined;
  return { ...base, hanzi: card.hanzi, pinyin: card.pinyin, meaning: card.meaning, item: items.get(card.id), note: missed && rival ? <>La confundías con <span lang="zh-Hans">{rival.hanzi}</span> {rival.pinyin}</> : undefined };
}

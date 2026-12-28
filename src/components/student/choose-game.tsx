"use client";

import { useMemo, useState } from "react";
import { wrongOption } from "@/lib/answer-memory";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, type ChooseCard, type ChooseQuestion } from "@/lib/choose";
import { seedFrom, seededRng } from "@/lib/pairing";
import { FeedbackPanel } from "./feedback-panel";
import { ToneText } from "./tone-text";
import { HanziCells } from "@/components/hanzi/hanzi-cells";
import { AnswerMark, AnswerNote, AnswerOption, answerState } from "./practice/answer-option";
import { itemsById, PracticeResults, REINFORCE_TITLE } from "./practice/practice-results";
import { AnswerList, PracticeBody, PracticeEmpty, PracticeFrame, PracticeHeader, nextLabel } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";
import type { MixedStep } from "./practice/mixed-step";
import { PinyinToggle, ReplayButton } from "./practice/word-result";
import { moveAnswer } from "@/lib/reorder";
import { cn } from "@/lib/utils";
import { ExampleSentence, pickExample } from "./practice/example-sentence";

// Ejercicio «Elegir» (multi opción): se ve la palabra y se elige su significado, o
// se lee el significado y se elige su hanzi (se alternan). Como Escuchar y Completar,
// es reconocimiento con apoyo (opciones); el recorrido, el registro y los colores
// vienen de practice/. Aquí solo va la pregunta y cómo se ve cada opción.
// Feedback: la respuesta se ve en el contenido (la correcta en verde, la tuya en rojo con
// lo que de verdad es) y el audio en la tarjeta; el panel solo dice el resultado.

export function ChooseGame({ lesson, signedIn = false, seed = 0, questions, step, ask }: {
  lesson: Lesson;
  signedIn?: boolean;
  seed?: number;
  /** Preguntas ya armadas («Mis errores»: la palabra con la que la confundes siempre está entre las opciones). */
  questions?: ChooseQuestion[];
  step?: MixedStep;
  /** Solo se pregunta por estas; las demás dan las opciones falsas. */
  ask?: readonly string[];
}) {
  const initial = useMemo<ChooseQuestion[]>(() => {
    if (questions) return questions;
    const cards: ChooseCard[] = lesson.items.map((it, i) => {
      const sense = it.word.senses[it.senseIndex];
      return { id: it.senseId ?? `n${i}`, hanzi: it.word.hanzi, pinyin: sense?.pinyin ?? "", meaning: sense?.meaning.es ?? "" };
    });
    const all = buildQuestions(cards, seededRng(seedFrom(cards.map((c) => c.id).join(",")) + seed));
    return ask ? all.filter((q) => ask.includes(q.card.id)) : all;
  }, [lesson, seed, questions, ask]);
  // La oración de cada palabra, para mostrarla al responder (regla: siempre en contexto).
  const examples = useMemo(() => new Map(lesson.items.map((it, i) => [it.senseId ?? `n${i}`, pickExample(it.word.senses[it.senseIndex]?.sentences)])), [lesson]);
  const session = usePracticeSession({ initial, card: (q: ChooseQuestion) => q.card, signedIn, exercise: "elegir", step, reorder: (q) => ({ ...q, options: moveAnswer(q.options) }) });
  const [chosen, setChosen] = useState<string | null>(null);
  const [showPinyin, setShowPinyin] = useState(false);

  const { question } = session;
  if (!question) return <PracticeEmpty reason="Elegir necesita varias palabras con significados distintos para ofrecer opciones. Elige otra fuente." />;
  if (session.finished) return <PracticeResults {...session.results} rows={session.cards} items={itemsById(lesson)} />;

  const { card, options, direction } = question;
  const toMeaning = direction === "hanzi-meaning";
  const checked = chosen !== null;
  const right = chosen === card.id;
  const example = examples.get(card.id);

  const pick = (option: ChooseCard) => {
    if (checked) return;
    setChosen(option.id);
    session.answer(option.id === card.id, wrongOption(card, option));
  };
  const next = () => {
    session.next();
    setChosen(null);
  };

  return (
    <PracticeFrame>
      <PracticeHeader title={session.reinforcing ? REINFORCE_TITLE : lesson.title} index={session.shown.index} count={session.shown.count}>
        <PinyinToggle on={showPinyin} onChange={setShowPinyin} />
      </PracticeHeader>
      <PracticeBody prompt={toMeaning ? "¿Qué significa?" : "¿Cuál es la palabra?"}>
        {/* Al responder se compacta (hanzi más chico, pinyin al lado): la oración cabe y la correcta sigue a la vista. */}
        <div className={cn("relative rounded-xl border border-border bg-card px-4 text-center", checked ? "py-4" : "py-6")}>
          <div className="relative">
            {toMeaning ? (
              <div className={cn(checked && "flex items-center justify-center gap-3")}>
                <HanziCells hanzi={card.hanzi} max={checked ? "3.25rem" : undefined} />
                {(showPinyin || checked) && <ToneText pinyin={card.pinyin} colored={checked} className={cn("text-lg text-muted-foreground", !checked && "mt-2 block")} />}
              </div>
            ) : (
              <p className="px-12 text-2xl">{card.meaning}</p>
            )}
            {checked && <ReplayButton text={card.hanzi} label={`Oír ${card.pinyin} otra vez`} />}
          </div>
          {checked && example && <ExampleSentence word={card} sentence={example} className="mt-3 border-t border-border pt-2" />}
        </div>
        <AnswerList>
          {options.map((o) => {
            const state = answerState({ checked, isAnswer: o.id === card.id, chosen: chosen === o.id });
            return (
              <li key={o.id}>
                <AnswerOption
                  state={state}
                  pressed={chosen === o.id}
                  onClick={() => pick(o)}
                  lang={toMeaning ? "es" : "zh-Hans"}
                  className="px-7"
                >
                  {toMeaning ? (
                    <span className="text-lg">{o.meaning}</span>
                  ) : (
                    <>
                      {(showPinyin || checked) && <ToneText pinyin={o.pinyin} colored={checked} className="text-sm text-muted-foreground" />}
                      <span lang="zh-Hans" className="font-hanzi text-3xl">{o.hanzi}</span>
                    </>
                  )}
                  {/* La que elegiste mal dice lo que de verdad es: ahí está lo que enseña el fallo. */}
                  {state === "wrong" &&
                    (toMeaning ? (
                      <AnswerNote>es <span lang="zh-Hans">{o.hanzi}</span> <ToneText pinyin={o.pinyin} colored /></AnswerNote>
                    ) : (
                      <AnswerNote lang="es">es «{o.meaning}»</AnswerNote>
                    ))}
                  <AnswerMark state={state} />
                </AnswerOption>
              </li>
            );
          })}
        </AnswerList>
      </PracticeBody>
      {checked && (
        <FeedbackPanel
          result={right ? "right" : "wrong"}
          title={right ? "¡Bien!" : "No era esa"}
          actionLabel={nextLabel(session.isLast)}
          onAction={next}
          report={{
            signedIn,
            target: {
              exercise: "elegir",
              itemId: card.id,
              question: toMeaning ? `¿Qué significa? ${card.hanzi}` : `¿Cuál es la palabra? ${card.meaning}`,
              expected: toMeaning ? card.meaning : `${card.hanzi} ${card.pinyin}`,
              answer: options.filter((o) => o.id === chosen).map((o) => (toMeaning ? o.meaning : `${o.hanzi} ${o.pinyin}`)).join(""),
              correct: right,
            },
          }}
        />
      )}
    </PracticeFrame>
  );
}

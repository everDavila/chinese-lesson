"use client";

import { useMemo, useState } from "react";
import { wrongOption } from "@/lib/answer-memory";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, type ClozeCard, type ClozeQuestion } from "@/lib/cloze";
import { seedFrom, seededRng } from "@/lib/pairing";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { ToneText } from "./tone-text";
import { AnswerMark, AnswerNote, AnswerOption, answerState } from "./practice/answer-option";
import { ANSWER_TONE } from "./practice/answer-tone";
import { itemsById, PracticeResults, REINFORCE_TITLE } from "./practice/practice-results";
import { AnswerList, PracticeBody, PracticeEmpty, PracticeFrame, PracticeHeader, nextLabel } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";
import { PinyinToggle, ReplayButton } from "./practice/word-result";
import { moveAnswer } from "@/lib/reorder";

// Ejercicio «Completar»: una frase de ejemplo con la palabra tapada; se elige
// cuál va en el hueco. Es reconocimiento con apoyo (opciones); el recorrido, el
// registro y los colores vienen de practice/. Aquí va la frase con el hueco y
// cómo se ve cada opción.
// Feedback: la respuesta queda en el hueco de la frase (en verde) y en las opciones (✓, y
// la tuya en rojo con lo que significa); el audio de la frase va en la tarjeta. El panel
// solo dice el resultado.

export function ClozeGame({ lesson, signedIn = false, seed = 0 }: { lesson: Lesson; signedIn?: boolean; seed?: number }) {
  const initial = useMemo<ClozeQuestion[]>(() => {
    const cards: ClozeCard[] = lesson.items.map((it, i) => {
      const sense = it.word.senses[it.senseIndex];
      return {
        id: it.senseId ?? `n${i}`,
        hanzi: it.word.hanzi,
        pinyin: sense?.pinyin ?? "",
        meaning: sense?.meaning.es ?? "",
        sentences: sense?.sentences ?? [],
      };
    });
    return buildQuestions(cards, seededRng(seedFrom(cards.map((c) => c.id).join(",")) + seed));
  }, [lesson, seed]);
  const session = usePracticeSession({ initial, card: (q: ClozeQuestion) => q.card, signedIn, exercise: "completar", reorder: (q) => ({ ...q, options: moveAnswer(q.options) }) });
  const [chosen, setChosen] = useState<string | null>(null);
  const [showPinyin, setShowPinyin] = useState(false);

  const { question } = session;
  if (!question) return <PracticeEmpty reason="Completar necesita palabras con una frase de ejemplo y varias distintas para ofrecer opciones. Elige otra fuente." />;
  if (session.finished) return <PracticeResults {...session.results} rows={session.cards} items={itemsById(lesson)} />;

  const { card, options } = question;
  const checked = chosen !== null;
  const right = chosen === card.id;

  const pick = (option: ClozeCard) => {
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
      <PracticeHeader title={session.reinforcing ? REINFORCE_TITLE : lesson.title} index={session.index} count={session.count}>
        <PinyinToggle on={showPinyin} onChange={setShowPinyin} />
      </PracticeHeader>
      <PracticeBody prompt="Elige la palabra que falta">
        <div className="relative rounded-xl border border-border bg-card px-4 py-6 text-center">
          <p lang="zh-Hans" className="font-hanzi text-3xl leading-relaxed">
            {question.before}
            <span className={cn("mx-1 inline-block min-w-14 border-b-2 border-foreground px-1", checked && ANSWER_TONE.right.border)}>
              {checked ? card.hanzi : " "}
            </span>
            {question.after}
          </p>
          {checked && <ToneText pinyin={question.sentence.pinyin} colored={false} className="mt-2 text-sm text-muted-foreground" />}
          {question.sentence.es && <p className={cn("mt-3 text-muted-foreground", checked && "px-10")}>{question.sentence.es}</p>}
          {checked && <ReplayButton text={question.sentence.zh} label="Oír la frase otra vez" />}
        </div>
        <AnswerList>
          {options.map((o) => {
            const state = answerState({ checked, isAnswer: o.id === card.id, chosen: chosen === o.id });
            return (
              <li key={o.id}>
                <AnswerOption state={state} pressed={chosen === o.id} onClick={() => pick(o)} lang="zh-Hans" className="min-h-20 px-7">
                  {(showPinyin || checked) && <ToneText pinyin={o.pinyin} colored={checked} className="text-sm text-muted-foreground" />}
                  <span className="font-hanzi text-3xl">{o.hanzi}</span>
                  {state === "wrong" && <AnswerNote lang="es">es «{o.meaning}»</AnswerNote>}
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
              exercise: "completar",
              itemId: card.id,
              question: `${question.before}＿${question.after} · ${question.sentence.es}`,
              expected: `${card.hanzi} ${card.pinyin}`,
              answer: options.filter((o) => o.id === chosen).map((o) => `${o.hanzi} ${o.pinyin}`).join(""),
              correct: right,
            },
          }}
        />
      )}
    </PracticeFrame>
  );
}

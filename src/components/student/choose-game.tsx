"use client";

import { useMemo, useState } from "react";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, type ChooseCard, type ChooseQuestion } from "@/lib/choose";
import { seedFrom, seededRng } from "@/lib/pairing";
import { FeedbackPanel } from "./feedback-panel";
import { ToneText } from "./tone-text";
import { HanziCells } from "@/components/hanzi/hanzi-cells";
import { AnswerMark, AnswerNote, AnswerOption, answerState } from "./practice/answer-option";
import { AnswerList, PracticeBody, PracticeEmpty, MissedWords, PracticeFinished, PracticeFrame, firstTrySummary, PracticeHeader, nextLabel } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";
import { PinyinToggle, ReplayButton } from "./practice/word-result";
import { moveAnswer } from "@/lib/reorder";

// Ejercicio «Elegir» (multi opción): se ve la palabra y se elige su significado, o
// se lee el significado y se elige su hanzi (se alternan). Como Escuchar y Completar,
// es reconocimiento con apoyo (opciones); el recorrido, el registro y los colores
// vienen de practice/. Aquí solo va la pregunta y cómo se ve cada opción.
// Feedback: la respuesta se ve en el contenido (la correcta en verde, la tuya en rojo con
// lo que de verdad es) y el audio en la tarjeta; el panel solo dice el resultado.

export function ChooseGame({ lesson, signedIn = false }: { lesson: Lesson; signedIn?: boolean }) {
  const initial = useMemo<ChooseQuestion[]>(() => {
    const cards: ChooseCard[] = lesson.items.map((it, i) => {
      const sense = it.word.senses[it.senseIndex];
      return { id: it.senseId ?? `n${i}`, hanzi: it.word.hanzi, pinyin: sense?.pinyin ?? "", meaning: sense?.meaning.es ?? "" };
    });
    return buildQuestions(cards, seededRng(seedFrom(cards.map((c) => c.id).join(","))));
  }, [lesson]);
  const session = usePracticeSession({ initial, card: (q: ChooseQuestion) => q.card, signedIn, reorder: (q) => ({ ...q, options: moveAnswer(q.options) }) });
  const [chosen, setChosen] = useState<string | null>(null);
  const [showPinyin, setShowPinyin] = useState(false);

  const { question } = session;
  if (!question) return <PracticeEmpty reason="Elegir necesita varias palabras con significados distintos para ofrecer opciones. Elige otra fuente." />;
  if (session.finished) return <PracticeFinished summary={firstTrySummary({ total: session.total, missed: session.firstMisses.length })}><MissedWords misses={session.firstMisses} /></PracticeFinished>;

  const { card, options, direction } = question;
  const toMeaning = direction === "hanzi-meaning";
  const checked = chosen !== null;
  const right = chosen === card.id;

  const pick = (option: ChooseCard) => {
    if (checked) return;
    setChosen(option.id);
    session.answer(option.id === card.id);
  };
  const next = () => {
    if (session.next()) setChosen(null);
  };

  return (
    <PracticeFrame>
      <PracticeHeader title={lesson.title} index={session.index} count={session.count}>
        <PinyinToggle on={showPinyin} onChange={setShowPinyin} />
      </PracticeHeader>
      <PracticeBody prompt={toMeaning ? "¿Qué significa?" : "¿Cuál es la palabra?"} retry={session.isRetry && !checked}>
        <div className="relative rounded-xl border border-border bg-card px-4 py-6 text-center">
          {toMeaning ? (
            <>
              <HanziCells hanzi={card.hanzi} />
              {(showPinyin || checked) && <ToneText pinyin={card.pinyin} colored={checked} className="mt-2 text-lg text-muted-foreground" />}
            </>
          ) : (
            <p className="text-2xl">{card.meaning}</p>
          )}
          {checked && <ReplayButton text={card.hanzi} label={`Oír ${card.pinyin} otra vez`} />}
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
                  className="px-10"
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
          note={right ? undefined : "Esta vuelve al final."}
          actionLabel={nextLabel(session.isLast)}
          onAction={next}
        />
      )}
    </PracticeFrame>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { wrongOption } from "@/lib/answer-memory";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, type ListenCard, type ListenQuestion } from "@/lib/listening";
import { seedFrom, seededRng } from "@/lib/pairing";
import { speakChinese } from "@/lib/speech";
import { FeedbackPanel } from "./feedback-panel";
import { ToneText } from "./tone-text";
import { AnswerMark, AnswerNote, AnswerOption, answerState } from "./practice/answer-option";
import { itemsById, PracticeResults, REINFORCE_TITLE } from "./practice/practice-results";
import { AnswerList, PracticeBody, PracticeEmpty, PracticeFrame, PracticeHeader, nextLabel } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";
import type { MixedStep } from "./practice/mixed-step";
import { AutoAudioToggle, VoiceRateButton, useAutoMuted } from "./practice/audio-controls";
import { PinyinToggle } from "./practice/word-result";
import { moveAnswer } from "@/lib/reorder";
import { ExampleSentence, pickExample } from "./practice/example-sentence";

// Ejercicio «Escuchar»: suena una palabra y se elige su hanzi entre tres. Se
// corrige al tocar. Es reconocimiento con apoyo (opciones); el recorrido, el
// registro y los colores vienen de practice/. Aquí va lo propio: el audio
// (automático, velocidad, repetir) y cómo se ve cada opción.
// Feedback: en las opciones (✓ en la que sonó, ✗ en la tuya) y cada una dice qué significa;
// el botón grande sigue sirviendo para volver a oír. El panel solo dice el resultado.


export function ListeningGame({ lesson, signedIn = false, seed = 0, questions, step }: {
  lesson: Lesson;
  signedIn?: boolean;
  seed?: number;
  /** Preguntas ya armadas («Mis errores»: la palabra con la que la confundes siempre está entre las opciones). */
  questions?: ListenQuestion[];
  step?: MixedStep;
}) {
  const initial = useMemo<ListenQuestion[]>(() => {
    if (questions) return questions;
    const cards: ListenCard[] = lesson.items.map((it, i) => ({
      id: it.senseId ?? `n${i}`,
      hanzi: it.word.hanzi,
      pinyin: it.word.senses[it.senseIndex]?.pinyin ?? "",
      meaning: it.word.senses[it.senseIndex]?.meaning.es ?? "",
    }));
    return buildQuestions(cards, seededRng(seedFrom(cards.map((c) => c.id).join(",")) + seed));
  }, [lesson, seed, questions]);
  // La oración de cada palabra, para mostrarla al responder (regla: siempre en contexto).
  const examples = useMemo(() => new Map(lesson.items.map((it, i) => [it.senseId ?? `n${i}`, pickExample(it.word.senses[it.senseIndex]?.sentences)])), [lesson]);
  const session = usePracticeSession({ initial, card: (q: ListenQuestion) => q.card, signedIn, exercise: "escuchar", step, reorder: (q) => ({ ...q, options: moveAnswer(q.options) }) });
  const [chosen, setChosen] = useState<string | null>(null);
  const [showPinyin, setShowPinyin] = useState(false);
  const muted = useAutoMuted();

  const { question, finished } = session;

  useEffect(() => {
    if (muted || finished || !question) return;
    const timer = setTimeout(() => speakChinese(question.card.hanzi), 400);
    return () => clearTimeout(timer);
  }, [question, muted, finished]);

  if (!question) return <PracticeEmpty reason="Escuchar necesita varias palabras que suenen diferente para ofrecer opciones. Elige otra fuente." />;
  if (finished) return <PracticeResults {...session.results} rows={session.cards} items={itemsById(lesson)} />;

  const { card, options } = question;
  const checked = chosen !== null;
  const right = chosen === card.id;
  const example = examples.get(card.id);


  const pick = (option: ListenCard) => {
    if (checked) return;
    setChosen(option.id);
    session.answer(option.id === card.id, wrongOption(card, option, true));
  };
  const next = () => {
    session.next();
    setChosen(null);
  };

  return (
    <PracticeFrame>
      <PracticeHeader title={session.reinforcing ? REINFORCE_TITLE : lesson.title} index={session.shown.index} count={session.shown.count}>
        <PinyinToggle on={showPinyin} onChange={setShowPinyin} />
        <VoiceRateButton />
        <AutoAudioToggle />
      </PracticeHeader>
      <PracticeBody prompt="Elige la palabra que escuchas">
        {/* Al responder, el botón grande cede su sitio a la oración (mismo alto): las opciones no se mueven. */}
        {checked && example ? (
          <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-3">
            <Button variant="outline" size="icon-lg" className="rounded-full" aria-label="Escuchar otra vez" onClick={() => speakChinese(card.hanzi)}>
              <Volume2 aria-hidden />
            </Button>
            <ExampleSentence word={card} sentence={example} className="min-w-0 flex-1" />
          </div>
        ) : (
          <div className="flex justify-center py-4">
            <Button variant="outline" size="lg" className="h-20 w-20 rounded-full" aria-label="Escuchar otra vez" onClick={() => speakChinese(card.hanzi)}>
              <Volume2 className="size-8" />
            </Button>
          </div>
        )}
        <AnswerList>
          {options.map((o) => {
            const state = answerState({ checked, isAnswer: o.id === card.id, chosen: chosen === o.id });
            return (
              <li key={o.id}>
                <AnswerOption state={state} pressed={chosen === o.id} onClick={() => pick(o)} lang="zh-Hans" className="min-h-20 px-7">
                  {(showPinyin || checked) && <ToneText pinyin={o.pinyin} colored={checked} className="text-sm text-muted-foreground" />}
                  <span className="font-hanzi text-3xl">{o.hanzi}</span>
                  {state === "right" && <AnswerNote lang="es">«{o.meaning}»</AnswerNote>}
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
              exercise: "oir",
              itemId: card.id,
              question: `Elige la palabra que escuchas (sonó ${card.hanzi})`,
              expected: `${card.hanzi} ${card.pinyin} · ${card.meaning}`,
              answer: options.filter((o) => o.id === chosen).map((o) => `${o.hanzi} ${o.pinyin}`).join(""),
              correct: right,
            },
          }}
        />
      )}
    </PracticeFrame>
  );
}

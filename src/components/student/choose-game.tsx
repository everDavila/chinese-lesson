"use client";

import { useMemo, useState } from "react";
import { Check, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, type ChooseCard, type ChooseQuestion } from "@/lib/choose";
import { seedFrom, seededRng } from "@/lib/pairing";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { ToneText } from "./tone-text";
import { HanziCells } from "@/components/hanzi/hanzi-cells";
import { AnswerOption, answerState } from "./practice/answer-option";
import { AnswerList, PracticeBody, PracticeEmpty, MissedWords, PracticeFinished, PracticeFrame, firstTrySummary, PracticeHeader, nextLabel } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";
import { ANSWER_TONE } from "./practice/answer-tone";
import { PinyinToggle } from "./practice/word-result";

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
  const session = usePracticeSession({ initial, card: (q: ChooseQuestion) => q.card, signedIn });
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
          {checked && (
            <Button
              size="icon-lg"
              className="absolute right-2 bottom-2 rounded-full"
              aria-label={`Oír ${card.pinyin} otra vez`}
              onClick={() => speakChinese(card.hanzi)}
            >
              <Volume2 aria-hidden />
            </Button>
          )}
        </div>
        <AnswerList>
          {options.map((o) => (
            <li key={o.id}>
              <AnswerOption
                state={answerState({ checked, isAnswer: o.id === card.id, chosen: chosen === o.id })}
                pressed={chosen === o.id}
                onClick={() => pick(o)}
                lang={toMeaning ? "es" : "zh-Hans"}
                className="relative px-10"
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
                {checked && chosen === o.id && o.id !== card.id && (
                  <span className="mt-0.5 text-sm text-muted-foreground">
                    {toMeaning ? (
                      <>es <span lang="zh-Hans">{o.hanzi}</span> <ToneText pinyin={o.pinyin} colored /></>
                    ) : (
                      <span lang="es">es «{o.meaning}»</span>
                    )}
                  </span>
                )}
                {checked && (o.id === card.id || chosen === o.id) && (
                  <>
                    <span className={cn("absolute right-4 top-1/2 -translate-y-1/2", o.id === card.id ? ANSWER_TONE.right.text : ANSWER_TONE.wrong.text)} aria-hidden>
                      {o.id === card.id ? <Check className="size-5" strokeWidth={3} /> : <X className="size-5" strokeWidth={3} />}
                    </span>
                    <span className="sr-only">{o.id === card.id ? "(la correcta)" : "(tu respuesta, incorrecta)"}</span>
                  </>
                )}
              </AnswerOption>
            </li>
          ))}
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

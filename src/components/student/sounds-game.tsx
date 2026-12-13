"use client";

import { useMemo, useState } from "react";
import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, type SoundCard, type SoundQuestion } from "@/lib/sounds";
import { seedFrom, seededRng } from "@/lib/pairing";
import { speakChinese } from "@/lib/speech";
import { FeedbackPanel } from "./feedback-panel";
import { ToneText } from "./tone-text";
import { AnswerOption, answerState } from "./practice/answer-option";
import { AnswerList, MissedWords, PracticeBody, PracticeEmpty, PracticeFinished, PracticeFrame, PracticeHeader, firstTrySummary, nextLabel } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";

// Ejercicio «Sonidos»: se ve el pinyin y se elige su hanzi, o se ve el hanzi y se elige
// su pinyin (se alternan). Las opciones suenan parecido: mismo sonido con otro tono
// (bǎi / bái) o la misma sílaba en otros tonos. Como Elegir, es reconocimiento con
// apoyo (opciones); el recorrido, el registro y los colores vienen de practice/.

export function SoundsGame({ lesson, signedIn = false }: { lesson: Lesson; signedIn?: boolean }) {
  const initial = useMemo<SoundQuestion[]>(() => {
    const cards: SoundCard[] = lesson.items.map((it, i) => {
      const sense = it.word.senses[it.senseIndex];
      return { id: it.senseId ?? `n${i}`, hanzi: it.word.hanzi, pinyin: sense?.pinyin ?? "", meaning: sense?.meaning.es ?? "" };
    });
    return buildQuestions(cards, seededRng(seedFrom(cards.map((c) => c.id).join(","))));
  }, [lesson]);
  const session = usePracticeSession({ initial, card: (q: SoundQuestion) => q.card, signedIn });
  const [chosen, setChosen] = useState<string | null>(null);

  const { question } = session;
  if (!question) return <PracticeEmpty reason="Sonidos necesita varias palabras con pinyin distinto para ofrecer opciones. Elige otra fuente." />;
  if (session.finished) {
    return (
      <PracticeFinished summary={firstTrySummary({ total: session.total, missed: session.firstMisses.length })}>
        <MissedWords misses={session.firstMisses} />
      </PracticeFinished>
    );
  }

  const { card, options, direction } = question;
  const toHanzi = direction === "pinyin-hanzi";
  const checked = chosen !== null;
  const right = chosen === card.id;

  const pick = (option: SoundCard) => {
    if (checked) return;
    setChosen(option.id);
    session.answer(option.id === card.id);
  };
  const next = () => {
    if (session.next()) setChosen(null);
  };

  return (
    <PracticeFrame>
      <PracticeHeader title={lesson.title} index={session.index} count={session.count} />
      <PracticeBody prompt={toHanzi ? "¿Qué hanzi es?" : "¿Cómo suena?"} retry={session.isRetry && !checked}>
        <div className="rounded-xl border border-border bg-card px-4 py-8 text-center">
          {toHanzi ? (
            <ToneText pinyin={card.pinyin} colored={checked} className="text-4xl" />
          ) : (
            <p lang="zh-Hans" className="font-hanzi text-5xl">{card.hanzi}</p>
          )}
        </div>
        <AnswerList>
          {options.map((o) => (
            <li key={o.id}>
              <AnswerOption
                state={answerState({ checked, isAnswer: o.id === card.id, chosen: chosen === o.id })}
                pressed={chosen === o.id}
                onClick={() => pick(o)}
                lang={toHanzi ? "zh-Hans" : undefined}
              >
                {toHanzi ? (
                  <span lang="zh-Hans" className="font-hanzi text-3xl">{o.hanzi}</span>
                ) : (
                  <ToneText pinyin={o.pinyin} colored={checked && o.id === card.id} className="text-2xl" />
                )}
              </AnswerOption>
            </li>
          ))}
        </AnswerList>
      </PracticeBody>
      {checked && (
        <FeedbackPanel xiaomo result={right ? "right" : "wrong"} title={right ? "¡Bien!" : "Era esta"} actionLabel={nextLabel(session.isLast)} onAction={next}>
          <p lang="zh-Hans" className="font-hanzi text-3xl">{card.hanzi}</p>
          <ToneText pinyin={card.pinyin} colored className="text-xl" />
          <p className="text-sm text-muted-foreground">{card.meaning}</p>
          <Button variant="outline" className="mt-2" onClick={() => speakChinese(card.hanzi)}><Volume2 aria-hidden /> Oír la palabra</Button>
          {!right && <p className="mt-1 text-sm text-muted-foreground">Esta vuelve al final.</p>}
        </FeedbackPanel>
      )}
    </PracticeFrame>
  );
}

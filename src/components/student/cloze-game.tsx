"use client";

import { useMemo, useState } from "react";
import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, type ClozeCard, type ClozeQuestion } from "@/lib/cloze";
import { seedFrom, seededRng } from "@/lib/pairing";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { ToneText } from "./tone-text";
import { AnswerOption, answerState } from "./practice/answer-option";
import { ANSWER_TONE } from "./practice/answer-tone";
import { AnswerList, PracticeBody, PracticeEmpty, MissedWords, PracticeFinished, PracticeFrame, firstTrySummary, PracticeHeader, nextLabel } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";

// Ejercicio «Completar»: una frase de ejemplo con la palabra tapada; se elige
// cuál va en el hueco. Es reconocimiento con apoyo (opciones); el recorrido, el
// registro y los colores vienen de practice/. Aquí va la frase con el hueco y
// cómo se ve cada opción.

export function ClozeGame({ lesson, signedIn = false }: { lesson: Lesson; signedIn?: boolean }) {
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
    return buildQuestions(cards, seededRng(seedFrom(cards.map((c) => c.id).join(","))));
  }, [lesson]);
  const session = usePracticeSession({ initial, card: (q: ClozeQuestion) => q.card, signedIn });
  const [chosen, setChosen] = useState<string | null>(null);
  const [showPinyin, setShowPinyin] = useState(false);

  const { question } = session;
  if (!question) return <PracticeEmpty reason="Completar necesita palabras con una frase de ejemplo y varias distintas para ofrecer opciones. Elige otra fuente." />;
  if (session.finished) return <PracticeFinished summary={firstTrySummary({ total: session.total, missed: session.firstMisses.length })}><MissedWords misses={session.firstMisses} /></PracticeFinished>;

  const { card, options } = question;
  const checked = chosen !== null;
  const right = chosen === card.id;

  const pick = (option: ClozeCard) => {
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
        <Button variant={showPinyin ? "secondary" : "outline"} aria-pressed={showPinyin} onClick={() => setShowPinyin(!showPinyin)}>Pinyin</Button>
      </PracticeHeader>
      <PracticeBody prompt="Elige la palabra que falta" retry={session.isRetry && !checked}>
        <div className="rounded-xl border border-border bg-card px-4 py-6 text-center">
          <p lang="zh-Hans" className="font-hanzi text-3xl leading-relaxed">
            {question.before}
            <span className={cn("mx-1 inline-block min-w-14 border-b-2 border-foreground px-1", checked && ANSWER_TONE.right.border)}>
              {checked ? card.hanzi : " "}
            </span>
            {question.after}
          </p>
          {checked && <ToneText pinyin={question.sentence.pinyin} colored={false} className="mt-2 text-sm text-muted-foreground" />}
          {question.sentence.es && <p className="mt-3 text-muted-foreground">{question.sentence.es}</p>}
        </div>
        <AnswerList>
          {options.map((o) => (
            <li key={o.id}>
              <AnswerOption
                state={answerState({ checked, isAnswer: o.id === card.id, chosen: chosen === o.id })}
                pressed={chosen === o.id}
                onClick={() => pick(o)}
                lang="zh-Hans"
                className="min-h-20"
              >
                {(showPinyin || checked) && <ToneText pinyin={o.pinyin} colored={checked} className="text-sm text-muted-foreground" />}
                <span className="font-hanzi text-3xl">{o.hanzi}</span>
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
          <Button variant="outline" className="mt-2" onClick={() => speakChinese(question.sentence.zh)}><Volume2 aria-hidden /> Oír la frase</Button>
          {!right && <p className="mt-1 text-sm text-muted-foreground">Esta vuelve al final.</p>}
        </FeedbackPanel>
      )}
    </PracticeFrame>
  );
}

"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, type ListenCard, type ListenQuestion } from "@/lib/listening";
import { seedFrom, seededRng } from "@/lib/pairing";
import { speakChinese, stopChinese } from "@/lib/speech";
import { FeedbackPanel } from "./feedback-panel";
import { muteStore } from "./ficha-estudio";
import { prefsStore } from "./student-store";
import { ToneText } from "./tone-text";
import { AnswerOption, answerState } from "./practice/answer-option";
import { AnswerList, PracticeBody, PracticeEmpty, MissedWords, PracticeFinished, PracticeFrame, firstTrySummary, PracticeHeader, nextLabel } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";

// Ejercicio «Escuchar»: suena una palabra y se elige su hanzi entre tres. Se
// corrige al tocar. Es reconocimiento con apoyo (opciones); el recorrido, el
// registro y los colores vienen de practice/. Aquí va lo propio: el audio
// (automático, velocidad, repetir) y cómo se ve cada opción.

const RATES = [0.6, 0.8, 1] as const;

export function ListeningGame({ lesson, signedIn = false }: { lesson: Lesson; signedIn?: boolean }) {
  const initial = useMemo<ListenQuestion[]>(() => {
    const cards: ListenCard[] = lesson.items.map((it, i) => ({
      id: it.senseId ?? `n${i}`,
      hanzi: it.word.hanzi,
      pinyin: it.word.senses[it.senseIndex]?.pinyin ?? "",
      meaning: it.word.senses[it.senseIndex]?.meaning.es ?? "",
    }));
    return buildQuestions(cards, seededRng(seedFrom(cards.map((c) => c.id).join(","))));
  }, [lesson]);
  const session = usePracticeSession({ initial, card: (q: ListenQuestion) => q.card, signedIn });
  const [chosen, setChosen] = useState<string | null>(null);
  const [showPinyin, setShowPinyin] = useState(false);
  const muted = useSyncExternalStore(muteStore.subscribe, muteStore.snapshot, muteStore.serverSnapshot);
  const prefs = useSyncExternalStore(prefsStore.subscribe, prefsStore.snapshot, prefsStore.serverSnapshot);

  const { question, finished } = session;

  useEffect(() => {
    if (muted || finished || !question) return;
    const timer = setTimeout(() => speakChinese(question.card.hanzi), 400);
    return () => clearTimeout(timer);
  }, [question, muted, finished]);

  if (!question) return <PracticeEmpty reason="Escuchar necesita varias palabras que suenen diferente para ofrecer opciones. Elige otra fuente." />;
  if (finished) return <PracticeFinished xiaomo summary={firstTrySummary({ total: session.total, missed: session.firstMisses.length, verb: "oírlas" })}><MissedWords misses={session.firstMisses} /></PracticeFinished>;

  const { card, options } = question;
  const checked = chosen !== null;
  const right = chosen === card.id;

  const toggleMute = () => {
    if (!muted) stopChinese();
    muteStore.set(!muted);
  };
  const cycleRate = () => prefsStore.set({ ...prefs, audioRate: RATES[(RATES.indexOf(prefs.audioRate) + 1) % RATES.length] });

  const pick = (option: ListenCard) => {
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
        <Button variant="outline" aria-label={`Velocidad de la voz: ${prefs.audioRate}. Cambiar`} onClick={cycleRate} className="tabular-nums">
          {prefs.audioRate}x
        </Button>
        <Button
          variant={muted ? "outline" : "secondary"}
          aria-pressed={!muted}
          aria-label={muted ? "Activar el audio automático" : "Silenciar el audio automático"}
          onClick={toggleMute}
        >
          {muted && <VolumeX />} Auto
        </Button>
      </PracticeHeader>
      <PracticeBody prompt="Elige la palabra que escuchas" retry={session.isRetry && !checked}>
        <div className="flex justify-center py-4">
          <Button variant="outline" size="lg" className="h-20 w-20 rounded-full" aria-label="Escuchar otra vez" onClick={() => speakChinese(card.hanzi)}>
            <Volume2 className="size-8" />
          </Button>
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
          {!right && <p className="mt-1 text-sm text-muted-foreground">Esta vuelve al final.</p>}
        </FeedbackPanel>
      )}
    </PracticeFrame>
  );
}

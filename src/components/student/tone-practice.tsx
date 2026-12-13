"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ArrowLeft, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import { speakChinese, stopChinese } from "@/lib/speech";
import { allRight, gradeTones, toneItem, TONES, type Tone, type ToneItem } from "@/lib/tone-quiz";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { muteStore } from "./ficha-estudio";
import { prefsStore } from "./student-store";
import { ToneCurve } from "./tone-curves";
import { TONE_COLOR, ToneText } from "./tone-text";
import { AnswerOption, answerState } from "./practice/answer-option";
import { ANSWER_TONE } from "./practice/answer-tone";
import { PracticeBody, PracticeEmpty, MissedWords, PracticeFinished, PracticeFrame, firstTrySummary, PracticeHeader, RetryHint } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";

// Ejercicio «Tonos»: se oye la palabra (con su significado como pista) y se
// elige el tono de cada sílaba sobre el pinyin sin marcas. Palabras de una sola
// sílaba se corrigen al tocar; las demás con «Comprobar». Al corregir sube el
// panel con la palabra y su pinyin coloreado, y se puede volver a las ya
// contestadas. El recorrido y los colores vienen de practice/. No guarda avance
// por palabra (`record: "time"`): el tono no es lo mismo que reconocer la palabra,
// y mezclarlos movería el repaso sin motivo; solo suma tiempo a la sesión.

const NAME: Record<Tone, string> = { 1: "primero, plano", 2: "segundo, sube", 3: "tercero, baja y sube", 4: "cuarto, baja", 5: "neutro" };
const RATES = [0.6, 0.8, 1] as const;
const identity = (item: ToneItem) => item;

export function TonePractice({ lesson, signedIn = false }: { lesson: Lesson; signedIn?: boolean }) {
  const items = useMemo<ToneItem[]>(
    () =>
      lesson.items.flatMap((it, i) => {
        const sense = it.word.senses[it.senseIndex];
        const q = sense && toneItem({ id: it.senseId ?? `n${i}`, hanzi: it.word.hanzi, meaning: sense.meaning.es, pinyin: sense.pinyin });
        return q ? [q] : [];
      }),
    [lesson],
  );
  const session = usePracticeSession({ initial: items, card: identity, signedIn, record: "time" });
  // Lo marcado de la palabra en curso y lo ya contestado de cada posición (para volver atrás).
  const [given, setGiven] = useState<(Tone | null)[]>([]);
  const [done, setDone] = useState<Readonly<Record<number, (Tone | null)[]>>>({});
  const muted = useSyncExternalStore(muteStore.subscribe, muteStore.snapshot, muteStore.serverSnapshot);
  const prefs = useSyncExternalStore(prefsStore.subscribe, prefsStore.snapshot, prefsStore.serverSnapshot);

  const { question: item, index, finished } = session;

  // Al entrar en la palabra suena sola; la pausa evita que suene a medias si se pasa rápido.
  useEffect(() => {
    if (muted || finished || !item) return;
    const timer = setTimeout(() => speakChinese(item.hanzi), 400);
    return () => clearTimeout(timer);
  }, [item, muted, finished]);

  if (!item) {
    return (
      <PracticeEmpty
        xiaomo
        title="No hay palabras para tonos aquí"
        reason="Se saltan las que cambian de tono al hablar (como 你好 o 不是) y las de más de cuatro sílabas. Elige otra fuente."
      />
    );
  }
  if (finished) {
    return (
      <PracticeFinished xiaomo
        summary={firstTrySummary({ total: session.total, missed: session.firstMisses.length, verb: "oírlas", qualifier: "con todos los tonos bien a la primera" })}
        primary={null}
      >
        <MissedWords misses={session.firstMisses} />
      </PracticeFinished>
    );
  }

  const checked = index in done;
  const current = checked ? done[index] : given.length === item.answer.length ? given : item.answer.map(() => null);
  const grade = gradeTones(item.answer, current);
  const ready = current.every((t) => t !== null);

  const toggleMute = () => {
    if (!muted) stopChinese();
    muteStore.set(!muted);
  };
  const cycleRate = () => prefsStore.set({ ...prefs, audioRate: RATES[(RATES.indexOf(prefs.audioRate) + 1) % RATES.length] });

  const check = (answers: (Tone | null)[]) => {
    setDone({ ...done, [index]: answers });
    session.answer(allRight(gradeTones(item.answer, answers)));
  };

  const choose = (syllable: number, tone: Tone) => {
    if (checked) return;
    session.touch();
    const answers = current.map((t, i) => (i === syllable ? tone : t));
    setGiven(answers);
    // Una sola sílaba: no hay nada más que decidir.
    if (item.syllables.length === 1) check(answers);
  };

  const back = () => {
    session.back();
    setGiven([]);
  };
  const next = () => {
    if (session.next()) setGiven([]);
  };

  return (
    <PracticeFrame>
      <PracticeHeader title={lesson.title} index={index} count={session.count}>
        <Button variant="outline" size="icon" aria-label="Escuchar la palabra" onClick={() => speakChinese(item.hanzi)}>
          <Volume2 />
        </Button>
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
      <PracticeBody prompt="Elige el tono de cada sílaba" retry={false} promptHidden>
        <div className="flex flex-col items-center gap-2 pt-4 text-center">
          {session.isRetry && !checked && <RetryHint />}
          {!checked && !session.isRetry && <p className="text-sm text-muted-foreground">Escucha y elige el tono de cada sílaba.</p>}
          <p className="text-lg">{item.meaning}</p>
        </div>

        <div className="flex flex-col gap-4">
          {item.syllables.map((syllable, s) => (
            <fieldset key={s} className="flex items-center gap-3">
              <legend className="sr-only">Sílaba {s + 1}: {syllable}</legend>
              <span lang="zh-Latn" aria-hidden className="w-16 shrink-0 text-xl font-medium">{syllable}</span>
              <div className="grid flex-1 grid-cols-5 gap-2">
                {TONES.map((tone) => {
                  const state = answerState({ checked, isAnswer: item.answer[s] === tone, chosen: current[s] === tone });
                  return (
                    <AnswerOption
                      key={tone}
                      state={state}
                      pressed={current[s] === tone}
                      onClick={() => choose(s, tone)}
                      label={`Tono ${NAME[tone]}`}
                      className={cn("h-14 min-h-0 p-0", state === "right" && TONE_COLOR[tone], state === "wrong" && ANSWER_TONE.wrong.text)}
                    >
                      <ToneCurve tone={tone} className="h-6 w-8" />
                    </AnswerOption>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
      </PracticeBody>
      {checked ? (
        <FeedbackPanel
          xiaomo
          result={allRight(grade) ? "right" : "wrong"}
          title={allRight(grade) ? "¡Bien!" : `${grade.filter(Boolean).length} de ${grade.length} sílabas bien`}
          actionLabel={session.isLast ? "Terminar" : "Siguiente palabra"}
          onAction={next}
          onBack={index > 0 ? back : undefined}
          backLabel="Palabra anterior"
        >
          <p lang="zh-Hans" className="font-hanzi text-3xl">{item.hanzi}</p>
          <ToneText pinyin={item.pinyin} colored className="text-xl" />
          {!allRight(grade) && <p className="mt-1 text-sm text-muted-foreground">El tono correcto de cada sílaba está marcado arriba. Esta vuelve al final.</p>}
        </FeedbackPanel>
      ) : (
        <div className="sticky bottom-0 z-10 border-t border-border bg-background/95 backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3 sm:px-6">
            {index > 0 && (
              <Button variant="outline" size="icon-lg" aria-label="Palabra anterior" onClick={back}>
                <ArrowLeft />
              </Button>
            )}
            <Button size="lg" className="flex-1" onClick={() => check(current)} disabled={!ready || item.syllables.length === 1}>
              {item.syllables.length === 1 ? "Elige un tono" : "Comprobar"}
            </Button>
          </div>
        </div>
      )}
    </PracticeFrame>
  );
}

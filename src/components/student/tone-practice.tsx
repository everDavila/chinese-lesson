"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import { speakChinese } from "@/lib/speech";
import { allRight, gradeTones, toneItem, TONES, type Tone, type ToneItem } from "@/lib/tone-quiz";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { ToneCurve } from "./tone-curves";
import { TONE_COLOR, ToneText } from "./tone-text";
import { AnswerOption, answerState } from "./practice/answer-option";
import { ANSWER_TONE } from "./practice/answer-tone";
import { itemsById, PracticeResults, REINFORCE_TITLE } from "./practice/practice-results";
import { PracticeBody, PracticeEmpty, PracticeFrame, PracticeHeader, PracticeActionBar } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";
import type { MixedStep } from "./practice/mixed-step";
import { AutoAudioToggle, VoiceRateButton, useAutoMuted } from "./practice/audio-controls";

// Ejercicio «Tonos»: se oye la palabra (con su significado como pista) y se
// elige el tono de cada sílaba sobre el pinyin sin marcas. Palabras de una sola
// sílaba se corrigen al tocar; las demás con «Comprobar». Al corregir sube el
// panel con la palabra y su pinyin coloreado, y se puede volver a las ya
// contestadas. El recorrido y los colores vienen de practice/. No guarda avance
// por palabra (`record: "time"`): el tono no es lo mismo que reconocer la palabra,
// y mezclarlos movería el repaso sin motivo; solo suma tiempo a la sesión.

const NAME: Record<Tone, string> = { 1: "primero, plano", 2: "segundo, sube", 3: "tercero, baja y sube", 4: "cuarto, baja", 5: "neutro" };
const identity = (item: ToneItem) => item;

export function TonePractice({ lesson, signedIn = false, step }: { lesson: Lesson; signedIn?: boolean; step?: MixedStep }) {
  const items = useMemo<ToneItem[]>(
    () =>
      lesson.items.flatMap((it, i) => {
        const sense = it.word.senses[it.senseIndex];
        const q = sense && toneItem({ id: it.senseId ?? `n${i}`, hanzi: it.word.hanzi, meaning: sense.meaning.es, pinyin: sense.pinyin });
        return q ? [q] : [];
      }),
    [lesson],
  );
  const session = usePracticeSession({ initial: items, card: identity, signedIn, exercise: "tonos", record: "time", step });
  // Lo marcado de la palabra en curso y lo ya contestado de cada posición (para volver atrás).
  const [given, setGiven] = useState<(Tone | null)[]>([]);
  const [done, setDone] = useState<Readonly<Record<number, (Tone | null)[]>>>({});
  const muted = useAutoMuted();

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
    const { onReinforce, ...results } = session.results;
    return (
      <PracticeResults
        {...results}
        // Lo contestado se guarda por posición: el refuerzo empieza en blanco.
        onReinforce={() => {
          setDone({});
          onReinforce();
        }}
        rows={session.cards}
        items={itemsById(lesson)}
        qualifier="con todos los tonos bien a la primera"
        more={null}
      />
    );
  }

  const checked = index in done;
  const current = checked ? done[index] : given.length === item.answer.length ? given : item.answer.map(() => null);
  const grade = gradeTones(item.answer, current);
  const ready = current.every((t) => t !== null);


  const check = (answers: (Tone | null)[]) => {
    setDone({ ...done, [index]: answers });
    session.answer(allRight(gradeTones(item.answer, answers)), { kind: "tone", chosen: answers.join("-"), expected: item.answer.join("-") });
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
    session.next();
    setGiven([]);
  };

  return (
    <PracticeFrame>
      <PracticeHeader title={session.reinforcing ? REINFORCE_TITLE : lesson.title} index={session.shown.index} count={session.shown.count}>
        <Button variant="outline" size="icon" aria-label="Escuchar la palabra" onClick={() => speakChinese(item.hanzi)}>
          <Volume2 />
        </Button>
        <VoiceRateButton />
        <AutoAudioToggle />
      </PracticeHeader>
      <PracticeBody prompt="Elige el tono de cada sílaba" promptHidden>
        <div className="flex flex-col items-center gap-2 pt-4 text-center">
          {!checked && <p className="text-sm text-muted-foreground">Escucha y elige el tono de cada sílaba.</p>}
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
          result={allRight(grade) ? "right" : "wrong"}
          title={allRight(grade) ? "¡Bien!" : `${grade.filter(Boolean).length} de ${grade.length} sílabas bien`}
          actionLabel={session.isLast ? "Terminar" : "Siguiente palabra"}
          onAction={next}
          onBack={index > 0 ? back : undefined}
          backLabel="Palabra anterior"
          report={{
            signedIn,
            target: {
              exercise: "tonos",
              itemId: item.id,
              question: `Elige el tono de cada sílaba: ${item.hanzi} · ${item.meaning}`,
              expected: item.pinyin,
              answer: item.syllables.map((syllable, s) => `${syllable}${current[s] ?? "?"}`).join(" "),
              correct: allRight(grade),
            },
          }}
        >
          <p lang="zh-Hans" className="font-hanzi text-3xl">{item.hanzi}</p>
          <ToneText pinyin={item.pinyin} colored className="text-xl" />
          {!allRight(grade) && <p className="mt-1 text-sm text-muted-foreground">El tono correcto de cada sílaba está marcado arriba.</p>}
        </FeedbackPanel>
      ) : (
        <PracticeActionBar>
          {index > 0 && (
            <Button variant="outline" size="icon-lg" aria-label="Palabra anterior" onClick={back}>
              <ArrowLeft />
            </Button>
          )}
          <Button size="lg" className="flex-1" onClick={() => check(current)} disabled={!ready || item.syllables.length === 1}>
            {item.syllables.length === 1 ? "Elige un tono" : "Comprobar"}
          </Button>
        </PracticeActionBar>
      )}
    </PracticeFrame>
  );
}

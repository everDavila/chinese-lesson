"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, judgePinyin, normalizeTyped, type PinyinCard, type PinyinVerdict } from "@/lib/pinyin-answer";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { HanziCells } from "@/components/hanzi/hanzi-cells";
import { ToneText } from "./tone-text";
import { ANSWER_TONE } from "./practice/answer-tone";
import { itemsById, PracticeResults, REINFORCE_TITLE } from "./practice/practice-results";
import { PracticeBody, PracticeEmpty, PracticeFrame, PracticeHeader, nextLabel } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";
import { ReplayButton } from "./practice/word-result";
import { ExampleSentence, pickExample } from "./practice/example-sentence";

// Ejercicio «Pinyin»: se ve la palabra (y su significado, por si hay homógrafos) y
// se escribe su pinyin, con marcas de tono o con números («ni3hao3»). Es
// reconocimiento; el recorrido, el registro y los colores vienen de practice/.
// Letras bien con el tono mal cuenta como fallo, pero avisa de que fue el tono.
// Aquí va lo propio: el campo de texto y su corrección.
// Feedback: lo que escribiste se queda en el campo (verde o rojo) y la tarjeta muestra el
// pinyin correcto con su audio. El panel solo dice el resultado.

const identity = (card: PinyinCard) => card;

export function PinyinGame({ lesson, signedIn = false }: { lesson: Lesson; signedIn?: boolean }) {
  const initial = useMemo<PinyinCard[]>(
    () =>
      buildQuestions(
        lesson.items.map((it, i) => {
          const sense = it.word.senses[it.senseIndex];
          return { id: it.senseId ?? `n${i}`, hanzi: it.word.hanzi, pinyin: sense?.pinyin ?? "", meaning: sense?.meaning.es ?? "" };
        }),
      ),
    [lesson],
  );
  // La oración de cada palabra, para mostrarla al responder (regla: siempre en contexto).
  const examples = useMemo(() => new Map(lesson.items.map((it, i) => [it.senseId ?? `n${i}`, pickExample(it.word.senses[it.senseIndex]?.sentences)])), [lesson]);
  const session = usePracticeSession({ initial, card: identity, signedIn, exercise: "pinyin" });
  const [typed, setTyped] = useState("");
  const [verdict, setVerdict] = useState<PinyinVerdict | null>(null);

  const card = session.question;
  if (!card) return <PracticeEmpty title="No hay palabras con pinyin" reason="Estas palabras no tienen pinyin guardado. Elige otra fuente." />;
  if (session.finished) return <PracticeResults {...session.results} rows={session.cards} items={itemsById(lesson)} />;

  const checked = verdict !== null;
  const right = verdict === "right";
  const example = examples.get(card.id);

  const check = () => {
    if (checked || !typed.trim()) return;
    const result = judgePinyin(typed, card.pinyin);
    setVerdict(result);
    session.answer(result === "right", { kind: result === "tones" ? "tone" : "syllable", chosen: normalizeTyped(typed), expected: card.pinyin });
  };
  const next = () => {
    session.next();
    setTyped("");
    setVerdict(null);
  };

  return (
    <PracticeFrame>
      <PracticeHeader title={session.reinforcing ? REINFORCE_TITLE : lesson.title} index={session.index} count={session.count} />
      <PracticeBody prompt="Escribe el pinyin">
        <div className="relative rounded-xl border border-border bg-card px-4 py-6 text-center">
          <div className="relative">
            <HanziCells hanzi={card.hanzi} />
            {checked && (
              <p className="mt-2 text-2xl">
                <span className="sr-only">Se escribe: </span>
                <ToneText pinyin={card.pinyin} colored />
              </p>
            )}
            {card.meaning && <p className={cn("mt-2 text-muted-foreground", checked && "px-10")}>{card.meaning}</p>}
            {checked && <ReplayButton text={card.hanzi} label={`Oír ${card.pinyin} otra vez`} />}
          </div>
          {checked && example && <ExampleSentence word={card} sentence={example} className="mt-4 border-t border-border pt-3" />}
        </div>
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            check();
          }}
        >
          <label htmlFor="pinyin-answer" className="sr-only">Pinyin</label>
          <input
            id="pinyin-answer"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            readOnly={checked}
            autoFocus
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            inputMode="text"
            placeholder="nǐhǎo o ni3hao3"
            className={cn(
              "min-h-14 w-full rounded-xl border-2 bg-card px-4 text-center text-2xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              !checked && "border-input",
              checked && ANSWER_TONE[right ? "right" : "wrong"].surface,
            )}
          />
          {!checked && <p className="text-center text-sm text-muted-foreground">Pon el tono con la marca (ǎ) o con un número después de la sílaba (ni3). La ü se escribe v.</p>}
          {!checked && <Button type="submit" size="lg" disabled={!typed.trim()}>Comprobar</Button>}
        </form>
      </PracticeBody>
      {checked && (
        <FeedbackPanel
          result={right ? "right" : "wrong"}
          title={right ? "¡Bien!" : verdict === "tones" ? "Casi: el tono" : "No era así"}
          actionLabel={nextLabel(session.isLast)}
          onAction={next}
          report={{
            signedIn,
            target: { exercise: "pinyin", itemId: card.id, question: `Escribe el pinyin: ${card.hanzi} · ${card.meaning}`, expected: card.pinyin, answer: typed, correct: right },
          }}
        />
      )}
    </PracticeFrame>
  );
}

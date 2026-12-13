"use client";

import { useMemo, useState } from "react";
import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, judgePinyin, type PinyinCard, type PinyinVerdict } from "@/lib/pinyin-answer";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { ToneText } from "./tone-text";
import { HanziCells } from "@/components/hanzi/hanzi-cells";
import { ANSWER_TONE } from "./practice/answer-tone";
import { PracticeBody, PracticeEmpty, MissedWords, PracticeFinished, PracticeFrame, firstTrySummary, PracticeHeader, nextLabel } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";

// Ejercicio «Pinyin»: se ve la palabra (y su significado, por si hay homógrafos) y
// se escribe su pinyin, con marcas de tono o con números («ni3hao3»). Es
// reconocimiento; el recorrido, el registro y los colores vienen de practice/.
// Letras bien con el tono mal cuenta como fallo, pero avisa de que fue el tono.
// Aquí va lo propio: el campo de texto y su corrección.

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
  const session = usePracticeSession({ initial, card: identity, signedIn });
  const [typed, setTyped] = useState("");
  const [verdict, setVerdict] = useState<PinyinVerdict | null>(null);

  const card = session.question;
  if (!card) return <PracticeEmpty title="No hay palabras con pinyin" reason="Estas palabras no tienen pinyin guardado. Elige otra fuente." />;
  if (session.finished) return <PracticeFinished summary={firstTrySummary({ total: session.total, missed: session.firstMisses.length })}><MissedWords misses={session.firstMisses} /></PracticeFinished>;

  const checked = verdict !== null;
  const right = verdict === "right";

  const check = () => {
    if (checked || !typed.trim()) return;
    const result = judgePinyin(typed, card.pinyin);
    setVerdict(result);
    session.answer(result === "right");
  };
  const next = () => {
    if (!session.next()) return;
    setTyped("");
    setVerdict(null);
  };

  return (
    <PracticeFrame>
      <PracticeHeader title={lesson.title} index={session.index} count={session.count} />
      <PracticeBody prompt="Escribe el pinyin" retry={session.isRetry && !checked}>
        <div className="rounded-xl border border-border bg-card px-4 py-6 text-center">
          <HanziCells hanzi={card.hanzi} />
          {card.meaning && <p className="mt-2 text-muted-foreground">{card.meaning}</p>}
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
          <p className="text-center text-sm text-muted-foreground">Pon el tono con la marca (ǎ) o con un número después de la sílaba (ni3). La ü se escribe v.</p>
          {!checked && <Button type="submit" size="lg" disabled={!typed.trim()}>Comprobar</Button>}
        </form>
      </PracticeBody>
      {checked && (
        <FeedbackPanel
          xiaomo
          result={right ? "right" : "wrong"}
          title={right ? "¡Bien!" : verdict === "tones" ? "Casi: el tono" : "Era esta"}
          actionLabel={nextLabel(session.isLast)}
          onAction={next}
        >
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

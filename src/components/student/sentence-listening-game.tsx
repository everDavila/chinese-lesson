"use client";

import "./listening-game.css";
import "./sentence-listening-game.css";
import { useEffect, useState } from "react";
import { Volume2 } from "lucide-react";
import type { Lesson } from "@/lib/lesson-types";
import type { SentenceQuestion } from "@/lib/listen-sentence";
import { moveAnswer } from "@/lib/reorder";
import { comparePhrase, type Ink, wordParts } from "@/lib/sentence-compare";
import { findHanzi, findPinyin } from "@/lib/sentence-highlight";
import { stopChinese, whenAudioReady } from "@/lib/speech";
import { FeedbackPanel } from "./feedback-panel";
import { answerState } from "./practice/answer-option";
import { AutoAudioToggle, useAutoMuted, VoiceRateButton } from "./practice/audio-controls";
import { Marked } from "./practice/example-sentence";
import { MixedText, NotebookOption } from "./practice/notebook";
import { itemsById, PracticeResults } from "./practice/practice-results";
import { nextLabel, PracticeEmpty, PracticeFrame, PracticeHeader } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";
import { useVoice, VoiceDrop } from "./practice/voice-drop";

// Ejercicio «Escucha la frase»: suena una frase y se elige qué significa entre tres traducciones.
// Entrena entender de oído una frase entera; por eso el chino no se ve hasta responder. Las
// preguntas llegan armadas del servidor (src/lib/listen-sentence.ts). Acertar o fallar
// cuenta para la palabra de la que es la frase, como en los demás ejercicios.
// Al fallar, la que sonó y la elegida quedan frente a frente, con lo que cambia en tinta y audio en las dos, y el
// panel dice la palabra que las distingue (D42). La forma es la de «Escuchar»: al corregir no se mueve nada.

/** Tamaño de las tres respuestas: el mismo, según la más larga. */
const sizeOf = (longest: number) => (longest > 58 ? "long" : longest > 36 ? "mid" : undefined);

export function SentenceListeningGame({ lesson, questions, signedIn = false, more }: { lesson: Lesson; questions: readonly SentenceQuestion[]; signedIn?: boolean; /** Para seguir al terminar; por defecto, «N palabras más». */ more?: React.ReactNode }) {
  const session = usePracticeSession({ initial: questions, card: (q: SentenceQuestion) => q.card, signedIn, exercise: "frases", reorder: (q) => ({ ...q, options: moveAnswer(q.options) }) });
  const [chosen, setChosen] = useState<string | null>(null);
  const muted = useAutoMuted();
  const { say, playing } = useVoice();
  const { question, finished } = session;

  useEffect(() => {
    if (muted || finished || !question) return;
    let cancel = () => {};
    const timer = setTimeout(() => { cancel = whenAudioReady(() => say(question.card.zh)); }, 400);
    return () => {
      clearTimeout(timer);
      cancel();
    };
  }, [question, muted, finished, say]);
  useEffect(() => stopChinese, []);

  if (!question) return <PracticeEmpty title="No hay frases" reason="Estas palabras aún no tienen frases de ejemplo. Elige otra fuente." />;
  if (finished) {
    return (
      <PracticeResults
        {...session.results}
        rows={session.cards.map((c) => ({ id: c.id, hanzi: c.zh, meaning: c.es, wide: true }))}
        items={itemsById(lesson)}
        nouns={["frase", "frases"]}
        more={more}
      />
    );
  }

  const { card, options } = question;
  const checked = chosen !== null;
  const right = chosen === card.zh;
  const whole = card.tiles.includes(card.hanzi) ? wordParts(card, (t) => t === card.hanzi) : null;
  const picked = options.find((o) => o.zh === chosen);

  const pick = (zh: string) => {
    if (checked) return;
    setChosen(zh);
    session.answer(zh === card.zh, { kind: "meaning" });
  };
  const next = () => {
    stopChinese();
    session.next();
    setChosen(null);
  };

  return (
    <PracticeFrame>
      <PracticeHeader title={session.reinforcing ? "Frases para reforzar" : lesson.title} index={session.shown.index} count={session.shown.count} notebook />
      <main className="oir oir-frases">
        <section className="oir-ask">
          {!picked ? (
            <>
              <VoiceDrop playing={playing} onSay={() => say(card.zh)} />
              <div className="oir-q">
                <h1>{muted ? "Toca para oír la frase" : "¿Qué significa lo que oyes?"}</h1>
                <VoiceRateButton />
                <AutoAudioToggle />
              </div>
            </>
          ) : right ? (
            <Phrase zh={whole ? <Words parts={whole} /> : <Marked text={card.zh} span={findHanzi(card.zh, card.hanzi)} className="" />} pinyin={<Marked text={card.zhPinyin} span={findPinyin(card.zhPinyin, card.pinyin)} className="" />} text={card.zh} onSay={say} />
          ) : (
            <>
              <Compared label="Sonó" mine={card} other={picked} onSay={say} />
              <Compared label="Elegiste" mine={picked} other={card} onSay={say} />
            </>
          )}
        </section>
        {/* Una debajo de otra: son frases, no palabras. */}
        <ul className="oir-opts" data-size={sizeOf(Math.max(...options.map((o) => o.es.length)))}>
          {options.map((o) => (
            <li key={o.zh}>
              <NotebookOption state={answerState({ checked, isAnswer: o.zh === card.zh, chosen: chosen === o.zh })} pressed={chosen === o.zh} onClick={() => pick(o.zh)}>
                <span className="cua-main">{o.es}</span>
              </NotebookOption>
            </li>
          ))}
        </ul>
      </main>
      {picked ? (
        <FeedbackPanel
          compact
          result={right ? "right" : "wrong"}
          title={right ? "¡Bien!" : picked.key ? <MixedText text={`La clave: ${picked.key.hanzi} es «${picked.key.meaning}».`} /> : "No era esa"}
          actionLabel={nextLabel(session.isLast)}
          onAction={next}
          report={{ signedIn, target: { exercise: "frases", itemId: card.id, question: `¿Qué significa lo que oyes? ${card.zh}`, expected: card.es, answer: picked.es, correct: right } }}
        />
      ) : (
        <div className="cua-gap" aria-hidden />
      )}
    </PracticeFrame>
  );
}

type Compare = Parameters<typeof comparePhrase>[0];

/** Una de las dos frases al fallar: en tinta lo que la otra no tiene. */
function Compared({ label, mine, other, onSay }: { label: string; mine: Compare; other: Compare; onSay: (text: string) => void }) {
  const { zh, pinyin } = comparePhrase(mine, other);
  return <Phrase label={label} zh={<Words parts={zh} />} pinyin={<Inked parts={pinyin} />} text={mine.zh} onSay={onSay} />;
}

const Inked = ({ parts }: { parts: readonly Ink[] }) => parts.map((p, i) => (p.ink ? <strong key={i}>{p.text}</strong> : p.text));

/** El chino, palabra por palabra: ninguna se parte entre renglones. */
const Words = ({ parts }: { parts: readonly Ink[] }) => (parts.length === 1 ? <strong>{parts[0].text}</strong> : parts.map((p, i) => (p.ink ? <strong key={i} className="cua-zh">{p.text}</strong> : <span key={i} className="cua-zh">{p.text}</span>)));

/** Una frase con su pinyin: se toca para oírla. */
function Phrase({ label, zh, pinyin, text, onSay }: { label?: string; zh: React.ReactNode; pinyin: React.ReactNode; text: string; onSay: (text: string) => void }) {
  const n = Array.from(text).length;
  return (
    <button type="button" className="oir-phrase" data-size={n > 15 ? "long" : undefined} onClick={() => onSay(text)}>
      <span className="min-w-0">
        {label && <span className="oir-label">{label}<span className="sr-only">: </span></span>}
        <span lang="zh-Hans" className="oir-zh">{zh}</span>
        <span lang="zh-Latn" className="oir-py">{pinyin}</span>
      </span>
      <span className="oir-say"><Volume2 className="size-5" aria-hidden /><span className="sr-only">Oír</span></span>
    </button>
  );
}

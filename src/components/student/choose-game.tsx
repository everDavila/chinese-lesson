"use client";

import { useMemo, useState } from "react";
import { wrongOption } from "@/lib/answer-memory";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, type ChooseCard, type ChooseQuestion } from "@/lib/choose";
import { seedFrom, seededRng } from "@/lib/pairing";
import { missHelp, splitMeaning } from "@/lib/choose-text";
import { FeedbackPanel } from "./feedback-panel";
import { ToneText } from "./tone-text";
import { answerState } from "./practice/answer-option";
import { MixedText, NotebookCells, NotebookOption, NotebookSay, NotebookSheet } from "./practice/notebook";
import { itemsById, PracticeResults, REINFORCE_TITLE } from "./practice/practice-results";
import { PracticeEmpty, PracticeFrame, PracticeHeader, nextLabel } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";
import type { MixedStep } from "./practice/mixed-step";
import { PinyinToggle } from "./practice/word-result";
import { moveAnswer } from "@/lib/reorder";
import { ExampleSentence, pickExample } from "./practice/example-sentence";

// Ejercicio «Elegir» (multi opción): se ve la palabra y se elige su significado, o
// se lee el significado y se elige su hanzi (se alternan). Como Escuchar y Completar,
// es reconocimiento con apoyo (opciones); el recorrido, el registro y los colores
// vienen de practice/. Aquí solo va la pregunta y cómo se ve cada opción.
// Es una hoja de cuaderno (practice/notebook.tsx; aprobada el 2026-12-28): la palabra en su casilla
// y las respuestas en una cuadrícula. Al corregir no se mueve nada: la correcta en verde, la tuya en
// rojo con lo que de verdad es, y el panel dice algo que ayuda a no confundirlas.

/** Tamaño de un significado en su casilla, según lo largo que es. */
const sizeOf = (text: string) => (text.length > 38 ? "xlong" : text.length > 26 ? "long" : text.length > 14 ? "mid" : undefined);
/** Tope del significado cuando es la pregunta, en px. */
const capOf = (text: string) => (text.length > 26 ? 30 : text.length > 14 ? 40 : 76);

export function ChooseGame({ lesson, signedIn = false, seed = 0, questions, step, ask }: {
  lesson: Lesson;
  signedIn?: boolean;
  seed?: number;
  /** Preguntas ya armadas («Mis errores»: la palabra con la que la confundes siempre está entre las opciones). */
  questions?: ChooseQuestion[];
  step?: MixedStep;
  /** Solo se pregunta por estas; las demás dan las opciones falsas. */
  ask?: readonly string[];
}) {
  const initial = useMemo<ChooseQuestion[]>(() => {
    if (questions) return questions;
    const cards: ChooseCard[] = lesson.items.map((it, i) => {
      const sense = it.word.senses[it.senseIndex];
      return { id: it.senseId ?? `n${i}`, hanzi: it.word.hanzi, pinyin: sense?.pinyin ?? "", meaning: sense?.meaning.es ?? "" };
    });
    const all = buildQuestions(cards, seededRng(seedFrom(cards.map((c) => c.id).join(",")) + seed));
    return ask ? all.filter((q) => ask.includes(q.card.id)) : all;
  }, [lesson, seed, questions, ask]);
  // La oración de cada palabra, para mostrarla al responder (regla: siempre en contexto).
  const examples = useMemo(() => new Map(lesson.items.map((it, i) => [it.senseId ?? `n${i}`, pickExample(it.word.senses[it.senseIndex]?.sentences)])), [lesson]);
  const nuances = useMemo(() => new Map(lesson.items.map((it, i) => [it.senseId ?? `n${i}`, it.word.senses[it.senseIndex]?.nuance?.es])), [lesson]);
  const session = usePracticeSession({ initial, card: (q: ChooseQuestion) => q.card, signedIn, exercise: "elegir", step, reorder: (q) => ({ ...q, options: moveAnswer(q.options) }) });
  const [chosen, setChosen] = useState<string | null>(null);
  const [showPinyin, setShowPinyin] = useState(false);

  const { question } = session;
  if (!question) return <PracticeEmpty reason="Elegir necesita varias palabras con significados distintos para ofrecer opciones. Elige otra fuente." />;
  if (session.finished) return <PracticeResults {...session.results} rows={session.cards} items={itemsById(lesson)} />;

  const { card, options, direction } = question;
  const toMeaning = direction === "hanzi-meaning";
  const checked = chosen !== null;
  const right = chosen === card.id;
  const prompt = toMeaning ? "¿Qué significa?" : "¿Cuál es la palabra?";
  const example = examples.get(card.id);
  const picked = options.find((o) => o.id === chosen);
  const { main, rest } = splitMeaning(card.meaning);

  const pick = (option: ChooseCard) => {
    if (checked) return;
    setChosen(option.id);
    session.answer(option.id === card.id, wrongOption(card, option));
  };
  const next = () => {
    session.next();
    setChosen(null);
  };

  return (
    <PracticeFrame>
      <PracticeHeader title={session.reinforcing ? REINFORCE_TITLE : lesson.title} index={session.shown.index} count={session.shown.count} notebook>
        <PinyinToggle on={showPinyin} onChange={setShowPinyin} />
      </PracticeHeader>
      <NotebookSheet
        done={checked}
        options={{ count: options.length, longest: toMeaning ? undefined : Math.max(...options.map((o) => Array.from(o.hanzi).length)) }}
        ask={
          checked ? (
            <>
              <h1 className="sr-only">{prompt}</h1>
              <div className="cua-line">
                <div className="cua-word">
                  {toMeaning ? (
                    <>
                      <NotebookCells hanzi={card.hanzi} />
                      <span className="cua-pin" data-long={Array.from(card.hanzi).length > 2 || undefined}><ToneText pinyin={card.pinyin} colored /></span>
                    </>
                  ) : (
                    <p className="cua-was" data-long={main.length > 14 || undefined}>{main}</p>
                  )}
                </div>
                <NotebookSay text={card.hanzi} label={`Oír ${card.pinyin} otra vez`} />
              </div>
              {example && <ExampleSentence word={card} sentence={example} notebook />}
            </>
          ) : (
            <>
              {toMeaning ? (
                <div className="cua-stage"><NotebookCells hanzi={card.hanzi} empty={4} /></div>
              ) : (
                <div className="cua-mean" style={{ ["--w" as string]: Math.max(...main.split(" ").map((w) => w.length)), ["--cap" as string]: capOf(main) }}>
                  <p data-testid="meaning">{main}</p>
                  {rest && <p>{rest}</p>}
                </div>
              )}
              <div className="cua-q">
                <h1>{prompt}</h1>
                {toMeaning && showPinyin && <ToneText pinyin={card.pinyin} colored={false} className="text-lg text-muted-foreground" />}
              </div>
            </>
          )
        }
      >
        {options.map((o) => {
          const state = answerState({ checked, isAnswer: o.id === card.id, chosen: chosen === o.id });
          const meaning = splitMeaning(o.meaning);
          const marked = state === "right" || state === "wrong";
          return (
            <li key={o.id}>
              <NotebookOption state={state} pressed={chosen === o.id} onClick={() => pick(o)} hanzi={!toMeaning}>
                {toMeaning ? (
                  <>
                    <span className="cua-main" data-size={sizeOf(meaning.main)}><MixedText text={meaning.main} /></span>
                    {/* La que elegiste mal dice de quién es ese significado: ahí está lo que enseña el fallo. */}
                    {state === "wrong" ? (
                      <span className="cua-owner" style={{ ["--n" as string]: Array.from(o.hanzi).length }}>es <b lang="zh-Hans">{o.hanzi}</b> <ToneText pinyin={o.pinyin} colored /></span>
                    ) : (
                      meaning.rest && meaning.main.length <= 38 && <span className="cua-rest"><MixedText text={meaning.rest} /></span>
                    )}
                  </>
                ) : (
                  <>
                    <span className="cua-hanzi">{o.hanzi}</span>
                    {(marked || showPinyin) && (
                      <span className="cua-note" lang="es"><ToneText pinyin={o.pinyin} colored={marked} />{state === "wrong" && ` · es «${meaning.main}»`}</span>
                    )}
                  </>
                )}
              </NotebookOption>
            </li>
          );
        })}
      </NotebookSheet>
      {!checked && <div className="cua-gap" aria-hidden />}
      {checked && picked && (
        <FeedbackPanel
          compact
          result={right ? "right" : "wrong"}
          title={right ? "¡Bien!" : <MixedText text={missHelp(card, picked, nuances.get(card.id), nuances.get(picked.id))} />}
          actionLabel={nextLabel(session.isLast)}
          onAction={next}
          report={{
            signedIn,
            target: {
              exercise: "elegir",
              itemId: card.id,
              question: toMeaning ? `¿Qué significa? ${card.hanzi}` : `¿Cuál es la palabra? ${card.meaning}`,
              expected: toMeaning ? card.meaning : `${card.hanzi} ${card.pinyin}`,
              answer: options.filter((o) => o.id === chosen).map((o) => (toMeaning ? o.meaning : `${o.hanzi} ${o.pinyin}`)).join(""),
              correct: right,
            },
          }}
        />
      )}
    </PracticeFrame>
  );
}

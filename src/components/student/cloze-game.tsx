"use client";

import "./cloze-game.css";
import { Fragment, useLayoutEffect, useMemo, useRef, useState } from "react";
import { wrongOption } from "@/lib/answer-memory";
import { splitMeaning } from "@/lib/choose-text";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, clozeHelp, NOTE_MAX, OPTION_COUNT, sentenceChunks, type ClozeCard, type ClozeQuestion } from "@/lib/cloze";
import { seedFrom, seededRng } from "@/lib/pairing";
import { findPinyin, findTranslation } from "@/lib/sentence-highlight";
import type { ClozeMaterial } from "@/lib/student-practice";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { ToneText } from "./tone-text";
import { answerState } from "./practice/answer-option";
import { Marked } from "./practice/example-sentence";
import { MixedText, NotebookOption, NotebookSay } from "./practice/notebook";
import { itemsById, PracticeResults, REINFORCE_TITLE } from "./practice/practice-results";
import { PracticeEmpty, PracticeFrame, PracticeHeader, nextLabel } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";
import { PinyinToggle } from "./practice/word-result";
import { moveAnswer } from "@/lib/reorder";

// Ejercicio «Completar»: una frase de ejemplo con la palabra tapada; se elige
// cuál va en el hueco. Es reconocimiento con apoyo (opciones); el recorrido, el
// registro y los colores vienen de practice/. Sobre la hoja de cuaderno (D35): la frase manda y su
// hueco mide lo que la opción más larga, así no delata la respuesta. Al responder, la palabra correcta
// va de su casilla a su sitio en la frase; la tuya, si fallaste, dice qué significa.

export function ClozeGame({ lesson, signedIn = false, seed = 0, material }: { lesson: Lesson; signedIn?: boolean; seed?: number; /** Del servidor: el tipo de cada palabra y otras ya vistas. */ material?: ClozeMaterial }) {
  const initial = useMemo<ClozeQuestion[]>(() => {
    const cards: ClozeCard[] = lesson.items.map((it, i) => {
      const sense = it.word.senses[it.senseIndex];
      const id = it.senseId ?? `n${i}`;
      return {
        id,
        hanzi: it.word.hanzi,
        pinyin: sense?.pinyin ?? "",
        meaning: sense?.meaning.es ?? "",
        sentences: sense?.sentences ?? [],
        classes: material?.classes[id],
      };
    });
    return buildQuestions(cards, seededRng(seedFrom(cards.map((c) => c.id).join(",")) + seed), OPTION_COUNT, material?.extras);
  }, [lesson, seed, material]);
  const nuances = useMemo(() => new Map(lesson.items.map((it, i) => [it.senseId ?? `n${i}`, it.word.senses[it.senseIndex]?.nuance?.es])), [lesson]);
  const session = usePracticeSession({ initial, card: (q: ClozeQuestion) => q.card, signedIn, exercise: "completar", reorder: (q) => ({ ...q, options: moveAnswer(q.options) }) });
  const [chosen, setChosen] = useState<string | null>(null);
  const [showPinyin, setShowPinyin] = useState(false);
  const sheet = useRef<HTMLElement>(null);

  // La palabra correcta sale de su casilla y llega al hueco.
  useLayoutEffect(() => {
    if (!chosen || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const from = sheet.current?.querySelector(".cua-opt[data-state=right] .cua-hanzi");
    const to = sheet.current?.querySelector<HTMLElement>(".com-word");
    if (!from || !to) return;
    const [a, b] = [from.getBoundingClientRect(), to.getBoundingClientRect()];
    const scale = parseFloat(getComputedStyle(from).fontSize) / parseFloat(getComputedStyle(to).fontSize);
    const x = a.left + a.width / 2 - (b.left + b.width / 2);
    const y = a.top + a.height / 2 - (b.top + b.height / 2);
    const move = to.animate([{ transform: `translate(${x}px, ${y}px) scale(${scale})` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.7,.2,1)" });
    return () => move.cancel();
  }, [chosen]);

  const { question } = session;
  if (!question) return <PracticeEmpty reason="Completar necesita palabras con una frase de ejemplo y varias distintas para ofrecer opciones. Elige otra fuente." />;
  if (session.finished) return <PracticeResults {...session.results} rows={session.cards} items={itemsById(lesson)} />;

  const { card, options } = question;
  const checked = chosen !== null;
  const right = chosen === card.id;
  const picked = options.find((o) => o.id === chosen);
  const longest = Math.max(...options.map((o) => Array.from(o.hanzi).length));

  const pick = (option: ClozeCard) => {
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
      <PracticeHeader title={session.reinforcing ? REINFORCE_TITLE : lesson.title} index={session.index} count={session.count} notebook>
        <PinyinToggle on={showPinyin} onChange={setShowPinyin} />
      </PracticeHeader>
      <main ref={sheet} className="cua">
        <h1 className="sr-only">Elige la palabra que falta</h1>
        <section className="cua-ask com">
          <ClozeText question={question} longest={longest} done={checked} />
          {/* La misma frase ya corregida, invisible: reserva su alto y al corregir no se mueve ninguna opción. */}
          {!checked && <div className="invisible" aria-hidden inert><ClozeText question={question} longest={longest} done /></div>}
        </section>
        <ul className="cua-opts" style={{ "--rows": Math.ceil(options.length / 2), "--max": Math.max(longest, 2) } as React.CSSProperties}>
          {options.map((o) => {
            const state = answerState({ checked, isAnswer: o.id === card.id, chosen: chosen === o.id });
            const marked = state === "right" || state === "wrong";
            const { main } = splitMeaning(o.meaning);
            return (
              <li key={o.id}>
                <NotebookOption state={state} pressed={chosen === o.id} onClick={() => pick(o)} hanzi>
                  <span className="cua-hanzi">{o.hanzi}</span>
                  {(marked || showPinyin) && (
                    <span className="cua-note" lang="es"><ToneText pinyin={o.pinyin} colored={marked} />{state === "wrong" && main && main.length <= NOTE_MAX && ` · es «${main}»`}</span>
                  )}
                </NotebookOption>
              </li>
            );
          })}
        </ul>
      </main>
      {!checked && <div className="cua-gap" aria-hidden />}
      {checked && picked && (
        <FeedbackPanel
          compact
          result={right ? "right" : "wrong"}
          title={right ? "¡Bien!" : <MixedText text={clozeHelp(card, picked, nuances.get(card.id), nuances.get(picked.id))} />}
          actionLabel={nextLabel(session.isLast)}
          onAction={next}
          report={{
            signedIn,
            target: {
              exercise: "completar",
              itemId: card.id,
              question: `${question.before}＿${question.after} · ${question.sentence.es}`,
              expected: `${card.hanzi} ${card.pinyin}`,
              answer: `${picked.hanzi} ${picked.pinyin}`,
              correct: right,
            },
          }}
        />
      )}
    </PracticeFrame>
  );
}

/** Los signos que siguen al hueco van pegados a él: no empiezan renglón. */
const LEADING_SIGNS = /^[^\p{Script=Han}\p{L}\p{N}]+/u;

/** La frase con su hueco y la traducción; ya respondida (`done`), con la palabra en su sitio, el pinyin y el audio. */
function ClozeText({ question, longest, done }: { question: ClozeQuestion; longest: number; done: boolean }) {
  const { card, sentence, after } = question;
  const chunks = sentenceChunks(question);
  const signs = after.match(LEADING_SIGNS)?.[0] ?? "";
  // Sin los signos que ya van con el hueco.
  const rest = signs ? [chunks.after[0].slice(signs.length), ...chunks.after.slice(1)].filter(Boolean) : chunks.after;
  const size = Array.from(sentence.zh).length;
  return (
    <div className="com-text" data-size={size > 28 ? "xlong" : size > 16 ? "long" : undefined}>
      <p lang="zh-Hans" className="com-zh">
        {chunks.before.map((c, i) => <Fragment key={i}>{c}<wbr /></Fragment>)}
        <span className="whitespace-nowrap">
          <span className="com-gap" data-done={done || undefined} style={{ "--max": longest } as React.CSSProperties}>
            {done ? <span className="com-word">{card.hanzi}</span> : <><span aria-hidden>{"\u3000"}</span><span className="sr-only" lang="es">(hueco)</span></>}
          </span>
          {signs}
        </span>
        {rest.map((c, i) => <Fragment key={i}><wbr />{c}</Fragment>)}
      </p>
      <div className="com-foot">
        <div className={cn(done && "text-pretty")}>
          {done && sentence.pinyin && <p lang="zh-Latn" className="com-py"><Marked text={sentence.pinyin} span={findPinyin(sentence.pinyin, card.pinyin)} className="text-foreground" /></p>}
          {sentence.es && <p lang="es" className="com-es"><Marked text={sentence.es} span={done ? findTranslation(sentence, card.meaning) : null} className="com-mark" /></p>}
        </div>
        {done && <NotebookSay text={sentence.zh} label="Oír la frase otra vez" />}
      </div>
    </div>
  );
}

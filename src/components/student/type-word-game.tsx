"use client";

import "./type-word-game.css";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { RiceLines } from "@/components/hanzi/calligraphy-grid";
import { Button } from "@/components/ui/button";
import { splitMeaning } from "@/lib/choose-text";
import type { Lesson } from "@/lib/lesson-types";
import { displayMeaning } from "@/lib/pairing";
import { splitPinyin } from "@/lib/pinyin";
import { stopChinese } from "@/lib/speech";
import { fillForced, judgeTyped, splitTyped, type TypedPart, type TypeQuestion, undoPick } from "@/lib/type-word";
import { FeedbackPanel } from "./feedback-panel";
import { MixedText, NotebookSay } from "./practice/notebook";
import { itemsById, PracticeResults, REINFORCE_TITLE } from "./practice/practice-results";
import { nextLabel, PracticeEmpty, PracticeFrame, PracticeHeader } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";

// Ejercicio «Teclea la palabra»: una frase con hueco; se recuerda la palabra y se escribe como en un
// teclado chino: primero el pinyin sin tonos y después cada carácter entre los que suenan igual. Con
// teclado chino se escribe la palabra y se salta el segundo paso. Las preguntas llegan armadas del
// servidor (src/lib/type-word.ts).
// El pinyin se corrige al comprobar, no mientras se escribe: si los caracteres aparecieran solos al
// acertar, se podría ir probando.
// Aprobado por Ever el 2026-12-29 (D43): al fallar se señala la sílaba y se dice qué es el carácter elegido;
// fallar el pinyin cuenta como fallo en ese momento, pero se sigue con los caracteres.

/** Lo escrito, ya corregido por sílabas; `sound`: el pinyin era ese. `han`: se escribió con teclado chino. */
type Written = { parts: TypedPart[]; sound: boolean; han: boolean };

/** Desde aquí, la frase va en letra más chica. */
const LONG = 13;

export function TypeWordGame({ lesson, questions, signedIn = false, more }: { lesson: Lesson; questions: readonly TypeQuestion[]; signedIn?: boolean; /** Para seguir al terminar; por defecto, «N palabras más». */ more?: React.ReactNode }) {
  const session = usePracticeSession({ initial: questions, card: (q: TypeQuestion) => q.card, signedIn, exercise: "teclear" });
  const [typed, setTyped] = useState("");
  const [written, setWritten] = useState<Written | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const picker = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const { question } = session;
  const size = question?.syllables.length ?? 0;
  const checked = written !== null && picked.length === size;
  // El campo desaparece al comprobar: el foco pasa a los caracteres y, al final, a «Siguiente».
  const picking = written && !checked ? picked.length : -1;
  useLayoutEffect(() => {
    if (checked) panel.current?.querySelector<HTMLElement>("button:last-of-type")?.focus({ preventScroll: true });
    else if (picking >= 0) picker.current?.focus({ preventScroll: true });
  }, [picking, checked]);
  useEffect(() => stopChinese, []);

  if (!question) return <PracticeEmpty title="No hay frases" reason="Estas palabras aún no tienen frases de ejemplo. Elige otra fuente." />;
  if (session.finished) return <PracticeResults {...session.results} rows={session.cards.map((c) => ({ id: c.id, hanzi: c.hanzi, pinyin: c.pinyin, meaning: c.meaning }))} items={itemsById(lesson)} more={more} />;

  const { card, before, after, syllables, notes } = question;
  const answer = [...card.hanzi];
  const goodChars = picked.join("") === card.hanzi;
  const right = checked && written.sound && goodChars;
  const long = Array.from(card.zh).length - answer.length > LONG;

  // Pone lo elegido y lo que sigue con un solo carácter posible. Al llenarse la palabra, queda corregida.
  const fill = (chosen: readonly string[], sound: boolean) => {
    const now = fillForced(chosen, syllables);
    setPicked(now);
    // El fallo de pinyin ya se guardó al comprobar: una pregunta, una respuesta.
    if (now.length === syllables.length && sound) {
      const word = now.join("");
      session.answer(word === card.hanzi, { kind: "word", chosen: word, expected: card.hanzi });
    }
  };
  const check = () => {
    const text = typed.trim();
    if (written || !text) return;
    const verdict = judgeTyped(text, question);
    const han = /\p{Script=Han}/u.test(text);
    const sound = verdict !== "wrong";
    setWritten({ parts: han ? [{ text, right: sound }] : splitTyped(text, syllables), sound, han });
    if (!sound) session.answer(false, { kind: han ? "word" : "syllable", chosen: text, expected: `${card.hanzi} ${card.pinyin}` });
    if (han) {
      setPicked(answer);
      if (sound) session.answer(true, { kind: "word", chosen: text, expected: card.hanzi });
    } else fill([], sound);
  };
  const next = () => {
    stopChinese();
    session.next();
    setTyped("");
    setWritten(null);
    setPicked([]);
    // En un teléfono bajo se bajó para elegir: la frase nueva se lee desde arriba.
    window.scrollTo({ top: 0 });
  };

  // Lo que se eligió de verdad: sin contar lo que se puso solo ni lo escrito en chino.
  const chose = !written?.han && syllables.some((s) => s.options.length > 1);
  const title = right ? "¡Bien!" : written?.sound ? "Casi: el pinyin estaba bien" : chose && goodChars && written?.parts.some((p) => p.right) ? "Casi: los caracteres estaban bien" : "No era esa";

  return (
    <PracticeFrame>
      <PracticeHeader title={session.reinforcing ? REINFORCE_TITLE : lesson.title} index={session.index} count={session.count} notebook />
      <main className="tec" style={{ "--n": size } as React.CSSProperties}>
        <section className="tec-ask" data-long={long || undefined}>
          <div className="tec-row">
            <p lang="zh-Hans" className="tec-zh">
              {before}
              <span className="tec-gap">
                {answer.map((c, i) => {
                  const hit = checked && chose && picked[i] === c && syllables[i].options.length > 1;
                  return (
                    <span key={i} className="cua-cell" data-right={checked || undefined} data-now={i === picking || undefined}>
                      <RiceLines />
                      <span>{checked ? c : picked[i]}</span>
                      {hit && <span className="tec-mark" aria-hidden><Check strokeWidth={4} /></span>}
                    </span>
                  );
                })}
              </span>
              {/* Ya corregida, la frase entera: `after` puede llevar tapada la misma palabra. */}
              {checked ? card.zh.slice(before.length + card.hanzi.length) : after}
            </p>
            {checked && <NotebookSay text={card.zh} label="Oír la frase" />}
          </div>
          <p className="tec-es">{card.es}</p>
          <div className="tec-under">
            <p data-off={checked || undefined}>La palabra: {displayMeaning(card.meaning)}</p>
            <p lang="zh-Latn" data-off={!checked || undefined}>{card.zhPinyin}</p>
          </div>
        </section>

        {written ? (
          <p className="tec-line" lang={written.han ? "zh-Hans" : "zh-Latn"} data-long={written.parts.some((p) => p.text.length > 9) || typed.length > 12 || undefined}>
            <span className="sr-only" lang="es">Escribiste: </span>
            {written.parts.map((p, i) => (
              <span key={i} className="tec-syl" data-state={p.right ? "right" : "wrong"}>
                <span>{p.text || "·"}</span>
                <span className="tec-mark" aria-hidden>{p.right ? <Check strokeWidth={4} /> : <X strokeWidth={4} />}</span>
                {!p.right && <span className="sr-only" lang="es"> (incorrecta) </span>}
              </span>
            ))}
          </p>
        ) : (
          <form id="type-word-form" className="tec-line" onSubmit={(e) => { e.preventDefault(); check(); }}>
            <input
              id="type-word-answer"
              key={session.index}
              aria-label="Pinyin de la palabra, sin tonos"
              aria-describedby="type-word-help"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              maxLength={40}
              autoFocus
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="done"
              placeholder="pinyin sin tonos"
            />
          </form>
        )}

        <section className="tec-work">
          {!written ? (
            <div>
              <div className="tec-go">
                <h1 className="tec-q">¿Qué palabra falta?</h1>
                <Button type="submit" form="type-word-form" className="h-12 px-5 text-base font-semibold" disabled={!typed.trim()}>Comprobar</Button>
              </div>
              <p id="type-word-help" className="tec-help">La ü se escribe v. Si tienes teclado chino, escribe la palabra.</p>
            </div>
          ) : !checked ? (
            <div ref={picker} tabIndex={-1} role="group" aria-labelledby="type-word-step" className="tec-pick">
              <h1 id="type-word-step" className="tec-q">
                {!written.sound && `Era «${syllables.map((s) => s.typed).join("")}». `}
                {size > 1 ? `Carácter ${picking + 1} de ${size}: ` : "Elige el carácter: "}
                <span lang="zh-Latn">{syllables[picking].typed}</span>
              </h1>
              <div className="tec-chars">
                {syllables[picking].options.map((c) => <button key={c} type="button" lang="zh-Hans" onClick={() => fill([...picked, c], written.sound)}>{c}</button>)}
              </div>
            </div>
          ) : (
            <div className="tec-why">
              {!written.sound && <PinyinMiss written={written} card={card} />}
              {answer.map((c, i) => picked[i] !== c && <CharMiss key={i} picked={picked[i]} answer={c} pinyin={marked(card.pinyin, size)?.[i]} note={notes?.[picked[i]]} />)}
              {right && <p><MixedText text={card.hanzi} /> <strong lang="zh-Latn">{card.pinyin}</strong> es «{splitMeaning(card.meaning).main}».</p>}
            </div>
          )}
        </section>
      </main>
      <div ref={panel} className="contents">
        {checked ? (
          <FeedbackPanel compact result={right ? "right" : "wrong"} title={right ? title : <span className="text-lg leading-tight font-semibold">{title}</span>} actionLabel={nextLabel(session.isLast)} onAction={next} report={{
            signedIn,
            target: {
              exercise: "teclear",
              itemId: card.id,
              question: `¿Qué palabra falta? ${before}＿${after} · ${card.es}`,
              expected: `${card.hanzi} ${card.pinyin}`,
              answer: written.han ? typed.trim() : `${typed.trim()} → ${picked.join("")}`,
              correct: right,
            },
          }} />
        ) : picked.some((_, i) => syllables[i].options.length > 1) ? (
          <div className="tec-undo"><Button variant="outline" className="h-13 px-5 text-base" onClick={() => setPicked(undoPick(picked, syllables))}>Borrar el último</Button></div>
        ) : (
          <div className="cua-gap" aria-hidden />
        )}
      </div>
    </PracticeFrame>
  );
}

/** El pinyin con tonos, una sílaba por carácter; null si no cuadran (点儿 «diǎnr» son dos caracteres). */
function marked(pinyin: string, size: number): string[] | null {
  const parts = splitPinyin(pinyin.split("/")[0]);
  return parts.length === size ? parts : null;
}

/** Qué se escribió y cómo era: la sílaba, si falló una sola; si no, la palabra entera. */
function PinyinMiss({ written, card }: { written: Written; card: TypeQuestion["card"] }) {
  const wrong = written.parts.flatMap((p, i) => (p.right ? [] : [i]));
  const one = wrong.length === 1 && written.parts.length > 1 ? marked(card.pinyin, written.parts.length)?.[wrong[0]] : undefined;
  const text = one ? written.parts[wrong[0]].text : written.parts.map((p) => p.text).join("");
  if (!text) return <p>Faltó una sílaba: es <strong lang="zh-Latn">{card.pinyin}</strong>.</p>;
  return <p>Escribiste «<MixedText text={text} />»; es {written.han && <><MixedText text={card.hanzi} /> </>}<strong lang="zh-Latn">{one ?? card.pinyin}</strong>.</p>;
}

/** El carácter elegido por error: cómo se lee y qué es, y el que iba. */
function CharMiss({ picked, answer, pinyin, note }: { picked: string; answer: string; pinyin?: string; note?: NonNullable<TypeQuestion["notes"]>[string] }) {
  const is = !note ? "" : `${note.pinyin}${note.meaning ? `, «${note.meaning}»` : note.word ? `, el de ${note.word.hanzi} «${note.word.meaning}»` : ""}`;
  return (
    <div className="tec-miss">
      <span lang="zh-Hans">{picked}</span>
      <p><MixedText text={`Elegiste ${is || picked}. `} /><span className="whitespace-nowrap"><MixedText text={`Va ${answer}${pinyin ? ` ${pinyin}` : ""}.`} /></span></p>
    </div>
  );
}

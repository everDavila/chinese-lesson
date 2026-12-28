"use client";

import "./listening-game.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { wrongOption } from "@/lib/answer-memory";
import { splitMeaning } from "@/lib/choose-text";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, listenCards, type ListenCard, type ListenQuestion } from "@/lib/listening";
import { seedFrom, seededRng } from "@/lib/pairing";
import { inkParts, soundHelp } from "@/lib/sound-likeness";
import { speakChinese, stopChinese } from "@/lib/speech";
import { FeedbackPanel } from "./feedback-panel";
import { ToneText } from "./tone-text";
import { answerState } from "./practice/answer-option";
import { NotebookOption } from "./practice/notebook";
import { itemsById, PracticeResults, REINFORCE_TITLE } from "./practice/practice-results";
import { PracticeEmpty, PracticeFrame, PracticeHeader, nextLabel } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";
import type { MixedStep } from "./practice/mixed-step";
import { AutoAudioToggle, VoiceRateButton, useAutoMuted } from "./practice/audio-controls";
import { PinyinToggle } from "./practice/word-result";
import { moveAnswer } from "@/lib/reorder";
import { ExampleSentence, pickExample } from "./practice/example-sentence";

// Ejercicio «Escuchar»: suena una palabra y se elige su hanzi entre tres que suenan parecido. Se
// corrige al tocar. Es reconocimiento con apoyo (opciones); el recorrido, el registro y los colores
// vienen de practice/. Aquí va lo propio: la voz y la comparación (aprobado por Ever el 2026-12-28).
// Al fallar, lo que sonó y lo que elegiste quedan frente a frente: en tinta lo que cambia, en gris lo
// común, y cada uno se toca para oírlo. Al corregir no se mueve ninguna respuesta.

/** Tamaño del significado en su renglón, según lo largo que es. */
const sizeOf = (text: string) => (text.length > 34 ? "long" : text.length > 12 ? "mid" : undefined);
/** Las demás acepciones, si caben en dos líneas; las otras están en la ficha. */
const restOf = (rest: string) => (rest.length > 44 ? rest.split("; ")[0] : rest);

export function ListeningGame({ lesson, signedIn = false, seed = 0, others, tones, questions, step }: {
  lesson: Lesson;
  signedIn?: boolean;
  seed?: number;
  /** Palabras ya vistas que suenan como las de la práctica: solo salen de opción. */
  others?: readonly ListenCard[];
  /** Pueden salir parejas que solo cambian de tono (desde HSK 2). */
  tones?: boolean;
  /** Preguntas ya armadas («Mis errores»: la palabra con la que la confundes siempre está entre las opciones). */
  questions?: ListenQuestion[];
  step?: MixedStep;
}) {
  const initial = useMemo<ListenQuestion[]>(() => {
    if (questions) return questions;
    const cards = listenCards(lesson);
    return buildQuestions(cards, seededRng(seedFrom(cards.map((c) => c.id).join(",")) + seed), undefined, others, tones);
  }, [lesson, seed, questions, others, tones]);
  // La oración de cada palabra, para mostrarla al responder (regla: siempre en contexto).
  const examples = useMemo(() => new Map(lesson.items.map((it, i) => [it.senseId ?? `n${i}`, pickExample(it.word.senses[it.senseIndex]?.sentences)])), [lesson]);
  const session = usePracticeSession({ initial, card: (q: ListenQuestion) => q.card, signedIn, exercise: "escuchar", step, reorder: (q) => ({ ...q, options: moveAnswer(q.options) }) });
  const [chosen, setChosen] = useState<string | null>(null);
  const [showPinyin, setShowPinyin] = useState(false);
  const muted = useAutoMuted();
  const { say, playing } = useVoice();

  const { question, finished } = session;

  useEffect(() => {
    if (muted || finished || !question) return;
    const timer = setTimeout(() => say(question.card.hanzi), 400);
    return () => clearTimeout(timer);
  }, [question, muted, finished, say]);

  if (!question) return <PracticeEmpty reason="Escuchar necesita varias palabras que suenen diferente para ofrecer opciones. Elige otra fuente." />;
  if (finished) return <PracticeResults {...session.results} rows={session.cards} items={itemsById(lesson)} />;

  const { card, options } = question;
  const checked = chosen !== null;
  const right = chosen === card.id;
  const picked = options.find((o) => o.id === chosen);
  const example = examples.get(card.id);

  const pick = (option: ListenCard) => {
    if (checked) return;
    setChosen(option.id);
    session.answer(option.id === card.id, wrongOption(card, option, true));
  };
  const next = () => {
    stopChinese();
    session.next();
    setChosen(null);
  };

  return (
    <PracticeFrame>
      <PracticeHeader title={session.reinforcing ? REINFORCE_TITLE : lesson.title} index={session.shown.index} count={session.shown.count} notebook>
        <PinyinToggle on={showPinyin} onChange={setShowPinyin} />
      </PracticeHeader>
      <main className="oir">
        <section className="oir-ask">
          {picked ? (
            <>
              <div className="oir-pair">
                <Heard label="Sonó" card={card} other={right ? undefined : picked} onSay={say} />
                {!right && <Heard label="Elegiste" card={picked} other={card} onSay={say} />}
              </div>
              {example && <ExampleSentence word={card} sentence={example} notebook className="oir-example" />}
            </>
          ) : (
            <>
              <div className="oir-voice">
                <Strings playing={playing} />
                <button type="button" className="oir-drop" aria-label="Escuchar otra vez" onClick={() => say(card.hanzi)}><Volume2 strokeWidth={1.75} aria-hidden /></button>
              </div>
              <div className="oir-q">
                <h1>{muted ? "Toca para oírla" : "¿Qué palabra oyes?"}</h1>
                <VoiceRateButton />
                <AutoAudioToggle />
              </div>
            </>
          )}
        </section>
        <ul className="oir-opts" style={{ ["--max" as string]: Math.max(...options.map((o) => Array.from(o.hanzi).length)) }}>
          {options.map((o) => {
            const state = answerState({ checked, isAnswer: o.id === card.id, chosen: chosen === o.id });
            const marked = state === "right" || state === "wrong";
            const { main, rest } = splitMeaning(o.meaning);
            return (
              <li key={o.id}>
                <NotebookOption state={state} pressed={chosen === o.id} onClick={() => pick(o)}>
                  <span lang="zh-Hans" className="oir-hanzi">{o.hanzi}</span>
                  <span className="oir-note">
                    {showPinyin && <ToneText pinyin={o.pinyin} colored={marked} className="oir-pin" />}
                    {marked && <span className="oir-main" data-size={sizeOf(main)}>{main}</span>}
                    {marked && !showPinyin && rest && sizeOf(main) !== "long" && <span className="oir-rest">{restOf(rest)}</span>}
                  </span>
                </NotebookOption>
              </li>
            );
          })}
        </ul>
      </main>
      {!checked && <div className="cua-gap" aria-hidden />}
      {picked && (
        <FeedbackPanel
          compact
          result={right ? "right" : "wrong"}
          title={right ? "¡Bien!" : soundHelp(card.pinyin, picked.pinyin).map((b, i) => (b.sound ? <strong key={i} lang="zh-Latn" className="font-bold whitespace-nowrap">{b.text}</strong> : b.text))}
          actionLabel={nextLabel(session.isLast)}
          onAction={next}
          report={{
            signedIn,
            target: {
              exercise: "oir",
              itemId: card.id,
              question: `Elige la palabra que escuchas (sonó ${card.hanzi})`,
              expected: `${card.hanzi} ${card.pinyin} · ${card.meaning}`,
              answer: `${picked.hanzi} ${picked.pinyin}`,
              correct: right,
            },
          }}
        />
      )}
    </PracticeFrame>
  );
}

/** Uno de los dos sonidos: se toca para oírlo. */
function Heard({ label, card, other, onSay }: { label: string; card: ListenCard; other?: ListenCard; onSay: (text: string) => void }) {
  // Los dos al mismo tamaño: manda el más largo.
  const longest = Math.max(card.pinyin.length, other?.pinyin.length ?? 0);
  return (
    <button type="button" className="oir-heard" aria-label={`${label}: ${card.pinyin}. Oír`} onClick={() => onSay(card.hanzi)}>
      <span className="oir-cap"><Volume2 aria-hidden />{label}</span>
      <span lang="zh-Latn" className="oir-big" style={{ ["--n" as string]: longest }}>
        {inkParts(card.pinyin, other?.pinyin).map((p, i) => (p.ink ? <b key={i}>{p.text}</b> : p.text))}
      </span>
    </button>
  );
}

/** Dice una palabra y avisa mientras suena. */
function useVoice() {
  const [playing, setPlaying] = useState(false);
  const turn = useRef(0);
  const say = useCallback((text: string) => {
    const mine = ++turn.current;
    // La voz anterior avisa su final al cortarse: solo cuenta el de la última.
    speakChinese(text, undefined, () => { if (turn.current === mine) setPlaying(false); });
    setPlaying(true);
  }, []);
  // Si nadie avisa el final (sin voz china en el equipo), las cuerdas no se quedan vibrando.
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setPlaying(false), 6000);
    return () => clearTimeout(timer);
  }, [playing]);
  return { say, playing };
}

/** Cinco cuerdas detrás del botón: quietas en silencio, vibran mientras suena la voz. No dibujan el tono. */
function Strings({ playing }: { playing: boolean }) {
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const draw = (phase: number) => {
      const [w, h] = [el.clientWidth, el.clientHeight];
      const radius = (el.nextElementSibling as HTMLElement).offsetHeight / 2;
      const gap = Math.min(radius / 2, 40);
      Array.from(el.children).forEach((path, k) => {
        const y = h / 2 + (k - 2) * gap;
        let d = `M0 ${y}`;
        if (playing) {
          for (let x = 0; x <= w; x += 3) {
            const far = Math.abs(x - w / 2);
            d += `L${x} ${(y + gap * 0.34 * Math.exp(-(((far - radius * 0.8) / (w * 0.16)) ** 2)) * Math.sin(far / 6.5 - phase)).toFixed(1)}`;
          }
        } else d += `H${w}`;
        path.setAttribute("d", d);
      });
    };
    let frame = 0;
    const start = performance.now();
    const loop = (now: number) => {
      draw((now - start) / 70);
      frame = requestAnimationFrame(loop);
    };
    if (playing && !calm) frame = requestAnimationFrame(loop);
    const resize = new ResizeObserver(() => draw(0));
    resize.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
    };
  }, [playing]);
  return <svg ref={svg} aria-hidden className="oir-strings">{[0, 1, 2, 3, 4].map((k) => <path key={k} />)}</svg>;
}

"use client";

import "./sounds-game.css";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { wrongOption } from "@/lib/answer-memory";
import { splitMeaning } from "@/lib/choose-text";
import type { Lesson } from "@/lib/lesson-types";
import { seedFrom, seededRng } from "@/lib/pairing";
import { moveAnswer } from "@/lib/reorder";
import { readHelp } from "@/lib/sound-likeness";
import { buildQuestions, hardestTonePair, markedParts, type SoundCard, type SoundQuestion } from "@/lib/sounds";
import { speakChinese, stopChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { answerState } from "./practice/answer-option";
import { ExampleSentence, pickExample } from "./practice/example-sentence";
import { NotebookCells, NotebookOption, NotebookSay } from "./practice/notebook";
import { itemsById, PracticeResults, REINFORCE_TITLE } from "./practice/practice-results";
import { nextLabel, PracticeEmpty, PracticeFrame, PracticeHeader } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";

// Práctica «¿Cómo se lee?» (antes «Sonidos»): mide LECTURA, no oído. Se ve el pinyin y se elige
// el hanzi, o se ve el hanzi y se elige el pinyin, con las dos direcciones mezcladas al azar.
// La tarjeta 回纹 es el carácter de este ejercicio (D07, D45): tiene un sitio para el pinyin y otro para el
// hanzi, uno viene vacío y al responder se completa, con la oración de ejemplo. Las dos caras miden lo mismo
// desde el principio, así que nada se mueve. Nada suena antes de elegir. Como Elegir, es reconocimiento con apoyo:
// acertar a la primera solo marca la palabra como vista; fallar la deja frágil. El recorrido, el
// registro y el resultado vienen de practice/. Prototipo aprobado: design/practicar/como-se-lee/prototipo.html.

type Vars = React.CSSProperties & Record<`--${string}`, string | number>;
const vars = (v: Vars) => v;
/** «shéi/shuí» son dos lecturas de la misma palabra: aquí se pregunta por la primera. */
const firstReading = (pinyin: string) => pinyin.split("/")[0];

// El 5 es el tono neutro: tonePair lo devuelve cuando se cruza con uno de los cuatro.
const TONE_TEXT: Record<number, string> = { 1: "text-tone-1", 2: "text-tone-2", 3: "text-tone-3", 4: "text-tone-4", 5: "text-muted-foreground" };
const TONE_NAME: Record<number, string> = { 1: "1.er tono", 2: "2.º tono", 3: "3.er tono", 4: "4.º tono", 5: "tono neutro" };
const TONE_CURVE: Record<number, string> = { 1: "M6 8H38", 2: "M6 22L38 8", 3: "M6 13Q15 27 24 24T38 9", 4: "M6 8L38 22", 5: "M18 15H26" };

/** Pinyin con la vocal del tono en el color de su tono; sin color, todo en tinta. */
function TonedPinyin({ pinyin, colored = true, className }: { pinyin: string; colored?: boolean; className?: string }) {
  return (
    <span lang="zh-Latn" className={className}>
      {markedParts(pinyin).map((p, i) => (
        <span key={i} className={colored && p.tone ? TONE_TEXT[p.tone] : undefined}>{p.text}</span>
      ))}
    </span>
  );
}

/**
 * ¿La oración ocupa de más en un celular bajo (360 × 640)? Cuenta renglones con lo que cabe en cada uno; si se pasa,
 * las respuestas van más bajas desde el principio, para que las cuatro se vean antes de elegir.
 */
const isTall = (s: SoundCard["sentence"]) => !!s && 26 * Math.ceil(s.zh.length / 11) + 19 * (Math.ceil(s.pinyin.length / 32) + Math.ceil(s.es.length / 32)) > 83;

/** Un significado mediano va en su propio renglón; uno más largo ocupa menos seguido. */
const ownLine = (meaning: string) => meaning.length > 14 && meaning.length <= 24;

/** El marco 回纹: un filete y cuatro esquinas de greca, en rojo sello. */
function Fret() {
  return (
    <>
      <span aria-hidden className="lee-edge" />
      {["tl", "tr", "bl", "br"].map((at) => (
        <svg key={at} aria-hidden data-at={at} viewBox="0 0 34 34" className="lee-corner"><path d="M2 22V2H22M2 22H8M22 2V8M14 26V14H26M14 20H20V14" stroke="currentColor" strokeWidth="1.6" fill="none" /></svg>
      ))}
    </>
  );
}

export function SoundsGame(props: { lesson: Lesson; signedIn?: boolean; seed?: number; others?: readonly Omit<SoundCard, "sentence">[] }) {
  // Solo en la demo del laboratorio: empezar de nuevo, con otra baraja.
  const [round, setRound] = useState(0);
  return <SoundsRound key={round} {...props} round={round} onRestart={() => setRound(round + 1)} />;
}

function SoundsRound({ lesson, signedIn = false, seed = 0, others, round, onRestart }: {
  lesson: Lesson;
  signedIn?: boolean;
  seed?: number;
  /** Palabras ya vistas que suenan parecido: solo para las opciones. */
  others?: readonly SoundCard[];
  round: number;
  onRestart: () => void;
}) {
  const cards = useMemo<SoundCard[]>(
    () =>
      lesson.items.map((it, i) => {
        const sense = it.word.senses[it.senseIndex];
        return {
          id: it.senseId ?? `n${i}`,
          hanzi: it.word.hanzi,
          pinyin: firstReading(sense?.pinyin ?? ""),
          meaning: sense?.meaning.es ?? "",
          sentence: pickExample(sense?.sentences),
        };
      }),
    [lesson],
  );
  const initial = useMemo<SoundQuestion[]>(() => buildQuestions(cards, seededRng(seedFrom(cards.map((c) => c.id).join(",")) + seed + round), others?.map((c) => ({ ...c, pinyin: firstReading(c.pinyin) }))), [cards, others, seed, round]);
  const session = usePracticeSession({ initial, card: (q: SoundQuestion) => q.card, signedIn, exercise: "sonidos", reorder: (q) => ({ ...q, options: moveAnswer(q.options) }) });
  const [chosen, setChosen] = useState<SoundCard | null>(null);
  // Lo que elegiste en lugar de cada fallada, para el resultado.
  const [mixups, setMixups] = useState<ReadonlyMap<string, SoundCard>>(new Map());

  const { question } = session;
  if (!question) return <PracticeEmpty reason="Esta práctica necesita varias palabras con pinyin distinto para ofrecer opciones. Elige otra fuente." />;

  if (session.finished) {
    const tones = hardestTonePair(session.cards.flatMap((c) => { const m = mixups.get(c.id); return m ? [{ right: c.pinyin, chosen: m.pinyin }] : []; }));
    return (
      <PracticeResults
        {...session.results}
        rows={session.cards.map((c) => {
          const m = mixups.get(c.id);
          return { ...c, note: m && <>elegiste {m.hanzi && <span lang="zh-Hans">{m.hanzi} </span>}<TonedPinyin pinyin={m.pinyin} /></> };
        })}
        items={itemsById(lesson)}
        more={signedIn ? undefined : <Button size="lg" variant={session.results.pending.size > 0 ? "outline" : "default"} onClick={onRestart}>Empezar de nuevo</Button>}
      >
        {tones && (
          <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4">
            <div className="flex shrink-0 gap-1.5">
              {tones.tones.map((t) => (
                <span key={t} className={cn("flex size-13 items-center justify-center rounded-xl bg-muted", TONE_TEXT[t])}>
                  <svg role="img" aria-label={TONE_NAME[t]} viewBox="0 0 44 30" className="h-6.5 w-9"><path d={TONE_CURVE[t]} stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" fill="none" /></svg>
                </span>
              ))}
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-sm text-muted-foreground">Lo que más te cuesta</span>
              <span className="font-medium">{TONE_NAME[tones.tones[0]]} contra {TONE_NAME[tones.tones[1]].replace(" tono", "")}</span>
              <span className="text-sm text-muted-foreground">{tones.count === 1 ? "Se te cruzaron una vez." : `Se te cruzaron ${tones.count} veces.`}</span>
            </div>
          </div>
        )}
      </PracticeResults>
    );
  }

  const { card, options, direction } = question;
  const toHanzi = direction === "pinyin-hanzi";
  const checked = chosen !== null;
  const right = chosen?.id === card.id;
  const prompt = toHanzi ? "¿Cuál se lee así?" : "¿Cómo se lee?";
  const chars = Array.from(card.hanzi).length;
  const { main } = splitMeaning(card.meaning);
  // El trozo más largo del pinyin entre espacios: manda en su tamaño.
  const longest = Math.max(...card.pinyin.split(" ").map((part) => part.length));
  const help = chosen && !right ? readHelp(card.pinyin, chosen.pinyin) : null;

  const pick = (option: SoundCard) => {
    if (checked) return;
    setChosen(option);
    speakChinese(card.hanzi);
    const hit = option.id === card.id;
    if (!hit && !session.reinforcing) setMixups(new Map([...mixups, [card.id, option]]));
    session.answer(hit, wrongOption(card, option, true));
  };

  const next = () => {
    stopChinese();
    session.next();
    setChosen(null);
  };

  return (
    <PracticeFrame>
      <PracticeHeader title={session.reinforcing ? REINFORCE_TITLE : lesson.title} index={session.shown.index} count={session.shown.count} notebook />
      <main className="cua lee" data-tall={isTall(card.sentence) || undefined}>
        <section className="cua-ask">
          <div className="lee-card">
            <Fret />
            {/* La pregunta: lo que se lee, y el sitio vacío de lo que falta. */}
            <div className="lee-face lee-before" inert={checked} style={vars({ "--n": chars, "--len": card.pinyin.length })}>
              {toHanzi ? <TonedPinyin pinyin={card.pinyin} className="lee-py" /> : <span aria-hidden className="lee-gap" />}
              {toHanzi ? <div aria-hidden className="cua-row lee-hole">{Array.from({ length: chars }, (_, i) => <span key={i} className="cua-cell" />)}</div> : <NotebookCells hanzi={card.hanzi} />}
            </div>
            {/* La respuesta, en el mismo sitio. Antes de elegir solo reserva el alto: no se ve ni se lee. */}
            <div className="lee-face lee-after" inert={!checked} aria-hidden={!checked || undefined} style={vars({ "--n": chars, "--p": Math.max(longest, 4) })}>
              <div className="cua-line">
                <div className="lee-word" data-many={chars > 2 || longest > 8 || undefined}>
                  <NotebookCells hanzi={card.hanzi} />
                  <p>
                    <TonedPinyin pinyin={card.pinyin} className="lee-pin" />
                    <span className="lee-es">{main}</span>
                  </p>
                </div>
                <NotebookSay text={card.hanzi} label={`Oír ${card.pinyin} otra vez`} />
              </div>
              {card.sentence && (checked ? <ExampleSentence word={card} sentence={card.sentence} notebook className="lee-ex" /> : <Spacer sentence={card.sentence} />)}
            </div>
          </div>
          <div className="cua-q"><h1>{prompt}</h1></div>
        </section>
        <ul className="cua-opts" style={vars({ "--rows": 2, "--max": Math.max(2, ...options.map((o) => Array.from(o.hanzi).length)), "--maxp": Math.max(6, ...options.map((o) => o.pinyin.length)) })}>
          {options.map((o) => {
            const state = answerState({ checked, isAnswer: o.id === card.id, chosen: chosen?.id === o.id });
            const meaning = splitMeaning(o.meaning).main;
            return (
              <li key={o.id}>
                <NotebookOption state={state} pressed={chosen?.id === o.id} onClick={() => pick(o)} hanzi={toHanzi}>
                  {toHanzi ? <span className="cua-hanzi">{o.hanzi}</span> : <span lang="zh-Latn" className="lee-o">{o.pinyin}</span>}
                  {/* Lo que de verdad es tu opción fallada. Una lectura con otro tono puede no ser ninguna palabra: ahí habla el panel. */}
                  {state === "wrong" && (toHanzi ? (
                    <span className="cua-note" lang="es"><span lang="zh-Latn">{o.pinyin}</span>{ownLine(meaning) ? <br /> : " · "}{meaning}</span>
                  ) : o.hanzi && (
                    <span className="cua-note" lang="es">es <span lang="zh-Hans">{o.hanzi}</span>{ownLine(meaning) ? <br /> : " · "}{meaning}</span>
                  ))}
                </NotebookOption>
              </li>
            );
          })}
        </ul>
      </main>
      {!checked && <div className="cua-gap" aria-hidden />}
      {chosen && (
        <FeedbackPanel
          compact
          result={right ? "right" : "wrong"}
          title={right ? "¡Bien!" : help ? help.map((b, i) => (b.sound ? <strong key={i} lang="zh-Latn" className="font-bold whitespace-nowrap">{b.text}</strong> : b.text)) : "No era esa"}
          actionLabel={nextLabel(session.isLast)}
          onAction={next}
          report={{
            signedIn,
            target: {
              exercise: "sonidos",
              itemId: card.id,
              question: toHanzi ? `¿Cuál se lee así? ${card.pinyin}` : `¿Cómo se lee? ${card.hanzi}`,
              expected: `${card.hanzi} ${card.pinyin}`,
              answer: `${chosen.hanzi} ${chosen.pinyin}`.trim(),
              correct: right,
            },
          }}
        />
      )}
    </PracticeFrame>
  );
}

/** El alto de la oración antes de responder, sin su contenido accesible ni sus botones. */
function Spacer({ sentence }: { sentence: NonNullable<SoundCard["sentence"]> }) {
  return (
    <div className="cua-line lee-ex text-sm leading-normal">
      <div>
        <p lang="zh-Hans" className="font-hanzi">{sentence.zh}</p>
        <p lang="zh-Latn">{sentence.pinyin}</p>
        <p lang="es">{sentence.es}</p>
      </div>
      <span className="cua-say" />
    </div>
  );
}

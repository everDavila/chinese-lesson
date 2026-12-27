"use client";

import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Check, Volume2, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { wrongOption } from "@/lib/answer-memory";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, hardestTonePair, markedParts, type SoundCard, type SoundQuestion } from "@/lib/sounds";
import { seedFrom, seededRng } from "@/lib/pairing";
import { speakChinese, stopChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { ExampleSentence, pickExample } from "./practice/example-sentence";
import { itemsById, PracticeResults, REINFORCE_TITLE } from "./practice/practice-results";
import { nextLabel, PracticeEmpty } from "./practice/practice-shell";
import { ReportButton } from "./practice/report-button";
import { usePracticeSession } from "./practice/use-practice-session";
import { moveAnswer } from "@/lib/reorder";
import { ExitButton } from "./exit-button";

// Práctica «¿Cómo se lee?» (antes «Sonidos»): mide LECTURA, no oído. Se ve el pinyin y se elige
// el hanzi, o se ve el hanzi y se elige el pinyin, con las dos direcciones mezcladas al azar.
// Nada suena antes de elegir; al tocar una opción suena la correcta, la tarjeta muestra la palabra
// en una oración de ejemplo (resaltada en hanzi, pinyin y traducción) y, si fallaste, tu opción
// dice lo que de verdad es («es 水 · agua»). Como Elegir, es reconocimiento con apoyo:
// acertar a la primera solo marca la palabra como vista; fallar la deja frágil. El recorrido, el
// registro y el resultado vienen de practice/. Dirección visual: design/practicar/DIRECCION-VISUAL.md. Textos en español
// mientras sea piloto.

/** Color del modo: jade al leer el pinyin, rojo sello al leer el hanzi (pigmentos de globals.css). */
const MODE_COLOR = { "pinyin-hanzi": "var(--dim-ctx)", "hanzi-pinyin": "var(--seal)" } as const;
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

/** Esquina de greca china (回纹), dibujada para la esquina superior izquierda. */
function Corner({ className }: { className: string }) {
  return (
    <svg aria-hidden viewBox="0 0 34 34" className={cn("pointer-events-none absolute size-[46px] text-seal", className)}>
      <path d="M2 22V2H22M2 22H8M22 2V8M14 26V14H26M14 20H20V14" stroke="currentColor" strokeWidth="1.6" fill="none" />
    </svg>
  );
}

/** La tarjeta protagonista: papel con textura, marco rojo sello y esquinas de greca. */
function PaperCard({ label, compact = false, children }: { label: string; compact?: boolean; children: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-linear-160 from-card via-card to-accent shadow-[0_12px_28px_rgb(37_34_30/0.10)]">
      <svg aria-hidden className="pointer-events-none absolute inset-0 size-full opacity-50 mix-blend-multiply dark:opacity-20 dark:mix-blend-screen">
        <filter id="papel-textura">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 0.45 0 0 0 0 0.37 0 0 0 0 0.26 0 0 0 0.22 0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#papel-textura)" />
      </svg>
      <div aria-hidden className="pointer-events-none absolute inset-[13px] border-[1.5px] border-seal/80" />
      <Corner className="top-0.5 left-0.5" />
      <Corner className="top-0.5 right-0.5 -scale-x-100" />
      <Corner className="bottom-0.5 left-0.5 -scale-y-100" />
      <Corner className="right-0.5 bottom-0.5 -scale-100" />
      {/* Tras responder se compacta: la comparación y «Siguiente» caben sin desplazar a 390 px. */}
      <div className={cn("relative flex flex-col items-center justify-center gap-2 px-10 transition-[min-height,padding]", compact ? "min-h-44 py-5" : "min-h-60 py-8")}>
        <span className="text-[11px] font-semibold tracking-[0.2em] text-gold uppercase">{label}</span>
        {children}
      </div>
    </div>
  );
}

/** Botón redondo de audio dentro de la tarjeta (solo icono, con nombre accesible). */
function SpeakButton({ label, onClick, small = false }: { label: string; onClick: () => void; small?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full border border-border bg-card/90 text-seal transition-colors hover:bg-muted",
        small ? "size-9" : "size-11",
      )}
    >
      <Volume2 aria-hidden className={small ? "size-4" : "size-5"} />
    </button>
  );
}

export function SoundsGame(props: { lesson: Lesson; signedIn?: boolean; seed?: number }) {
  // Solo en la demo del laboratorio: empezar de nuevo, con otra baraja.
  const [round, setRound] = useState(0);
  return <SoundsRound key={round} {...props} round={round} onRestart={() => setRound(round + 1)} />;
}

function SoundsRound({ lesson, signedIn = false, seed = 0, round, onRestart }: { lesson: Lesson; signedIn?: boolean; seed?: number; round: number; onRestart: () => void }) {
  const cards = useMemo<SoundCard[]>(
    () =>
      lesson.items.map((it, i) => {
        const sense = it.word.senses[it.senseIndex];
        return {
          id: it.senseId ?? `n${i}`,
          hanzi: it.word.hanzi,
          pinyin: sense?.pinyin ?? "",
          meaning: sense?.meaning.es ?? "",
          sentence: pickExample(sense?.sentences),
        };
      }),
    [lesson],
  );
  const initial = useMemo<SoundQuestion[]>(() => buildQuestions(cards, seededRng(seedFrom(cards.map((c) => c.id).join(",")) + seed + round)), [cards, seed, round]);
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
  const { index, count } = session;
  const checked = chosen !== null;
  const right = chosen?.id === card.id;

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
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-5 pb-6" style={{ "--mode": MODE_COLOR[direction] } as CSSProperties}>
      {/* En Practicar (con sesión) se sale al selector, con aviso si ya respondió; en el laboratorio no hace falta. */}
      <div className="flex items-center justify-between gap-3">
        {signedIn && <ExitButton answered={index > 0 || chosen !== null} className="-ml-3" />}
        <span className="flex-1 text-xs font-semibold tracking-[0.14em] text-gold uppercase">{session.reinforcing ? `${REINFORCE_TITLE} · Lectura` : "Práctica · Lectura"}</span>
        <span className="text-[13px] font-semibold tabular-nums">{String(index + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}</span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Avance de la práctica" aria-valuemin={0} aria-valuemax={count} aria-valuenow={index + 1}>
        <div className="h-full bg-(--mode) transition-[width]" style={{ width: `${((index + 1) / count) * 100}%` }} />
      </div>

      <div className="mt-6 flex flex-col gap-1">
        <span className="text-[11px] font-semibold tracking-[0.14em] text-(--mode) uppercase">{toHanzi ? "Lee el pinyin" : "Lee el hanzi"}</span>
        <h1 className="font-display text-[30px] leading-tight font-semibold">{toHanzi ? "Encuentra el hanzi" : "Descubre cómo se lee"}</h1>
      </div>

      <div className="mt-4">
        <PaperCard label={toHanzi ? "Pinyin" : "Hanzi"} compact={checked}>
          <div className="flex items-center gap-3">
            {toHanzi ? (
              <TonedPinyin pinyin={card.pinyin} className={cn("font-display leading-none font-medium text-hanzi-ink", checked ? "text-6xl" : "text-7xl sm:text-8xl")} />
            ) : (
              <span lang="zh-Hans" className={cn("font-hanzi leading-none font-semibold text-hanzi-ink", checked ? "text-6xl" : "text-8xl")}>{card.hanzi}</span>
            )}
            {checked && <SpeakButton label={`Oír ${card.pinyin} otra vez`} onClick={() => speakChinese(card.hanzi)} />}
          </div>
          {checked && card.sentence && (
            <ExampleSentence word={card} sentence={card.sentence} markClassName="text-(--mode)" audioClassName="text-seal" className="mt-2 border-t border-seal/25 pt-3" />
          )}
        </PaperCard>
      </div>

      <p className="mt-5 mb-2.5 text-[15px] font-medium text-muted-foreground">{toHanzi ? "¿Qué carácter se lee así?" : "¿Cómo se lee este carácter?"}</p>
      <ul className="grid grid-cols-2 gap-2.5">
        {options.map((o) => {
          const isAnswer = o.id === card.id;
          const mine = chosen?.id === o.id;
          // Lo que de verdad es tu opción fallada («es 水 · agua»): lo que antes decía «Elegiste».
          const note = checked && mine && !isAnswer ? `es ${toHanzi ? o.pinyin : o.hanzi || "otro tono"}${o.hanzi && o.meaning ? ` · ${o.meaning}` : ""}` : null;
          return (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => pick(o)}
                disabled={checked}
                aria-label={checked ? `${toHanzi ? o.hanzi : o.pinyin}${isAnswer ? ", correcta" : mine ? `, tu respuesta, incorrecta: ${note}` : ""}` : undefined}
                lang={toHanzi ? "zh-Hans" : "zh-Latn"}
                className={cn(
                  "relative flex w-full flex-col items-center justify-center rounded-xl border transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                  checked ? "h-17" : "h-20",
                  !checked && "border-border bg-card shadow-xs hover:bg-muted",
                  checked && isAnswer && "border-2 border-rating-3 bg-rating-3/15",
                  checked && mine && !isAnswer && "border-2 border-destructive bg-destructive/8",
                  checked && !mine && !isAnswer && "border-border bg-card opacity-40",
                )}
              >
                {toHanzi ? (
                  <span className={cn("font-hanzi text-4xl font-semibold", checked && isAnswer ? "text-tone-2" : "text-hanzi-ink")}>{o.hanzi}</span>
                ) : (
                  <TonedPinyin pinyin={o.pinyin} colored={checked} className="text-2xl font-semibold text-hanzi-ink" />
                )}
                {note && <span lang={toHanzi ? "zh-Latn" : "zh-Hans"} className="mt-0.5 max-w-full truncate px-2 text-xs text-muted-foreground">{note}</span>}
                {checked && (isAnswer || mine) && (
                  <span aria-hidden className={cn("absolute top-2 right-2 flex size-5 items-center justify-center rounded-full text-card", isAnswer ? "bg-tone-2" : "bg-destructive")}>
                    {isAnswer ? <Check className="size-3.5" strokeWidth={3} /> : <X className="size-3.5" strokeWidth={3} />}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {!checked && <p className="mt-auto pt-6 text-center text-[13px] text-muted-foreground">Una pregunta a la vez, sin cronómetro.</p>}

      {checked && right && (
        <p className="mt-5 flex flex-wrap items-center justify-center gap-x-2 text-[15px]" aria-live="polite">
          <strong className="text-tone-2">Bien leído.</strong>
          <span lang="zh-Hans" className="font-hanzi">{card.hanzi}</span>
          <TonedPinyin pinyin={card.pinyin} />
          <span className="text-muted-foreground">· {card.meaning}</span>
        </p>
      )}

      {checked && (
        <div className="mt-auto flex items-center gap-2 pt-4">
          <ReportButton
            signedIn={signedIn}
            target={{
              exercise: "sonidos",
              itemId: card.id,
              question: toHanzi ? `¿Qué carácter se lee así? ${card.pinyin}` : `¿Cómo se lee este carácter? ${card.hanzi}`,
              expected: `${card.hanzi} ${card.pinyin}`,
              answer: chosen ? `${chosen.hanzi} ${chosen.pinyin}` : "",
              correct: right,
            }}
          />
          <button type="button" onClick={next} className={cn(buttonVariants({ size: "lg" }), "h-13 flex-1 rounded-xl text-base")}>
            {nextLabel(session.isLast)}
          </button>
        </div>
      )}
    </main>
  );
}

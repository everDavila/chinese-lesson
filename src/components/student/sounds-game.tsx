"use client";

import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, Play, Volume2, X } from "lucide-react";
import { markStudied, recordPracticeEvent } from "@/actions/student";
import { Xiaomo } from "@/components/mascot";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, hardestTonePair, markedParts, type SoundCard, type SoundQuestion } from "@/lib/sounds";
import { seedFrom, seededRng } from "@/lib/pairing";
import { speakChinese, stopChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { findHanzi, findMeaning, findPinyin, type Span } from "@/lib/sentence-highlight";
import { clock, usePracticeClock } from "./use-practice-clock";
import { moveAnswer } from "@/lib/reorder";

// Práctica «¿Cómo se lee?» (antes «Sonidos»): mide LECTURA, no oído. Se ve el pinyin y se elige
// el hanzi, o se ve el hanzi y se elige el pinyin, con las dos direcciones mezcladas al azar.
// Nada suena antes de elegir; al tocar una opción suena la correcta, la tarjeta muestra la palabra
// en una oración de ejemplo (resaltada en hanzi, pinyin y traducción) y, si fallaste, tu opción
// dice lo que de verdad es («es 水 · agua»). Como Elegir, es reconocimiento con apoyo:
// acertar a la primera solo marca la palabra como vista; fallar la deja frágil. Lo fallado vuelve
// una vez al final. Dirección visual: design/practicar/DIRECCION-VISUAL.md. Textos en español
// mientras sea piloto.

/** Color del modo: jade al leer el pinyin, rojo sello al leer el hanzi (pigmentos de globals.css). */
const MODE_COLOR = { "pinyin-hanzi": "var(--dim-ctx)", "hanzi-pinyin": "var(--seal)" } as const;
const TONE_TEXT = { 1: "text-tone-1", 2: "text-tone-2", 3: "text-tone-3", 4: "text-tone-4" } as const;
const TONE_NAME: Record<number, string> = { 1: "1.er tono", 2: "2.º tono", 3: "3.er tono", 4: "4.º tono" };
const TONE_CURVE: Record<number, string> = { 1: "M6 8H38", 2: "M6 22L38 8", 3: "M6 13Q15 27 24 24T38 9", 4: "M6 8L38 22" };

type Miss = { card: SoundCard; chosen: SoundCard };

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

/**
 * La palabra en una oración de ejemplo, al responder (acierto o fallo): cierra el
 * círculo de leerla a entenderla en contexto. La palabra va resaltada en el color
 * del modo; la frase suena solo si se toca (nada suena antes de elegir).
 */
function ExampleSentence({ card, sentence }: { card: SoundCard; sentence: NonNullable<SoundCard["sentence"]> }) {
  return (
    <section aria-label="En contexto" className="mt-2 flex w-full flex-col items-center gap-0.5 border-t border-seal/25 pt-3">
      <div className="flex items-center gap-2">
        <p lang="zh-Hans" className="font-hanzi text-xl leading-snug text-hanzi-ink">
          <Marked text={sentence.zh} span={findHanzi(sentence.zh, card.hanzi)} />
        </p>
        <SpeakButton small label="Oír la frase" onClick={() => speakChinese(sentence.zh)} />
      </div>
      {sentence.pinyin && (
        <p lang="zh-Latn" className="text-sm text-muted-foreground">
          <Marked text={sentence.pinyin} span={findPinyin(sentence.pinyin, card.pinyin)} />
        </p>
      )}
      {sentence.es && (
        <p lang="es" className="text-sm text-muted-foreground">
          <Marked text={sentence.es} span={findMeaning(sentence.es, card.meaning)} />
        </p>
      )}
    </section>
  );
}

/** El texto con la palabra resaltada en el color del modo; sin tramo, el texto tal cual. */
function Marked({ text, span }: { text: string; span: Span | null }) {
  if (!span) return <>{text}</>;
  return (
    <>
      {text.slice(0, span.start)}
      <strong className="font-semibold text-(--mode)">{text.slice(span.start, span.end)}</strong>
      {text.slice(span.end)}
    </>
  );
}

function PlayButton({ label, onClick, strong = false }: { label: string; onClick: () => void; strong?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-full border border-border focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        strong ? "border-transparent bg-tone-2 text-card" : "bg-background text-foreground hover:bg-muted",
      )}
    >
      <Play aria-hidden className="size-3.5 fill-current" />
    </button>
  );
}

export function SoundsGame({ lesson, signedIn = false }: { lesson: Lesson; signedIn?: boolean }) {
  const cards = useMemo<SoundCard[]>(
    () =>
      lesson.items.map((it, i) => {
        const sense = it.word.senses[it.senseIndex];
        // La oración de ejemplo que se muestra al responder: la maestra si la hay, si no la primera.
        const s = sense?.sentences.find((x) => x.master) ?? sense?.sentences[0];
        return {
          id: it.senseId ?? `n${i}`,
          hanzi: it.word.hanzi,
          pinyin: sense?.pinyin ?? "",
          meaning: sense?.meaning.es ?? "",
          sentence: s?.zh ? { zh: s.zh, pinyin: s.pinyin, es: s.es } : undefined,
        };
      }),
    [lesson],
  );
  const seed = useMemo(() => seedFrom(cards.map((c) => c.id).join(",")), [cards]);
  const initial = useMemo<SoundQuestion[]>(() => buildQuestions(cards, seededRng(seed)), [cards, seed]);
  const [round, setRound] = useState(0);
  const [queue, setQueue] = useState<SoundQuestion[]>(initial);
  const [roundSize, setRoundSize] = useState(initial.length);
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<SoundCard | null>(null);
  const [misses, setMisses] = useState<Miss[]>([]);
  const [finished, setFinished] = useState(false);
  const sessionId = useRef<string | null>(null);
  const startedAt = useRef(clock());
  const { touch, activeMs } = usePracticeClock(() => {});

  const start = (next: SoundQuestion[]) => {
    stopChinese();
    setRound(round + 1);
    setQueue(next);
    setRoundSize(next.length);
    setIndex(0);
    setChosen(null);
    setMisses([]);
    setFinished(false);
  };

  const question = queue[index] as SoundQuestion | undefined;

  if (!question && !finished) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-semibold">Faltan palabras distintas</h1>
        <p className="text-muted-foreground">Esta práctica necesita varias palabras con pinyin distinto para ofrecer opciones. Elige otra fuente.</p>
        <Link href="/estudiante" className={cn(buttonVariants())}>Elegir otra práctica</Link>
      </main>
    );
  }

  if (finished || !question) {
    const right = roundSize - misses.length;
    const tones = hardestTonePair(misses.map((m) => ({ right: m.card.pinyin, chosen: m.chosen.pinyin })));
    const pairs = new Set(misses.flatMap((m) => [m.card.hanzi, m.chosen.hanzi]).filter(Boolean));
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-8">
        <span className="text-xs font-semibold tracking-[0.14em] text-gold uppercase">Lectura · terminado</span>
        <div className="flex items-center gap-4">
          <Xiaomo expression="celebrating" size={92} className="shrink-0" />
          <div>
            <h1 className="font-display text-5xl leading-none font-semibold">{right} de {roundSize}</h1>
            <p className="mt-1 text-muted-foreground">leídas bien a la primera</p>
          </div>
        </div>

        {tones && (
          <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4">
            <div className="flex shrink-0 gap-1.5">
              {tones.tones.map((t) => (
                <span key={t} className={cn("flex size-13 items-center justify-center rounded-xl bg-muted", TONE_TEXT[t as 1 | 2 | 3 | 4])}>
                  <svg role="img" aria-label={TONE_NAME[t]} viewBox="0 0 44 30" className="h-6.5 w-9"><path d={TONE_CURVE[t]} stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" fill="none" /></svg>
                </span>
              ))}
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-semibold tracking-[0.08em] text-gold uppercase">Lo que más te cuesta</span>
              <span className="font-display text-lg font-semibold">{TONE_NAME[tones.tones[0]]} contra {TONE_NAME[tones.tones[1]].replace(" tono", "")}</span>
              <span className="text-sm text-muted-foreground">{tones.count === 1 ? "Se te cruzaron una vez." : `Se te cruzaron ${tones.count} veces.`}</span>
            </div>
          </div>
        )}

        {misses.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="text-[15px] font-semibold">Pares que confundiste</h2>
            {misses.map((m) => (
              <div key={m.card.id} className="flex items-center gap-2.5 rounded-2xl border border-border bg-card px-3 py-2.5">
                <PlayButton label={`Oír ${m.card.pinyin}`} onClick={() => speakChinese(m.card.hanzi)} />
                <div className="flex min-w-12 flex-col items-center">
                  <span lang="zh-Hans" className="font-hanzi text-3xl leading-tight font-semibold">{m.card.hanzi}</span>
                  <TonedPinyin pinyin={m.card.pinyin} className="text-sm" />
                </div>
                <span className="min-w-0 flex-1 text-center text-xs text-muted-foreground">era · elegiste</span>
                <div className="flex min-w-12 flex-col items-center">
                  {m.chosen.hanzi && <span lang="zh-Hans" className="font-hanzi text-3xl leading-tight font-semibold">{m.chosen.hanzi}</span>}
                  <TonedPinyin pinyin={m.chosen.pinyin} className={m.chosen.hanzi ? "text-sm" : "text-lg font-semibold"} />
                </div>
                {m.chosen.hanzi ? <PlayButton label={`Oír ${m.chosen.pinyin}`} onClick={() => speakChinese(m.chosen.hanzi)} /> : <span className="size-11 shrink-0" />}
              </div>
            ))}
          </section>
        )}

        <div className="mt-auto flex flex-col gap-2.5">
          {misses.length > 0 && (
            <button type="button" onClick={() => start(buildQuestions(cards, seededRng(seed + round + 1), undefined, pairs))} className={cn(buttonVariants({ size: "lg" }), "h-13 rounded-xl text-base")}>
              Practicar estos pares
            </button>
          )}
          <button type="button" onClick={() => start(buildQuestions(cards, seededRng(seed + round + 1)))} className={cn(buttonVariants({ variant: misses.length > 0 ? "outline" : "default", size: "lg" }), "h-12 rounded-xl")}>
            Empezar de nuevo
          </button>
          <Link href={signedIn ? "/estudiante" : "/lab"} className={cn(buttonVariants({ variant: "ghost" }))}>
            {signedIn ? "Volver a Practicar" : "Volver al laboratorio"}
          </Link>
        </div>
      </main>
    );
  }

  const { card, options, direction } = question;
  const toHanzi = direction === "pinyin-hanzi";
  const count = queue.length;
  const checked = chosen !== null;
  const right = chosen?.id === card.id;
  const isRetry = queue.slice(0, index).some((q) => q.card.id === card.id);

  const pick = (option: SoundCard) => {
    if (checked) return;
    touch();
    setChosen(option);
    speakChinese(card.hanzi);
    const hit = option.id === card.id;
    if (!hit && !isRetry) {
      setMisses([...misses, { card, chosen: option }]);
      // Vuelve al final con las opciones en otro sitio: no se responde por la posición.
      setQueue([...queue, { ...question, options: moveAnswer(question.options) }]);
    }
    if (signedIn && !isRetry && !card.id.startsWith("n")) {
      sessionId.current ??= crypto.randomUUID();
      if (hit) {
        void markStudied({ sessionId: sessionId.current, senseId: card.id, activeMs: activeMs() });
      } else {
        void recordPracticeEvent({
          skill: "recognize",
          sessionId: sessionId.current,
          senseId: card.id,
          outcome: "wrong",
          rating: null,
          mistakes: 1,
          strokesTotal: null,
          failedStrokes: [],
          usedHelp: false,
          msToFirstAction: null,
          msTotal: clock() - startedAt.current,
          activeMs: activeMs(),
        });
      }
    }
  };

  const next = () => {
    touch();
    stopChinese();
    if (index === count - 1) {
      setFinished(true);
      return;
    }
    setIndex(index + 1);
    setChosen(null);
  };

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-5 pb-6" style={{ "--mode": MODE_COLOR[direction] } as CSSProperties}>
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-semibold tracking-[0.14em] text-gold uppercase">Práctica · Lectura</span>
        <span className="text-[13px] font-semibold tabular-nums">{String(index + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}</span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Avance de la práctica" aria-valuemin={0} aria-valuemax={count} aria-valuenow={index + 1}>
        <div className="h-full bg-(--mode) transition-[width]" style={{ width: `${((index + 1) / count) * 100}%` }} />
      </div>

      <div className="mt-6 flex flex-col gap-1">
        <span className="text-[11px] font-semibold tracking-[0.14em] text-(--mode) uppercase">{toHanzi ? "Lee el pinyin" : "Lee el hanzi"}</span>
        <h1 className="font-display text-[30px] leading-tight font-semibold">{toHanzi ? "Encuentra el hanzi" : "Descubre cómo se lee"}</h1>
        {isRetry && !checked && <p className="text-sm font-medium text-seal">Otra vez: esta la fallaste antes.</p>}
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
          {checked && card.sentence && <ExampleSentence card={card} sentence={card.sentence} />}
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
        <div className="mt-auto flex flex-col gap-2 pt-4">
          {!right && <p className="text-center text-[13px] text-muted-foreground">Esta vuelve al final.</p>}
          <button type="button" onClick={next} className={cn(buttonVariants({ size: "lg" }), "h-13 rounded-xl text-base")}>
            {index === count - 1 ? "Terminar" : "Siguiente"}
          </button>
        </div>
      )}
    </main>
  );
}

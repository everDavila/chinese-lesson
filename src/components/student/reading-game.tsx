"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Eye, EyeOff, Square, Volume2, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { addLookup, countRight, evidenceIn, helpSummary, lineText, phraseEs, phraseText, soundsAlone, unbreakable, wordAt, type Help, type LookedUp, type Phrase, type Reading, type ReadingLine } from "@/lib/reading";
import { speakChinese, stopChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { AnswerMark, AnswerNote, AnswerOption, answerState } from "./practice/answer-option";
import { ANSWER_TONE } from "./practice/answer-tone";
import { VoiceRateButton } from "./practice/audio-controls";
import { ResultsLayout } from "./practice/practice-results";
import { nextLabel, PracticeActionBar, PracticeBody, PracticeFrame, PracticeHeader } from "./practice/practice-shell";
import { ToneText } from "./tone-text";

// «Lee un texto corto» (BRIEF-LEE-TEXTOS.md): primero el texto solo, sin pinyin ni traducción; luego las preguntas,
// con el texto a la vista. Tocar una palabra da su pinyin y lo que significa ahí. Arriba, «Mostrar pinyin» lo pone
// sobre todas las palabras, también en la pregunta en chino (apagado en cada texto: si queda prendido se lee el pinyin), y cada oración se puede oír.
// Todo eso cuenta como ayuda y se dice al final. Al corregir se resalta el trozo que respondía (solo eso, no la oración), y al
// terminar se abre todo, con el texto entero en audio.

const HANZI = /(\p{Script=Han}+)/u;
/** Español con hanzi dentro, cada parte en su letra. */
function Mixed({ text }: { text: string }) {
  return text.split(HANZI).map((part, i) => (i % 2 ? <span key={i} lang="zh-Hans" className="font-hanzi text-[1.1em]">{part}</span> : part));
}

const NO_MARK: ReadonlySet<number> = new Set();

/** Una pregunta u opción en una línea; en chino, con su traducción detrás. */
function Bilingual({ phrase }: { phrase: Phrase }) {
  return typeof phrase === "string" ? phrase : <><span lang="zh-Hans" className="font-hanzi text-[1.1em]">{lineText(phrase)}</span> · {phrase.es}</>;
}

/** La palabra tocada: en qué oración (del texto o la pregunta) y su posición en ella. */
type Spot = { line: ReadingLine; piece: number };

/** Lo que suena: una oración o varias seguidas. `playing` es la que se oye ahora. */
function useLineAudio(lines: readonly ReadingLine[]) {
  const [playing, setPlaying] = useState<number | null>(null);
  // Cada orden nueva invalida la anterior: al cortarse un audio también llega su aviso de fin.
  const turn = useRef(0);
  const stop = () => {
    turn.current += 1;
    stopChinese();
    setPlaying(null);
  };
  const play = (from: number, to = from) => {
    const mine = ++turn.current;
    const say = (i: number) => {
      setPlaying(i);
      speakChinese(lineText(lines[i]), undefined, () => {
        if (turn.current !== mine) return;
        if (i < to) say(i + 1);
        else setPlaying(null);
      });
    };
    say(from);
  };
  useEffect(() => () => {
    turn.current += 1;
    stopChinese();
  }, []);
  return { playing, play, stop };
}

export function ReadingGame({ text, next }: { text: Reading; next?: { href: string; label: string } }) {
  // 0 es leer; de 1 en adelante, las preguntas.
  const [step, setStep] = useState(0);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [looked, setLooked] = useState<readonly LookedUp[]>([]);
  const [translated, setTranslated] = useState<ReadonlySet<number>>(new Set());
  const [answers, setAnswers] = useState<readonly number[]>([]);
  const [pinyin, setPinyin] = useState(false);
  const [pinyinUsed, setPinyinUsed] = useState(false);
  const [heard, setHeard] = useState<ReadonlySet<number>>(new Set());
  const { playing, play, stop } = useLineAudio(text.lines);
  const frame = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const prompt = useRef<HTMLHeadingElement>(null);

  const count = text.questions.length;
  const current = step - 1;
  const question = text.questions[current];
  const checked = answers.length > current && step > 0;
  // Contestada la última pregunta, ya no hay a qué ayudar.
  const helps = answers.length < count;
  const word = spot && wordAt(spot.line, spot.piece);

  // Al corregir, la línea de la respuesta entra en el recuadro del texto (solo se mueve el recuadro, no la página).
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const mark = checked ? el.querySelector<HTMLElement>("[data-answer]") : null;
    el.scrollTo({ top: mark ? mark.offsetTop - 12 : 0 });
  }, [checked, step]);
  // El botón pulsado desaparece al cambiar de paso: el foco va a la pregunta. La página baja hasta el ejercicio para
  // que en el celular quepan juntos el texto, la pregunta y sus opciones.
  useEffect(() => {
    if (step === 0) return;
    frame.current?.scrollIntoView({ block: "start" });
    prompt.current?.focus({ preventScroll: true });
  }, [step]);

  const touch = (line: ReadingLine, piece: number) => {
    const w = wordAt(line, piece);
    if (!w) return;
    setSpot({ line, piece });
    setLooked(addLookup(looked, w));
    stop();
    if (soundsAlone(w.zh)) speakChinese(w.zh);
  };
  const togglePinyin = () => {
    if (!pinyin && helps) setPinyinUsed(true);
    setPinyin(!pinyin);
  };
  const listen = (line: number) => {
    if (playing === line) return stop();
    if (helps) setHeard(new Set([...heard, line]));
    play(line);
  };
  const go = (to: number) => {
    stop();
    setStep(to);
    setSpot(null);
  };
  const restart = () => {
    setLooked([]);
    setTranslated(new Set());
    setAnswers([]);
    setPinyin(false);
    setPinyinUsed(false);
    setHeard(new Set());
    go(0);
    window.scrollTo({ top: 0 });
  };

  if (step > count) return <ReadingResults text={text} answers={answers} looked={looked} help={{ words: looked.length, translated: translated.size, pinyin: pinyinUsed, heard: heard.size }} next={next} onRestart={restart} />;

  const lines = text.lines.map((l, i) => <Line key={i} line={l} small={step > 0} pinyin={pinyin} playing={playing === i} onListen={() => listen(i)} marked={checked ? evidenceIn(question, text.lines, i) : NO_MARK} selected={spot?.line === l ? spot.piece : null} onTouch={(piece) => touch(l, piece)} />);
  const hint = (
    <div role="status" className={cn("flex items-center justify-center text-center text-sm", step > 0 ? "min-h-11" : "min-h-14")}>
      {word ? (
        <p>
          <span lang="zh-Hans" className="font-hanzi text-xl">{word.zh}</span> <ToneText pinyin={word.pinyin} colored className="text-base font-medium" /> <span className="text-muted-foreground">·</span> <Mixed text={word.gloss} />
        </p>
      ) : (
        <p className="text-muted-foreground">¿No sabes una palabra? Tócala.</p>
      )}
    </div>
  );
  const tools = (
    <div className="flex items-center justify-end gap-2">
      <Button variant={pinyin ? "secondary" : "outline"} className="min-h-9" aria-pressed={pinyin} onClick={togglePinyin}>
        {pinyin ? <EyeOff aria-hidden /> : <Eye aria-hidden />} {pinyin ? "Ocultar pinyin" : "Mostrar pinyin"}
      </Button>
      <span className="[&>button]:min-h-9"><VoiceRateButton /></span>
    </div>
  );
  const header = <PracticeHeader title={`HSK ${text.level} · ${step === 0 ? "Lectura" : "Preguntas"}`} index={step} count={count + 1} />;

  if (step === 0) {
    return (
      <PracticeFrame>
        {header}
        <PracticeBody prompt="Lee el texto" className="gap-3">
          {tools}
          <article className="flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-5 sm:px-6">
            <h2 lang="zh-Hans" className="font-hanzi text-xl font-semibold">{text.title}</h2>
            {lines}
          </article>
        </PracticeBody>
        <PracticeActionBar className="flex-col items-stretch gap-1">
          {hint}
          <Button size="lg" onClick={() => go(1)}>Ir a las preguntas</Button>
        </PracticeActionBar>
      </PracticeFrame>
    );
  }

  const chosen = answers[current];
  const right = chosen === question.answer;
  const asked = question.question;
  const inChinese = typeof asked !== "string";
  const inSpanish = inChinese && (checked || translated.has(current));
  return (
    <div ref={frame} className="flex min-h-0 flex-1 flex-col">
      {header}
      <PracticeBody prompt="Responde según el texto" promptHidden className="gap-2">
        {tools}
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {/* Con desplazamiento propio: el texto y la pregunta se ven a la vez en el celular. */}
          <div ref={box} role="region" aria-label="Texto" tabIndex={0} className="relative flex max-h-[28svh] flex-col gap-1 overflow-y-auto px-4 py-3 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset sm:px-6">
            {lines}
          </div>
          <div className="border-t border-border px-4">{hint}</div>
        </div>
        <div>
          <h2 ref={prompt} tabIndex={-1} lang={inChinese ? "zh-Hans" : undefined} className={cn("outline-none", inChinese ? "font-hanzi text-xl text-hanzi-ink" : "text-lg font-medium")}>
            {inChinese ? <Words line={asked} pinyin={pinyin} selected={spot?.line === asked ? spot.piece : null} onTouch={(piece) => touch(asked, piece)} /> : asked}
          </h2>
          {inSpanish ? (
            <p className="text-sm text-muted-foreground">{phraseEs(asked)}</p>
          ) : (
            inChinese && <Button variant="ghost" className="-ml-3" onClick={() => setTranslated(new Set([...translated, current]))}>Traducir la pregunta</Button>
          )}
        </div>
        <ul className="flex flex-col gap-2">
          {question.options.map((o, i) => {
            const state = answerState({ checked, isAnswer: i === question.answer, chosen: chosen === i });
            return (
              <li key={phraseText(o)}>
                <AnswerOption state={state} pressed={chosen === i} onClick={() => !checked && setAnswers([...answers, i])} className="min-h-12 px-9 py-1.5 text-center">
                  {typeof o === "string" ? o : <span lang="zh-Hans" className="font-hanzi text-lg"><Words line={o} pinyin={pinyin} /></span>}
                  {inSpanish && phraseEs(o) && <AnswerNote>{phraseEs(o)}</AnswerNote>}
                  <AnswerMark state={state} />
                </AnswerOption>
              </li>
            );
          })}
        </ul>
      </PracticeBody>
      {checked && (
        <FeedbackPanel result={right ? "right" : "wrong"} title={right ? "¡Bien!" : "No era esa"} actionLabel={nextLabel(step === count)} onAction={() => go(step + 1)}>
          {/* El panel tapa las opciones: al fallar, la respuesta va también aquí. */}
          {!right && <p className="mb-1 font-medium">Era: <Bilingual phrase={question.options[question.answer]} /></p>}
          <p className="text-[15px]"><Mixed text={question.why} /></p>
        </FeedbackPanel>
      )}
    </div>
  );
}

/** Las palabras de una oración, con su pinyin encima si está prendido. Sin `onTouch` (una opción) no se tocan. */
function Words({ line, pinyin, marked = NO_MARK, selected = null, onTouch }: { line: ReadingLine; pinyin: boolean; marked?: ReadonlySet<number>; selected?: number | null; onTouch?: (piece: number) => void }) {
  return unbreakable(line).map((group) => (
    <span key={group[0]} className={cn("whitespace-nowrap", pinyin ? "inline-flex items-end align-bottom" : "inline-block")}>
      {group.map((i) => {
        // Verde, como la opción correcta: el rojizo es de la palabra tocada.
        const mark = marked.has(i) && "rounded-none bg-rating-3/25";
        if (!line.glosses[i]) return <span key={i} data-sign data-mark={marked.has(i) || undefined} className={cn("inline-block py-0.5", pinyin && "leading-tight", mark)}>{line.pieces[i]}</span>;
        const word = (
          <>
            {pinyin && <ToneText pinyin={line.pinyin[i]} colored className="font-sans text-xs leading-tight" />}
            <span className={cn(pinyin && "leading-tight")}>{line.pieces[i]}</span>
          </>
        );
        const stack = pinyin && "flex flex-col items-center px-0.5";
        if (!onTouch) return <span key={i} className={cn(stack)}>{word}</span>;
        return (
          <button
            key={i}
            type="button"
            data-mark={marked.has(i) || undefined}
            aria-pressed={selected === i}
            onClick={() => onTouch(i)}
            className={cn("cursor-pointer rounded-sm py-0.5 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none", stack, mark || "transition-colors hover:bg-muted", selected === i && "bg-primary/20")}
          >
            {word}
          </button>
        );
      })}
    </span>
  ));
}

/** Una oración: cada palabra se toca; los signos, no. A la derecha, su audio. `marked`: el trozo que responde. */
function Line({ line, small, pinyin, playing, marked, selected, onTouch, onListen }: { line: ReadingLine; small: boolean; pinyin: boolean; playing: boolean; marked: ReadonlySet<number>; selected: number | null; onTouch: (piece: number) => void; onListen: () => void }) {
  return (
    <div data-answer={marked.size > 0 || undefined} className="flex items-start gap-1">
      <p lang="zh-Hans" className={cn("min-w-0 flex-1 font-hanzi leading-relaxed text-hanzi-ink", small ? "text-xl" : "text-2xl")}>
        {marked.size > 0 && <span lang="es" className="sr-only">(Aquí está la respuesta) </span>}
        <Words line={line} pinyin={pinyin} marked={marked} selected={selected} onTouch={onTouch} />
      </p>
      <Button variant="ghost" size="icon-lg" className={cn("shrink-0 rounded-full", playing ? "text-primary" : "text-muted-foreground")} aria-label={playing ? "Detener" : "Escuchar la oración"} onClick={onListen}>
        {playing ? <Square className="fill-current" aria-hidden /> : <Volume2 aria-hidden />}
      </Button>
    </div>
  );
}

function ReadingResults({ text, answers, looked, help, next, onRestart }: { text: Reading; answers: readonly number[]; looked: readonly LookedUp[]; help: Help; next?: { href: string; label: string }; onRestart: () => void }) {
  const right = countRight(text.questions, answers);
  const { playing, play, stop } = useLineAudio(text.lines);
  const current = useRef<HTMLDivElement>(null);
  // «Escuchar todo» acompaña la lectura: la oración que suena se queda a la vista.
  useEffect(() => {
    if (playing !== null) current.current?.scrollIntoView({ block: "center" });
  }, [playing]);
  return (
    <ResultsLayout
      title="¡Texto terminado!"
      summary={`${right} de ${text.questions.length} preguntas bien`}
      detail={helpSummary(help)}
      bar={
        <>
          {next && <Link href={next.href} className={cn(buttonVariants({ size: "lg" }))}>{next.label}</Link>}
          <Button size="lg" variant={next ? "outline" : "default"} onClick={onRestart}>Leerlo otra vez</Button>
        </>
      }
    >
      <section className="flex flex-col">
        <h2 className="border-b border-border pb-2 font-medium">Preguntas</h2>
        <ul>
          {text.questions.map((q, i) => {
            const ok = answers[i] === q.answer;
            const Icon = ok ? Check : X;
            return (
              <li key={phraseText(q.question)} className="flex items-start gap-3 border-b border-border py-3">
                <Icon className={cn("mt-0.5 size-5 shrink-0", ANSWER_TONE[ok ? "right" : "wrong"].text)} aria-hidden />
                <div className="min-w-0">
                  <span className="sr-only">{ok ? "Bien: " : "Fallada: "}</span>
                  <p><Bilingual phrase={q.question} /></p>
                  <p className="text-sm text-muted-foreground"><Bilingual phrase={q.options[q.answer]} /></p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      {looked.length > 0 && (
        <section className="flex flex-col">
          <h2 className="border-b border-border pb-2 font-medium">Palabras que miraste · {looked.length}</h2>
          <ul className="md:grid md:grid-cols-2 md:gap-x-10">
            {looked.map((w) => (
              <li key={w.zh} className="flex items-center gap-3 border-b border-border py-2">
                <span lang="zh-Hans" className="shrink-0 font-hanzi text-2xl whitespace-nowrap">{w.zh}</span>
                <span className="flex min-w-0 flex-col text-sm">
                  <ToneText pinyin={w.pinyin} colored className="font-medium" />
                  <span><Mixed text={w.gloss} /></span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="flex flex-col gap-4">
        <h2 className="border-b border-border pb-2 font-medium">El texto completo</h2>
        <h3><span lang="zh-Hans" className="font-hanzi text-xl font-semibold">{text.title}</span> <span className="text-muted-foreground">{text.titleEs}</span></h3>
        <div className="flex gap-2">
          <Button variant="outline" size="lg" className="flex-1 md:max-w-72" onClick={() => (playing === null ? play(0, text.lines.length - 1) : stop())}>
            {playing === null ? <Volume2 aria-hidden /> : <Square className="fill-current" aria-hidden />} {playing === null ? "Escuchar todo" : "Detener"}
          </Button>
          <span className="[&>button]:h-9"><VoiceRateButton /></span>
        </div>
        {text.lines.map((l, i) => (
          <div key={i} ref={playing === i ? current : undefined} aria-current={playing === i || undefined} className={cn("-mx-2 rounded-lg px-2 py-1", playing === i && "bg-primary/10 ring-1 ring-primary/40")}>
            <p lang="zh-Hans" className="font-hanzi text-xl leading-relaxed text-hanzi-ink">{l.pieces.join("")}</p>
            <p lang="zh-Latn" className="text-sm text-muted-foreground">{l.pinyin.filter(Boolean).join(" ")}</p>
            <p className="text-sm">{l.es}</p>
          </div>
        ))}
        {text.status === "draft" && <p className="text-xs text-muted-foreground">Borrador: falta que lo revise una persona que sepa bien chino.</p>}
      </section>
    </ResultsLayout>
  );
}

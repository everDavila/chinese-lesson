"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Eye, EyeOff, Square, Volume2, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { earSummary, score, type Dialogue } from "@/lib/dialogue";
import { lineText, type ReadingLine } from "@/lib/reading";
import { speakChinese, whenAudioReady } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { AnswerMark, AnswerNote, AnswerOption, answerState } from "./practice/answer-option";
import { ANSWER_TONE } from "./practice/answer-tone";
import { AutoAudioToggle, useAutoMuted, VoiceRateButton } from "./practice/audio-controls";
import { Mixed, Words } from "./practice/chinese-words";
import { ResultsLayout } from "./practice/practice-results";
import { nextLabel, PracticeBody, PracticeHeader } from "./practice/practice-shell";
import { useLineAudio } from "./practice/use-line-audio";

// «Responde» (BRIEF-RESPONDE.md): alguien te dice algo y eliges la respuesta que tiene sentido. Lo que te dicen se oye y
// no se ve hasta responder, salvo que lo pidas (cuenta como ayuda). Al corregir, cada respuesta dice por qué sí o por qué no.

export function ReplyGame({ level, dialogues, next }: { level: number; dialogues: readonly Dialogue[]; next?: { href: string; label: string } }) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<readonly number[]>([]);
  const [peeked, setPeeked] = useState<ReadonlySet<number>>(new Set());
  const [pinyin, setPinyin] = useState(false);
  const [pinyinUsed, setPinyinUsed] = useState(false);
  const muted = useAutoMuted();
  const frame = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLDivElement>(null);
  const dialogue = dialogues[index];
  const checked = answers.length > index;
  const reply = dialogue?.options[dialogue.answer].line;
  const { playing, play, stop } = useLineAudio(dialogue ? [dialogue.ask, reply] : []);

  // Suena solo al llegar a cada diálogo. En la primera visita el navegador puede callarlo hasta que se toque algo.
  useEffect(() => {
    if (muted || !dialogue) return;
    let cancel = () => {};
    const timer = setTimeout(() => { cancel = whenAudioReady(() => speakChinese(lineText(dialogue.ask))); }, 400);
    return () => {
      clearTimeout(timer);
      cancel();
    };
  }, [dialogue, muted]);
  // El botón pulsado desaparece al pasar de diálogo: el foco vuelve arriba.
  useEffect(() => {
    if (index > 0) heading.current?.focus({ preventScroll: true });
  }, [index]);
  // Desde la primera respuesta, la página baja hasta el ejercicio: así caben lo que te dijeron, las tres respuestas y el panel.
  useEffect(() => {
    if (answers.length > 0) frame.current?.scrollIntoView({ block: "start" });
  }, [answers.length, index]);

  const restart = () => {
    setIndex(0);
    setAnswers([]);
    setPeeked(new Set());
    setPinyin(false);
    setPinyinUsed(false);
    window.scrollTo({ top: 0 });
  };
  if (!dialogue) return <ReplyResults dialogues={dialogues} answers={answers} peeked={peeked} pinyin={pinyinUsed} next={next} onRestart={restart} />;

  const chosen = answers[index];
  const right = chosen === dialogue.answer;
  const shown = checked || peeked.has(index);
  const pick = (i: number) => {
    if (checked) return;
    stop();
    setAnswers([...answers, i]);
  };
  const togglePinyin = () => {
    if (!pinyin && !checked) setPinyinUsed(true);
    setPinyin(!pinyin);
  };
  const goOn = () => {
    stop();
    // El pinyin prendido sigue ayudando en el diálogo que viene.
    if (pinyin && index + 1 < dialogues.length) setPinyinUsed(true);
    setIndex(index + 1);
  };

  return (
    <div ref={frame} className="flex min-h-0 flex-1 flex-col">
      <PracticeHeader title={`HSK ${level} · Responde`} index={index} count={dialogues.length}>
        <VoiceRateButton />
        <AutoAudioToggle />
      </PracticeHeader>
      <PracticeBody prompt="¿Qué le respondes?" className="gap-4">
        <div ref={heading} tabIndex={-1} role="group" aria-label="Lo que te dicen" className="flex items-center gap-3 rounded-2xl rounded-bl-sm border border-border bg-card px-4 py-3 outline-none">
          <Button size="icon-lg" className="size-14 shrink-0 rounded-full" aria-label={playing === null ? "Escuchar" : "Detener"} onClick={() => (playing === null ? play(0) : stop())}>
            {playing === null ? <Volume2 className="size-7" aria-hidden /> : <Square className="size-5 fill-current" aria-hidden />}
          </Button>
          <div className="min-w-0 flex-1">
            {shown ? (
              <p lang="zh-Hans" className="font-hanzi text-2xl text-hanzi-ink"><Words line={dialogue.ask} pinyin={pinyin} /></p>
            ) : (
              <Button variant="ghost" onClick={() => setPeeked(new Set([...peeked, index]))}>Leer lo que dice</Button>
            )}
            {checked && <p className="text-sm">{dialogue.ask.es}</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {checked && <Button variant="outline" className="min-h-9" onClick={() => play(0, 1)}><Volume2 aria-hidden /> Escuchar el diálogo</Button>}
          <Button variant={pinyin ? "secondary" : "outline"} className="min-h-9" aria-pressed={pinyin} onClick={togglePinyin}>
            {pinyin ? <EyeOff aria-hidden /> : <Eye aria-hidden />} {pinyin ? "Ocultar pinyin" : "Mostrar pinyin"}
          </Button>
        </div>
        <ul className="flex flex-col gap-3">
          {dialogue.options.map((o, i) => {
            const state = answerState({ checked, isAnswer: i === dialogue.answer, chosen: chosen === i });
            return (
              <li key={lineText(o.line)}>
                {/* Corregida, la falsa no se apaga: su porqué hay que poder leerlo. */}
                <AnswerOption state={state === "dim" ? "idle" : state} pressed={chosen === i} onClick={() => pick(i)} className={cn("px-9 text-center", checked && "pointer-events-none min-h-0 py-2")}>
                  <span lang="zh-Hans" className="font-hanzi text-xl"><Words line={o.line} pinyin={pinyin} /></span>
                  {checked && <AnswerNote>{o.line.es}</AnswerNote>}
                  {checked && i !== (right ? dialogue.answer : chosen) && <span className="mt-1 text-sm"><Mixed text={o.why} /></span>}
                  <AnswerMark state={state} />
                </AnswerOption>
              </li>
            );
          })}
        </ul>
      </PracticeBody>
      {checked && (
        <FeedbackPanel result={right ? "right" : "wrong"} title={right ? "¡Bien!" : "No era esa"} actionLabel={nextLabel(index + 1 === dialogues.length)} onAction={goOn}>
          {!right && <p className="font-medium">Era: <span lang="zh-Hans" className="font-hanzi text-[1.1em]">{lineText(reply)}</span></p>}
          {/* El porqué de lo que elegiste; los otros dos van en su respuesta. */}
          <p className="text-[15px]">{!right && "La tuya: "}<Mixed text={dialogue.options[chosen].why} /></p>
        </FeedbackPanel>
      )}
    </div>
  );
}

function ReplyResults({ dialogues, answers, peeked, pinyin, next, onRestart }: { dialogues: readonly Dialogue[]; answers: readonly number[]; peeked: ReadonlySet<number>; pinyin: boolean; next?: { href: string; label: string }; onRestart: () => void }) {
  const { right, byEar } = score(dialogues, answers, peeked);
  const lines = dialogues.flatMap((d) => [d.ask, d.options[d.answer].line]);
  const { playing, play, stop } = useLineAudio(lines);
  return (
    <ResultsLayout
      summary={`${right} de ${dialogues.length} respuestas bien`}
      detail={earSummary(byEar, pinyin)}
      bar={
        <>
          {next && <Link href={next.href} className={cn(buttonVariants({ size: "lg" }))}>{next.label}</Link>}
          <Button size="lg" variant={next ? "outline" : "default"} onClick={onRestart}>Hacerlos otra vez</Button>
        </>
      }
    >
      <section className="flex flex-col">
        <h2 className="border-b border-border pb-2 font-medium">Los diálogos</h2>
        <ul>
          {dialogues.map((d, i) => {
            const ok = answers[i] === d.answer;
            const Icon = ok ? Check : X;
            const sounding = playing !== null && Math.floor(playing / 2) === i;
            return (
              <li key={d.id} className="flex items-start gap-3 border-b border-border py-3">
                <Icon className={cn("mt-1 size-5 shrink-0", ANSWER_TONE[ok ? "right" : "wrong"].text)} aria-hidden />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <span className="sr-only">{ok ? "Bien" : "Fallada"}</span>
                  <Said line={d.ask} />
                  <Said line={d.options[d.answer].line} reply />
                </div>
                <Button variant="ghost" size="icon-lg" className={cn("shrink-0 rounded-full", sounding ? "text-primary" : "text-muted-foreground")} aria-label={sounding ? "Detener" : "Escuchar el diálogo"} onClick={() => (sounding ? stop() : play(i * 2, i * 2 + 1))}>
                  {sounding ? <Square className="fill-current" aria-hidden /> : <Volume2 aria-hidden />}
                </Button>
              </li>
            );
          })}
        </ul>
      </section>
      {dialogues.some((d) => d.status === "draft") && <p className="text-xs text-muted-foreground">Borrador: falta que lo revise una persona que sepa bien chino.</p>}
    </ResultsLayout>
  );
}

/** Una intervención abierta: chino, pinyin y español. La respuesta va corrida a la derecha. */
function Said({ line, reply = false }: { line: ReadingLine; reply?: boolean }) {
  return (
    <div className={cn(reply && "border-l-2 border-primary/40 pl-3")}>
      <p lang="zh-Hans" className="font-hanzi text-xl text-hanzi-ink">{lineText(line)}</p>
      <p lang="zh-Latn" className="text-sm text-muted-foreground">{line.pinyin.filter(Boolean).join(" ")}</p>
      <p className="text-sm">{line.es}</p>
    </div>
  );
}

"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Check, Eye, EyeOff, Play, Square, Volume2, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { earSummary, replyItem, score, type Dialogue } from "@/lib/dialogue";
import { lineText, type ReadingLine } from "@/lib/reading";
import { enqueueAnswer } from "@/lib/outbox";
import { noteHomeChange } from "@/lib/home-freshness";
import { recordSessionTime } from "@/actions/student";
import { speakChinese, whenAudioReady } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { AnswerOption } from "./practice/answer-option";
import { ANSWER_TONE } from "./practice/answer-tone";
import { AutoAudioToggle, useAutoMuted, VoiceRateButton } from "./practice/audio-controls";
import { Mixed, Words } from "./practice/chinese-words";
import { ResultsLayout } from "./practice/practice-results";
import { nextLabel, PracticeBody, PracticeHeader } from "./practice/practice-shell";
import { useLineAudio } from "./practice/use-line-audio";
import { clock, usePracticeClock } from "./use-practice-clock";

// «Responde» (BRIEF-RESPONDE.md): alguien te dice algo, eliges qué contestar, reacciona y contestas otra vez. Se ve como
// una conversación: lo que te dicen, a la izquierda; lo tuyo, a la derecha. Lo que te dicen se oye y no se ve hasta
// responder, salvo que lo pidas (cuenta como ayuda, igual que el pinyin). La conversación sigue siempre con la correcta.
// Con sesión (Practicar) guarda la primera respuesta de cada turno y el tiempo; no toca el repaso de palabras.

export function ReplyGame({ level, dialogues, next, signedIn = false }: { level: number; dialogues: readonly Dialogue[]; next?: { href: string; label: string }; signedIn?: boolean }) {
  const steps = dialogues.flatMap((dialogue) => dialogue.turns.map((turn, n) => ({ dialogue, turn, n })));
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<readonly number[]>([]);
  const [peeked, setPeeked] = useState(false);
  const [helped, setHelped] = useState<ReadonlySet<number>>(new Set());
  const [pinyin, setPinyin] = useState(false);
  const router = useRouter();
  const sessionId = useRef<string | null>(null);
  const shownAt = useRef(clock());
  // «Hacerlas otra vez» no se guarda: cuenta la primera respuesta.
  const [again, setAgain] = useState(false);
  const { touch, activeMs } = usePracticeClock(() => {});
  const muted = useAutoMuted();
  const frame = useRef<HTMLDivElement>(null);
  const chat = useRef<HTMLDivElement>(null);
  const step = steps[index];
  const ask = step?.turn.ask;
  const checked = answers.length > index;
  const reply = step?.turn.options[step.turn.answer].line;
  const { playing, play, stop } = useLineAudio(step ? [step.turn.ask, reply] : []);

  // Suena solo al llegar a cada turno. En la primera visita el navegador puede callarlo hasta que se toque algo.
  useEffect(() => {
    if (muted || !ask) return;
    let cancel = () => {};
    const timer = setTimeout(() => { cancel = whenAudioReady(() => speakChinese(lineText(ask))); }, 400);
    return () => {
      clearTimeout(timer);
      cancel();
    };
  }, [ask, muted]);
  // El botón pulsado desaparece al responder y al seguir: el foco vuelve a la conversación. Y desde la primera
  // respuesta la página baja hasta el ejercicio, para que quepan la conversación, las respuestas y el panel.
  useEffect(() => {
    if (answers.length === 0) return;
    chat.current?.focus({ preventScroll: true });
    frame.current?.scrollIntoView({ block: "start" });
    // El panel de resultado va fijo abajo: si tapa la respuesta correcta, baja lo justo para que se vea.
    const panel = frame.current?.querySelector("[role=status]");
    const last = chat.current?.lastElementChild;
    if (panel && last) window.scrollBy({ top: Math.max(0, last.getBoundingClientRect().bottom + 12 - panel.getBoundingClientRect().top) });
  }, [answers.length, index]);

  const restart = () => {
    setIndex(0);
    setAnswers([]);
    setPeeked(false);
    setHelped(new Set());
    setPinyin(false);
    setAgain(true);
    window.scrollTo({ top: 0 });
  };
  if (!step) return <ReplyResults dialogues={dialogues} answers={answers} helped={helped} next={next} onRestart={restart} />;

  const { dialogue, turn, n } = step;
  const chosen = answers[index];
  const right = chosen === turn.answer;
  const isLast = index + 1 === steps.length;
  const help = (at: number) => setHelped(new Set([...helped, at]));
  const pick = (i: number) => {
    stop();
    setAnswers([...answers, i]);
    if (!signedIn) return;
    touch();
    sessionId.current ??= crypto.randomUUID();
    if (!again) {
      const hit = i === turn.answer;
      enqueueAnswer({
        exercise: "responde", sessionId: sessionId.current, item: replyItem(dialogue.id, n), hit, msTotal: Math.round(clock() - shownAt.current),
        detail: hit ? undefined : { kind: "meaning", chosen: lineText(turn.options[i].line), expected: lineText(turn.options[turn.answer].line) },
      });
    }
    noteHomeChange(recordSessionTime({ sessionId: sessionId.current, activeMs: activeMs() }));
  };
  const togglePinyin = () => {
    if (!pinyin && !checked) help(index);
    setPinyin(!pinyin);
  };
  const goOn = () => {
    stop();
    // El pinyin prendido sigue ayudando en el turno que viene.
    if (pinyin && !isLast) help(index + 1);
    setPeeked(false);
    shownAt.current = clock();
    setIndex(index + 1);
  };

  return (
    <div ref={frame} className="flex min-h-0 flex-1 scroll-mt-16 flex-col">
      <PracticeHeader title={`HSK ${level} · Responde`} index={index} count={steps.length} onExit={signedIn ? undefined : () => router.push("/lab")}>
        <VoiceRateButton />
        <AutoAudioToggle />
      </PracticeHeader>
      <PracticeBody prompt="¿Qué le respondes?" promptHidden className="gap-4">
        <div ref={chat} tabIndex={-1} role="group" aria-label="La conversación" className="flex flex-col gap-3 outline-none">
          {dialogue.place && <p className="text-center text-sm text-muted-foreground">{dialogue.place}</p>}
          {dialogue.speaker && <p className="-mb-1.5 px-1 text-sm text-muted-foreground">{dialogue.speaker}</p>}
          {dialogue.turns.slice(0, n).map((t, i) => (
            <Fragment key={i}>
              <Bubble line={t.ask} />
              <Bubble line={t.options[t.answer].line} mine mark={answers[index - n + i] === t.answer ? "right" : undefined} />
            </Fragment>
          ))}
          <div className={cn(BUBBLE, "flex w-[88%] flex-col gap-2 rounded-tl-sm border-border bg-card")}>
            <button type="button" aria-label={playing === null ? "Escuchar lo que te dicen" : "Detener"} onClick={() => (playing === null ? play(0) : stop())} className="flex w-full cursor-pointer items-center gap-3.5 rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
              <span className="flex size-15 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                {playing === null ? <Play className="ml-1 size-6 fill-current" aria-hidden /> : <Square className="size-5 fill-current" aria-hidden />}
              </span>
              <Wave active={playing === 0} />
            </button>
            {(checked || peeked) && <Said line={turn.ask} pinyin={pinyin} translated={checked} />}
          </div>
          {checked && !right && <Bubble line={turn.options[chosen].line} mine mark="wrong" pinyin={pinyin} translated />}
          {checked && <Bubble line={reply} mine mark="right" pinyin={pinyin} translated />}
        </div>
        <div className="flex flex-wrap gap-2">
          {!checked && !peeked && <Button variant="outline" className="min-h-11" onClick={() => { setPeeked(true); help(index); }}>Ver lo que dice</Button>}
          {checked && <Button variant="outline" className="min-h-11" onClick={() => play(0, 1)}><Volume2 aria-hidden /> Escuchar las dos</Button>}
          <Button variant={pinyin ? "secondary" : "outline"} className="min-h-11" aria-pressed={pinyin} onClick={togglePinyin}>
            {pinyin ? <EyeOff aria-hidden /> : <Eye aria-hidden />} {pinyin ? "Ocultar pinyin" : "Mostrar pinyin"}
          </Button>
        </div>
        {!checked && (
          <section className="flex flex-col gap-2.5 border-t border-border pt-3">
            <h2 className="font-display text-xl font-semibold">¿Qué le respondes?</h2>
            <ul className="flex flex-col gap-2.5">
              {turn.options.map((o, i) => (
                <li key={lineText(o.line)}>
                  <AnswerOption state="idle" pressed={false} onClick={() => pick(i)} className="min-h-14 items-start px-4 py-2 text-left">
                    <span lang="zh-Hans" className="font-hanzi text-[1.4rem] leading-snug"><Words line={o.line} pinyin={pinyin} /></span>
                  </AnswerOption>
                </li>
              ))}
            </ul>
          </section>
        )}
      </PracticeBody>
      {checked && (
        <FeedbackPanel result={right ? "right" : "wrong"} title={right ? "¡Bien!" : "No era esa"} actionLabel={n + 1 < dialogue.turns.length ? "Seguir la conversación" : isLast ? nextLabel(true) : "Otra conversación"} onAction={goOn}>
          <p className="text-[15px]"><Mixed text={turn.options[chosen].why} /></p>
        </FeedbackPanel>
      )}
    </div>
  );
}

const BUBBLE = "max-w-[88%] rounded-2xl border px-3.5 py-2.5";

/** Algo ya dicho: lo de la otra persona a la izquierda, lo tuyo a la derecha. La marca lleva su texto: el color nunca informa solo. */
function Bubble({ line, mine = false, mark, pinyin = false, translated = false }: { line: ReadingLine; mine?: boolean; mark?: "right" | "wrong"; pinyin?: boolean; translated?: boolean }) {
  const Icon = mark === "wrong" ? X : Check;
  return (
    <div data-bubble={mine ? (mark === "wrong" ? "wrong" : "mine") : "theirs"} className={cn(BUBBLE, "flex items-start gap-2.5", mine ? cn("self-end rounded-tr-sm", ANSWER_TONE[mark === "wrong" ? "wrong" : "right"].surface) : "self-start rounded-tl-sm border-border bg-card")}>
      {mark && (
        <>
          <Icon className={cn("mt-1 size-5 shrink-0", ANSWER_TONE[mark].text)} strokeWidth={3} aria-hidden />
          <span className="sr-only">{mark === "right" ? "La que va:" : "Tu respuesta, no era esa:"}</span>
        </>
      )}
      <Said line={line} pinyin={pinyin} translated={translated} />
    </div>
  );
}

function Said({ line, pinyin, translated }: { line: ReadingLine; pinyin: boolean; translated: boolean }) {
  return (
    <div className="min-w-0">
      <p lang="zh-Hans" className="font-hanzi text-[1.3rem] leading-snug text-hanzi-ink"><Words line={line} pinyin={pinyin} /></p>
      {translated && <p className="text-[15px]">{line.es}</p>}
    </div>
  );
}

const WAVE = [9, 16, 28, 14, 22, 34, 20, 10, 26, 38, 24, 14, 30, 18, 9, 22, 34, 26, 12, 20, 30, 16, 24, 12, 18, 8];
/** Dibujo de audio: no es la onda real. Se enciende mientras suena. */
function Wave({ active }: { active: boolean }) {
  return (
    <span aria-hidden className="flex h-10 flex-1 items-center justify-between">
      {WAVE.map((h, i) => <span key={i} style={{ height: h }} className={cn("w-0.75 rounded-full bg-primary transition-opacity", active ? "opacity-100" : "opacity-45")} />)}
    </span>
  );
}

function ReplyResults({ dialogues, answers, helped, next, onRestart }: { dialogues: readonly Dialogue[]; answers: readonly number[]; helped: ReadonlySet<number>; next?: { href: string; label: string }; onRestart: () => void }) {
  const turns = dialogues.flatMap((d) => d.turns);
  const { right, byEar } = score(turns, answers, helped);
  const { playing, play, stop } = useLineAudio(turns.flatMap((t) => [t.ask, t.options[t.answer].line]));
  return (
    <ResultsLayout
      summary={`${right} de ${turns.length} respuestas bien`}
      detail={earSummary(byEar)}
      bar={
        <>
          {next && <Link href={next.href} className={cn(buttonVariants({ size: "lg" }))}>{next.label}</Link>}
          <Button size="lg" variant={next ? "outline" : "default"} onClick={onRestart}>Hacerlas otra vez</Button>
        </>
      }
    >
      <section className="flex flex-col">
        <h2 className="border-b border-border pb-2 font-medium">Las conversaciones</h2>
        <ul>
          {dialogues.map((d, k) => {
            // Dos frases por turno, y todos los diálogos tienen los mismos turnos.
            const from = k * d.turns.length;
            const sounding = playing !== null && Math.floor(playing / 2 / d.turns.length) === k;
            return (
              <li key={d.id} className="flex flex-col gap-3 border-b border-border py-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm text-muted-foreground">{[d.speaker, d.place?.toLowerCase()].filter(Boolean).join(", ") || `Conversación ${k + 1}`}</p>
                  <Button variant="outline" className="min-h-11" onClick={() => (sounding ? stop() : play(from * 2, (from + d.turns.length) * 2 - 1))}>
                    {sounding ? <Square className="fill-current" aria-hidden /> : <Volume2 aria-hidden />} {sounding ? "Detener" : "Escuchar"}
                  </Button>
                </div>
                {d.turns.map((t, i) => {
                  const ok = answers[from + i] === t.answer;
                  return (
                    <Fragment key={i}>
                      <Bubble line={t.ask} pinyin translated />
                      {!ok && <Bubble line={t.options[answers[from + i]].line} mine mark="wrong" />}
                      <Bubble line={t.options[t.answer].line} mine mark="right" pinyin translated />
                    </Fragment>
                  );
                })}
              </li>
            );
          })}
        </ul>
      </section>
      {dialogues.some((d) => d.status === "draft") && <p className="text-xs text-muted-foreground">Borrador: falta que lo revise una persona que sepa bien chino.</p>}
    </ResultsLayout>
  );
}

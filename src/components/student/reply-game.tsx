"use client";

import "./reply-game.css";
import { Fragment, useEffect, useRef, useState } from "react";
import { Square, Volume2, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { earSummary, linkMarks, replyItem, score, whoSays, type Dialogue } from "@/lib/dialogue";
import { lineText, type ReadingLine } from "@/lib/reading";
import { enqueueAnswer } from "@/lib/outbox";
import { noteHomeChange } from "@/lib/home-freshness";
import { recordSessionTime } from "@/actions/student";
import { speakChinese, whenAudioReady } from "@/lib/speech";
import { resultMood } from "@/lib/result-mood";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { answerState } from "./practice/answer-option";
import { AutoAudioToggle, useAutoMuted, VoiceRateButton } from "./practice/audio-controls";
import { NO_MARK, Words } from "./practice/chinese-words";
import { MixedText, NotebookOption } from "./practice/notebook";
import { ResultsLayout } from "./practice/practice-results";
import { PracticeFrame, PracticeHeader } from "./practice/practice-shell";
import { useLineAudio } from "./practice/use-line-audio";
import { VoiceDrop } from "./practice/voice-drop";
import { clock, usePracticeClock } from "./use-practice-clock";

// «Responde» (BRIEF-RESPONDE.md): alguien te dice algo, eliges qué contestar, reacciona y contestas otra vez. Se ve como
// un diálogo escrito (D50): quién habla al margen y su renglón al lado; el tuyo está vacío y se completa al responder.
// Lo que te dicen se oye y no se ve hasta responder, salvo que lo pidas (cuenta como ayuda, igual que el pinyin). La
// conversación sigue siempre con la correcta. Al corregir nada se mueve: el porqué ocupa el sitio de la pregunta.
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
  const script = useRef<HTMLElement>(null);
  const gap = useRef<HTMLDivElement>(null);
  const why = useRef<HTMLParagraphElement>(null);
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
  // El botón pulsado se apaga al responder y desaparece al seguir: el foco pasa al porqué y, en el turno siguiente, al diálogo.
  useEffect(() => {
    if (answers.length === 0) return;
    (checked ? why : script).current?.focus({ preventScroll: true });
    // Al seguir, y no al corregir, la página baja lo justo para que quepan las respuestas y el panel que viene.
    if (!checked) gap.current?.scrollIntoView({ block: "nearest" });
  }, [answers.length, checked]);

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

  const who = whoSays(dialogue.speaker);
  const marks = checked ? linkMarks(turn) : { ask: NO_MARK, reply: NO_MARK };
  const where = placeOf(dialogue);
  const longest = Math.max(...turn.options.map((o) => lineText(o.line).length));

  return (
    <PracticeFrame>
      <PracticeHeader title={`HSK ${level} · Responde`} index={index} count={steps.length} onExit={signedIn ? undefined : () => router.push("/lab")} notebook>
        <Button variant={pinyin ? "secondary" : "outline"} aria-pressed={pinyin} onClick={togglePinyin}>Pinyin</Button>
      </PracticeHeader>
      <main className="res" data-pinyin={pinyin || undefined}>
        <section ref={script} tabIndex={-1} aria-label="La conversación" className="res-script">
          {n === 0 && where && <p className="res-where">{where}</p>}
          {dialogue.turns.slice(0, n).map((t, i) => (
            <Fragment key={i}>
              <Said who={who} line={t.ask} past />
              <Said who="Tú" line={t.options[t.answer].line} past />
            </Fragment>
          ))}
          {checked || peeked ? (
            <Said who={who} line={turn.ask} marks={marks.ask} pinyin={pinyin} translated={checked} audio={{ on: playing === 0, toggle: () => (playing === 0 ? stop() : play(0)) }} />
          ) : (
            <div className="res-line">
              <span className="res-who">{who}</span>
              <Room lines={[turn.ask]} pinyin={pinyin} />
              <div className="res-voice">
                <VoiceDrop playing={playing === 0} onSay={() => play(0)} />
                <div className="res-tools"><VoiceRateButton /><AutoAudioToggle /></div>
              </div>
            </div>
          )}
          {checked ? (
            <Said who="Tú" mine room={turn.options.map((o) => o.line)} line={reply} marks={marks.reply} pinyin={pinyin} translated audio={{ on: playing === 1, toggle: () => (playing === 1 ? stop() : play(1)) }} />
          ) : (
            <div className="res-line res-mine"><span className="res-who">Tú</span><Room lines={turn.options.map((o) => o.line)} pinyin={pinyin} /><span className="res-blank" aria-hidden /></div>
          )}
        </section>
        <div className="res-q">
          {checked ? (
            <p ref={why} tabIndex={-1}><MixedText text={turn.options[chosen].why} /></p>
          ) : (
            <>
              <h1>¿Qué respondes?</h1>
              {!peeked && <Button variant="secondary" onClick={() => { setPeeked(true); help(index); }}>Ver lo que dice</Button>}
            </>
          )}
        </div>
        <ul className="res-opts" data-size={longest > 11 ? "long" : undefined}>
          {turn.options.map((o, i) => (
            <li key={lineText(o.line)}>
              <NotebookOption state={answerState({ checked, isAnswer: i === turn.answer, chosen: chosen === i })} pressed={chosen === i} onClick={() => pick(i)}>
                <span lang="zh-Hans" className="res-zh"><Words line={o.line} pinyin={pinyin} /></span>
                {checked && <span className="res-es">{o.line.es}</span>}
              </NotebookOption>
            </li>
          ))}
        </ul>
      </main>
      {checked ? (
        <FeedbackPanel compact result={right ? "right" : "wrong"} title={right ? "¡Bien!" : "No era esa"} actionLabel={n + 1 < dialogue.turns.length ? "Seguir" : isLast ? "Terminar" : "Otra conversación"} onAction={goOn} />
      ) : (
        <div ref={gap} className="cua-gap" aria-hidden />
      )}
    </PracticeFrame>
  );
}

/** Dónde estás y quién te habla, si el nivel lo dice. */
const placeOf = (d: Dialogue) => [d.speaker, d.place?.toLowerCase()].filter(Boolean).join(", ");

/**
 * El sitio de lo que saldrá al corregir, invisible, para que el renglón ya mida lo mismo. En el tuyo van las tres respuestas,
 * una sobre otra: el alto no delata cuál es.
 */
const Room = ({ lines, pinyin }: { lines: readonly ReadingLine[]; pinyin: boolean }) => (
  <div className="res-room" aria-hidden>
    {lines.map((line) => <div key={lineText(line)} className="res-text"><p lang="zh-Hans" className="res-zh"><Words line={line} pinyin={pinyin} /></p><p className="res-es">{line.es}</p></div>)}
  </div>
);

/** Un renglón del diálogo: quién habla, lo que dice y, si se puede oír, su botón. */
function Said({ who, line, mine = false, past = false, marks = NO_MARK, pinyin = false, translated = false, audio, room, children }: {
  who: string;
  line: ReadingLine;
  mine?: boolean;
  /** Ya quedó atrás: solo el chino, en pequeño. */
  past?: boolean;
  /** Lo que une la pregunta con la respuesta, subrayado. */
  marks?: ReadonlySet<number>;
  pinyin?: boolean;
  translated?: boolean;
  audio?: { on: boolean; toggle: () => void };
  /** Lo que ya reservaba sitio antes de corregir: lo sigue reservando. */
  room?: readonly ReadingLine[];
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("res-line", mine && "res-mine", past && "res-past")}>
      <span className="res-who">{who}<span className="sr-only">: </span></span>
      {room && <Room lines={room} pinyin={pinyin} />}
      <div className="res-text">
        <p lang="zh-Hans" className="res-zh"><Words line={line} pinyin={pinyin} marked={marks} /></p>
        {(translated || audio) && <p className="res-es" aria-hidden={!translated || undefined} data-wait={!translated || undefined}>{line.es}</p>}
        {children}
      </div>
      {audio && <SayButton on={audio.on} label={`Oír: ${lineText(line)}`} onClick={audio.toggle} />}
    </div>
  );
}

const SayButton = ({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) => (
  <button type="button" className="cua-say" aria-label={on ? "Detener" : label} onClick={onClick}>
    {on ? <Square className="size-4 fill-current" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}
  </button>
);

function ReplyResults({ dialogues, answers, helped, next, onRestart }: { dialogues: readonly Dialogue[]; answers: readonly number[]; helped: ReadonlySet<number>; next?: { href: string; label: string }; onRestart: () => void }) {
  const turns = dialogues.flatMap((d) => d.turns);
  const { right, byEar } = score(turns, answers, helped);
  const { playing, play, stop } = useLineAudio(turns.flatMap((t) => [t.ask, t.options[t.answer].line]));
  return (
    <ResultsLayout
      mood={resultMood(right, turns.length)}
      summary={`${right} de ${turns.length} respuestas`}
      detail={earSummary(byEar)}
      bar={
        <>
          {next && <Link href={next.href} className={cn(buttonVariants({ size: "lg" }))}>{next.label}</Link>}
          <Button size="lg" variant={next ? "outline" : "default"} onClick={onRestart}>Hacerlas otra vez</Button>
        </>
      }
      aside={dialogues.some((d) => d.status === "draft") && <p className="text-xs text-muted-foreground">Borrador: falta que lo revise una persona que sepa bien chino.</p>}
    >
      <div className="fin-sheet res-final">
        {dialogues.map((d, k) => {
          // Dos frases por turno, y todos los diálogos tienen los mismos turnos.
          const from = k * d.turns.length;
          const sounding = playing !== null && Math.floor(playing / 2 / d.turns.length) === k;
          const name = placeOf(d) || `Conversación ${k + 1}`;
          return (
            <section key={d.id}>
              <header>
                <h2>{name}</h2>
                <SayButton on={sounding} label={`Oír la conversación: ${name}`} onClick={() => (sounding ? stop() : play(from * 2, (from + d.turns.length) * 2 - 1))} />
              </header>
              {d.turns.map((t, i) => {
                const picked = answers[from + i];
                return (
                  <Fragment key={i}>
                    <Said who={whoSays(d.speaker)} line={t.ask} translated />
                    <Said who="Tú" line={t.options[t.answer].line} translated>
                      {picked !== t.answer && <p className="res-was"><X aria-hidden /><span>Elegiste <span lang="zh-Hans" className="font-hanzi">{lineText(t.options[picked].line)}</span></span></p>}
                    </Said>
                  </Fragment>
                );
              })}
            </section>
          );
        })}
      </div>
    </ResultsLayout>
  );
}

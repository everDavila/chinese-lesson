"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { BookOpen, Check, Headphones, PenLine, Timer, Volume2, X } from "lucide-react";
import { correctSentence, type CorrectionResult } from "@/actions/free-correction";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { SENTENCE_MAX, sentenceProblem } from "@/lib/free-correction";
import {
  ANSWER_SECONDS, charRight, charsOf, clock, listeningOf, MINUTES, parseSaved, PAUSE_MS, pinyinOf, PLAYS, readingOf, scoreExam, sentencesOf, standing, zh,
  type Answers, type BankItem, type Exam, type Heard, type Option, type PartScore, type Pieces, type ReadingItem, type Saved, type SentenceQuestion, type Stage, type Typed,
} from "@/lib/mock-exam";
import { speakChinese, stopChinese, whenAudioReady } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { ANSWER_TONE } from "./practice/answer-tone";
import { AnswerOption } from "./practice/answer-option";
import { ResultsLayout } from "./practice/practice-results";
import { PracticeActionBar, PracticeBody, PracticeFrame, PracticeHeader } from "./practice/practice-shell";

// Simulacro HSK 3 (BRIEF-SIMULACRO.md), piloto en /lab/simulacro: 35 preguntas con las tareas y el reloj del examen
// nuevo, a la mitad. Nada se corrige hasta el final. La escucha avanza sola y no se vuelve atrás; en lectura y escritura
// se va y se viene. Se guarda en este navegador (localStorage) para seguir si se cierra; en la base, nada.
// Pantalla y reloj vienen del mini simulacro (rama simulacro-hsk3, 59bee52), adaptados a contenido/simulacro/piloto.json.

const KEY = "renshi:simulacro:piloto";
const LETTERS = "ABCDEF";

/** Cómo quedó cada frase: revisándose, lo que dijo la IA, o por qué no se le mandó. */
type Review = { at: "checking" } | { at: "answered"; result: CorrectionResult } | { at: "skipped"; why: string };

const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};
const readRaw = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export function MockExam({ exam, signedIn }: { exam: Exam; signedIn: boolean }) {
  const listening = useMemo(() => listeningOf(exam), [exam]);
  const [stage, setStage] = useState<Stage>("intro");
  const [answers, setAnswers] = useState<Answers>({});
  const [typed, setTyped] = useState<Typed>({});
  const [heard, setHeard] = useState(0);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [reviews, setReviews] = useState<Readonly<Record<number, Review>>>({});
  // Lo guardado de una visita anterior: solo para ofrecer seguir desde la entrada.
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  const saved = useMemo(() => parseSaved(raw), [raw]);

  // Se guarda cada cambio mientras dura (y el resultado, hasta empezar de nuevo).
  useEffect(() => {
    if (stage === "intro") return;
    const state: Saved = { v: 1, stage, answers, typed, heard, deadline };
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // Sin almacenamiento (modo privado lleno): se puede hacer igual, solo que no se retoma.
    }
  }, [stage, answers, typed, heard, deadline]);

  const choose = (n: number, i: number) => setAnswers((now) => ({ ...now, [n]: i }));
  const write = (n: number, v: string) => setTyped((now) => ({ ...now, [n]: v }));
  const go = (to: Stage, minutes?: number) => {
    setStage(to);
    setDeadline(minutes ? Date.now() + minutes * 60_000 : null);
    window.scrollTo({ top: 0 });
  };

  const review = (values: Typed) => {
    for (const it of sentencesOf(exam)) {
      it.questions.forEach((q, i) => {
        const n = it.from + i;
        const text = values[n] ?? "";
        const why = notReviewed(text, q, signedIn);
        setReviews((now) => ({ ...now, [n]: why ? { at: "skipped", why } : { at: "checking" } }));
        if (!why) {
          correctSentence(text, [zh(q.word)], "")
            .catch((): CorrectionResult => ({ kind: "unavailable" }))
            .then((result) => setReviews((now) => ({ ...now, [n]: { at: "answered", result } })));
        }
      });
    }
  };
  const finish = () => {
    go("done");
    review(typed);
  };
  const resume = (s: Saved) => {
    setAnswers(s.answers);
    setTyped(s.typed);
    setHeard(Math.min(s.heard, listening.length - 1));
    setDeadline(s.deadline);
    setStage(s.stage);
  };
  const restart = () => {
    try {
      localStorage.removeItem(KEY);
    } catch {
      // nada que borrar
    }
    setAnswers({});
    setTyped({});
    setHeard(0);
    setReviews({});
    go("intro");
  };

  if (stage === "intro") return <Intro signedIn={signedIn} saved={saved} onStart={() => go("listening")} onResume={resume} onRestart={restart} />;
  if (stage === "listening") {
    return (
      <Listening
        questions={listening}
        index={heard}
        answers={answers}
        onChoose={choose}
        onNext={() => (heard + 1 === listening.length ? go("before-reading") : setHeard(heard + 1))}
      />
    );
  }
  if (stage === "before-reading") return <Between done="Escucha" next="Lectura" text={`15 preguntas en ${MINUTES.reading} minutos. Puedes ir y volver entre ellas.`} onStart={() => go("reading", MINUTES.reading)} />;
  if (stage === "before-writing") return <Between done="Lectura" next="Escritura" text={`Tres caracteres y dos frases en ${MINUTES.writing} minutos. Necesitas el teclado chino.`} onStart={() => go("writing", MINUTES.writing)} />;
  if (stage === "reading") {
    const pages = readingOf(exam).map((it) => <ReadingPage key={it.id} item={it} answers={answers} onChoose={choose} />);
    return <Timed key="reading" title="Lectura" deadline={deadline} pages={pages} onEnd={() => go("before-writing")} />;
  }
  if (stage === "writing") {
    const pages = [
      ...charsOf(exam).map((it) => (
        <div key={it.id} className="flex flex-col gap-6">
          <h1 className="text-lg font-medium">Escribe el carácter que falta</h1>
          {it.questions.map((q, i) => {
            const n = it.from + i;
            return (
              <section key={n} className="flex flex-col gap-1" aria-label={`Pregunta ${n}`}>
                <p className="text-sm text-muted-foreground tabular-nums">{n}</p>
                <p lang="zh-Hans" className="font-hanzi text-2xl leading-[2.6] text-hanzi-ink">
                  {zh(q.before)}
                  <label className="mx-1 inline-flex flex-col items-center align-middle leading-none">
                    <span lang="zh-Latn" className="mb-1 font-sans text-sm text-muted-foreground">{q.hint}</span>
                    <span className="sr-only">Carácter que se lee {q.hint}</span>
                    <input
                      lang="zh-Hans"
                      value={typed[n] ?? ""}
                      onChange={(e) => write(n, e.target.value)}
                      maxLength={4}
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      className="h-12 w-14 rounded-lg border-2 border-input bg-card text-center font-hanzi text-2xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                    />
                  </label>
                  {zh(q.after)}
                </p>
              </section>
            );
          })}
        </div>
      )),
      ...sentencesOf(exam).flatMap((it) => it.questions.map((q, i) => <SentencePage key={it.from + i} n={it.from + i} task={q} value={typed[it.from + i] ?? ""} onChange={(v) => write(it.from + i, v)} />)),
    ];
    return <Timed key="writing" title="Escritura" deadline={deadline} pages={pages} onEnd={finish} />;
  }
  return <Results exam={exam} listening={listening} answers={answers} typed={typed} reviews={reviews} onReview={() => review(typed)} onAgain={restart} />;
}

/** Por qué una frase no va a la IA, o null si va. */
function notReviewed(text: string, task: SentenceQuestion, signedIn: boolean): string | null {
  const word = zh(task.word);
  const problem = sentenceProblem(text, [{ hanzi: word }]);
  if (problem?.kind === "empty") return "No escribiste esta frase.";
  if (problem?.kind === "not-hanzi") return "Solo se revisan frases escritas en caracteres.";
  if (problem?.kind === "long") return "La frase es demasiado larga para revisarla.";
  if (problem) return `Tu frase no lleva ${word}.`;
  return signedIn ? null : "Entra con tu cuenta para que se revise tu frase. Compárala con el ejemplo.";
}

function Intro({ signedIn, saved, onStart, onResume, onRestart }: { signedIn: boolean; saved: Saved | null; onStart: () => void; onResume: (s: Saved) => void; onRestart: () => void }) {
  const parts = [
    { icon: Headphones, name: "Escucha", text: "15 audios, unos 12 minutos. Cada uno suena dos veces y avanza solo." },
    { icon: BookOpen, name: "Lectura", text: `15 preguntas, ${MINUTES.reading} minutos.` },
    { icon: PenLine, name: "Escritura", text: `3 caracteres y 2 frases, ${MINUTES.writing} minutos.` },
  ];
  const midway = saved && saved.stage !== "intro" && saved.stage !== "done";
  return (
    <PracticeFrame>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold">Simulacro de HSK 3</h1>
          <p className="text-muted-foreground">La mitad del examen nuevo, con sus tareas y su ritmo: 35 preguntas en unos 37 minutos. Sin pinyin, sin pistas y sin corrección hasta el final.</p>
        </div>
        <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card">
          {parts.map(({ icon: Icon, name, text }) => (
            <li key={name} className="flex items-center gap-4 px-4 py-3">
              <Icon className="size-6 shrink-0 text-gold" aria-hidden />
              <div><p className="font-medium">{name}</p><p className="text-sm text-muted-foreground">{text}</p></div>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-2 text-sm text-muted-foreground">
          <p>Hazlo de corrido, con audífonos. Mide bien solo la primera vez: la segunda ya recuerdas las respuestas.</p>
          <p>Diferencias con el examen: en vez de fotos, escenas descritas en español; los caracteres se teclean; las voces son sintéticas; no incluye el oral.</p>
          <p>Si cierras la página, sigues donde quedaste en este navegador. El reloj no se detiene.</p>
          {!signedIn && <p>Sin entrar con tu cuenta puedes hacerlo entero, pero tus dos frases no se revisan.</p>}
        </div>
      </main>
      <PracticeActionBar className="max-w-2xl flex-col items-stretch gap-2">
        {midway ? (
          <>
            <Button size="lg" onClick={() => onResume(saved)}>Seguir donde quedé</Button>
            <Button variant="ghost" onClick={onRestart}>Empezar de nuevo</Button>
          </>
        ) : saved?.stage === "done" ? (
          <>
            <Button size="lg" onClick={() => onResume(saved)}>Ver mi resultado</Button>
            <Button variant="ghost" onClick={onRestart}>Hacerlo otra vez</Button>
          </>
        ) : (
          <Button size="lg" onClick={onStart}>Empezar con el sonido puesto</Button>
        )}
      </PracticeActionBar>
    </PracticeFrame>
  );
}

function Between({ done, next, text, onStart }: { done: string; next: string; text: string; onStart: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <PracticeFrame>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-3 px-4 py-16 text-center">
        <p className="text-muted-foreground">{done}: terminada</p>
        <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none">Sigue: {next}</h1>
        <p className="max-w-sm text-balance text-muted-foreground">{text} El reloj empieza cuando tú quieras.</p>
      </main>
      <PracticeActionBar className="max-w-2xl"><Button size="lg" className="flex-1" onClick={onStart}>Empezar {next.toLowerCase()}</Button></PracticeActionBar>
    </PracticeFrame>
  );
}

/** Cuenta regresiva hasta una hora fija: no se atrasa con la pestaña en segundo plano ni al recargar. */
function useCountdown(until: number | null, onEnd: () => void): number {
  const [now, setNow] = useState(() => Date.now());
  const end = useEffectEvent(onEnd);
  useEffect(() => {
    if (until === null) return;
    const timer = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t < until) return;
      clearInterval(timer);
      end();
    }, 250);
    return () => clearInterval(timer);
  }, [until]);
  return until === null ? 0 : Math.max(0, Math.ceil((until - now) / 1000));
}

function Listening({ questions, index, answers, onChoose, onNext }: { questions: readonly Heard[]; index: number; answers: Answers; onChoose: (n: number, i: number) => void; onNext: () => void }) {
  const question = questions[index];
  const next = () => {
    stopChinese();
    onNext();
  };
  return (
    <PracticeFrame>
      <PracticeHeader title="Escucha" index={index} count={questions.length} />
      <ListeningQuestionView key={question.n} question={question} first={index === 0} last={index + 1 === questions.length} chosen={answers[question.n]} onChoose={(i) => onChoose(question.n, i)} onNext={next} />
    </PracticeFrame>
  );
}

function ListeningQuestionView({ question, first, last, chosen, onChoose, onNext }: { question: Heard; first: boolean; last: boolean; chosen?: number; onChoose: (i: number) => void; onNext: () => void }) {
  /** Cuántas veces terminó de sonar. */
  const [heard, setHeard] = useState(0);
  const [answerUntil, setAnswerUntil] = useState<number | null>(null);
  const answering = heard >= PLAYS;
  const left = useCountdown(answerUntil, onNext);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!first) heading.current?.focus({ preventScroll: true });
  }, [first]);
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let cancel = () => {};
    const say = (time: number) => {
      if (stopped) return;
      // A velocidad normal, como en el examen, aunque en sus ajustes haya elegido otra.
      speakChinese(question.script, 1, () => {
        if (stopped) return;
        setHeard(time);
        if (time < PLAYS) timer = setTimeout(() => say(time + 1), PAUSE_MS);
        else setAnswerUntil(Date.now() + ANSWER_SECONDS * 1000);
      }, question.spoken);
    };
    timer = setTimeout(() => { cancel = whenAudioReady(() => say(1)); }, 1200);
    return () => {
      stopped = true;
      clearTimeout(timer);
      cancel();
      stopChinese();
    };
  }, [question]);
  const scene = question.kind === "escena";
  return (
    <>
      <PracticeBody prompt={scene ? "Escucha y elige la escena que corresponde" : "Escucha y elige la respuesta"} className="gap-5">
        <div className="flex min-h-24 items-center gap-4 rounded-2xl border border-border bg-card px-4 py-4">
          {answering ? <Timer className="size-8 shrink-0 text-gold" aria-hidden /> : <Volume2 className="size-8 shrink-0 text-gold" aria-hidden />}
          <div>
            <h2 ref={heading} tabIndex={-1} className="font-medium outline-none">
              <span className="text-muted-foreground tabular-nums">{question.n} · </span>
              {answering ? "Marca tu respuesta" : heard === 0 ? "Primera vez" : "Segunda vez"}
            </h2>
            <p className="text-sm text-muted-foreground tabular-nums">
              {answering ? `Sigue solo en ${left} s` : scene ? "En el examen son fotos; aquí, escenas." : "La pregunta va al final del audio."}
            </p>
          </div>
        </div>
        <Options options={question.options} chosen={chosen} onChoose={onChoose} />
      </PracticeBody>
      <PracticeActionBar className="max-w-2xl"><Button size="lg" variant={chosen === undefined ? "outline" : "default"} className="flex-1" onClick={onNext}>{last ? "Terminar la escucha" : "Siguiente"}</Button></PracticeActionBar>
    </>
  );
}

const OptionText = ({ option, big = true }: { option: Option; big?: boolean }) =>
  option.zh ? <span lang="zh-Hans" className={cn("font-hanzi", big ? "text-xl" : "text-lg")}>{zh(option.zh)}</span> : <span className="text-base font-medium">{option.es}</span>;

/** Opciones una debajo de otra, con su letra, como en el examen. */
function Options({ options, chosen, onChoose }: { options: readonly Option[]; chosen?: number; onChoose: (i: number) => void }) {
  return (
    <ul className="flex flex-col gap-2">
      {options.map((o, i) => (
        <li key={i}>
          <AnswerOption state={chosen === i ? "selected" : "idle"} pressed={chosen === i} onClick={() => onChoose(i)} className="min-h-14 flex-row justify-start gap-3 px-4 py-2 text-left">
            <span className="text-sm text-muted-foreground">{LETTERS[i]}</span>
            <OptionText option={o} />
          </AnswerOption>
        </li>
      ))}
    </ul>
  );
}

const asOptions = (list: readonly Pieces[]): Option[] => list.map((p) => ({ zh: p, es: p.es }));

/** Opciones compartidas arriba, con su letra; en cada pregunta se toca la letra. */
function Letters({ n, count, chosen, labels, onChoose }: { n: number; count: number; chosen?: number; labels: readonly string[]; onChoose: (n: number, i: number) => void }) {
  return (
    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
      {Array.from({ length: count }, (_, i) => (
        <Button key={i} variant={chosen === i ? "default" : "outline"} className="min-h-11 px-0" aria-pressed={chosen === i} aria-label={`${LETTERS[i]}: ${labels[i]}`} onClick={() => onChoose(n, i)}>{LETTERS[i]}</Button>
      ))}
    </div>
  );
}

function SharedOptions({ options }: { options: readonly Pieces[] }) {
  return (
    <ul className="flex flex-col gap-1 rounded-2xl border border-border bg-card px-4 py-3">
      {options.map((o, i) => <li key={i} className="flex items-baseline gap-3"><span className="text-sm text-muted-foreground">{LETTERS[i]}</span><span lang="zh-Hans" className="font-hanzi text-xl leading-relaxed">{zh(o)}</span></li>)}
    </ul>
  );
}

const Gap = () => <span aria-label="hueco" className="mx-1 inline-block w-12 border-b-2 border-foreground align-baseline">&nbsp;</span>;

function BankSentence({ q }: { q: BankItem["questions"][number] }) {
  return (
    <div lang="zh-Hans" className="font-hanzi text-xl leading-relaxed text-hanzi-ink">
      {q.ask && <p>A：{zh(q.ask)}</p>}
      <p>{q.ask ? "B：" : ""}{zh(q.before)}<Gap />{zh(q.after)}</p>
      {q.reply && <p>B：{zh(q.reply)}</p>}
    </div>
  );
}

function ReadingPage({ item, answers, onChoose }: { item: ReadingItem; answers: Answers; onChoose: (n: number, i: number) => void }) {
  if (item.type === "texto") {
    return (
      <div className="flex flex-col gap-5">
        <h1 className="text-lg font-medium">Lee el texto y responde</h1>
        <div lang="zh-Hans" className="rounded-2xl border border-border bg-card px-4 py-4 font-hanzi text-[21px] leading-relaxed text-hanzi-ink">{item.lines.map((l, i) => <span key={i}>{zh(l)}</span>)}</div>
        {item.questions.map((q, i) => (
          <section key={i} className="flex flex-col gap-3" aria-label={`Pregunta ${item.from + i}`}>
            <h2 lang="zh-Hans" className="font-hanzi text-xl"><span className="font-sans text-sm text-muted-foreground tabular-nums">{item.from + i} · </span>★ {zh(q.question)}</h2>
            <Options options={asOptions(q.options)} chosen={answers[item.from + i]} onChoose={(c) => onChoose(item.from + i, c)} />
          </section>
        ))}
      </div>
    );
  }
  const labels = item.options.map(zh);
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-lg font-medium">{item.type === "replicas" ? "Elige la respuesta de cada frase" : "Elige la palabra que falta"}</h1>
      <SharedOptions options={item.options} />
      <p className="-mt-2 text-sm text-muted-foreground">Cada letra se usa una vez; sobra una.</p>
      {item.type === "replicas"
        ? item.questions.map((q, i) => (
            <section key={i} className="flex flex-col gap-2" aria-label={`Pregunta ${item.from + i}`}>
              <p lang="zh-Hans" className="font-hanzi text-xl leading-relaxed text-hanzi-ink"><span className="font-sans text-sm text-muted-foreground tabular-nums">{item.from + i} · </span>{zh(q.question)}</p>
              <Letters n={item.from + i} count={item.options.length} chosen={answers[item.from + i]} labels={labels} onChoose={onChoose} />
            </section>
          ))
        : item.questions.map((q, i) => (
            <section key={i} className="flex flex-col gap-2" aria-label={`Pregunta ${item.from + i}`}>
              <p className="text-sm text-muted-foreground tabular-nums">{item.from + i}</p>
              <BankSentence q={q} />
              <Letters n={item.from + i} count={item.options.length} chosen={answers[item.from + i]} labels={labels} onChoose={onChoose} />
            </section>
          ))}
    </div>
  );
}

function SentencePage({ n, task, value, onChange }: { n: number; task: SentenceQuestion; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-lg font-medium"><span className="text-muted-foreground tabular-nums">{n} · </span>Escribe una frase con esta palabra</h1>
      <div className="flex flex-col items-center gap-1 rounded-2xl border border-border bg-card px-4 py-5 text-center">
        <p lang="zh-Hans" className="font-hanzi text-4xl text-hanzi-ink">{zh(task.word)}</p>
        <p className="mt-2 text-balance">{task.scene}</p>
        <p className="text-xs text-muted-foreground">En el examen es una foto.</p>
      </div>
      <label className="flex flex-col gap-2">
        <span className="text-sm text-muted-foreground">Tu frase, en caracteres</span>
        <textarea lang="zh-Hans" rows={2} maxLength={SENTENCE_MAX + 20} value={value} onChange={(e) => onChange(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} className="w-full rounded-xl border-2 border-input bg-card px-4 py-3 font-hanzi text-2xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none" />
      </label>
    </div>
  );
}

/** Una parte con reloj: páginas entre las que se va y se viene. Al acabarse el tiempo, termina sola. */
function Timed({ title, deadline, pages, onEnd }: { title: string; deadline: number | null; pages: React.ReactNode[]; onEnd: () => void }) {
  const [page, setPage] = useState(0);
  const left = useCountdown(deadline, onEnd);
  const body = useRef<HTMLElement>(null);
  const move = (to: number) => {
    setPage(to);
    window.scrollTo({ top: 0 });
    body.current?.focus({ preventScroll: true });
  };
  const last = page + 1 === pages.length;
  return (
    <PracticeFrame>
      <PracticeHeader title={title} index={page} count={pages.length}>
        <span role="timer" aria-label="Tiempo que queda" className={cn("flex items-center gap-1 text-sm font-medium tabular-nums", left <= 60 && "text-rating-1")}><Timer className="size-4" aria-hidden />{clock(left)}</span>
      </PracticeHeader>
      <main ref={body} tabIndex={-1} className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pb-6 outline-none sm:px-6">{pages[page]}</main>
      <PracticeActionBar className="max-w-2xl">
        {page > 0 && <Button size="lg" variant="outline" className="flex-1" onClick={() => move(page - 1)}>Anterior</Button>}
        <Button size="lg" className="flex-1" onClick={() => (last ? onEnd() : move(page + 1))}>{last ? `Terminar ${title.toLowerCase()}` : "Siguiente"}</Button>
      </PracticeActionBar>
    </PracticeFrame>
  );
}

const STANDING = {
  far: { title: "Todavía lejos del 60 %", text: "Hoy no alcanzaría. Practica primero la parte más floja." },
  near: { title: "Cerca del 60 %", text: "Con 33 preguntas podría caer de un lado o del otro." },
  above: { title: "Por encima del 60 %", text: "Buena señal. El examen real es el doble de largo y suma el oral, que aquí no se mide." },
} as const;

const PRACTICE = {
  listening: [{ href: "/lab/escucha-la-frase", label: "Escucha la frase" }, { href: "/lab/responde", label: "Responde" }],
  reading: [{ href: "/lab/lee-un-texto?nivel=3", label: "Lee un texto corto" }, { href: "/lab/gramatica-niveles?nivel=3", label: "Gramática" }],
  writing: [{ href: "/lab/teclea-la-palabra", label: "Teclea la palabra" }, { href: "/lab/corregir-mi-chino?nivel=3", label: "Corregir mi chino" }],
} as const;

function Results({ exam, listening, answers, typed, reviews, onReview, onAgain }: {
  exam: Exam; listening: readonly Heard[]; answers: Answers; typed: Typed; reviews: Readonly<Record<number, Review>>; onReview: () => void; onAgain: () => void;
}) {
  const score = scoreExam(exam, answers, typed);
  const where = STANDING[standing(score.total)];
  const parts = [
    { id: "listening" as const, name: "Escucha", score: score.listening },
    { id: "reading" as const, name: "Lectura", score: score.reading },
    { id: "writing" as const, name: "Caracteres", score: score.writing },
  ];
  const sentences = sentencesOf(exam).flatMap((it) => it.questions.map((q, i) => ({ n: it.from + i, q })));
  const reviewed = sentences.some(({ n }) => reviews[n]);
  return (
    <ResultsLayout title={where.title} summary={`${score.total.right} de ${score.total.count} correctas`} detail={where.text} bar={<><Link href="/lab" className={cn(buttonVariants({ size: "lg" }))}>Volver al laboratorio</Link><Button size="lg" variant="outline" onClick={onAgain}>Hacerlo otra vez</Button></>}>
      <section aria-label="Por parte" className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card">
        {parts.map((p) => <PartRow key={p.id} {...p} />)}
      </section>
      <p className="text-sm text-muted-foreground">No es una nota sobre 300: con 33 preguntas, la cifra puede moverse unos 17 puntos porcentuales. Las dos frases no suman.</p>

      <Block title="Tus dos frases">
        {!reviewed && <Button variant="outline" className="mt-3 self-start" onClick={onReview}>Revisar mis frases</Button>}
        {sentences.map(({ n, q }) => <SentenceReview key={n} n={n} task={q} text={typed[n] ?? ""} review={reviews[n]} />)}
      </Block>
      <Block title="Escucha">
        {listening.map((q) => (
          <Item key={q.n} n={q.n} right={answers[q.n] === q.answer} yours={q.options[answers[q.n]]} correct={q.options[q.answer]} why={q.why} script={q}>
            {q.lines.map((l, i) => <Said key={i} p={l} who={l.voice === "hombre" ? "男" : "女"} />)}
            {q.question && <Said p={q.question} who="问" />}
          </Item>
        ))}
      </Block>
      <Block title="Lectura">
        {readingOf(exam).flatMap((it) =>
          it.questions.map((q, i) => {
            const n = it.from + i;
            const options = it.type === "texto" ? asOptions(it.questions[i].options) : asOptions(it.options);
            return (
              <Item key={n} n={n} right={answers[n] === q.answer} yours={options[answers[n]]} correct={options[q.answer]} why={q.why}>
                {it.type === "texto" && i === 0 && it.lines.map((l, k) => <Said key={k} p={l} />)}
                {it.type === "texto" && <Said p={it.questions[i].question} who="★" />}
                {it.type === "replicas" && <Said p={it.questions[i].question} />}
                {it.type === "banco" && <BankReview q={it.questions[i]} answer={it.options[q.answer]} />}
              </Item>
            );
          }),
        )}
      </Block>
      <Block title="Caracteres">
        {charsOf(exam).flatMap((it) =>
          it.questions.map((q, i) => {
            const n = it.from + i;
            const mine = (typed[n] ?? "").trim();
            return (
              <Item key={n} n={n} right={charRight(q, typed[n])} yours={mine ? { es: mine, zh: { pieces: [mine], es: "" } } : undefined} correct={{ zh: { pieces: [q.answerText], es: "" }, es: "" }} why={q.why}>
                <span className="block">{zh(q.before)}<b>{q.answerText}</b>{zh(q.after)}</span>
                <span className="block font-sans text-sm text-muted-foreground">{q.es}</span>
              </Item>
            );
          }),
        )}
      </Block>
      <p className="text-xs text-muted-foreground">Borrador: estas preguntas no las ha revisado una persona que sepa bien chino. No son del examen oficial.</p>
    </ResultsLayout>
  );
}

function PartRow({ id, name, score }: { id: keyof typeof PRACTICE; name: string; score: PartScore }) {
  return (
    <div className="flex flex-col gap-2 px-4 py-3">
      <div className="flex items-baseline justify-between gap-3"><h2 className="font-medium">{name}</h2><p className="tabular-nums">{score.right} de {score.count}</p></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-border" aria-hidden><div className="h-full bg-gold" style={{ width: `${(score.right / score.count) * 100}%` }} /></div>
      {score.right < score.count * 0.8 && (
        <p className="text-sm text-muted-foreground">Para practicarla: {PRACTICE[id].map((l, i) => <span key={l.href}>{i > 0 && " · "}<Link href={l.href} className="font-medium text-foreground underline underline-offset-4">{l.label}</Link></span>)}</p>
      )}
    </div>
  );
}

const Block = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="flex flex-col">
    <h2 className="border-b border-border pb-2 font-medium">{title}</h2>
    {children}
  </section>
);

/** Una línea en chino con su pinyin y su traducción. */
function Said({ p, who }: { p: Pieces; who?: string }) {
  return (
    <span className="mb-1 block">
      <span lang="zh-Hans" className="block">{who && <span className="text-muted-foreground">{who}：</span>}{zh(p)}</span>
      {p.pinyin && <span lang="zh-Latn" className="block font-sans text-sm text-muted-foreground">{pinyinOf(p)}</span>}
      {p.es && <span className="block font-sans text-sm text-muted-foreground">{p.es}</span>}
    </span>
  );
}

function BankReview({ q, answer }: { q: BankItem["questions"][number]; answer: Pieces }) {
  return (
    <span className="block">
      {q.ask && <span className="block">A：{zh(q.ask)}</span>}
      <span className="block">{q.ask ? "B：" : ""}{zh(q.before)}<b>{zh(answer)}</b>{zh(q.after)}</span>
      {q.reply && <span className="block">B：{zh(q.reply)}</span>}
      <span className="block font-sans text-sm text-muted-foreground">{q.es}</span>
    </span>
  );
}

/** Una pregunta corregida. Las falladas se abren solas; las otras, al tocarlas. */
function Item({ n, right, yours, correct, why, script, children }: { n: number; right: boolean; yours?: Option; correct: Option; why: string; script?: Heard; children: React.ReactNode }) {
  const Icon = right ? Check : X;
  return (
    <details open={!right} className="border-b border-border py-1">
      <summary className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
        <Icon className={cn("size-5 shrink-0", ANSWER_TONE[right ? "right" : "wrong"].text)} aria-hidden />
        <span className="sr-only">{right ? "Bien: " : "Mal: "}</span>
        <span className="text-sm text-muted-foreground tabular-nums">{n}</span>
        <OptionText option={correct} big={false} />
      </summary>
      <div className="flex flex-col gap-2 pb-3 pl-8">
        <div className="font-hanzi text-lg leading-relaxed text-hanzi-ink">{children}</div>
        {!right && <p className="text-sm">{yours ? <>Marcaste <OptionText option={yours} big={false} /></> : "La dejaste sin responder."}</p>}
        {correct.zh && correct.es && <p className="text-sm text-muted-foreground">Correcta: {correct.es}</p>}
        <p className="text-[15px]">{why}</p>
        {script && <Button variant="outline" className="min-h-11 self-start" onClick={() => speakChinese(script.script, 1, undefined, script.spoken)}><Volume2 aria-hidden />Oírlo otra vez</Button>}
      </div>
    </details>
  );
}

function SentenceReview({ n, task, text, review }: { n: number; task: SentenceQuestion; text: string; review?: Review }) {
  const result = review?.at === "answered" ? review.result : null;
  const verdict = result?.kind === "verdict" ? result.correction : null;
  return (
    <article className="flex flex-col gap-2 border-b border-border py-4">
      <p className="text-sm text-muted-foreground"><span className="tabular-nums">{n} · </span><span lang="zh-Hans" className="font-hanzi text-base text-foreground">{zh(task.word)}</span> · {task.scene}</p>
      {text.trim() ? <p lang="zh-Hans" className="font-hanzi text-xl wrap-break-word text-hanzi-ink">{text}</p> : null}
      <div role="status" className="flex flex-col gap-1 text-[15px]">
        {review?.at === "checking" && <p className="text-muted-foreground">Revisando tu frase…</p>}
        {review?.at === "skipped" && <p>{review.why}</p>}
        {result && !verdict && <p>No se pudo revisar ahora. Compárala con el ejemplo.</p>}
        {verdict?.correct && <p className={cn("flex items-center gap-2 font-medium", ANSWER_TONE.right.text)}><Check className="size-5" aria-hidden />Está bien</p>}
        {verdict && !verdict.correct && (
          <>
            <p>Mejor así: <span lang="zh-Hans" className="font-hanzi text-xl">{verdict.corrected}</span></p>
            {verdict.reasons.map((r) => <p key={r.text} className="text-muted-foreground">{r.text}</p>)}
          </>
        )}
        {verdict && <p className="text-xs text-muted-foreground">La revisó una IA: puede equivocarse.</p>}
      </div>
      <p className="text-sm text-muted-foreground">Un ejemplo: <span lang="zh-Hans" className="font-hanzi text-base text-foreground">{zh(task.model)}</span> {task.model.es}</p>
    </article>
  );
}

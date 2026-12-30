"use client";

import "./write-game.css";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { RotateCcw } from "lucide-react";
import { importLocalProgress } from "@/actions/student";
import { RiceLines } from "@/components/hanzi/calligraphy-grid";
import { Button } from "@/components/ui/button";
import { noteHomeChange } from "@/lib/home-freshness";
import type { Lesson, LessonItem, StrokeData } from "@/lib/lesson-types";
import { enqueueEvent, enqueueKnown } from "@/lib/outbox";
import { speakChinese } from "@/lib/speech";
import { strokeWay } from "@/lib/stroke-way";
import { attemptRating, worstStroke, writeVerdict, type WriteAttempt } from "@/lib/write-attempt";
import { BookmarkButton } from "./bookmark-button";
import { FeedbackPanel } from "./feedback-panel";
import { ExampleSentence, pickExample } from "./practice/example-sentence";
import { MixedText, NotebookSay } from "./practice/notebook";
import { itemsById, PracticeResults, REINFORCE_TITLE } from "./practice/practice-results";
import { nextLabel, PracticeActionBar, PracticeEmpty, PracticeFrame, PracticeHeader } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";
import { WritePad, type WritePadHandle } from "./practice/write-pad";
import { progressStore } from "./student-store";
import { usePracticeClock } from "./use-practice-clock";

// Ejercicio «Escribir» (D47): con el significado y el pinyin a la vista, la palabra se escribe de memoria, trazo a
// trazo, en una casilla grande y un carácter a la vez. La guía sale sola en las palabras nunca escritas. Al terminar,
// el mismo cuadro enseña la palabra con el trazo que falló en rojo, hacia dónde va, y su oración. La valoración sale
// de los fallos (src/lib/write-attempt.ts). Marcar «Ya la sé» y ver la ficha, en el resultado.
//
// Guarda un intento por palabra (`skill: "write"`): el primero. Repetirla o reforzarla no guarda nada.

type Card = { id: string; key: string; hanzi: string; pinyin: string; meaning: string; chars: { char: string; data: StrokeData }[] };
type Mark = "known" | "dismissed";

const UPLOADED_KEY = "renshi:alumno:subido";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const identity = (card: Card) => card;

export function WriteGame({ lesson, signedIn = false, written = [], bookmarked = [] }: {
  lesson: Lesson;
  signedIn?: boolean;
  /** Las que ya escribió alguna vez (con sesión): empiezan sin guía. */
  written?: readonly string[];
  bookmarked?: readonly string[];
}) {
  // Sin datos de trazos no se puede corregir: ese carácter se salta y, si no queda ninguno, la palabra no sale.
  const initial = useMemo<Card[]>(
    () => lesson.items.map((it, i) => {
      const sense = it.word.senses[it.senseIndex];
      return {
        id: it.senseId ?? `n${i}`,
        key: it.senseId ?? `${it.word.hanzi}#${it.senseIndex}`,
        hanzi: it.word.hanzi,
        pinyin: sense?.pinyin ?? "",
        meaning: sense?.meaning.es ?? "",
        chars: it.characters.flatMap((c) => (c.strokes?.strokes.length ? [{ char: c.char, data: c.strokes }] : [])),
      };
    }).filter((c) => c.chars.length > 0),
    [lesson],
  );
  const items = useMemo(() => itemsById(lesson), [lesson]);
  const progress = useSyncExternalStore(progressStore.subscribe, progressStore.snapshot, progressStore.serverSnapshot);
  // El registro es propio (escribir, con sus trazos), así que la sesión común no guarda nada.
  const session = usePracticeSession({ initial, card: identity, signedIn: false, exercise: null });
  const { touch, activeMs } = usePracticeClock(() => {});
  const sessionId = useRef<string | null>(null);
  const [run, setRun] = useState(0);
  const [attempt, setAttempt] = useState<WriteAttempt | null>(null);
  const [answered, setAnswered] = useState(false);
  const [marks, setMarks] = useState<ReadonlyMap<string, Mark>>(new Map());
  const [hearts, setHearts] = useState<ReadonlySet<string>>(() => new Set(bookmarked));
  const panel = useRef<HTMLDivElement>(null);

  // Con cuenta, lo que ya había en el dispositivo se sube una sola vez.
  useEffect(() => {
    if (!signedIn) return;
    try {
      if (localStorage.getItem(UPLOADED_KEY)) return;
      const records = Object.entries(progressStore.snapshot())
        .filter(([key]) => UUID.test(key))
        .map(([senseId, r]) => ({ senseId, rating: r.rating, mistakes: r.mistakes, mode: r.mode, gaveUp: r.gaveUp, at: r.at }));
      noteHomeChange(importLocalProgress(records)).then((ok) => {
        if (ok) localStorage.setItem(UPLOADED_KEY, new Date().toISOString());
      });
    } catch {}
  }, [signedIn]);

  // La casilla desaparece al terminar: el foco pasa a «Siguiente».
  useLayoutEffect(() => {
    if (attempt) panel.current?.querySelector<HTMLElement>("button:last-of-type")?.focus({ preventScroll: true });
  }, [attempt]);

  const sessionOf = () => (sessionId.current ??= crypto.randomUUID());
  const mark = (id: string, kind: Mark) => {
    enqueueKnown({ senseId: id, kind, sessionId: sessionOf(), skill: "write" });
    setMarks(new Map(marks).set(id, kind));
  };

  const card = session.question;
  if (!card) return <PracticeEmpty title="No hay palabras para escribir" reason="Estas palabras no tienen sus trazos guardados. Elige otra fuente." />;
  if (session.finished) {
    return (
      <PracticeResults
        {...session.results}
        rows={session.cards}
        items={items}
        qualifier="bien escritas"
        rightTitle="Bien escritas"
        rightLabel="Bien escrita"
        current="escribir"
        sheetActions={signedIn ? (item) => item.senseId && (
          <WordActions key={item.senseId} senseId={item.senseId} mark={marks.get(item.senseId)} onMark={mark} heart={hearts.has(item.senseId)} onHeart={(id, on) => setHearts(new Set(on ? [...hearts, id] : [...hearts].filter((x) => x !== id)))} />
        ) : undefined}
      />
    );
  }

  const finish = (done: WriteAttempt) => {
    touch();
    setAttempt(done);
    speakChinese(card.hanzi);
    if (answered) return;
    setAnswered(true);
    const rating = attemptRating(done);
    const hit = rating >= 3;
    session.answer(hit);
    if (session.reinforcing) return;
    const mistakes = done.failedStrokes.length;
    if (!signedIn) {
      progressStore.save(card.key, { rating, mistakes, mode: done.guided ? "guide" : "free", gaveUp: done.shown, at: new Date().toISOString() });
      return;
    }
    if (card.id.startsWith("n")) return;
    enqueueEvent({
      skill: "write",
      sessionId: sessionOf(),
      senseId: card.id,
      outcome: done.shown ? "gave_up" : hit ? "correct" : "wrong",
      rating,
      mistakes,
      strokesTotal: card.chars.reduce((sum, c) => sum + c.data.strokes.length, 0),
      failedStrokes: done.failedStrokes,
      usedHelp: done.guided,
      msToFirstAction: done.msToFirstAction,
      msTotal: done.msTotal,
      activeMs: activeMs(),
    });
  };
  const again = () => {
    setAttempt(null);
    setRun(run + 1);
  };
  const next = () => {
    session.next();
    setAttempt(null);
    setAnswered(false);
    setRun(0);
  };
  // Repetirla o reforzarla es de memoria: ya se escribió una vez.
  const isNew = run === 0 && !session.reinforcing && (signedIn ? !written.includes(card.id) : !progress[card.key]);
  const verdict = attempt && writeVerdict(attempt);

  return (
    <PracticeFrame>
      <PracticeHeader title={session.reinforcing ? REINFORCE_TITLE : lesson.title} index={session.index} count={session.count} notebook />
      {attempt && verdict ? (
        <>
          <main className="esc">
            <Ask card={card} filled={card.chars.length} />
            <Written card={card} attempt={attempt} item={items.get(card.id)} />
            <div className="esc-say">
              <Button variant="ghost" className="-mr-2 ml-auto min-h-12" onClick={again}><RotateCcw aria-hidden /> Escribirla otra vez</Button>
            </div>
          </main>
          <div ref={panel} className="contents">
            <FeedbackPanel compact result={verdict.right ? "right" : "wrong"} title={<span className="text-[17px] leading-tight font-semibold lg:text-xl">{verdict.title}</span>} actionLabel={nextLabel(session.isLast)} onAction={next} report={{
              signedIn,
              target: {
                exercise: "escribir",
                itemId: card.id,
                question: `Escribe: ${card.meaning} (${card.pinyin})`,
                expected: card.hanzi,
                answer: reportedAttempt(card, attempt),
                correct: verdict.right,
              },
            }} />
          </div>
        </>
      ) : (
        <Writing key={`${session.reinforcing}:${session.index}:${run}`} card={card} isNew={isNew} onDone={finish} />
      )}
    </PracticeFrame>
  );
}

/** Lo que pasó al escribirla, para «Reportar»: qué trazos falló y si vio la ayuda. */
function reportedAttempt(card: Card, attempt: WriteAttempt): string {
  const misses = attempt.misses.flatMap((own, i) => Object.entries(own).map(([stroke, times]) => `${card.chars[i].char} trazo ${Number(stroke) + 1}${times > 1 ? ` (${times} veces)` : ""}`));
  return [misses.length ? `Falló: ${misses.join(", ")}` : "Sin fallos", attempt.shown ? "vio el orden" : attempt.guided ? "con guía" : "de memoria"].join(" · ");
}

const sizeOf = (text: string) => (text.length > 44 ? "xlong" : text.length > 26 ? "long" : text.length > 14 ? "mid" : undefined);

/** Lo que se pide: el significado y el pinyin. Con varios caracteres, cuáles van y cuál toca. */
function Ask({ card, filled }: { card: Card; filled: number }) {
  return (
    <section className="esc-ask">
      <div>
        <h1 className="esc-es" data-size={sizeOf(card.meaning)}><span className="sr-only">Escribe: </span><MixedText text={card.meaning} /></h1>
        <div className="esc-sub">
          <span lang="zh-Latn" className="esc-py">{card.pinyin}</span>
          {card.chars.length > 1 && (
            <span className="esc-minis" aria-hidden lang="zh-Hans">
              {card.chars.map((c, i) => <span key={i} data-now={i === filled || undefined}>{i < filled ? c.char : ""}</span>)}
            </span>
          )}
        </div>
      </div>
      <NotebookSay text={card.hanzi} label="Oír la palabra" />
    </section>
  );
}

/** La palabra mientras se escribe: una casilla a la vez, y abajo las dos ayudas. */
function Writing({ card, isNew, onDone }: { card: Card; isNew: boolean; onDone: (attempt: WriteAttempt) => void }) {
  const [at, setAt] = useState(0);
  // null: la que toca según si es nueva; el alumno la cambia con el botón.
  const [picked, setPicked] = useState<boolean | null>(null);
  const [help, setHelp] = useState<"none" | "showing" | "shown">("none");
  const [status, setStatus] = useState<React.ReactNode>(null);
  const pad = useRef<WritePadHandle>(null);
  const alive = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const log = useRef({ start: 0, first: null as number | null, guided: false, shown: false, misses: card.chars.map((): Record<number, number> => ({})), failed: [] as number[] });
  const guide = help !== "none" || (picked ?? isNew);
  const { char, data } = card.chars[at];
  const total = data.strokes.length;

  useEffect(() => {
    alive.current = true;
    log.current.start = performance.now();
    return () => {
      alive.current = false;
      clearTimeout(timer.current);
    };
  }, []);

  const acted = () => {
    log.current.first ??= Math.round(performance.now() - log.current.start);
    log.current.guided ||= guide;
  };
  const finish = () => {
    const l = log.current;
    onDone({ misses: l.misses, failedStrokes: l.failed, shown: l.shown, guided: l.guided || l.shown, msToFirstAction: l.first, msTotal: Math.round(performance.now() - l.start) });
  };
  const miss = (stroke: number, hinted: boolean) => {
    acted();
    setStatus(hinted ? <><b>Mira por dónde va</b> y repítelo.</> : `Ese no era el trazo ${stroke + 1}. Prueba otra vez.`);
    // Después de verla, copiarla mal ya no cuenta.
    if (log.current.shown) return;
    const own = log.current.misses[at];
    own[stroke] = (own[stroke] ?? 0) + 1;
    log.current.failed.push(card.chars.slice(0, at).reduce((sum, c) => sum + c.data.strokes.length, 0) + stroke);
  };
  const done = () => {
    clearTimeout(timer.current);
    // Un momento para ver el carácter terminado antes de pasar.
    timer.current = setTimeout(() => {
      if (at === card.chars.length - 1) return finish();
      setAt(at + 1);
      setStatus("Ahora el siguiente carácter.");
    }, 500);
  };
  const show = async () => {
    log.current.shown = true;
    setHelp("showing");
    setStatus("Mira el orden.");
    clearTimeout(timer.current);
    await pad.current?.show();
    timer.current = setTimeout(() => {
      if (!alive.current) return;
      setHelp("shown");
      setStatus(<><b>Ahora tú</b>, sobre la guía.</>);
    }, 600);
  };
  const toggle = () => {
    if (!guide) log.current.guided = true;
    setPicked(!guide);
  };

  return (
    <>
      <main className="esc">
        <Ask card={card} filled={at} />
        <section className="esc-box">
          <RiceLines />
          <WritePad key={`${at}:${help === "shown"}`} ref={pad} char={char} data={data} guide={guide} label={`Casilla ${at + 1} de ${card.chars.length}: escribe con el dedo o el mouse`} onMiss={miss} onStroke={(s) => { acted(); setStatus(s + 1 < total ? `Trazo ${s + 1} de ${total}.` : null); }} onDone={done} />
        </section>
        <div className="esc-say" role="status">
          <span>{status ?? (at > 0 ? null : isNew && guide ? <><b>Palabra nueva:</b> escríbela sobre la guía.</> : guide ? "Escríbela sobre la guía." : "Escríbela de memoria, trazo a trazo.")}</span>
        </div>
      </main>
      <PracticeActionBar notebook className="lg:justify-end">
        {/* Ya vista, puede seguir sin copiarla: nadie se queda atascado en un trazo. */}
        <Button variant="outline" className="h-13 flex-1 text-base font-semibold lg:max-w-50" disabled={help === "showing"} onClick={help === "shown" ? finish : () => void show()}>{help === "shown" ? "Seguir" : "No me sale"}</Button>
        <Button variant="outline" className="h-13 flex-1 text-base font-semibold aria-pressed:border-foreground aria-pressed:bg-accent dark:aria-pressed:border-foreground dark:aria-pressed:bg-accent lg:max-w-50" aria-pressed={guide} disabled={help !== "none"} onClick={toggle}>{guide ? "Quitar guía" : "Ver guía"}</Button>
      </PracticeActionBar>
    </>
  );
}

/** Terminada: en el mismo cuadro, la palabra con lo que falló en rojo, por qué, y su oración. */
function Written({ card, attempt, item }: { card: Card; attempt: WriteAttempt; item: LessonItem | undefined }) {
  const example = pickExample(item?.word.senses[item.senseIndex]?.sentences);
  const one = card.chars.length === 1;
  const wrong = attempt.misses.flatMap((m, i) => { const stroke = worstStroke(m); return stroke === null ? [] : [{ i, stroke }]; });
  const why = wrong.length > 0 ? (
    <div className="esc-why">
      {/* Dos como mucho: el resto se ve en rojo. */}
      {wrong.slice(0, 2).map(({ i, stroke }) => (
        <p key={i}><b>{!one && <><span lang="zh-Hans">{card.chars[i].char}</span>, </>}{one ? "Trazo" : "trazo"} {stroke + 1}:</b> {strokeWay(card.chars[i].data.medians[stroke])}.</p>
      ))}
    </div>
  ) : one ? <p className="esc-why">{attempt.shown ? "Obsérvala: vuelve pronto." : `${card.chars[0].data.strokes.length === 1 ? "1 trazo, en su sitio" : `${card.chars[0].data.strokes.length} trazos, todos en su orden`}.`}</p> : null;
  return (
    <section className="esc-box esc-done" aria-label="Corrección">
      <div className="esc-cells" style={{ "--k": Math.max(2, card.chars.length) } as React.CSSProperties}>
        <span lang="zh-Hans" className="sr-only">{card.hanzi}</span>
        {card.chars.map((c, i) => {
          const stroke = worstStroke(attempt.misses[i]);
          return (
            <div key={i} className="esc-cell" aria-hidden>
              <RiceLines />
              <Drawn data={c.data} wrong={stroke} />
              {stroke !== null && card.chars.length < 3 && <span className="esc-num">{stroke + 1}</span>}
            </div>
          );
        })}
        {one && why}
      </div>
      <div className="esc-under">
        {!one && why}
        {example && <ExampleSentence word={card} sentence={example} notebook />}
      </div>
    </section>
  );
}

/** El carácter en tinta; el trazo que falló, en rojo, se vuelve a dibujar dos veces en su dirección. */
function Drawn({ data, wrong }: { data: StrokeData; wrong: number | null }) {
  const id = useId();
  return (
    <svg className="esc-han" viewBox="0 0 1024 1024">
      <g transform="scale(1,-1) translate(0,-900)">
        {data.strokes.map((d, i) => i !== wrong && <path key={i} d={d} />)}
        {wrong !== null && (
          <>
            <clipPath id={id}><path d={data.strokes[wrong]} /></clipPath>
            <path className="esc-under-stroke" d={data.strokes[wrong]} />
            <path className="esc-redraw" pathLength={100} clipPath={`url(#${id})`} d={`M${data.medians[wrong].map((p) => p.join(" ")).join("L")}`} />
          </>
        )}
      </g>
    </svg>
  );
}

/** En la ficha del resultado: favorita, «Ya la sé» y «No me la preguntes más». */
function WordActions({ senseId, mark, onMark, heart, onHeart }: { senseId: string; mark: Mark | undefined; onMark: (id: string, kind: Mark) => void; heart: boolean; onHeart: (id: string, on: boolean) => void }) {
  return (
    <div className="flex min-h-12 items-center gap-2 border-b border-border px-4 py-1.5 [&_button]:min-h-11">
      {mark ? (
        <p role="status" className="flex-1 text-sm">{mark === "known" ? "Listo: tardará en volver." : "Listo: no te la preguntaré más."}</p>
      ) : (
        <div className="flex min-w-0 flex-1 flex-wrap gap-x-2">
          <Button variant="outline" onClick={() => onMark(senseId, "known")}>Ya la sé</Button>
          <Button variant="ghost" className="px-2 text-muted-foreground" onClick={() => onMark(senseId, "dismissed")}>No me la preguntes más</Button>
        </div>
      )}
      <span className="[&_button]:min-w-11"><BookmarkButton senseId={senseId} initial={heart} value={heart} onValueChange={(on) => onHeart(senseId, on)} /></span>
    </div>
  );
}

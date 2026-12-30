"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check } from "lucide-react";
import { closeClass, openBlock, saveBlock, setStartLevel, settleCheck, startClass, type CheckAnswer } from "@/actions/class-today";
import { ClozeGame } from "@/components/student/cloze-game";
import { ChooseGame } from "@/components/student/choose-game";
import { FreeCorrectionGame } from "@/components/student/free-correction-game";
import { ListeningGame } from "@/components/student/listening-game";
import { OrderGame } from "@/components/student/order-game";
import { ClassFlowProvider } from "@/components/student/practice/class-flow";
import { ResultsLayout } from "@/components/student/practice/practice-results";
import { PracticeActionBar } from "@/components/student/practice/practice-shell";
import { SentenceListeningGame } from "@/components/student/sentence-listening-game";
import { WriteGame } from "@/components/student/write-game";
import { StudyCard } from "@/components/student/study-card";
import { StudySheet } from "@/components/student/study-sheet";
import { ToneText } from "@/components/student/tone-text";
import { TypeWordGame } from "@/components/student/type-word-game";
import { usePracticeClock } from "@/components/student/use-practice-clock";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { limaDay } from "@/lib/answer-memory";
import type { ClassClosing, ClassSettings, ClosingWord, LoadedBlock, StoredClass } from "@/lib/class-data";
import { BLOCK_TITLE, blockMinutes, isUnsettled, planMinutes, reviewLimitMs, type ClassBlock, type ClassMinutes, type ClassPlan, type StartLevel } from "@/lib/class-plan";
import { noteHomeChange } from "@/lib/home-freshness";
import { AGAIN_NOTE, CLASS_NOTE, leaveNote, noteOutdated, reloadIfOutdated, takeNote } from "@/lib/new-version";
import { drainOutbox } from "@/lib/outbox";
import { displayMeaning } from "@/lib/pairing";
import { cn } from "@/lib/utils";
import { CheckGame } from "./check-game";
import { ClassGrammar } from "./grammar-levels-lab";

// «Clase de hoy»: portada con lo que toca, una pantalla corta antes de cada bloque, el ejercicio de siempre
// y un solo cierre. El plan viene decidido y guardado del servidor (class-plan.ts): aquí solo se recorre.
// Lo hecho se guarda bloque a bloque; al volver, se sigue en el que tocaba.
// En /estudiante/clase la portada es la tarjeta de Inicio (today-class.tsx): se entra directo al bloque y
// «Salir» vuelve a Inicio. Con `lab` (/lab/clase) trae su propia portada y la gramática en borrador.

type View = "home" | "intro" | "block" | "closing";

type Unsaved = { from: number; ms: number; done: boolean };
/** Lo que se deja anotado al recargar por una versión nueva. */
type ClassNote = { id: string; block: number; unsaved: Unsaved[] };
/** Una acción que falla: se anota si fue por eso y se sigue con `otherwise`. */
const orElse = <T,>(otherwise: T) => (e: unknown): T => {
  noteOutdated(e);
  return otherwise;
};

const FOCUS = "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring";

export function ClassToday({ lab = false, settings, open, plans, closing: earlier }: { lab?: boolean; settings: ClassSettings; open: StoredClass | null; plans: ClassPlan[]; closing: ClassClosing | null }) {
  const router = useRouter();
  const [stored, setStored] = useState(open);
  const [block, setBlock] = useState(open?.block ?? 0);
  const [view, setView] = useState<View>(earlier ? "closing" : open && !lab ? "intro" : "home");
  const [material, setMaterial] = useState<LoadedBlock | null>(null);
  const [failed, setFailed] = useState(false);
  const [closing, setClosing] = useState(earlier);
  const [refreshing, startRefresh] = useTransition();
  const [changingLevel, setChangingLevel] = useState(false);
  // Al volver de la prueba de nivel, Next muestra esta pantalla como quedó: se cierra la pregunta.
  useEffect(() => () => setChangingLevel(false), []);
  const { touch, activeMs } = usePracticeClock(() => {});
  // Lo ya cargado por adelantado, por bloque.
  const ready = useRef(new Map<number, Promise<LoadedBlock | null>>());
  // Tiempo y bloques terminados que aún no llegan a la base: se mandan en orden y se reintentan en el siguiente.
  const unsaved = useRef<Unsaved[]>([]);
  const saving = useRef<Promise<boolean>>(Promise.resolve(true));
  const counted = useRef(0);
  // Lo que ya duró «Repasar», que es siempre el primer bloque, y desde cuándo corre este rato.
  const reviewed = useRef(open?.block === 0 ? open.activeMs : 0);
  const reviewFrom = useRef(0);
  // El repaso se cortó por tiempo: la portada siguiente dice qué pasa con lo que faltó.
  const [reviewCut, setReviewCut] = useState(false);
  // La última pantalla pedida: una respuesta que llega tarde no pisa a la de ahora.
  const wanted = useRef(-1);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [view, block]);

  /** Deja escrito en esta pestaña lo que falta guardar: con una página vieja, salir la recarga y la memoria se pierde. */
  const keepUnsaved = (id: string) => {
    const last = unsaved.current.at(-1);
    leaveNote(CLASS_NOTE, last ? ({ id, block: last.from + Number(last.done), unsaved: unsaved.current } satisfies ClassNote) : null);
  };

  const save = (id: string) => {
    keepUnsaved(id);
    return (saving.current = saving.current.then(async () => {
      while (unsaved.current.length) {
        const { from, ms, done } = unsaved.current[0];
        if (!(await saveBlock(id, from, ms, done).catch(orElse(false)))) return false;
        unsaved.current.shift();
        keepUnsaved(id);
      }
      return true;
    }));
  };

  /** Apunta lo trabajado desde la última vez en el bloque de ahora. */
  const note = (done: boolean) => {
    touch();
    const total = activeMs();
    if (done || total > counted.current) unsaved.current.push({ from: block, ms: total - counted.current, done });
    counted.current = total;
  };

  /** Entre bloques no hay nada a medias: si salió una versión nueva, se recarga y se sigue en el bloque `i`. */
  const renew = (cls: StoredClass, i: number) => reloadIfOutdated(() => leaveNote(CLASS_NOTE, { id: cls.id, block: i, unsaved: unsaved.current } satisfies ClassNote));

  // Si cambia de app o cierra a mitad de un bloque, esos minutos también cuentan.
  const onHidden = useRef(() => {});
  // Al volver a la ventana con una página vieja, se pone al día aquí y no al final del bloque: las tarjetas ya
  // respondidas no se repiten. En los demás ejercicios no, que empezarían de cero.
  const onShown = useRef(() => {});
  useEffect(() => {
    onHidden.current = () => {
      if (!stored || view !== "block") return;
      note(false);
      void save(stored.id);
    };
    onShown.current = () => {
      if (stored && view === "block" && ["repaso", "nuevas"].includes(stored.plan.blocks[block].kind)) renew(stored, block);
    };
  });
  useEffect(() => {
    const listen = () => (document.visibilityState === "hidden" ? onHidden : onShown).current();
    document.addEventListener("visibilitychange", listen);
    return () => document.removeEventListener("visibilitychange", listen);
  }, []);

  const fetchBlock = (id: string, i: number) => {
    const known = ready.current.get(i);
    if (known) return known;
    const asked = openBlock(id, i).catch(orElse(null));
    ready.current.set(i, asked);
    void asked.then((r) => { if (!r) ready.current.delete(i); });
    return asked;
  };

  const reviewOver = (cls: StoredClass, i: number) => cls.plan.blocks[i]?.kind === "repaso" && i + 1 < cls.plan.blocks.length && reviewed.current >= reviewLimitMs(cls.plan);

  const timeUp = () => {
    if (!stored || stored.plan.blocks[block].kind !== "repaso") return false;
    touch();
    const now = activeMs();
    reviewed.current += now - reviewFrom.current;
    reviewFrom.current = now;
    const over = reviewOver(stored, block);
    if (over) setReviewCut(true);
    return over;
  };

  /** Retoma en el bloque `i`. Si el tiempo de repaso ya se gastó, va directo a lo siguiente. */
  const resume = (cls: StoredClass, i: number) => {
    if (!reviewOver(cls, i)) return void prepare(cls, i);
    setReviewCut(true);
    unsaved.current.push({ from: i, ms: 0, done: true });
    void noteHomeChange(save(cls.id));
    void prepare(cls, i + 1);
  };

  const prepare = async (cls: StoredClass, i: number) => {
    wanted.current = i;
    setBlock(i);
    setMaterial(null);
    setFailed(false);
    setView("intro");
    // «Lo que falló» sale de las respuestas de hoy: primero tienen que haber llegado todas.
    // «Repasar» también las espera, sin exigirlas, para no preguntar otra vez lo que aún iba en camino.
    if (renew(cls, i)) return;
    const { kind } = cls.plan.blocks[i];
    const complete = (kind !== "fallos" && kind !== "repaso") || (await drainOutbox()) || kind === "repaso";
    const got = complete ? await fetchBlock(cls.id, i) : null;
    if (wanted.current !== i || (!got && renew(cls, i))) return;
    setMaterial(got);
    setFailed(!got);
  };

  const close = async (cls: StoredClass) => {
    wanted.current = -1;
    setClosing(null);
    setFailed(false);
    setView("closing");
    const sent = await drainOutbox();
    const summary = (await noteHomeChange(save(cls.id))) && sent ? await closeClass(cls.id).catch(orElse(null)) : null;
    if (!summary && renew(cls, cls.plan.blocks.length)) return;
    setClosing(summary);
    setFailed(!summary);
  };

  // Desde Inicio se entra directo a la clase. Next guarda esta pantalla al salir y la vuelve a mostrar con su
  // estado: si entretanto se empezó otra clase, manda la que llega del servidor.
  const enter = useRef(() => {});
  useEffect(() => {
    enter.current = () => {
      if (lab || !open || (stored?.id === open.id && (view === "block" || material))) return;
      const same = stored?.id === open.id;
      // La copia que guardó Next puede ser de antes de «¿Ya las sabes?»: manda la que ya tiene sus palabras.
      const cls = same && !isUnsettled(stored.plan) ? stored : open;
      if (!same) {
        ready.current.clear();
        unsaved.current = [];
        counted.current = activeMs();
        reviewed.current = cls.block === 0 ? cls.activeMs : 0;
        setReviewCut(false);
        setClosing(null);
      }
      setStored(cls);
      // Viene de recargar por una versión nueva: sigue donde iba y guarda lo que faltaba.
      const note = takeNote(CLASS_NOTE) as ClassNote | null;
      const mine = note?.id === cls.id ? note : null;
      if (mine) {
        unsaved.current = mine.unsaved;
        void save(cls.id);
      }
      const at = Math.max(same ? block : 0, open.block, mine?.block ?? 0);
      void (at >= cls.plan.blocks.length ? close(cls) : resume(cls, at));
    };
  });
  useEffect(() => {
    queueMicrotask(() => enter.current());
  }, [open?.id]);

  const begin = () => {
    if (!stored) return;
    touch();
    reviewFrom.current = activeMs();
    setReviewCut(false);
    setView("block");
    // El siguiente se pide mientras se hace este, salvo los que dependen de las respuestas.
    const next = stored.plan.blocks[block + 1];
    if (next && next.kind !== "fallos" && !isUnsettled(stored.plan)) void fetchBlock(stored.id, block + 1);
  };

  const finish = (cls = stored) => {
    if (!cls) return;
    note(true);
    ready.current.delete(block);
    if (block + 1 >= cls.plan.blocks.length) return void close(cls);
    void noteHomeChange(save(cls.id));
    void prepare(cls, block + 1);
  };

  /** Termina «¿Ya las sabes?»: el servidor pone las palabras nuevas y la clase sigue con ellas. */
  const settle = async (answers: CheckAnswer[]) => {
    if (!stored) return false;
    const cls = await settleCheck(stored.id, answers).catch(orElse(null));
    if (!cls) {
      // Lo respondido está guardado en el dispositivo (check-game.tsx): al volver, sigue ahí.
      renew(stored, block);
      return false;
    }
    ready.current.clear();
    setStored(cls);
    finish(cls);
    return true;
  };

  const skip = async () => {
    if (stored?.plan.blocks[block].kind !== "comprobar" || !isUnsettled(stored.plan)) return finish();
    if (!(await settle([]))) setFailed(true);
  };

  const leave = () => {
    wanted.current = -1;
    if (stored && view === "block") {
      note(false);
      if (stored.plan.blocks[block].kind === "repaso") reviewed.current += activeMs() - reviewFrom.current;
      void noteHomeChange(save(stored.id));
    }
    // Al volver, el bloque se pide de nuevo: lo ya repasado no se repite.
    ready.current.delete(block);
    setMaterial(null);
    setView(lab ? "home" : "intro");
    if (!lab) router.push("/");
  };

  const refresh = () => startRefresh(() => router.refresh());

  if (!settings.startLevel || changingLevel) {
    return <StartLevelPicker current={settings.startLevel} busy={refreshing} onPicked={() => { setChangingLevel(false); refresh(); }} onCancel={settings.startLevel ? () => setChangingLevel(false) : undefined} />;
  }

  if (view === "closing") {
    if (closing) return <Closing closing={closing} onAgain={() => {
      if (!lab) {
        // La portada es la tarjeta de Inicio: se llega con la clase siguiente a la vista.
        leaveNote(AGAIN_NOTE, true);
        return router.push("/");
      }
      setStored(null);
      setView("home");
      refresh();
    }} />;
    return <Waiting failed={failed} text="Cerrando la clase…" onRetry={() => stored && void close(stored)} />;
  }

  if (view === "home" || !stored) {
    if (stored) return <Resume stored={stored} block={block} onResume={() => {
      // La página pudo quedarse abierta desde ayer: esa clase no se arrastra.
      if (stored.day === limaDay(new Date().toISOString())) return resume(stored, block);
      setStored(null);
      setBlock(0);
      refresh();
    }} />;
    return (
      <Start
        lab={lab}
        settings={settings}
        // Tras una clase, las de antes ya no valen: se espera a las nuevas.
        plans={refreshing ? [] : plans}
        again={earlier !== null || closing !== null}
        onStarted={(cls) => {
          ready.current.clear();
          unsaved.current = [];
          counted.current = activeMs();
          reviewed.current = cls.block === 0 ? cls.activeMs : 0;
          setReviewCut(false);
          setStored(cls);
          void prepare(cls, cls.block);
        }}
        onChangeLevel={() => setChangingLevel(true)}
      />
    );
  }

  const current = stored.plan.blocks[block];
  if (view === "intro") {
    return <Intro block={current} index={block} count={stored.plan.blocks.length} material={material} failed={failed} reviewCut={reviewCut} onBegin={begin} onSkip={() => void skip()} onRetry={() => void prepare(stored, block)} onLeave={leave} />;
  }
  return (
    <ClassFlowProvider value={{ classId: stored.id, href: lab ? "/lab/clase" : "/", finish: () => finish(), timeUp, leave }}>
      <div className="flex min-h-[calc(100svh-6rem)] flex-col">
        {/* La clave es el bloque: el mismo ejercicio en otro bloque empieza de cero. */}
        {material?.kind === "check" ? <CheckGame key={block} classId={stored.id} material={material} onDone={settle} onLeave={leave} /> : <Exercise key={block} material={material} />}
      </div>
    </ClassFlowProvider>
  );
}

function Exercise({ material }: { material: LoadedBlock | null }) {
  if (!material || material.kind === "empty" || material.kind === "check") return null;
  if (material.kind === "own") return <FreeCorrectionGame tasks={material.tasks} signedIn />;
  if (material.kind === "grammar") return <ClassGrammar questions={material.questions} />;
  const { lesson, seed, bookmarks, favorites } = material;
  if (material.block === "repaso") return <StudyCard lesson={lesson} signedIn bookmarked={bookmarks} favoriteSentences={favorites} />;
  if (material.block === "nuevas") return <StudySheet lesson={lesson} signedIn bookmarked={bookmarks} />;
  if (material.block === "escuchar") return <ListeningGame lesson={lesson} signedIn seed={seed} others={material.others} tones={material.tones} />;
  if (material.block === "completar") return <ClozeGame lesson={lesson} signedIn seed={seed} material={material.cloze} />;
  if (material.block === "frases") return <SentenceListeningGame lesson={lesson} signedIn questions={material.sentences ?? []} />;
  if (material.block === "teclear") return <TypeWordGame lesson={lesson} signedIn questions={material.typing ?? []} />;
  if (material.block === "ordenar") return <OrderGame lesson={lesson} signedIn seed={seed} items={material.order ?? []} />;
  if (material.block === "fallos") return <ChooseGame lesson={lesson} signedIn seed={seed} ask={material.ask} />;
  return <WriteGame lesson={lesson} signedIn written={material.written} bookmarked={bookmarks} />;
}

/** `action`: el botón principal, fijo abajo para que no quede bajo el pliegue. */
function Page({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">{children}</main>
      {action && <PracticeActionBar className="max-w-xl *:flex-1">{action}</PracticeActionBar>}
    </div>
  );
}

function Waiting({ failed, text, onRetry }: { failed: boolean; text: string; onRetry: () => void }) {
  return (
    <Page>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center" aria-live="polite">
        <p className="text-lg">{failed ? "No pude conectar. Deja esta pantalla abierta e inténtalo otra vez para cerrar la clase." : text}</p>
        {failed && <Button size="lg" onClick={onRetry}>Intentar de nuevo</Button>}
      </div>
    </Page>
  );
}

/** Los bloques en orden, con lo que trae cada uno. `done`: cuántos van hechos. */
function Blocks({ blocks, done = 0 }: { blocks: readonly ClassBlock[]; done?: number }) {
  return (
    <ol className="flex flex-col">
      {blocks.map((b, i) => (
        <li key={i} aria-current={done > 0 && i === done ? "step" : undefined} className="flex items-center gap-3 border-b border-border py-3 last:border-b-0">
          <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-xs tabular-nums", i < done ? "bg-rating-3 text-black" : "border border-border text-muted-foreground")}>
            {i < done ? <Check className="size-3.5" aria-label="Hecho" /> : i + 1}
          </span>
          <span className={cn("flex-1", i < done && "text-muted-foreground")}>{BLOCK_TITLE[b.kind]}</span>
          <span className="text-sm text-muted-foreground tabular-nums">{b.kind === "fallos" ? "hasta " : ""}{b.size} {unit(b, b.size)} · {blockMinutes(b)} min</span>
        </li>
      ))}
    </ol>
  );
}

function Start({ lab, settings, plans, again, onStarted, onChangeLevel }: { lab: boolean; settings: ClassSettings; plans: ClassPlan[]; again: boolean; onStarted: (cls: StoredClass) => void; onChangeLevel: () => void }) {
  const [minutes, setMinutes] = useState<ClassMinutes>(settings.minutes);
  const [starting, setStarting] = useState(false);
  const [failed, setFailed] = useState(false);
  const plan = plans.find((p) => p.minutes === minutes);
  if (!plan) return <Page><p className="py-16 text-center text-muted-foreground" aria-live="polite">Preparando tu clase…</p></Page>;

  const start = async () => {
    setStarting(true);
    setFailed(false);
    const cls = await startClass(minutes, lab).catch(() => null);
    if (cls) {
      noteHomeChange();
      return onStarted(cls);
    }
    setStarting(false);
    setFailed(true);
  };
  return (
    <Page action={plan.blocks.length > 0 && <Button size="lg" disabled={starting} onClick={() => void start()}>{starting ? "Preparando…" : "Empezar la clase"}</Button>}>
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-semibold">{again ? "Otra clase para hoy" : "Tu clase de hoy"}</h1>
        <p className="text-lg text-balance">{plan.note}</p>
      </header>
      <fieldset>
        <legend className="mb-2 text-sm text-muted-foreground">¿Cuánto tiempo tienes?</legend>
        <div className="grid grid-cols-3 gap-2">
          {plans.map((p) => (
            <label key={p.minutes} className={cn("flex min-h-12 cursor-pointer items-center justify-center rounded-xl border-2 font-medium transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring", p.minutes === minutes ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-muted")}>
              <input type="radio" name="minutos" className="sr-only" checked={p.minutes === minutes} disabled={starting} onChange={() => setMinutes(p.minutes)} />
              {p.minutes} min
            </label>
          ))}
        </div>
      </fieldset>
      {plan.blocks.length ? (
        <section aria-label="Lo que toca" className="flex flex-col gap-1">
          <Blocks blocks={plan.blocks} />
          <p className="text-sm text-muted-foreground">Unos {planMinutes(plan)} minutos en total. Puedes salir cuando quieras: hoy se queda donde la dejes.</p>
        </section>
      ) : (
        <p>No hay nada que repasar ni palabras nuevas por ahora. Vuelve mañana.</p>
      )}
      {failed && <p role="alert" className="text-sm text-destructive">No pude empezar la clase. Revisa tu conexión e inténtalo otra vez.</p>}
      <Link href="/estudiante" className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>Elegir qué practicar</Link>
      <p className="text-center text-sm text-muted-foreground">
        Las palabras nuevas salen de HSK {settings.startLevel} en adelante.{" "}
        <button type="button" onClick={onChangeLevel} className={cn("min-h-11 rounded-md px-1 underline underline-offset-4 hover:text-foreground", FOCUS)}>Cambiar</button>
      </p>
    </Page>
  );
}

function Resume({ stored, block, onResume }: { stored: StoredClass; block: number; onResume: () => void }) {
  const { plan } = stored;
  return (
    <Page action={<Button size="lg" onClick={onResume}>{block === 0 ? "Empezar" : "Seguir la clase"}</Button>}>
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-semibold">Tu clase de hoy</h1>
        <p className="text-lg text-balance">{block === 0 ? plan.note : `Vas en ${BLOCK_TITLE[plan.blocks[block].kind]}. Te quedan unos ${planMinutes(plan, block)} minutos.`}</p>
      </header>
      <Blocks blocks={plan.blocks} done={block} />
      <Link href="/estudiante" className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>Elegir qué practicar</Link>
    </Page>
  );
}

const unit = (b: ClassBlock, n: number) => {
  if (b.kind === "frase") return n === 1 ? "frase" : "frases";
  if (b.kind === "gramatica") return n === 1 ? "ejercicio" : "ejercicios";
  return n === 1 ? "palabra" : "palabras";
};

/** Cuántas cosas trae de verdad, ya con el material en la mano. */
const amountOf = (m: LoadedBlock) => (m.kind === "check" ? m.questions.length : m.kind === "own" ? m.tasks.length : m.kind === "grammar" ? m.questions.length : m.kind === "lesson" ? (m.ask ?? m.order ?? m.sentences ?? m.typing ?? m.lesson.items).length : 0);

function Intro({ block, index, count, material, failed, reviewCut, onBegin, onSkip, onRetry, onLeave }: { block: ClassBlock; index: number; count: number; material: LoadedBlock | null; failed: boolean; reviewCut: boolean; onBegin: () => void; onSkip: () => void; onRetry: () => void; onLeave: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [index]);
  const n = material ? amountOf(material) : block.size;
  const empty = material?.kind === "empty";
  return (
    <main className="mx-auto flex min-h-[calc(100svh-10rem)] w-full max-w-xl flex-col gap-6 px-4 py-6 sm:px-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" onClick={onLeave}>Salir</Button>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-border" role="progressbar" aria-label="Avance de la clase" aria-valuemin={0} aria-valuemax={count} aria-valuenow={index}>
          <div className="h-full bg-primary transition-[width]" style={{ width: `${(index / count) * 100}%` }} />
        </div>
        <span className="text-sm text-muted-foreground tabular-nums">{index + 1} / {count}</span>
      </div>
      <div className="flex flex-1 flex-col justify-center gap-3 text-center">
        <h1 ref={heading} tabIndex={-1} className="font-display text-4xl font-semibold outline-none">{BLOCK_TITLE[block.kind]}</h1>
        <p className="text-lg text-balance">{material?.kind === "empty" ? material.reason : (material?.kind === "lesson" && material.why) || block.why}</p>
        {!empty && !failed && <p className="text-muted-foreground tabular-nums">{block.kind === "fallos" && !material ? "Mirando tus respuestas…" : `${block.kind === "repaso" && n > 1 ? "Hasta " : ""}${n} ${unit(block, n)} · unos ${blockMinutes({ kind: block.kind, size: n })} min`}</p>}
        {reviewCut && <p className="text-balance text-muted-foreground">Lo que faltó del repaso queda para otra clase.</p>}
        {failed && <p role="alert" className="text-destructive">No pude traer este bloque. Revisa tu conexión.</p>}
      </div>
      {failed ? (
        <Button size="lg" onClick={onRetry}>Intentar de nuevo</Button>
      ) : empty ? (
        <Button size="lg" onClick={onSkip}>{index === count - 1 ? "Terminar la clase" : "Seguir con la clase"}</Button>
      ) : (
        <Button size="lg" disabled={!material} onClick={onBegin}>{material ? "Empezar" : "Preparando…"}</Button>
      )}
    </main>
  );
}

function WordList({ title, words }: { title: string; words: readonly ClosingWord[] }) {
  return (
    <section>
      <h2 className="border-b border-border pb-2 font-medium">{title}</h2>
      <ul className="md:grid md:grid-cols-2 md:gap-x-10">
        {words.map((w) => (
          <li key={w.senseId} className="flex items-center gap-3 border-b border-border py-3">
            <span lang="zh-Hans" className="flex h-12 min-w-12 shrink-0 items-center justify-center rounded-lg bg-muted px-2 font-hanzi text-2xl whitespace-nowrap">{w.hanzi}</span>
            <span className="flex min-w-0 flex-col">
              <ToneText pinyin={w.pinyin} colored className="text-sm font-medium" />
              <span className="text-sm wrap-break-word">{displayMeaning(w.meaning)}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Lo repasado hoy y lo que viene. En Inicio dice lo mismo: classReviewed y classTomorrow (messages/*.json). */
function closingDetail({ reviewed, dueTomorrow: due, split }: ClassClosing) {
  if (!reviewed) return due > 0 ? `De aquí a mañana te ${due === 1 ? "toca 1 palabra" : `tocan ${due} palabras`} de repaso.` : "Mañana no tienes nada por repasar.";
  const done = `Repasaste ${reviewed} ${reviewed === 1 ? "palabra" : "palabras"}.`;
  return due > 0 ? `${done} De aquí a mañana te ${due === 1 ? "toca" : "tocan"} ${due}${split ? ", y en cada clase va una parte" : ""}.` : `${done} Mañana no tienes nada por repasar.`;
}

function Closing({ closing, onAgain }: { closing: ClassClosing; onAgain: () => void }) {
  const { minutes, learned, hits, total, missed, missedPoint } = closing;
  return (
    <ResultsLayout
      title="Clase terminada"
      summary={total > 0 ? `${hits} de ${total} a la primera, en ${minutes} min` : `${minutes} min de clase`}
      detail={closingDetail(closing)}
      bar={
        <>
          <Link href="/" className={cn(buttonVariants({ size: "lg" }))}>Ir al inicio</Link>
          <Button size="lg" variant="outline" onClick={onAgain}>Hacer otra clase</Button>
        </>
      }
    >
      {learned.length > 0 && <WordList title={`Conociste · ${learned.length}`} words={learned} />}
      {(missed.length > 0 || missedPoint) && (
        <div className="flex flex-col gap-3">
          {missed.length > 0 && <WordList title={`Falló a la primera · ${missed.length}`} words={missed} />}
          {missedPoint && <p><span className="font-medium">Gramática por afirmar:</span> {missedPoint}</p>}
        </div>
      )}
    </ResultsLayout>
  );
}

/** Las palabras de muestra de cada nivel. */
const LEVELS: { level: StartLevel; sample: string; hint: string }[] = [
  { level: 1, sample: "你好 我 叫 什么 名字", hint: "Empiezo de cero o sé muy poco" },
  { level: 2, sample: "姓名 介绍 丈夫 妻子 自己", hint: "Ya sé las 300 de HSK 1" },
  { level: 3, sample: "搬家 比赛 参加 成绩 办法", hint: "Ya sé las 500 de HSK 1 y 2" },
];

function StartLevelPicker({ current, busy, onPicked, onCancel }: { current: StartLevel | null; busy: boolean; onPicked: () => void; onCancel?: () => void }) {
  const [saving, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  const pick = (level: StartLevel) => {
    if (level === current) return onCancel?.();
    startTransition(async () => {
      const ok = await noteHomeChange(setStartLevel(level)).catch(() => false);
      setFailed(!ok);
      if (ok) onPicked();
    });
  };
  return (
    <Page>
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-semibold">¿Por dónde empezamos?</h1>
        <p className="text-muted-foreground">De ese nivel saldrán tus palabras nuevas. Si ya viste algunas en Renshi, no se repiten. Puedes cambiarlo después.</p>
      </header>
      <ul className="flex flex-col gap-3">
        {LEVELS.map(({ level, sample, hint }) => (
          <li key={level}>
            <button type="button" disabled={saving || busy} aria-pressed={level === current} onClick={() => pick(level)} className={cn("flex w-full flex-col gap-1 rounded-xl border-2 bg-card px-4 py-4 text-left transition-colors hover:bg-muted disabled:opacity-60", level === current ? "border-primary" : "border-border", FOCUS)}>
              <span className="font-medium">HSK {level}</span>
              <span lang="zh-Hans" className="font-hanzi text-2xl">{sample}</span>
              <span className="text-sm text-muted-foreground">{hint}</span>
            </button>
          </li>
        ))}
      </ul>
      {failed && <p role="alert" className="text-sm text-destructive">No pude guardarlo. Inténtalo otra vez.</p>}
      <Link href="/estudiante/prueba-de-nivel" className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>No sé mi nivel: hacer la prueba</Link>
      {onCancel && <Button variant="ghost" size="lg" onClick={onCancel}>Volver</Button>}
    </Page>
  );
}

"use client";

import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Popover } from "@base-ui/react/popover";
import { ArrowLeft, ArrowRight, ChevronUp, HelpCircle, RotateCcw, Settings, Volume2 } from "lucide-react";
import { importLocalProgress } from "@/actions/student";
import { noteHomeChange } from "@/lib/home-freshness";
import { enqueueEvent, enqueueKnown } from "@/lib/outbox";
import { CardBack } from "@/components/present/card-back";
import { SentencePinyinToggle } from "./sentence-pinyin-toggle";
import { NextExercises } from "./practice/next-exercises";
import { HskBadge } from "./hsk-badge";
import { BookmarkButton } from "./bookmark-button";
import { useRatingLabel } from "./rating-labels";
import { RatingDot } from "./rating-dot";
import { ToneCurves } from "./tone-curves";
import { ToneText } from "./tone-text";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import {
  prefsStore,
  progressStore,
  suggestRating,
  type Prefs,
  type Rating,
} from "./student-store";
import { StrokeCells, type CellsProgress, type StrokeCellsHandle } from "./stroke-cells";

// Tarjeta del alumno (piloto, /lab/estudiante): sin cuenta, el avance vive en
// el dispositivo. Frente = practicar los trazos; al valorar gira al reverso.
// Texto solo en español mientras sea piloto (como /lab/escritura).

const RATINGS: { value: Rating; tone: string }[] = [
  { value: 1, tone: "bg-rating-1" },
  { value: 2, tone: "bg-rating-2" },
  { value: 3, tone: "bg-rating-3" },
  { value: 4, tone: "bg-rating-4" },
];

const MODES: { value: Prefs["mode"]; label: string }[] = [
  { value: "guide", label: "Con guía" },
  { value: "free", label: "Sin guía" },
  { value: "random", label: "Aleatorio" },
];

const AFTER: { value: Prefs["after"]; label: string }[] = [
  { value: "detail", label: "Ver detalle" },
  { value: "practice", label: "Solo practicar" },
];

// Sorteo estable por palabra y repetición: sin Math.random en el render.
function coin(seed: string) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) | 0;
  return (h & 1) === 0;
}

function feedback(progress: CellsProgress): string {
  if (progress.revealed) return "Aquí la tienes. Obsérvala y vuelve a intentarlo.";
  const perChar = progress.mistakes / progress.total;
  const errors = `${progress.mistakes} ${progress.mistakes === 1 ? "error" : "errores"}`;
  if (progress.mistakes === 0) return "¡Perfecto! Sin errores";
  if (perChar <= 2) return `¡Bien! ${errors}`;
  return `Sigue practicando · ${errors}`;
}

// Sin tocar nada durante este tiempo, la espera no cuenta como tiempo activo.
const IDLE_MS = 3 * 60_000;
const UPLOADED_KEY = "renshi:alumno:subido";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Fuera del componente: el reloj no es parte del render.
const clock = () => Date.now();

type Pending = { key: string; senseId: string; progress: CellsProgress; guide: boolean };

/**
 * `signedIn`: el alumno tiene cuenta. Con cuenta, cada palabra practicada se
 * guarda como evento (docs/DISENO-AVANCE-ESTUDIANTE.md); sin ella, solo
 * queda el avance local, como en el piloto.
 */
export function StudentCard({ lesson: fullLesson, signedIn = false, bookmarked = [], favoriteSentences }: { lesson: Lesson; signedIn?: boolean; bookmarked?: string[]; favoriteSentences?: string[] }) {
  const ratingLabel = useRatingLabel();
  const prefs = useSyncExternalStore(prefsStore.subscribe, prefsStore.snapshot, prefsStore.serverSnapshot);
  const progress = useSyncExternalStore(progressStore.subscribe, progressStore.snapshot, progressStore.serverSnapshot);
  const cells = useRef<StrokeCellsHandle>(null);

  // «Repasar solo las que faltan»: se congela al pulsar el botón la lista de las
  // palabras sin acierto, para que las que aciertes no desaparezcan a mitad.
  const [retryKeys, setRetryKeys] = useState<string[] | null>(null);
  const keyOf = (it: Lesson["items"][number]) => it.senseId ?? `${it.word.hanzi}#${it.senseIndex}`;
  const lesson = useMemo(
    () => (retryKeys ? { ...fullLesson, items: fullLesson.items.filter((it) => retryKeys.includes(keyOf(it))) } : fullLesson),
    [fullLesson, retryKeys],
  );

  // Con una sola palabra (p. ej. un repaso de escritura de 1) se abre directo el lienzo; «Lista» sigue a un toque.
  const [view, setView] = useState<"list" | "card">(fullLesson.items.length === 1 ? "card" : "list");
  // La lista y la tarjeta son estado local, no rutas: sin esto el «atrás» del
  // sistema (gesto en Android, botón del navegador) sale de toda la pantalla. Abrir
  // la tarjeta añade una entrada al historial y «atrás» la cierra hacia la lista.
  const openCard = () => {
    // Si quedó una entrada de otra tarjeta (se salió sin cerrarla), se usa esa: dos pedirían dos «atrás».
    if (!window.history.state?.rsCard) window.history.pushState({ ...window.history.state, rsCard: true }, "");
    setView("card");
  };
  const closeCard = () => {
    if (window.history.state?.rsCard) window.history.back();
    else setView("list");
  };
  useEffect(() => {
    const onPop = () => {
      if (!window.history.state?.rsCard) setView("list");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const [index, setIndex] = useState(0);
  const [side, setSide] = useState<"front" | "back">("front");
  const [run, setRun] = useState(0);
  const [listOpen, setListOpen] = useState(false);
  // «Ya la sé» en la última palabra vuelve a la lista: ahí sigue la fila «Sigue con estas palabras».
  const [finishedByMark, setFinishedByMark] = useState(false);
  const [state, setState] = useState<{ key: string; progress: CellsProgress } | null>(null);

  const pending = useRef<Pending | null>(null);
  const flushedKey = useRef<string | null>(null);
  const sessionId = useRef<string | null>(null);
  const activity = useRef({ activeMs: 0, last: 0 });

  const touch = () => {
    const now = clock();
    const a = activity.current;
    if (a.last && now - a.last <= IDLE_MS) a.activeMs += now - a.last;
    a.last = now;
  };

  // Guarda la palabra terminada (con su valoración si la hubo). Una por intento.
  const flush = (rating: Rating | null) => {
    const p = pending.current;
    pending.current = null;
    if (!p) return;
    flushedKey.current = p.key; // un intento se guarda una sola vez
    if (!signedIn || !p.senseId) return;
    touch();
    sessionId.current ??= crypto.randomUUID();
    const suggestedRating = suggestRating(p.progress.mistakes, p.progress.total, p.progress.revealed);
    const effective = rating ?? suggestedRating;
    enqueueEvent({
      skill: "write",
      sessionId: sessionId.current,
      senseId: p.senseId,
      outcome: p.progress.revealed ? "gave_up" : effective >= 3 ? "correct" : "wrong",
      rating,
      mistakes: p.progress.mistakes,
      strokesTotal: p.progress.strokesTotal,
      failedStrokes: p.progress.failedStrokes,
      usedHelp: p.guide,
      msToFirstAction: p.progress.msToFirstAction,
      msTotal: p.progress.msTotal,
      activeMs: Math.round(activity.current.activeMs),
    });
  };
  // «Ya la sé» / «No me la preguntes más»: lo marca y pasa a la siguiente palabra.
  const mark = (kind: "known" | "dismissed") => {
    if (!signedIn || !item.senseId) return;
    pending.current = null;
    sessionId.current ??= crypto.randomUUID();
    enqueueKnown({ senseId: item.senseId, kind, sessionId: sessionId.current, skill: "write" });
    if (index < count - 1) go(index + 1);
    else {
      if (count > 1) setFinishedByMark(true);
      setView("list");
    }
  };
  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  });

  // Tiempo activo: cuenta mientras toca la pantalla. Al irse, guarda lo pendiente.
  useEffect(() => {
    const onActivity = () => touch();
    const onLeave = () => flushRef.current(null);
    window.addEventListener("pointerdown", onActivity);
    window.addEventListener("keydown", onActivity);
    window.addEventListener("pagehide", onLeave);
    return () => {
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("keydown", onActivity);
      window.removeEventListener("pagehide", onLeave);
      onLeave();
    };
  }, []);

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

  const count = lesson.items.length;
  const item = lesson.items[index];
  const itemKey = item.senseId ?? `${item.word.hanzi}#${item.senseIndex}`;
  const chars = item.characters.map((c) => c.char);
  const guide = prefs.mode === "random" ? coin(`${itemKey}:${run}`) : prefs.mode === "guide";
  const cellsKey = `${itemKey}:${run}:${guide}`;

  const current = state?.key === cellsKey ? state.progress : null;
  const finished = current !== null && current.completed === current.total;
  const suggested = current ? suggestRating(current.mistakes, current.total, current.revealed) : 3;

  // Al terminar la palabra queda pendiente su evento; sin valoración (modo
  // «solo practicar») se guarda de una vez.
  useEffect(() => {
    if (!finished || !current || pending.current || flushedKey.current === cellsKey) return;
    pending.current = { key: cellsKey, senseId: item.senseId ?? "", progress: current, guide };
    if (prefs.after === "practice") flushRef.current(null);
  }, [finished, current, cellsKey, item.senseId, guide, prefs.after]);

  const go = (next: number) => {
    flush(null);
    setIndex(Math.min(Math.max(next, 0), count - 1));
    setSide("front");
    setRun(0);
    setListOpen(false);
  };
  const restart = () => {
    flush(null);
    setRun((r) => r + 1);
    setSide("front");
  };
  const rate = (rating: Rating) => {
    flush(rating);
    progressStore.save(itemKey, {
      rating,
      mistakes: current?.mistakes ?? 0,
      mode: guide ? "guide" : "free",
      gaveUp: current?.revealed ?? false,
      at: new Date().toISOString(),
    });
    if (prefs.after === "detail") setSide("back");
  };

  const missing = fullLesson.items.filter((it) => (progress[keyOf(it)]?.rating ?? 0) < 3);
  const hasHits = missing.length > 0 && missing.length < fullLesson.items.length;

  if (view === "list") {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
        <header>
          <h1 className="text-2xl font-semibold">Las palabras que aprenderás en esta lección</h1>
          <p className="text-sm text-muted-foreground">{lesson.title} · {count} palabras{retryKeys ? " (solo las que faltan)" : ""}</p>
          {retryKeys ? (
            <Button variant="outline" size="sm" className="mt-3" onClick={() => { setRetryKeys(null); setIndex(0); }}>Ver toda la lección</Button>
          ) : (
            hasHits && (
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => { setRetryKeys(missing.map(keyOf)); setIndex(0); setSide("front"); setRun(0); }}
              >
                Repasar solo las que faltan ({missing.length})
              </Button>
            )
          )}
        </header>
        {finishedByMark && (
          <Suspense fallback={null}>
            <NextExercises words={lesson.items.flatMap((it) => it.senseId ?? [])} current="escribir" />
          </Suspense>
        )}
        {/* grid-cols-1 = minmax(0,1fr): sin columna explícita, la pista crece con el
            texto truncado y a 360 px la lista se sale por la derecha. */}
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {lesson.items.map((it, i) => {
            const key = it.senseId ?? `${it.word.hanzi}#${it.senseIndex}`;
            const record = progress[key];
            const s = it.word.senses[it.senseIndex];
            return (
              <li key={key} className="min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    go(i);
                    openCard();
                  }}
                  className="flex w-full items-center gap-4 rounded-2xl border border-border bg-card p-4 text-left transition-colors hover:bg-muted"
                >
                  <span lang="zh-Hans" className="font-hanzi text-3xl">{it.word.hanzi}</span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <ToneText pinyin={s.pinyin} colored={prefs.toneColors} className="text-sm text-muted-foreground" />
                    <span className="truncate">{s.meaning.es}</span>
                  </span>
                  {record && (
                    <span
                      className={cn("size-3 shrink-0 rounded-full", RATINGS[record.rating - 1].tone)}
                      role="img"
                      aria-label={`Última valoración: ${ratingLabel(record.rating)}`}
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </main>
    );
  }

  // Escribir no tiene pantalla final: al terminar la última palabra, la fila «Sigue con estas
  // palabras» ocupa el lugar de «Siguiente palabra» (y va también en su detalle).
  const isLast = index === count - 1 && count > 1;
  const nextRow = (
    <Suspense fallback={null}>
      <NextExercises words={lesson.items.flatMap((it) => it.senseId ?? [])} current="escribir" className="mt-2" />
    </Suspense>
  );

  const segment =
    "flex min-h-11 min-w-0 flex-1 cursor-pointer items-center justify-center rounded-full px-2 py-1.5 text-center sm:flex-none sm:px-4 text-sm font-medium transition-colors has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring hover:bg-muted has-checked:hover:bg-primary";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {side === "front" ? (
        <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:px-6">
          <div className="order-1">
            <Button variant="ghost" onClick={closeCard}>
              <ArrowLeft /> Lista
            </Button>
          </div>
          <fieldset className="order-3 flex w-full min-w-0 justify-between gap-1 rounded-full border border-border bg-card p-1 sm:order-2 sm:w-auto sm:justify-start">
            <legend className="sr-only">Modo de práctica</legend>
            {MODES.map((m) => (
              <label key={m.value} className={segment}>
                <input
                  type="radio"
                  name="modo"
                  className="sr-only"
                  checked={prefs.mode === m.value}
                  onChange={() => {
                    prefsStore.set({ ...prefs, mode: m.value });
                    setRun((r) => r + 1);
                  }}
                />
                {m.label}
              </label>
            ))}
          </fieldset>
          <div className="order-2 flex justify-end gap-2 sm:order-3">
            {signedIn && item.senseId && <BookmarkButton key={item.senseId} senseId={item.senseId} initial={bookmarked.includes(item.senseId)} />}
            <Button variant="outline" size="icon" aria-label="Escuchar la palabra" onClick={() => speakChinese(item.word.hanzi)}>
              <Volume2 />
            </Button>
            <Popover.Root>
              <Popover.Trigger
                aria-label="Ajustes"
                className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-background hover:bg-muted"
              >
                <Settings className="size-4" />
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner sideOffset={6} align="end" className="z-50">
                  <Popover.Popup className="w-64 rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-lg outline-none">
                    <fieldset className="flex flex-col gap-1">
                      <legend className="mb-1 text-sm font-medium">Al terminar una palabra</legend>
                      {AFTER.map((a) => (
                        <label key={a.value} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                          <input
                            type="radio"
                            name="al-terminar"
                            className="accent-primary"
                            checked={prefs.after === a.value}
                            onChange={() => prefsStore.set({ ...prefs, after: a.value })}
                          />
                          {a.label}
                        </label>
                      ))}
                    </fieldset>
                    <fieldset className="mt-3 flex flex-col gap-1">
                      <legend className="mb-1 text-sm font-medium">Mientras escribes, mostrar</legend>
                      {([["showMeaning", "El significado"], ["showPinyin", "El pinyin y sus tonos"]] as const).map(([key, label]) => (
                        <label key={key} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                          <input type="checkbox" className="accent-primary" checked={prefs[key]} onChange={(e) => prefsStore.set({ ...prefs, [key]: e.target.checked })} />
                          {label}
                        </label>
                      ))}
                    </fieldset>
                    <fieldset className="mt-3 flex flex-col gap-1">
                      <legend className="mb-1 text-sm font-medium">Pinyin</legend>
                      <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                        <input type="checkbox" className="accent-primary" checked={prefs.toneColors} onChange={(e) => prefsStore.set({ ...prefs, toneColors: e.target.checked })} />
                        Colores por tono
                      </label>
                    </fieldset>
                    <fieldset className="mt-3 flex flex-col gap-1">
                      <legend className="mb-1 text-sm font-medium">Velocidad del audio</legend>
                      {([[0.6, "Lenta (0.6x)"], [0.8, "Normal (0.8x)"], [1, "Rápida (1x)"]] as const).map(([rate, label]) => (
                        <label key={rate} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                          <input type="radio" name="velocidad-audio" className="accent-primary" checked={prefs.audioRate === rate} onChange={() => prefsStore.set({ ...prefs, audioRate: rate })} />
                          {label}
                        </label>
                      ))}
                    </fieldset>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          </div>
        </header>
      ) : (
        <header className="px-4 py-3 sm:px-6">
          <Button variant="outline" onClick={() => setSide("front")}>
            <ArrowLeft /> Volver a practicar
          </Button>
        </header>
      )}

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pb-4 sm:px-6">
        {side === "front" ? (
          <section className="flex flex-1 flex-col items-center justify-center gap-4">
            <h1 className="sr-only">Practica la palabra {index + 1} de {count}</h1>
            <HskBadge hsk={item.word.hsk} />
            {(prefs.showMeaning || prefs.showPinyin) && (
              <div className="text-center">
                {prefs.showMeaning && <p className="text-xl font-medium">{item.word.senses[item.senseIndex].meaning.es}</p>}
                {prefs.showPinyin && (
                  <>
                    <p className="text-muted-foreground"><ToneText pinyin={item.word.senses[item.senseIndex].pinyin} colored={prefs.toneColors} /></p>
                    <ToneCurves pinyin={item.word.senses[item.senseIndex].pinyin} colored={prefs.toneColors} className="mt-1" />
                  </>
                )}
              </div>
            )}
            <StrokeCells
              key={cellsKey}
              ref={cells}
              chars={chars}
              guide={guide}
              onProgress={(p) => setState({ key: cellsKey, progress: p })}
            />

            {/* Puntos de progreso: uno por carácter. */}
            <div className="flex gap-2" role="img" aria-label={`${current?.completed ?? 0} de ${chars.length} caracteres`}>
              {chars.map((c, i) => (
                <span key={`${i}-${c}`} className={cn("size-2.5 rounded-full", i < (current?.completed ?? 0) ? "bg-primary" : "bg-border")} />
              ))}
            </div>

            {/* Franja de acciones de alto fijo: al terminar cambia el contenido, no la posición. */}
            <div className="flex w-full min-h-28 min-w-0 flex-col items-center justify-start gap-3 text-center" aria-live="polite">
              {!finished ? (
                <>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <Button variant="secondary" onClick={restart}>
                      <RotateCcw /> Reiniciar
                    </Button>
                    <Button variant="outline" onClick={() => cells.current?.reveal()}>
                      <HelpCircle /> No me sale
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-1">
                    <Button variant="link" onClick={() => setSide("back")}>Ver detalle</Button>
                    {signedIn && item.senseId && (
                      <>
                        <Button variant="link" onClick={() => mark("known")}>Ya la sé</Button>
                        <Button variant="link" className="text-muted-foreground" onClick={() => mark("dismissed")}>No me la preguntes más</Button>
                      </>
                    )}
                  </div>
                </>
              ) : prefs.after === "detail" ? (
                <>
                  <p className="font-medium">{feedback(current)}</p>
                  <div className="grid w-full max-w-md grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="¿Cómo te fue? Toca para guardar y ver el detalle">
                    {RATINGS.map((r) => (
                      <button
                        key={r.value}
                        type="button"
                        onClick={() => rate(r.value)}
                        aria-label={`${ratingLabel(r.value)}${suggested === r.value ? " (sugerida)" : ""}`}
                        className={cn(
                          "flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border-2 px-2 py-2.5 text-sm font-medium transition-colors hover:bg-muted",
                          suggested === r.value ? "border-primary" : "border-border",
                        )}
                      >
                        <RatingDot value={r.value} tone={r.tone} />
                        {ratingLabel(r.value)}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={restart}>Reiniciar</Button>
                    <Button variant="ghost" size="sm" onClick={() => setSide("back")}>Ver detalle sin valorar</Button>
                  </div>
                  {isLast && nextRow}
                </>
              ) : (
                <>
                  <p className="font-medium">{feedback(current)}</p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <Button variant="secondary" onClick={restart}>
                      <RotateCcw /> Reiniciar
                    </Button>
                    {index < count - 1 && <Button onClick={() => go(index + 1)}>Siguiente palabra</Button>}
                    <Button variant="link" onClick={() => setSide("back")}>Ver detalle</Button>
                  </div>
                  {isLast && nextRow}
                </>
              )}
            </div>
          </section>
        ) : (
          <div className="min-h-0 flex-1">
            <SentencePinyinToggle />
            {isLast && progress[itemKey] && <div className="mx-auto max-w-2xl px-4 pt-4">{nextRow}</div>}
            <CardBack mascot dense collapseExamples key={itemKey} item={item} showPinyin={prefs.sentencePinyin} showTranslations lang="es" noteTerms={lesson.noteTerms} favoriteSentences={signedIn ? favoriteSentences : undefined} />
          </div>
        )}
      </main>

      {/* Paginación abajo, como la tarjeta del profesor. */}
      <nav aria-label="Palabras de la lección" className="sticky bottom-0 border-t border-border bg-background/95 backdrop-blur">
        {listOpen && (
          <ul className="mx-auto grid max-h-60 max-w-6xl grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2 overflow-y-auto p-3">
            {lesson.items.map((it, i) => {
              const key = it.senseId ?? `${it.word.hanzi}#${it.senseIndex}`;
              const record = progress[key];
              return (
                <li key={key}>
                  <button
                    type="button"
                    onClick={() => go(i)}
                    aria-current={i === index}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg border border-border px-2 py-1.5 text-left hover:bg-muted",
                      i === index && "border-primary bg-primary/10",
                    )}
                  >
                    <span lang="zh-Hans" className="font-hanzi text-lg">{it.word.hanzi}</span>
                    {record && <span className={cn("ml-auto size-2.5 rounded-full", RATINGS[record.rating - 1].tone)} aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <Button variant="outline" size="icon" aria-label="Palabra anterior" disabled={index === 0} onClick={() => go(index - 1)}>
            <ArrowLeft />
          </Button>
          <button
            type="button"
            onClick={() => setListOpen((o) => !o)}
            aria-expanded={listOpen}
            className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm tabular-nums text-muted-foreground hover:bg-muted"
          >
            {index + 1} / {count}
            <ChevronUp className={cn("size-4 transition-transform", listOpen && "rotate-180")} aria-hidden />
          </button>
          <Button variant="outline" size="icon" aria-label="Palabra siguiente" disabled={index === count - 1} onClick={() => go(index + 1)}>
            <ArrowRight />
          </Button>
        </div>
      </nav>
    </div>
  );
}

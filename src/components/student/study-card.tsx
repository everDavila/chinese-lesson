"use client";

import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useClassFlow } from "./practice/class-flow";
import { NextExercises } from "./practice/next-exercises";
import { MorePracticeLink } from "./practice/more-practice-link";
import { OTHER, ResultsLayout } from "./practice/practice-results";
import { REVIEW_CARDS } from "./practice/practice-shell";
import { ResultsSheet } from "./practice/results-sheet";
import { ArrowLeft, Eye, EyeOff, RotateCcw, Volume2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { enqueueEvent, enqueueKnown } from "@/lib/outbox";
import { CardBack } from "@/components/present/card-back";
import { SentencePinyinToggle } from "./sentence-pinyin-toggle";
import { CardFront } from "@/components/present/card-front";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Lesson } from "@/lib/lesson-types";
import { speakChinese } from "@/lib/speech";
import { RETRY_MINUTES } from "@/lib/srs";
import { cn } from "@/lib/utils";
import { HskBadge } from "./hsk-badge";
import { BookmarkButton } from "./bookmark-button";
import { useRatingLabel } from "./rating-labels";
import { RatingGlyph } from "./rating-dot";
import { prefsStore, type Rating } from "./student-store";
import { clock, usePracticeClock } from "./use-practice-clock";
import { ExitButton } from "./exit-button";
import { StudyAnswer } from "./study-answer";

// Tarjeta de estudio del alumno: la palabra se dibuja trazo a trazo y el alumno
// decide en el frente qué tal la recuerda. Al decidir ve la respuesta con su
// elección marcada, la cambia si no era eso y sigue: solo entonces se guarda.
// También puede ver la respuesta sin decidir; ahí, valorar pasa a la siguiente.
// Es la habilidad «recognize»; escribir con el dedo es otro ejercicio
// (WriteGame). Texto en español mientras sea piloto, como la otra tarjeta.

/** La elegida: fondo y borde de su color, además del texto en negrita. */
const PICKED: Record<Rating, string> = {
  1: "bg-rating-1/20 font-bold shadow-[inset_0_-4px_0_var(--rating-1)]",
  2: "bg-rating-2/20 font-bold shadow-[inset_0_-4px_0_var(--rating-2)]",
  3: "bg-rating-3/20 font-bold shadow-[inset_0_-4px_0_var(--rating-3)]",
  4: "bg-rating-4/20 font-bold shadow-[inset_0_-4px_0_var(--rating-4)]",
};

const RATINGS: { value: Rating }[] = [{ value: 1 }, { value: 2 }, { value: 3 }, { value: 4 }];

export function StudyCard({ lesson, signedIn = false, bookmarked = [], favoriteSentences }: { lesson: Lesson; signedIn?: boolean; bookmarked?: string[]; favoriteSentences?: string[] }) {
  const t = useTranslations("StudyCard");
  const ratingLabel = useRatingLabel();
  const prefs = useSyncExternalStore(prefsStore.subscribe, prefsStore.snapshot, prefsStore.serverSnapshot);
  const flow = useClassFlow();
  const [index, setIndex] = useState(0);
  const [side, setSide] = useState<"front" | "back">("front");
  // Lo decidido en el frente, todavía sin guardar.
  const [picked, setPicked] = useState<Rating | null>(null);
  /** Con la respuesta a la vista: la ficha entera en vez de la corta. */
  const [full, setFull] = useState(false);
  const goRef = useRef<HTMLButtonElement>(null);
  const [runId, setRunId] = useState(0);
  // Lo que dijo de cada palabra, para el final.
  const [given, setGiven] = useState<readonly { at: number; as: Rating | "known" }[]>([]);
  const [finished, setFinished] = useState(false);
  // El corazón aparece en dos sitios según la cara y el ancho: un solo estado para los dos.
  const [favs, setFavs] = useState<Record<string, boolean>>({});

  const sessionId = useRef<string | null>(null);
  const shownAt = useRef(clock());
  const revealMs = useRef<number | null>(null);
  const usedHelp = useRef(false);
  const { touch, activeMs } = usePracticeClock(() => {});

  // Alto de la barra de valoración (fija), para reservarle sitio al final del contenido.
  const barRef = useRef<HTMLDivElement | null>(null);
  const [barHeight, setBarHeight] = useState(160);
  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBarHeight(el.offsetHeight));
    ro.observe(el);
    setBarHeight(el.offsetHeight);
    return () => ro.disconnect();
  }, [side, finished, full]);

  const count = lesson.items.length;
  const item = lesson.items[index];

  // Cada palabra empieza con el reloj a cero y sin ayuda.
  const begin = (next: number) => {
    setIndex(next);
    setSide("front");
    setPicked(null);
    setFull(false);
    setRunId(0);
    shownAt.current = clock();
    revealMs.current = null;
    usedHelp.current = prefs.studyPinyin;
  };

  const reveal = () => {
    revealMs.current ??= clock() - shownAt.current;
    setSide("back");
  };
  const replay = () => {
    usedHelp.current = true;
    setRunId((r) => r + 1);
  };
  const next = () => (index < count - 1 && !flow?.timeUp() ? begin(index + 1) : setFinished(true));

  const rate = (rating: Rating) => {
    touch();
    setGiven([...given, { at: index, as: rating }]);
    if (signedIn && item.senseId) {
      sessionId.current ??= crypto.randomUUID();
      enqueueEvent({
        skill: "recognize",
        sessionId: sessionId.current,
        senseId: item.senseId,
        outcome: rating >= 3 ? "correct" : "wrong",
        rating,
        mistakes: 0,
        strokesTotal: null,
        failedStrokes: [],
        usedHelp: usedHelp.current,
        msToFirstAction: revealMs.current,
        msTotal: clock() - shownAt.current,
        activeMs: activeMs(),
      });
    }
    next();
  };

  const pick = (rating: Rating) => {
    if (side === "back" && picked === null) return rate(rating);
    setPicked(rating);
    reveal();
    // El foco va al botón que sigue: Espacio o Intro pasan a la siguiente.
    goRef.current?.focus({ preventScroll: true });
  };

  // «Ya la sé», junto a la respuesta: pasa a la siguiente. La palabra vuelve a los 30 días,
  // luego a los 60 más, y a la tercera se retira (src/lib/srs.ts).
  const canMarkKnown = signedIn && !!item.senseId;
  const markKnownNow = () => {
    if (!canMarkKnown || !item.senseId) return;
    touch();
    sessionId.current ??= crypto.randomUUID();
    setGiven([...given, { at: index, as: "known" }]);
    enqueueKnown({ senseId: item.senseId, kind: "known", sessionId: sessionId.current, skill: "recognize" });
    next();
  };
  // Teclado: 1–4 decide; Espacio o Intro muestra la respuesta y, ya decidido, pasa a la siguiente.
  const onKey = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    onKey.current = (e) => {
      if (finished || e.metaKey || e.ctrlKey || e.altKey) return;
      // Escribir «3» en el comentario de «Reportar» no valora la palabra.
      if (e.target instanceof Element && e.target.closest("input, textarea, [role=dialog]")) return;
      if (["1", "2", "3", "4"].includes(e.key)) pick(Number(e.key) as Rating);
      else if ((e.key === " " || e.key === "Enter") && e.target === document.body && (side === "front" || picked !== null)) {
        e.preventDefault();
        if (picked !== null) rate(picked);
        else reveal();
      }
    };
  });
  useEffect(() => {
    const handler = (e: KeyboardEvent) => onKey.current(e);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  if (finished) {
    // Es lo que dijo el alumno, no una nota: por eso no hay «X de Y» (D25).
    const rowsOf = (as: Rating | "known") => given.filter((g) => g.as === as).map(({ at }) => {
      const it = lesson.items[at];
      const sense = it.word.senses[it.senseIndex];
      return { id: `${at}`, hanzi: it.word.hanzi, pinyin: sense?.pinyin, meaning: sense?.meaning.es ?? "", hollow: as === 1, item: it };
    });
    const easy = given.filter((g) => g.as !== 1 && g.as !== 2).length;
    return (
      <ResultsLayout
        title={t("doneTitle")}
        summary={t("doneReviewed", { count: given.length })}
        detail={easy > 0 ? t("doneEasy", { count: easy }) : undefined}
        calm={rowsOf(1).length > given.length / 2}
        bar={
          <>
            <Suspense fallback={null}><MorePracticeLink fallback={REVIEW_CARDS} size="lg" /></Suspense>
            <Link href={OTHER.href} className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>{t("pickOther")}</Link>
          </>
        }
        aside={<Suspense fallback={null}><NextExercises words={lesson.items.flatMap((i) => i.senseId ?? [])} current="tarjeta" className="fin-next" /></Suspense>}
      >
        <ResultsSheet
          groups={[
            ...RATINGS.map(({ value }) => ({
              title: ratingLabel(value),
              sign: <RatingGlyph value={value} className="fin-sign" />,
              hint: value === 1 && signedIn ? t("doneRetry", { minutes: RETRY_MINUTES }) : undefined,
              rows: rowsOf(value),
            })),
            { title: t("alreadyKnow"), rows: rowsOf("known") },
          ]}
        />
      </ResultsLayout>
    );
  }

  const revealed = side === "back";
  const short = revealed && !full;
  const promptId = "study-prompt";
  const controls = (
    <>
      {/* Mismo sitio para «Mostrar respuesta» y «Siguiente»; sin decidir, valorar ya pasa. */}
      {(!revealed || picked !== null) && (
        <Button ref={goRef} size="lg" className="h-13 w-full text-base" onClick={() => (picked !== null ? rate(picked) : reveal())}>
          {picked !== null ? t("next") : t("reveal")}
        </Button>
      )}
      <p id={promptId} aria-live="polite" className="flex min-h-7 items-center justify-center text-center text-sm text-muted-foreground">
        {!revealed ? t("rateFront") : picked !== null ? t("rateCheck") : t("ratePrompt")}
      </p>
      <div className="grid grid-cols-4 divide-x divide-input overflow-hidden rounded-xl border border-input bg-card" role="group" aria-labelledby={promptId}>
        {RATINGS.map((r) => (
          <button
            key={r.value}
            type="button"
            aria-pressed={revealed && picked === null ? undefined : picked === r.value}
            onClick={() => pick(r.value)}
            className={cn("flex min-h-16 flex-col items-center justify-center gap-1.5 px-1 text-sm leading-tight font-medium outline-none -outline-offset-3 transition-colors hover:bg-muted focus-visible:outline-3 focus-visible:outline-ring", picked === r.value && PICKED[r.value])}
          >
            <RatingGlyph value={r.value} />
            <span>{ratingLabel(r.value)}<kbd className="ml-1 hidden text-xs font-normal text-muted-foreground lg:inline" aria-hidden>{r.value}</kbd></span>
          </button>
        ))}
      </div>
      <p className="hidden text-center text-xs text-muted-foreground lg:block" aria-hidden>
        {!revealed ? t("keysFront") : picked !== null ? t("keysCheck") : t("keysRate")}
      </p>
    </>
  );
  // Barra fija al borde de la pantalla (no `sticky`: el pie de página la empujaba
  // hacia arriba al final del scroll), con un hueco medido del mismo alto. Desde lg
  // va en su columna, junto a la palabra; con la ficha entera sigue abajo.
  const bar = (inColumn: boolean) => (
    <>
      <div aria-hidden className={cn("shrink-0", inColumn && "lg:hidden")} style={{ height: barHeight }} />
      <div ref={barRef} className={cn("fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur", inColumn && "lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none")}>
        <div className="mx-auto flex max-w-xl flex-col gap-2">{controls}</div>
      </div>
    </>
  );

  const bookmark = signedIn && item.senseId ? (
    <BookmarkButton key={item.senseId} senseId={item.senseId} initial={bookmarked.includes(item.senseId)} value={favs[item.senseId]} onValueChange={(on) => setFavs((f) => ({ ...f, [item.senseId as string]: on }))} />
  ) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-2 px-2 py-2 sm:gap-3 sm:px-6 sm:py-3">
        <ExitButton answered={index > 0} ariaLabel={t("exit")} className="size-11 px-0 sm:size-auto sm:px-2.5">
          <X className="size-5 sm:hidden" aria-hidden />
          <span className="max-sm:hidden">{t("exit")}</span>
        </ExitButton>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="truncate text-center text-xs leading-tight text-muted-foreground sm:line-clamp-2 sm:whitespace-normal sm:text-sm">{lesson.title}</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-border" role="progressbar" aria-valuemin={0} aria-valuemax={count} aria-valuenow={index} aria-label={t("progress")}>
            <div className="h-full bg-primary transition-[width]" style={{ width: `${(index / count) * 100}%` }} />
          </div>
        </div>
        <span className="pr-2 text-sm tabular-nums text-muted-foreground sm:pr-0">{index + 1} / {count}</span>
        <HskBadge hsk={item.word.hsk} className="hidden sm:inline-flex" />
        {/* En celular, con la respuesta a la vista el corazón va junto al audio de la palabra (CardBack) y esto sobra. */}
        <div className={cn("flex gap-2", full && "max-sm:hidden")}>
          {bookmark}
          <Button variant="outline" size="icon" aria-label={t("listenWord")} onClick={() => speakChinese(item.word.hanzi)}>
            <Volume2 />
          </Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pb-6 sm:px-6">
        <h1 className="sr-only">{t("question")}</h1>
        {full ? (
          <>
            <Button variant="ghost" className="-ml-2 h-12 self-start px-2" onClick={() => setFull(false)}><ArrowLeft aria-hidden /> {t("backToWord")}</Button>
            <div className="min-h-0 flex-1">
              <CardBack explain={signedIn} mascot dense collapseExamples headerAction={bookmark} examplesAction={<SentencePinyinToggle compact />} key={item.senseId ?? index} item={item} showPinyin={prefs.sentencePinyin} showTranslations={false} lang="es" noteTerms={lesson.noteTerms} favoriteSentences={signedIn ? favoriteSentences : undefined} />
            </div>
            {bar(false)}
          </>
        ) : (
          <div className="flex flex-1 flex-col lg:m-auto lg:grid lg:w-full lg:max-w-[900px] lg:flex-none lg:grid-cols-[420px_minmax(0,1fr)] lg:gap-x-12" style={{ "--n": item.characters.length } as React.CSSProperties}>
            <section
              aria-label={t("wordN", { n: index + 1, total: count })}
              className={cn(
                "flex flex-col items-center gap-1 lg:my-auto lg:[--side:min(calc(420px/var(--n)),52vh)]",
                revealed ? "[--side:min(calc((100vw_-_2.5rem)/var(--n)),7rem)]" : "max-lg:my-auto [--side:min(calc((100vw_-_2.5rem)/var(--n)),calc(100svh_-_27.5rem),15rem)]",
              )}
            >
              <CardFront key={item.senseId ?? index} item={item} playing speed={1} runId={runId} showPinyin={prefs.studyPinyin} pinyinLine={!revealed} size="var(--side)" ink={false} className="flex-none" />
              {!revealed && (
                <div className="flex flex-wrap justify-center gap-1">
                  <Button variant="ghost" className="h-12 px-3 text-muted-foreground" onClick={replay}><RotateCcw aria-hidden /> {t("replayStroke")}</Button>
                  <Button
                    variant="ghost"
                    className="h-12 px-3 text-muted-foreground"
                    aria-pressed={prefs.studyPinyin}
                    onClick={() => {
                      usedHelp.current = true;
                      prefsStore.set({ ...prefs, studyPinyin: !prefs.studyPinyin });
                    }}
                  >
                    {prefs.studyPinyin ? <EyeOff aria-hidden /> : <Eye aria-hidden />} {prefs.studyPinyin ? t("hidePinyin") : t("showPinyin")}
                  </Button>
                </div>
              )}
            </section>
            <div className="flex flex-col lg:min-h-[29rem] lg:justify-end">
              <section aria-label={t("answer")} aria-live="polite" className="mx-auto w-full max-w-md lg:mx-0 lg:mb-6 lg:max-w-none">
                {short ? (
                  <div className="mt-3 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200">
                    <StudyAnswer item={item} listenWord={t("listenWord")} listenSentence={t("listenSentence")} />
                    <div className="flex flex-wrap gap-x-5">
                      <Button variant="link" className="h-12 px-0 text-foreground" onClick={() => setFull(true)}>{t("fullCard")}</Button>
                      {canMarkKnown && (picked === null || picked >= 3) && <Button variant="link" className="h-12 px-0 text-foreground" onClick={markKnownNow}>{t("alreadyKnow")}</Button>}
                    </div>
                  </div>
                ) : (
                  <p className="hidden font-display text-[26px] leading-tight text-muted-foreground lg:block">{t("sayFirst")}</p>
                )}
              </section>
              {bar(true)}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

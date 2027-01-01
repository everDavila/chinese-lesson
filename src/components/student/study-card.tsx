"use client";

import "./study-card.css";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useClassFlow } from "./practice/class-flow";
import { NextExercises } from "./practice/next-exercises";
import { MorePracticeLink } from "./practice/more-practice-link";
import { OTHER, ResultsLayout } from "./practice/practice-results";
import { REVIEW_CARDS } from "./practice/practice-shell";
import { ResultsSheet } from "./practice/results-sheet";
import { BookOpen, Eye, EyeOff, RotateCcw, Volume2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { enqueueEvent, enqueueKnown } from "@/lib/outbox";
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
import { FichaEstudio } from "./ficha-estudio";

// Tarjeta de estudio del alumno: una tarjeta con dos caras del mismo tamaño. En el frente la palabra
// se dibuja trazo a trazo; el revés, con la ficha, solo sale con «Ver ficha completa». Las cuatro
// valoraciones están siempre en el mismo sitio y valorar, desde cualquier cara, pasa a la siguiente.
// Es la habilidad «recognize»; escribir con el dedo es otro ejercicio (WriteGame).

const RATINGS: { value: Rating }[] = [{ value: 1 }, { value: 2 }, { value: 3 }, { value: 4 }];

export function StudyCard({ lesson, signedIn = false, bookmarked = [], favoriteSentences }: { lesson: Lesson; signedIn?: boolean; bookmarked?: string[]; favoriteSentences?: string[] }) {
  const t = useTranslations("StudyCard");
  const ratingLabel = useRatingLabel();
  const prefs = useSyncExternalStore(prefsStore.subscribe, prefsStore.snapshot, prefsStore.serverSnapshot);
  const flow = useClassFlow();
  const [index, setIndex] = useState(0);
  const [side, setSide] = useState<"front" | "back">("front");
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
  }, [finished]);

  const count = lesson.items.length;
  const item = lesson.items[index];

  // Cada palabra empieza con el reloj a cero y sin ayuda.
  const begin = (next: number) => {
    setIndex(next);
    setSide("front");
    setRunId(0);
    shownAt.current = clock();
    revealMs.current = null;
    usedHelp.current = prefs.studyPinyin;
  };

  const flip = () => {
    revealMs.current ??= clock() - shownAt.current;
    setSide(side === "front" ? "back" : "front");
  };
  const replay = () => {
    usedHelp.current = true;
    setRunId((r) => r + 1);
  };
  const next = () => (index < count - 1 && !flow?.timeUp() ? begin(index + 1) : setFinished(true));

  const rate = (rating: Rating) => {
    touch();
    revealMs.current ??= clock() - shownAt.current;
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

  // «Ya la sé», en el revés: pasa a la siguiente. La palabra vuelve a los 30 días,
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
  // Teclado: 1–4 valora y pasa a la siguiente; Espacio o Intro gira la tarjeta.
  const onKey = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    onKey.current = (e) => {
      if (finished || e.metaKey || e.ctrlKey || e.altKey) return;
      // Escribir «3» en el comentario de «Reportar» no valora la palabra.
      if (e.target instanceof Element && e.target.closest("input, textarea, [role=dialog]")) return;
      if (["1", "2", "3", "4"].includes(e.key)) rate(Number(e.key) as Rating);
      else if ((e.key === " " || e.key === "Enter") && e.target === document.body) {
        e.preventDefault();
        flip();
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
        mood="reviewed"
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

  const promptId = "study-prompt";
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
        <div className="flex gap-2">
          {bookmark}
          <Button variant="outline" size="icon" aria-label={t("listenWord")} onClick={() => speakChinese(item.word.hanzi)}>
            <Volume2 />
          </Button>
        </div>
      </header>

      <main className="tar" style={{ "--bar": `${barHeight}px`, "--n": item.characters.length } as React.CSSProperties}>
        <h1 className="sr-only">{t("question")}</h1>
        {/* La clave es la palabra: al girar se conserva la tarjeta y solo cambia la cara. */}
        <section key={item.senseId ?? index} className="tar-card" aria-label={t("wordN", { n: index + 1, total: count })}>
          <div key={side} className="tar-face" data-side={side}>
            {side === "front" ? (
              <div className="tar-front">
                <CardFront item={item} playing speed={1} runId={runId} showPinyin={prefs.studyPinyin} size="var(--side)" ink={false} className="flex-none" />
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
                <p className="text-center">{t("sayFirst")}</p>
              </div>
            ) : (
              <div className="tar-back" tabIndex={0} role="region" aria-label={t("answer")}>
                <FichaEstudio item={item} favorites={signedIn ? favoriteSentences : undefined} />
              </div>
            )}
          </div>
          <div className="tar-flip">
            <Button variant="outline" size="lg" className="h-12 flex-1 border-input text-base" onClick={flip}>
              {side === "front" ? <><BookOpen aria-hidden /> {t("fullCard")}</> : <><RotateCcw aria-hidden /> {t("backToFront")}</>}
            </Button>
            {side === "back" && canMarkKnown && <Button variant="ghost" size="lg" className="h-12 text-base" onClick={markKnownNow}>{t("alreadyKnow")}</Button>}
          </div>
        </section>

        {/* En celular, fija al borde de la pantalla; desde lg, bajo la tarjeta. */}
        <div ref={barRef} className="tar-bar">
          <p id={promptId} className="text-center text-sm text-muted-foreground">{t("rateFront")}</p>
          <div className="tar-rates" role="group" aria-labelledby={promptId}>
            {RATINGS.map((r) => (
              <button key={r.value} type="button" onClick={() => rate(r.value)} style={{ "--r": `var(--rating-${r.value})` } as React.CSSProperties}>
                <RatingGlyph value={r.value} />
                <span>{ratingLabel(r.value)}<kbd className="ml-1 hidden text-xs font-normal text-muted-foreground lg:inline" aria-hidden>{r.value}</kbd></span>
              </button>
            ))}
          </div>
          <p className="hidden text-center text-xs text-muted-foreground lg:block" aria-hidden>{t("keys")}</p>
        </div>
      </main>
    </div>
  );
}

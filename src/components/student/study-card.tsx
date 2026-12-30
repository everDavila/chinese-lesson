"use client";

import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useClassFlow } from "./practice/class-flow";
import { NextExercises } from "./practice/next-exercises";
import { ResultsLayout } from "./practice/practice-results";
import { ArrowRight, Eye, EyeOff, RotateCcw, Volume2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { enqueueEvent, enqueueKnown } from "@/lib/outbox";
import { CardBack } from "@/components/present/card-back";
import { SentencePinyinToggle } from "./sentence-pinyin-toggle";
import { CardFront } from "@/components/present/card-front";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Lesson } from "@/lib/lesson-types";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { HskBadge } from "./hsk-badge";
import { BookmarkButton } from "./bookmark-button";
import { useRatingLabel } from "./rating-labels";
import { RatingGlyph } from "./rating-dot";
import { prefsStore, type Rating } from "./student-store";
import { clock, usePracticeClock } from "./use-practice-clock";
import { ExitButton } from "./exit-button";

// Tarjeta de estudio del alumno: la palabra se dibuja trazo a trazo, la
// reconoce y, al mostrar la respuesta, ve sus lecturas con frases y se valora.
// Es la habilidad «recognize»; escribir con el dedo es otro ejercicio
// (WriteGame). Texto en español mientras sea piloto, como la otra tarjeta.

const RATINGS: { value: Rating }[] = [{ value: 1 }, { value: 2 }, { value: 3 }, { value: 4 }];

export function StudyCard({ lesson, signedIn = false, bookmarked = [], favoriteSentences }: { lesson: Lesson; signedIn?: boolean; bookmarked?: string[]; favoriteSentences?: string[] }) {
  const t = useTranslations("StudyCard");
  const ratingLabel = useRatingLabel();
  const prefs = useSyncExternalStore(prefsStore.subscribe, prefsStore.snapshot, prefsStore.serverSnapshot);
  const flow = useClassFlow();
  const [index, setIndex] = useState(0);
  const [side, setSide] = useState<"front" | "back">("front");
  const [runId, setRunId] = useState(0);
  const [counts, setCounts] = useState<[number, number, number, number]>([0, 0, 0, 0]);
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
  }, [side, finished]);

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
    setCounts((c) => c.map((n, i) => (i === rating - 1 ? n + 1 : n)) as [number, number, number, number]);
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

  // «Ya la sé»: pasa a la siguiente sin ver el reverso. La palabra vuelve a los 30 días,
  // luego a los 60 más, y a la tercera se retira (src/lib/srs.ts).
  const canMarkKnown = signedIn && !!item.senseId;
  const markKnownNow = () => {
    if (!canMarkKnown || !item.senseId) return;
    touch();
    sessionId.current ??= crypto.randomUUID();
    enqueueKnown({ senseId: item.senseId, kind: "known", sessionId: sessionId.current, skill: "recognize" });
    next();
  };
  const knownButton = (className?: string) => (
    <Button variant="outline" size="lg" className={className} onClick={markKnownNow}>
      {t("alreadyKnow")} <ArrowRight aria-hidden />
    </Button>
  );

  // Teclado: Espacio o Intro muestra la respuesta; 1–4 valora.
  const onKey = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    onKey.current = (e) => {
      if (finished || e.metaKey || e.ctrlKey || e.altKey) return;
      // Escribir «3» en el comentario de «Reportar» no valora la palabra.
      if (e.target instanceof Element && e.target.closest("input, textarea, [role=dialog]")) return;
      if (side === "front" && (e.key === " " || e.key === "Enter") && e.target === document.body) {
        e.preventDefault();
        reveal();
      } else if (side === "back" && ["1", "2", "3", "4"].includes(e.key)) {
        rate(Number(e.key) as Rating);
      }
    };
  });
  useEffect(() => {
    const handler = (e: KeyboardEvent) => onKey.current(e);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  if (finished) {
    const total = counts.reduce((a, b) => a + b, 0);
    return (
      <ResultsLayout
        title={t("doneTitle")}
        summary={t("doneBody", { count: total })}
        bar={
          <>
            <Link href="/estudiante" className={cn(buttonVariants({ size: "lg" }))}>{t("pickOther")}</Link>
            <Link href="/" className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>{t("goHome")}</Link>
          </>
        }
      >
        <ul className="flex flex-wrap justify-center gap-3" aria-label={t("doneAria")}>
          {RATINGS.map((r) => (
            <li key={r.value} className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm">
              <RatingGlyph value={r.value} className="text-base" /> {ratingLabel(r.value)}: <strong className="tabular-nums">{counts[r.value - 1]}</strong>
            </li>
          ))}
        </ul>
        <Suspense fallback={null}><NextExercises words={lesson.items.flatMap((i) => i.senseId ?? [])} current="tarjeta" className="md:text-center" /></Suspense>
      </ResultsLayout>
    );
  }

  // Barra fija al borde de la pantalla (no `sticky`: el pie de página la empujaba
  // hacia arriba al final del scroll). Un hueco del mismo alto, medido, evita que
  // tape el contenido. Una sola barra para las dos caras: en la pregunta lleva
  // «Mostrar respuesta» (solo celular; desde sm el botón va en la página) y en
  // la respuesta, las valoraciones.
  const bottomBar = (content: React.ReactNode, mobileOnly = false) => (
    <>
      <div aria-hidden className={mobileOnly ? "sm:hidden" : undefined} style={{ height: barHeight }} />
      <div ref={barRef} className={cn("fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur sm:px-6 sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pt-3", mobileOnly && "sm:hidden")}>
        <div className="mx-auto flex max-w-3xl flex-col gap-2">{content}</div>
      </div>
    </>
  );

  const ratingBar = bottomBar(
    <>
      <p className="sr-only text-center text-xs text-muted-foreground sm:not-sr-only sm:text-sm">{t("ratePrompt")}</p>
      <div className="grid grid-cols-4 gap-2" role="group" aria-label={`${t("ratePrompt")} ${t("rateHelp")}`}>
        {RATINGS.map((r) => (
          <button
            key={r.value}
            type="button"
            onClick={() => rate(r.value)}
            className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border-2 border-border px-1 py-2 text-sm leading-tight font-medium transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0 sm:flex-row sm:gap-2 sm:px-3 sm:py-2.5"
          >
            <RatingGlyph value={r.value} />
            {ratingLabel(r.value)}
            <kbd className="hidden text-xs text-muted-foreground sm:inline" aria-hidden>{r.value}</kbd>
          </button>
        ))}
      </div>
      <div className="flex justify-center">
        <Button variant="ghost" size="sm" className="font-normal text-muted-foreground" onClick={() => setSide("front")}>{t("backToWord")}</Button>
      </div>
    </>,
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
        <div className={cn("flex gap-2", side === "back" && "max-sm:hidden")}>
          {bookmark}
          <Button variant="outline" size="icon" aria-label={t("listenWord")} onClick={() => speakChinese(item.word.hanzi)}>
            <Volume2 />
          </Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pb-6 sm:px-6">
        {side === "front" ? (
          <section className="flex flex-1 flex-col items-center justify-center gap-5" aria-label={t("wordN", { n: index + 1, total: count })}>
            <h1 className="sr-only">{t("question")}</h1>
            <CardFront key={item.senseId ?? index} item={item} playing speed={1} runId={runId} showPinyin={prefs.studyPinyin} ink={false} className="flex-none" />
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button variant="secondary" onClick={replay}>
                <RotateCcw /> {t("replayStroke")}
              </Button>
              <Button
                variant="outline"
                aria-pressed={prefs.studyPinyin}
                onClick={() => {
                  usedHelp.current = true;
                  prefsStore.set({ ...prefs, studyPinyin: !prefs.studyPinyin });
                }}
              >
                {prefs.studyPinyin ? <EyeOff /> : <Eye />} {prefs.studyPinyin ? t("hidePinyin") : t("showPinyin")}
              </Button>
              {canMarkKnown && knownButton("max-sm:hidden")}
              <Button size="lg" className="max-sm:hidden" onClick={reveal}>{t("reveal")}</Button>
            </div>
            <p className="hidden text-xs text-muted-foreground sm:block" aria-hidden>{t("spaceHint")}</p>
            {bottomBar(
              <div className={cn("grid gap-2", canMarkKnown ? "grid-cols-2" : "grid-cols-1")}>
                {canMarkKnown && knownButton("h-12 w-full text-base")}
                <Button size="lg" className="h-12 w-full text-base" onClick={reveal}>{t("reveal")}</Button>
              </div>,
              true,
            )}
          </section>
        ) : (
          <>
            <div className="min-h-0 flex-1">
              <CardBack explain={signedIn} mascot dense collapseExamples headerAction={bookmark} examplesAction={<SentencePinyinToggle compact />} key={item.senseId ?? index} item={item} showPinyin={prefs.sentencePinyin} showTranslations={false} lang="es" noteTerms={lesson.noteTerms} favoriteSentences={signedIn ? favoriteSentences : undefined} />
            </div>
            {ratingBar}
          </>
        )}
      </main>
    </div>
  );
}

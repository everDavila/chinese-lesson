"use client";

import { NAV_START } from "@/components/nav-progress";
import { useEffect, useMemo, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Check, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { GRAMMAR_TOTAL } from "@/lib/grammar-practice";
import { DIMENSIONS, PRACTICE_EXERCISES, type DimensionKey } from "@/lib/practice-dimensions";
import { REPLY_SIZE } from "@/lib/dialogue";
import { PRACTICE_MINUTES, minutesForWords, nextBlock, wordsForMinutes, type Difficulty, type ExerciseId, type SourceProgress, type ThemeGroup } from "@/lib/practice-pick";
import { DifficultyBadge } from "./difficulty-badge";
import { DimensionArt } from "./dimension-art";
import type { ThemeIconName } from "@/lib/theme-icons";
import { ThemeIcon } from "./theme-icon";

type Option = { value: string; title: string; hint: string; /** Lo que lleva el alumno de la fuente, si ya se conoce. */ progress?: SourceProgress; /** Icono del tema (solo temas). */ icon?: { name: ThemeIconName; group: ThemeGroup }; /** Dificultad del tema, ya traducida (solo temas). */ difficulty?: { level: Difficulty; label: string } };
type Group = { key: string; title: string; options: Option[] };

type Tab = "hsk" | "frecuencia" | "radicales" | "temas";

/** Cómo se llama cada ejercicio en StudentWorkspace («estudiar» solo llega por enlace: se hace en Aprende). */
const EXERCISE_NAME: Record<ExerciseId, string> = { estudiar: "exerciseStudy", ...Object.fromEntries(PRACTICE_EXERCISES.map((e) => [e.id, e.name])) } as Record<ExerciseId, string>;
const EXERCISE_GLYPH: Record<ExerciseId, string> = { estudiar: "学", ...Object.fromEntries(PRACTICE_EXERCISES.map((e) => [e.id, e.glyph])) } as Record<ExerciseId, string>;

const SPAN: Record<DimensionKey, string> = { voc: "md:col-span-3", aud: "md:col-span-3", fon: "md:col-span-3", esc: "md:col-span-3", ctx: "md:col-span-6" };
const VOCAB_TABS: { tab: Tab; glyph: string; label: string }[] = [
  { tab: "hsk", glyph: "级", label: "pickTabLevels" },
  { tab: "temas", glyph: "题", label: "pickTabThemes" },
  { tab: "frecuencia", glyph: "常", label: "pickTabFrequency" },
  { tab: "radicales", glyph: "部", label: "pickTabRadicals" },
];

const segment =
  "flex min-h-11 cursor-pointer items-center justify-center rounded-full border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-checked:hover:bg-primary has-focus-visible:ring-2 has-focus-visible:ring-ring";
const card =
  "group relative flex cursor-pointer flex-col gap-0.5 rounded-xl border border-border bg-card px-3 py-2.5 transition-colors hover:border-primary/50 has-checked:border-primary has-checked:bg-primary/10 has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-2 has-focus-visible:ring-ring";

// Elegir qué practicar: cinco tarjetas por dimensión (vocabulario, oído, fonética,
// escritura, contexto) o, si prefiere, empezar por el vocabulario. Al elegir
// sube una hoja con la fuente, la cantidad y el botón de empezar.
export function PracticePicker({
  replyLevels,
  levels: hskLevels,
  levelProgress,
  blockProgress,
  frequency: frequencyBlocks,
  radicals: radicalBlocks,
  themeGroups,
  amounts,
  defaultAmount,
  defaultExercise,
}: {
  /** Niveles con conversaciones revisadas para «Responde»; sin ninguno, el ejercicio no sale. */
  replyLevels: { level: number; count: number }[];
  levels: Option[];
  /** Avance por nivel (`hsk-1` → avance): llega aparte porque tarda más que el resto. */
  levelProgress: Promise<Record<string, SourceProgress>>;
  /** Avance por bloque de frecuencia y radicales (id de lección → avance): también aparte. */
  blockProgress: Promise<Record<string, SourceProgress>>;
  frequency: Option[];
  radicals: Option[];
  themeGroups: Group[];
  amounts: number[];
  defaultAmount: number;
  /** El ejercicio que llega marcado (de las tarjetas del inicio): abre la hoja con él elegido. */
  defaultExercise?: ExerciseId;
}) {
  const t = useTranslations("StudentWorkspace");
  const router = useRouter();
  const [open, setOpen] = useState(defaultExercise !== undefined);
  // Sin ejercicio elegido (se entró por el vocabulario) la hoja pide uno.
  const [exercise, setExercise] = useState<ExerciseId | null>(defaultExercise ?? null);
  const [amount, setAmount] = useState(defaultAmount);
  // «Por tiempo»: el alumno elige minutos y la cantidad de palabras se calcula con una estimación por ejercicio.
  const [unit, setUnit] = useState<"words" | "minutes">("words");
  const [minutes, setMinutes] = useState<number>(PRACTICE_MINUTES[1]);
  const [reviewOnly, setReviewOnly] = useState(false);
  const timing: ExerciseId = exercise ?? "tarjeta";
  const requestedAmount = unit === "minutes" ? wordsForMinutes(minutes, timing) : amount;
  // «Gramática» no usa fuente y tiene un total fijo de consignas.
  // «Responde» tampoco: solo se elige el nivel, y la tanda es siempre de las mismas conversaciones.
  const isReply = exercise === "responde";
  const noSource = exercise === "gramatica" || isReply;
  const [replyLevel, setReplyLevel] = useState(replyLevels[0]?.level);
  const replyCount = Math.min(REPLY_SIZE, replyLevels.find((l) => l.level === replyLevel)?.count ?? 0);
  const effective = isReply ? replyCount : noSource ? Math.min(requestedAmount, GRAMMAR_TOTAL) : requestedAmount;
  const offered = <E extends { id: ExerciseId }>(list: readonly E[]) => list.filter((e) => e.id !== "responde" || replyLevels.length > 0);
  const [tab, setTab] = useState<Tab>("hsk");
  // null: nadie ha elegido todavía y manda la sugerida de la pestaña (en frecuencia y radicales, «Sigue aquí»).
  const [picked, setSource] = useState<string | null>(null);
  const [progress, setProgress] = useState<Readonly<Record<string, SourceProgress>>>({});
  useEffect(() => {
    let live = true;
    const add = (more: Record<string, SourceProgress>) => { if (live) setProgress((prev) => ({ ...prev, ...more })); };
    void levelProgress.then(add);
    void blockProgress.then((byId) => add(Object.fromEntries(Object.entries(byId).flatMap(([id, p]) => [[`frecuencia-${id}`, p], [`radicales-${id}`, p]]))));
    return () => { live = false; };
  }, [levelProgress, blockProgress]);
  const [levels, frequency, radicals] = useMemo(
    () => [hskLevels, frequencyBlocks, radicalBlocks].map((list) => list.map((o) => ({ ...o, progress: progress[o.value] }))),
    [hskLevels, frequencyBlocks, radicalBlocks, progress],
  );
  const [query, setQuery] = useState("");

  const all = useMemo(() => [...levels, ...frequency, ...radicals, ...themeGroups.flatMap((g) => g.options)], [levels, frequency, radicals, themeGroups]);
  // «Sigue aquí» espera a conocer el avance: antes señalaría siempre el primer bloque.
  const suggestedIn = (list: Option[]) => (list.some((o) => o.progress) ? nextBlock(list, progress)?.value : undefined);
  const suggested = tab === "frecuencia" ? suggestedIn(frequency) : tab === "radicales" ? suggestedIn(radicals) : undefined;
  const firstOf = tab === "hsk" ? levels[0] : tab === "frecuencia" ? frequency[0] : tab === "radicales" ? radicals[0] : undefined;
  const source = picked ?? suggested ?? firstOf?.value ?? "";
  const selected = all.find((o) => o.value === source);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return themeGroups
      .map((g) => ({ ...g, options: g.options.filter((o) => !q || o.title.toLowerCase().includes(q)) }))
      .filter((g) => g.options.length > 0);
  }, [themeGroups, query]);

  const changeTab = (v: Tab) => { setTab(v); setSource(null); };
  const openWith = (next: ExerciseId | null, nextTab?: Tab) => {
    setExercise(next);
    if (nextTab && nextTab !== tab) changeTab(nextTab);
    setOpen(true);
  };
  const canStart = exercise !== null && (isReply ? replyCount > 0 : noSource || !!selected);

  const choice = (name: string, value: string, current: string, set: (v: never) => void, label: React.ReactNode, className: string) => (
    <label key={value} className={className}>
      <input type="radio" name={name} value={value} className="sr-only" checked={current === value} onChange={() => set(value as never)} />
      {label}
    </label>
  );
  // Lo ya visto y sin dominar de la fuente elegida: se puede llevar a las tarjetas antes de empezar.
  const toMaster = noSource || exercise === "escribir" || !selected?.progress ? 0 : selected.progress.seen - selected.progress.mastered;
  const cardsAmount = Math.min(toMaster, effective);
  const sourceChoice = (o: Option) => choice("fuente", o.value, source, setSource, <OptionBody o={o} suggested={o.value === suggested} />, card);

  return (
    <div className="space-y-6">
      <section aria-labelledby="hub-title" className="space-y-3">
        <h2 id="hub-title" className="font-display text-lg font-semibold">{t("pickHubQuestion")}</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-6">
          {DIMENSIONS.map((d) => (
            <section key={d.key} aria-labelledby={`dim-${d.key}`} style={{ "--a": `var(--dim-${d.key})` } as React.CSSProperties} className={cn("dim-card flex flex-col gap-4 rounded-2xl p-4", SPAN[d.key])}>
              <header className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 id={`dim-${d.key}`} className="font-display text-xl font-semibold text-[color-mix(in_srgb,var(--a)_75%,var(--foreground))]">{t(d.title)}</h3>
                  <p className="mt-0.5 text-sm text-foreground/70">{t(`${d.title}Hint`)}</p>
                </div>
                <DimensionArt dimension={d.key} className="h-12 w-auto shrink-0 text-(--a) sm:h-14" />
              </header>
              <div className="mt-auto grid grid-cols-[repeat(auto-fit,minmax(6rem,1fr))] gap-2">
                {offered(d.exercises).map((e) => (
                  <button key={e.id} type="button" title={t(`${e.name}Hint`)} onClick={() => openWith(e.id)} className="dim-chip flex min-h-16 cursor-pointer flex-col items-start justify-center gap-1 rounded-xl px-3 py-2 text-left focus-visible:ring-2 focus-visible:ring-ring">
                    <span lang="zh-Hans" aria-hidden className="font-hanzi text-xl leading-none text-(--a)">{e.glyph}</span>
                    <span className="leading-tight font-medium">{t(e.name)}<span className="sr-only">. {t(`${e.name}Hint`)}</span></span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </section>

      <section aria-labelledby="byvocab" className="border-t border-border pt-5">
        <p id="byvocab" className="mb-3 text-sm text-muted-foreground">{t("pickByVocab")}</p>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {VOCAB_TABS.filter((v) => v.tab === "hsk" || v.tab === "temas" || (v.tab === "frecuencia" ? frequency.length > 0 : radicals.length > 0)).map((v) => (
            <button key={v.tab} type="button" onClick={() => openWith(null, v.tab)} className="flex min-h-13 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-card font-medium transition-colors hover:border-gold focus-visible:ring-2 focus-visible:ring-ring">
              <span lang="zh-Hans" aria-hidden className="font-hanzi text-xl text-gold">{v.glyph}</span>
              {t(v.label)}
            </button>
          ))}
        </div>
      </section>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Popup className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-2xl border border-border bg-card text-card-foreground shadow-xl outline-none sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(42rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl">
            <form
              className="flex min-h-0 flex-1 flex-col"
              onSubmit={(e) => {
                e.preventDefault();
                if (!exercise) return;
                window.dispatchEvent(new Event(NAV_START));
                if (isReply) router.push(`/estudiante?ejercicio=responde&nivel=${replyLevel}`);
                else if (noSource) router.push(`/estudiante?ejercicio=gramatica&n=${effective}`);
                else if (source) router.push(`/estudiante?fuente=${encodeURIComponent(source)}&n=${effective}&ejercicio=${exercise}${reviewOnly && exercise !== "estudiar" ? "&nuevas=no" : ""}`);
              }}
            >
              <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
                <div className="min-w-0">
                  <Dialog.Title className="font-display text-xl font-semibold">
                    {exercise ? (
                      <>
                        <span lang="zh-Hans" aria-hidden className="mr-2 font-hanzi text-gold">{EXERCISE_GLYPH[exercise]}</span>
                        {t(EXERCISE_NAME[exercise])}
                      </>
                    ) : (
                      t("pickSheetTitle")
                    )}
                  </Dialog.Title>
                  {exercise && <Dialog.Description className="text-sm text-muted-foreground">{t(`${EXERCISE_NAME[exercise]}Hint`)}</Dialog.Description>}
                </div>
                <Dialog.Close aria-label={t("pickClose")} className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                  <X aria-hidden className="size-5" />
                </Dialog.Close>
              </header>

              <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-4">
                {exercise === null && (
                  <fieldset className="space-y-2">
                    <legend className="mb-2 text-sm font-medium text-muted-foreground">{t("exerciseLabel")}</legend>
                    <div className="flex flex-wrap gap-2">
                      {offered(PRACTICE_EXERCISES).map((e) => choice("ejercicio", e.id, "", (v: ExerciseId) => setExercise(v), <><span lang="zh-Hans" aria-hidden className="mr-1.5 font-hanzi">{e.glyph}</span>{t(e.name)}</>, segment))}
                    </div>
                  </fieldset>
                )}

                {isReply && (
                  <fieldset>
                    <legend className="mb-2 text-sm font-medium text-muted-foreground">{t("pickLevels")}</legend>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {replyLevels.map((l) => choice("nivel", String(l.level), String(replyLevel), (v: string) => setReplyLevel(Number(v)), <OptionBody o={{ value: String(l.level), title: t("levelName", { n: l.level }), hint: t("replyCount", { n: l.count }) }} suggested={false} />, card))}
                    </div>
                    <p className="pt-3 text-sm text-muted-foreground">{t("replyNoSource")}</p>
                  </fieldset>
                )}

                {!noSource && (
                  <div className="space-y-4">
                    <fieldset className="space-y-2">
                      <legend className="mb-2 text-sm font-medium text-muted-foreground">{t("pickSource")}</legend>
                      <div className="flex flex-wrap gap-2">
                        {choice("vista", "hsk", tab, changeTab, t("pickTabLevels"), segment)}
                        {frequency.length > 0 && choice("vista", "frecuencia", tab, changeTab, t("pickTabFrequency"), segment)}
                        {radicals.length > 0 && choice("vista", "radicales", tab, changeTab, t("pickTabRadicals"), segment)}
                        {choice("vista", "temas", tab, changeTab, t("pickTabThemes"), segment)}
                      </div>
                    </fieldset>

                    {tab === "hsk" ? (
                      <fieldset>
                        <legend className="sr-only">{t("pickLevels")}</legend>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {levels.map(sourceChoice)}
                        </div>
                      </fieldset>
                    ) : tab === "frecuencia" ? (
                      <fieldset className="space-y-2">
                        <legend className="sr-only">{t("pickTabFrequency")}</legend>
                        <p className="text-sm text-muted-foreground">{t("pickFrequencyHint")}</p>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {frequency.map(sourceChoice)}
                        </div>
                      </fieldset>
                    ) : tab === "radicales" ? (
                      <fieldset className="space-y-2">
                        <legend className="sr-only">{t("pickTabRadicals")}</legend>
                        <p className="text-sm text-muted-foreground">{t("pickRadicalsHint")}</p>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {radicals.map(sourceChoice)}
                        </div>
                      </fieldset>
                    ) : (
                      <div className="space-y-5">
                        <label className="relative block max-w-sm">
                          <span className="sr-only">{t("pickSearch")}</span>
                          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                          <input
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder={t("pickSearch")}
                            className="min-h-11 w-full rounded-lg border border-border bg-background py-2 pr-3 pl-9 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          />
                        </label>
                        {filtered.length === 0 && <p className="text-sm text-muted-foreground">{t("pickNoThemes")}</p>}
                        {filtered.map((g) => (
                          <fieldset key={g.key} className="space-y-2">
                            <legend className="sr-only">{g.title}</legend>
                            <h3 className="text-sm font-semibold text-muted-foreground" aria-hidden>{g.title}</h3>
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                              {g.options.map(sourceChoice)}
                            </div>
                          </fieldset>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {!isReply && <fieldset className="space-y-2">
                  <legend className="mb-2 text-sm font-medium text-muted-foreground">{unit === "words" ? t("pickAmount") : t("pickMinutes")}</legend>
                  <div className="flex flex-wrap items-center gap-2">
                    {unit === "words"
                      ? amounts.map((n) => choice("n", String(n), String(amount), (v: string) => setAmount(Number(v)), <span className="min-w-8 text-center tabular-nums">{n}</span>, segment))
                      : PRACTICE_MINUTES.map((m) => choice("min", String(m), String(minutes), (v: string) => setMinutes(Number(v)), <span className="min-w-8 text-center tabular-nums">{t("minutesShort", { n: m })}</span>, segment))}
                    <button type="button" onClick={() => setUnit(unit === "words" ? "minutes" : "words")} className="ml-1 min-h-11 px-2 text-sm text-primary underline-offset-4 hover:underline">
                      {unit === "words" ? t("pickByTime") : t("pickByCount")}
                    </button>
                  </div>
                  {unit === "minutes" && <p className="text-sm text-muted-foreground">{t("pickMinutesHint", { n: effective })}</p>}
                  {noSource ? (
                    <p className="pt-1 text-sm text-muted-foreground">{t("pickGrammarNoSource", { total: GRAMMAR_TOTAL })}</p>
                  ) : exercise === "estudiar" ? (
                    <p className="pt-1 text-sm text-muted-foreground">{t("pickStudyOnlyNew")}</p>
                  ) : (
                    <label className="flex cursor-pointer items-start gap-2 pt-1 text-sm">
                      <input type="checkbox" className="mt-0.5 accent-primary" checked={reviewOnly} onChange={(e) => setReviewOnly(e.target.checked)} />
                      <span>
                        <span className="font-medium">{t("pickReviewOnly")}</span>
                        <span className="block text-muted-foreground">{t("pickReviewOnlyHint")}</span>
                      </span>
                    </label>
                  )}
                </fieldset>}
              </div>

              <footer className="flex flex-wrap items-center gap-3 border-t border-border px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <p className={cn("min-w-48 flex-1 text-sm", !canStart && "text-muted-foreground")} aria-live="polite">
                  {exercise === null
                    ? t("pickSheetTitle")
                    : canStart && isReply
                      ? t("replySummary", { level: replyLevel ?? 1, n: effective, min: minutesForWords(effective, exercise) })
                    : canStart
                      ? t("pickSummary", { exercise: t(EXERCISE_NAME[exercise]), source: selected?.title ?? t("groupGrammarSource"), n: effective, min: minutesForWords(effective, exercise) })
                      : t("pickChooseSource")}
                </p>
                {toMaster > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      window.dispatchEvent(new Event(NAV_START));
                      router.push(`/estudiante?fuente=${encodeURIComponent(source)}&n=${effective}&ejercicio=tarjeta&vistas=si`);
                    }}
                    className="order-first min-h-11 w-full cursor-pointer text-left text-sm text-primary underline-offset-4 hover:underline"
                  >
                    {t("pickMasterWithCards", { n: cardsAmount })}
                  </button>
                )}
                <Button type="submit" size="lg" className="h-12 min-w-40" disabled={!canStart}>
                  {canStart && exercise && !isReply ? t("pickStartWith", { n: effective, min: minutesForWords(effective, exercise) }) : t("pickStart")}
                </Button>
              </footer>
            </form>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

// Una fuente: su nombre y cuántas palabras tiene; si el alumno ya la empezó, cuánto ha visto y
// cuánto domina (barra de dos tonos), lo que toca repasar y si la terminó o está al día.
function OptionBody({ o, suggested }: { o: Option; suggested: boolean }) {
  const t = useTranslations("StudentWorkspace");
  const p = o.progress && o.progress.seen > 0 ? o.progress : null;
  const pct = (n: number) => `${p && p.total > 0 ? (Math.min(n, p.total) / p.total) * 100 : 0}%`;
  const due = p?.due ?? 0;
  const status = !p
    ? null
    : p.mastered >= p.total
      ? t("pickBlockDone")
      : due === 0 && p.due !== undefined && p.seen >= p.total
        ? t("pickBlockUpToDate")
        : null;
  return (
    <>
      <Check aria-hidden className="absolute top-2 right-2 size-4 text-primary opacity-0 group-has-checked:opacity-100" />
      {o.icon && <ThemeIcon name={o.icon.name} group={o.icon.group} className="mb-1 size-9" />}
      <span className="pr-4 font-medium">{o.title}</span>
      <span className="flex items-center justify-between gap-2">
        {!p && <span className="text-sm text-muted-foreground">{o.hint}</span>}
        {o.difficulty && <DifficultyBadge level={o.difficulty.level} label={o.difficulty.label} />}
      </span>
      {p && (
        <>
          <span className="relative mt-1 h-1.5 overflow-hidden rounded-full bg-border" aria-hidden>
            <span className="absolute inset-y-0 left-0 bg-primary/40" style={{ width: pct(p.seen) }} />
            <span className="absolute inset-y-0 left-0 bg-primary" style={{ width: pct(p.mastered) }} />
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">{t("pickSeenMastered", { seen: p.seen, total: p.total, mastered: p.mastered })}</span>
        </>
      )}
      {(status || due > 0 || suggested) && (
        <span className="flex flex-wrap gap-x-2 text-xs font-medium">
          {suggested && <span className="text-primary">{t("pickContinueHere")}</span>}
          {status && <span>{status}</span>}
          {due > 0 && <span>{t("pickBlockDue", { n: due })}</span>}
        </span>
      )}
    </>
  );
}

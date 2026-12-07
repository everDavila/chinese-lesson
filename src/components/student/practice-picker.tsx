"use client";

import { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { GRAMMAR_TOTAL } from "@/lib/grammar-practice";
import { PRACTICE_MINUTES, minutesForWords, wordsForMinutes, type Difficulty, type ExerciseId, type ThemeGroup } from "@/lib/practice-pick";
import { DifficultyBadge } from "./difficulty-badge";
import type { ThemeIconName } from "@/lib/theme-icons";
import { ThemeIcon } from "./theme-icon";

type Option = { value: string; title: string; hint: string; /** Cuántas palabras de la fuente ya domina el alumno. */ progress?: { done: number; total: number }; /** Icono del tema (solo temas). */ icon?: { name: ThemeIconName; group: ThemeGroup }; /** Dificultad del tema, ya traducida (solo temas). */ difficulty?: { level: Difficulty; label: string } };
type Group = { key: string; title: string; options: Option[] };

const EXERCISE_GROUPS = [
  { key: "learn", title: "exerciseGroupLearn", items: [{ value: "estudiar", glyph: "学", name: "exerciseStudy" }] },
  { key: "recognize", title: "exerciseGroupRecognize", items: [{ value: "tarjeta", glyph: "卡", name: "exerciseCard" }, { value: "emparejar", glyph: "配", name: "exercisePair" }, { value: "escuchar", glyph: "听", name: "exerciseListen" }, { value: "completar", glyph: "填", name: "exerciseFill" }, { value: "elegir", glyph: "选", name: "exerciseChoose" }] },
  { key: "produce", title: "exerciseGroupProduce", items: [{ value: "escribir", glyph: "写", name: "exerciseWrite" }, { value: "tonos", glyph: "声", name: "exerciseTones" }, { value: "pinyin", glyph: "拼", name: "exercisePinyin" }, { value: "ordenar", glyph: "序", name: "exerciseOrder" }, { value: "gramatica", glyph: "语", name: "exerciseGrammar" }] },
] as const;

type Tab = "hsk" | "frecuencia" | "radicales" | "temas";

const segment =
  "flex cursor-pointer items-center justify-center rounded-full border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-checked:hover:bg-primary has-focus-visible:ring-2 has-focus-visible:ring-ring";
const card =
  "group relative flex cursor-pointer flex-col gap-0.5 rounded-xl border border-border bg-card px-3 py-2.5 transition-colors hover:border-primary/50 has-checked:border-primary has-checked:bg-primary/10 has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-2 has-focus-visible:ring-ring";

// Elegir qué practicar: el ejercicio y la cantidad arriba, luego la fuente (un
// nivel HSK o un tema del sistema) y, siempre a la vista, el botón de empezar.
export function PracticePicker({
  levels,
  frequency,
  radicals,
  themeGroups,
  amounts,
  defaultAmount,
  due,
  defaultExercise,
}: {
  levels: Option[];
  frequency: Option[];
  radicals: Option[];
  themeGroups: Group[];
  amounts: number[];
  defaultAmount: number;
  /** Palabras que ya toca repasar (todas las habilidades): decide el ejercicio recomendado. */
  due: number;
  /** El ejercicio que llega marcado (de las tarjetas del inicio); si no, el recomendado. */
  defaultExercise?: ExerciseId;
}) {
  const t = useTranslations("StudentWorkspace");
  const router = useRouter();
  // Con repasos vencidos, lo mejor es ponerse al día; si no, conocer palabras nuevas.
  const recommended: ExerciseId = due > 0 ? "tarjeta" : "estudiar";
  const [exercise, setExercise] = useState<ExerciseId>(defaultExercise ?? recommended);
  const [amount, setAmount] = useState(defaultAmount);
  // «Por tiempo»: el alumno elige minutos y la cantidad de palabras se calcula con una estimación por ejercicio.
  const [unit, setUnit] = useState<"words" | "minutes">("words");
  const [minutes, setMinutes] = useState<number>(PRACTICE_MINUTES[1]);
  const [reviewOnly, setReviewOnly] = useState(false);
  const requestedAmount = unit === "minutes" ? wordsForMinutes(minutes, exercise) : amount;
  // «Gramática» no usa fuente y tiene un total fijo de consignas.
  const noSource = exercise === "gramatica";
  const effective = noSource ? Math.min(requestedAmount, GRAMMAR_TOTAL) : requestedAmount;
  const [tab, setTab] = useState<Tab>("hsk");
  const [source, setSource] = useState(levels[0]?.value ?? "");
  const [query, setQuery] = useState("");

  const all = useMemo(() => [...levels, ...frequency, ...radicals, ...themeGroups.flatMap((g) => g.options)], [levels, frequency, radicals, themeGroups]);
  const selected = all.find((o) => o.value === source);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return themeGroups
      .map((g) => ({ ...g, options: g.options.filter((o) => !q || o.title.toLowerCase().includes(q)) }))
      .filter((g) => g.options.length > 0);
  }, [themeGroups, query]);

  const choice = (name: string, value: string, current: string, set: (v: never) => void, label: React.ReactNode, className: string) => (
    <label key={value} className={className}>
      <input type="radio" name={name} value={value} className="sr-only" checked={current === value} onChange={() => set(value as never)} />
      {label}
    </label>
  );

  return (
    <form
      className="flex flex-1 flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (noSource) router.push(`/estudiante?ejercicio=gramatica&n=${effective}`);
        else if (source) router.push(`/estudiante?fuente=${encodeURIComponent(source)}&n=${effective}&ejercicio=${exercise}${reviewOnly && exercise !== "estudiar" ? "&nuevas=no" : ""}`);
      }}
    >
      <div className="grid gap-5 rounded-xl border border-border bg-card p-4 md:grid-cols-2">
        <fieldset className="space-y-2">
          <legend className="mb-2 block text-sm font-medium text-muted-foreground">{t("exerciseLabel")}</legend>
          <div className="space-y-3">
            {EXERCISE_GROUPS.map((g) => (
              <div key={g.key} className="space-y-1.5">
                <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t(g.title)}</h3>
                <div className="grid grid-cols-2 gap-2">
                  {g.items.map((it) => choice("ejercicio", it.value, exercise, setExercise, (
                    <ExerciseBody glyph={it.glyph} title={t(it.name)} hint={t(`${it.name}Hint`)} badge={it.value === recommended ? t("exerciseRecommended") : undefined} />
                  ), card))}
                </div>
              </div>
            ))}
          </div>
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="mb-2 block text-sm font-medium text-muted-foreground">{unit === "words" ? t("pickAmount") : t("pickMinutes")}</legend>
          <div className="flex flex-wrap items-center gap-2">
            {unit === "words"
              ? amounts.map((n) => choice("n", String(n), String(amount), (v: string) => setAmount(Number(v)), <span className="min-w-8 text-center tabular-nums">{n}</span>, segment))
              : PRACTICE_MINUTES.map((m) => choice("min", String(m), String(minutes), (v: string) => setMinutes(Number(v)), <span className="min-w-8 text-center tabular-nums">{t("minutesShort", { n: m })}</span>, segment))}
            <button type="button" onClick={() => setUnit(unit === "words" ? "minutes" : "words")} className="ml-1 text-sm text-primary underline-offset-4 hover:underline">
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
                <span className="block text-muted-foreground">{due > 0 ? t("pickReviewOnlyDue", { n: due }) : t("pickReviewOnlyHint")}</span>
              </span>
            </label>
          )}
        </fieldset>
      </div>

      {!noSource && <div className="space-y-4">
        <fieldset className="flex gap-2">
          <legend className="sr-only">{t("pickSource")}</legend>
          {choice("vista", "hsk", tab, (v: Tab) => { setTab(v); if (v === "hsk") setSource(levels[0]?.value ?? ""); }, t("pickTabLevels"), segment)}
          {frequency.length > 0 && choice("vista", "frecuencia", tab, (v: Tab) => { setTab(v); setSource(frequency[0]?.value ?? ""); }, t("pickTabFrequency"), segment)}
          {radicals.length > 0 && choice("vista", "radicales", tab, (v: Tab) => { setTab(v); setSource(radicals[0]?.value ?? ""); }, t("pickTabRadicals"), segment)}
          {choice("vista", "temas", tab, (v: Tab) => { setTab(v); setSource(""); }, t("pickTabThemes"), segment)}
        </fieldset>

        {tab === "hsk" ? (
          <fieldset>
            <legend className="sr-only">{t("pickLevels")}</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              {levels.map((o) => choice("fuente", o.value, source, setSource, <OptionBody o={o} doneLabel={t("pickMastered", { done: o.progress?.done ?? 0, total: o.progress?.total ?? 0 })} />, card))}
            </div>
          </fieldset>
        ) : tab === "frecuencia" ? (
          <fieldset className="space-y-2">
            <legend className="sr-only">{t("pickTabFrequency")}</legend>
            <p className="text-sm text-muted-foreground">{t("pickFrequencyHint")}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {frequency.map((o) => choice("fuente", o.value, source, setSource, <OptionBody o={o} doneLabel={t("pickMastered", { done: o.progress?.done ?? 0, total: o.progress?.total ?? 0 })} />, card))}
            </div>
          </fieldset>
        ) : tab === "radicales" ? (
          <fieldset className="space-y-2">
            <legend className="sr-only">{t("pickTabRadicals")}</legend>
            <p className="text-sm text-muted-foreground">{t("pickRadicalsHint")}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {radicals.map((o) => choice("fuente", o.value, source, setSource, <OptionBody o={o} doneLabel={t("pickMastered", { done: o.progress?.done ?? 0, total: o.progress?.total ?? 0 })} />, card))}
            </div>
          </fieldset>
        ) : (
          <div className="space-y-6">
            <label className="relative block max-w-sm">
              <span className="sr-only">{t("pickSearch")}</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("pickSearch")}
                className="w-full rounded-lg border border-border bg-background py-2 pr-3 pl-9 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            {filtered.length === 0 && <p className="text-sm text-muted-foreground">{t("pickNoThemes")}</p>}
            {filtered.map((g) => (
              <fieldset key={g.key} className="space-y-2">
                <legend className="sr-only">{g.title}</legend>
                <h2 className="text-sm font-semibold text-muted-foreground" aria-hidden>{g.title}</h2>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-4">
                  {g.options.map((o) => choice("fuente", o.value, source, setSource, <OptionBody o={o} doneLabel={t("pickMastered", { done: o.progress?.done ?? 0, total: o.progress?.total ?? 0 })} />, card))}
                </div>
              </fieldset>
            ))}
          </div>
        )}
      </div>}

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] -mx-4 mt-auto lg:bottom-0 border-t border-border bg-background/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3">
          <p className={cn("min-w-48 flex-1 text-sm", !selected && "text-muted-foreground")} aria-live="polite">
            {selected || noSource
              ? t("pickSummary", { exercise: exercise === "estudiar" ? t("exerciseStudy") : exercise === "tarjeta" ? t("exerciseCard") : exercise === "emparejar" ? t("exercisePair") : exercise === "tonos" ? t("exerciseTones") : exercise === "escuchar" ? t("exerciseListen") : exercise === "completar" ? t("exerciseFill") : exercise === "elegir" ? t("exerciseChoose") : exercise === "pinyin" ? t("exercisePinyin") : exercise === "ordenar" ? t("exerciseOrder") : exercise === "gramatica" ? t("exerciseGrammar") : t("exerciseWrite"), source: selected?.title ?? t("groupGrammarSource"), n: effective, min: minutesForWords(effective, exercise) })
              : t("pickChooseSource")}
          </p>
          <Button type="submit" size="lg" disabled={!selected && !noSource}>{selected || noSource ? t("pickStartWith", { n: effective, min: minutesForWords(effective, exercise) }) : t("pickStart")}</Button>
        </div>
      </div>
    </form>
  );
}

function ExerciseBody({ glyph, title, hint, badge }: { glyph: string; title: string; hint: string; badge?: string }) {
  return (
    <>
      <Check aria-hidden className="absolute top-2 right-2 size-4 text-primary opacity-0 group-has-checked:opacity-100" />
      <span lang="zh-Hans" aria-hidden className="font-hanzi text-3xl leading-none text-primary">{glyph}</span>
      <span className="mt-1 font-medium">{title}</span>
      <span className="text-sm text-muted-foreground">{hint}</span>
      {badge && <span className="mt-1 w-fit rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary">{badge}</span>}
    </>
  );
}

// Una fuente: su nombre, cuántas palabras tiene y, si se conoce, lo que el alumno ya domina.
function OptionBody({ o, doneLabel }: { o: Option; doneLabel: string }) {
  const pct = o.progress && o.progress.total > 0 ? Math.round((o.progress.done / o.progress.total) * 100) : null;
  return (
    <>
      <Check aria-hidden className="absolute top-2 right-2 size-4 text-primary opacity-0 group-has-checked:opacity-100" />
      {o.icon && <ThemeIcon name={o.icon.name} group={o.icon.group} className="mb-1 size-9" />}
      <span className="font-medium">{o.title}</span>
      <span className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">{o.hint}</span>
        {o.difficulty && <DifficultyBadge level={o.difficulty.level} label={o.difficulty.label} />}
      </span>
      {pct !== null && (
        <span className="mt-1 flex items-center gap-2">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-border" aria-hidden>
            <span className="block h-full bg-primary" style={{ width: `${pct}%` }} />
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">{doneLabel}</span>
        </span>
      )}
    </>
  );
}

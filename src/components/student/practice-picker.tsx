"use client";

import "./practice-hub.css";
import { NAV_START } from "@/components/nav-progress";
import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Check, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { RiceLines } from "@/components/hanzi/calligraphy-grid";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { GRAMMAR_TOTAL } from "@/lib/grammar-practice";
import { DIMENSIONS, PRACTICE_EXERCISES } from "@/lib/practice-dimensions";
import { REPLY_SIZE } from "@/lib/dialogue";
import { PRACTICE_MINUTES, minutesForWords, nextBlock, wordsForMinutes, type Difficulty, type ExerciseId, type SourceProgress, type ThemeGroup } from "@/lib/practice-pick";
import { DifficultyBadge } from "./difficulty-badge";
import type { ThemeIconName } from "@/lib/theme-icons";
import { ThemeIcon } from "./theme-icon";

type Option = { value: string; title: string; hint: string; /** Lo que lleva el alumno de la fuente, si ya se conoce. */ progress?: SourceProgress; /** Icono del tema (solo temas). */ icon?: { name: ThemeIconName; group: ThemeGroup }; /** Dificultad del tema, ya traducida (solo temas). */ difficulty?: { level: Difficulty; label: string } };
type Group = { key: string; title: string; options: Option[] };

type Tab = "hsk" | "frecuencia" | "radicales" | "temas";

/** Cómo se llama cada ejercicio en StudentWorkspace («estudiar» solo llega por enlace: se hace en Aprende). */
const EXERCISE_NAME: Record<ExerciseId, string> = { estudiar: "exerciseStudy", ...Object.fromEntries(PRACTICE_EXERCISES.map((e) => [e.id, e.name])) } as Record<ExerciseId, string>;
const EXERCISE_GLYPH: Record<ExerciseId, string> = { estudiar: "学", ...Object.fromEntries(PRACTICE_EXERCISES.map((e) => [e.id, e.glyph])) } as Record<ExerciseId, string>;

/** Por dónde empezar si se elige primero el vocabulario; `short` es el nombre en las pestañas de la hoja. */
const VOCAB_TABS: { tab: Tab; glyph: string; label: string; short: string }[] = [
  { tab: "hsk", glyph: "级", label: "pickTabLevels", short: "pickTabLevels" },
  { tab: "temas", glyph: "题", label: "pickTabThemes", short: "pickTabThemes" },
  { tab: "frecuencia", glyph: "常", label: "pickTabFrequency", short: "pickTabFrequencyShort" },
  { tab: "radicales", glyph: "部", label: "pickTabRadicals", short: "pickTabRadicals" },
];

// Elegir qué practicar (D52): una hoja de caligrafía con una fila por dimensión y un carácter por
// ejercicio; la última fila empieza por el vocabulario. Al elegir sube una hoja con la fuente,
// la cantidad y el botón de empezar.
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
  const tabs = VOCAB_TABS.filter((v) => (v.tab === "frecuencia" ? frequency.length > 0 : v.tab !== "radicales" || radicals.length > 0));
  const canStart = exercise !== null && (isReply ? replyCount > 0 : noSource || !!selected);

  const titleRef = useRef<HTMLHeadingElement>(null);
  const choice = (name: string, value: string, current: string, set: (v: never) => void, label: React.ReactNode, className?: string) => (
    <label key={value} className={className}>
      <input type="radio" name={name} value={value} className="sr-only" checked={current === value} onChange={() => set(value as never)} />
      {label}
    </label>
  );
  // Lo ya visto y sin dominar de la fuente elegida: se puede llevar a las tarjetas antes de empezar.
  const toMaster = noSource || exercise === null || exercise === "escribir" || !selected?.progress ? 0 : selected.progress.seen - selected.progress.mastered;
  // Si alguna fuente la ofrece, el sitio queda reservado: al cambiar de renglón la hoja no salta.
  const anyToMaster = !noSource && exercise !== "escribir" && all.some((o) => o.progress && o.progress.seen > o.progress.mastered);
  const sourceChoice = (o: Option) => choice("fuente", o.value, source, setSource, <OptionBody o={o} suggested={o.value === suggested} />, "pal-op");
  const min = minutesForWords(effective, timing);

  return (
    <>
      <div className="pra-sheet">
        {DIMENSIONS.map((d) => (
          <section key={d.key} aria-labelledby={`dim-${d.key}`} style={{ "--a": `var(--dim-${d.key})` } as React.CSSProperties} className="pra-row">
            <div className="pra-side">
              <h2 id={`dim-${d.key}`}>{t(d.title)}</h2>
              <p>{t(`${d.title}Hint`)}</p>
            </div>
            <div className="pra-cells">
              {offered(d.exercises).map((e) => <Cell key={e.id} glyph={e.glyph} name={t(e.name)} hint={t(`${e.name}Hint`)} onClick={() => openWith(e.id)} />)}
            </div>
          </section>
        ))}
        <section aria-labelledby="byvocab" className="pra-row pra-words">
          <div className="pra-side"><h2 id="byvocab">{t("pickByVocab")}</h2></div>
          <div className="pra-cells" style={{ "--n": tabs.length } as React.CSSProperties}>
            {tabs.map((v) => <Cell key={v.tab} glyph={v.glyph} name={t(v.label)} onClick={() => openWith(null, v.tab)} />)}
          </div>
        </section>
      </div>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Popup initialFocus={titleRef} className="fixed inset-x-0 bottom-0 z-50 flex max-h-[94dvh] flex-col overflow-hidden rounded-t-2xl border border-border bg-card text-card-foreground shadow-xl outline-none sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(35rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl">
            <form
              className="pal"
              onSubmit={(e) => {
                e.preventDefault();
                if (!exercise || !canStart) return;
                window.dispatchEvent(new Event(NAV_START));
                if (isReply) router.push(`/estudiante?ejercicio=responde&nivel=${replyLevel}`);
                else if (noSource) router.push(`/estudiante?ejercicio=gramatica&n=${effective}`);
                else if (source) router.push(`/estudiante?fuente=${encodeURIComponent(source)}&n=${effective}&ejercicio=${exercise}${reviewOnly && exercise !== "estudiar" ? "&nuevas=no" : ""}`);
              }}
            >
              <header className="pal-head">
                {exercise && <Glyph>{EXERCISE_GLYPH[exercise]}</Glyph>}
                <div>
                  <Dialog.Title ref={titleRef} tabIndex={-1}>{exercise ? t(EXERCISE_NAME[exercise]) : t("pickSheetTitle")}</Dialog.Title>
                  {exercise && <Dialog.Description>{t(`${EXERCISE_NAME[exercise]}Hint`)}</Dialog.Description>}
                </div>
                <Dialog.Close aria-label={t("pickClose")} className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                  <X aria-hidden className="size-5" />
                </Dialog.Close>
              </header>

              {/* Se entró por el vocabulario: falta decir con qué. La cantidad y «Empezar» salen al elegirlo. */}
              {exercise === null && (
                <div className="pal-how" role="group" aria-label={t("exerciseLabel")}>
                  {offered(PRACTICE_EXERCISES).map((e) => <Cell key={e.id} glyph={e.glyph} name={t(e.name)} hint={t(`${e.name}Hint`)} onClick={() => { setExercise(e.id); titleRef.current?.focus(); }} />)}
                  {Array.from({ length: (5 - (offered(PRACTICE_EXERCISES).length % 5)) % 5 }, (_, i) => <span key={i} aria-hidden className="pra-cell" />)}
                </div>
              )}

              {isReply && (
                <div className="pal-list" data-short role="radiogroup" aria-label={t("pickLevels")}>
                  {replyLevels.map((l) => choice("nivel", String(l.level), String(replyLevel), (v: string) => setReplyLevel(Number(v)), <OptionBody o={{ value: String(l.level), title: t("levelName", { n: l.level }), hint: t("replyCount", { n: l.count }) }} suggested={false} />, "pal-op"))}
                  <p className="pal-tip">{t("replyNoSource")}</p>
                </div>
              )}

              {!noSource && (
                <>
                  <div className="pal-tabs" role="radiogroup" aria-label={t("pickSource")}>
                    {tabs.map((v) => choice("vista", v.tab, tab, changeTab, t(v.short)))}
                  </div>
                  {/* La clave devuelve la lista arriba al cambiar de pestaña. */}
                  <div key={tab} className="pal-list" role="radiogroup" aria-label={t(VOCAB_TABS.find((v) => v.tab === tab)!.label)}>
                    {tab === "hsk" ? (
                      levels.map(sourceChoice)
                    ) : tab === "frecuencia" ? (
                      <><p className="pal-tip">{t("pickFrequencyHint")}</p>{frequency.map(sourceChoice)}</>
                    ) : tab === "radicales" ? (
                      <><p className="pal-tip">{t("pickRadicalsHint")}</p>{radicals.map(sourceChoice)}</>
                    ) : (
                      <>
                        <label className="pal-search">
                          <span className="sr-only">{t("pickSearch")}</span>
                          <Search className="pointer-events-none absolute top-1/2 left-7 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                          <input
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder={t("pickSearch")}
                            className="min-h-11 w-full rounded-lg border border-input bg-background py-2 pr-3 pl-9 text-base outline-none"
                          />
                        </label>
                        {filtered.length === 0 && <p className="pal-tip">{t("pickNoThemes")}</p>}
                        {filtered.map((g) => (
                          <section key={g.key} aria-labelledby={`tema-${g.key}`}>
                            <h3 id={`tema-${g.key}`}>{g.title}</h3>
                            {g.options.map(sourceChoice)}
                          </section>
                        ))}
                      </>
                    )}
                  </div>
                </>
              )}

              {exercise !== null && !isReply && (
                <div className="pal-many">
                  <b id="pal-many">{unit === "minutes" ? t("pickMinutes") : exercise === "gramatica" ? t("pickAmountItems") : t("pickAmount")}</b>
                  <div className="pal-seg" role="radiogroup" aria-labelledby="pal-many">
                    {unit === "words"
                      ? amounts.map((n) => choice("n", String(n), String(amount), (v: string) => setAmount(Number(v)), n))
                      : PRACTICE_MINUTES.map((m) => choice("min", String(m), String(minutes), (v: string) => setMinutes(Number(v)), m))}
                  </div>
                  <button type="button" className="pal-link" onClick={() => setUnit(unit === "words" ? "minutes" : "words")}>{unit === "words" ? t("pickByTime") : t("pickByCount")}</button>
                  {noSource ? (
                    <p>{t("pickGrammarNoSource", { total: GRAMMAR_TOTAL })}</p>
                  ) : exercise === "estudiar" ? (
                    <p>{t("pickStudyOnlyNew")}</p>
                  ) : (
                    <label className="pal-only" title={t("pickReviewOnlyHint")}>
                      <input type="checkbox" checked={reviewOnly} onChange={(e) => setReviewOnly(e.target.checked)} />
                      {t("pickReviewOnly")}
                    </label>
                  )}
                </div>
              )}

              {exercise !== null && (
                <footer className="pal-foot">
                  <Button type="submit" size="lg" className="h-auto min-h-[50px] w-full text-base font-semibold whitespace-normal" disabled={!canStart}>
                    {!canStart ? t("pickChoose") : isReply ? t("pickStartReply", { n: effective, min }) : exercise === "gramatica" ? t("pickStartItems", { n: effective, min }) : t("pickStartWith", { n: effective, min })}
                  </Button>
                  {anyToMaster && (
                    <button
                      type="button"
                      className={cn("pal-link", toMaster <= 0 && "invisible")}
                      onClick={() => {
                        window.dispatchEvent(new Event(NAV_START));
                        router.push(`/estudiante?fuente=${encodeURIComponent(source)}&n=${effective}&ejercicio=tarjeta&vistas=si`);
                      }}
                    >
                      {t("pickMasterWithCards")}
                    </button>
                  )}
                </footer>
              )}
            </form>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

const Glyph = ({ children }: { children: string }) => <span lang="zh-Hans" aria-hidden className="pra-z"><RiceLines /><span>{children}</span></span>;

/** Una casilla de la hoja: el carácter del ejercicio y su nombre. */
function Cell({ glyph, name, hint, onClick }: { glyph: string; name: string; hint?: string; onClick: () => void }) {
  return (
    <button type="button" className="pra-cell" title={hint} onClick={onClick}>
      <Glyph>{glyph}</Glyph>
      <span className="pra-name">{name}{hint && <span className="sr-only">. {hint}</span>}</span>
    </button>
  );
}

// Una fuente en su renglón: el nombre y cuántas palabras tiene; si el alumno ya la empezó, cuánto ha visto y
// cuánto domina (barra de dos tintas), lo que toca repasar y si la terminó o está al día.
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
  const bar = p && <span className="pal-bar" aria-hidden><i style={{ width: pct(p.seen) }} /><i style={{ width: pct(p.mastered) }} /></span>;
  // Los niveles tienen nombre corto: la barra cabe en el mismo renglón.
  const inline = o.value.startsWith("hsk-");
  return (
    <>
      <span className="pal-ring" aria-hidden><Check className="size-3.5" strokeWidth={3.5} /></span>
      {o.icon && <ThemeIcon name={o.icon.name} group={o.icon.group} className="size-9" />}
      <span className="pal-body">
        <span className="pal-line"><b>{o.title}</b>{inline && bar}<span>{p ? t("pickSeen", { seen: p.seen, total: p.total }) : o.hint}</span></span>
        {!inline && bar}
        {(o.difficulty || status || due > 0 || suggested || (p && p.mastered > 0)) && (
          <span className="pal-extra">
            {suggested && <strong>{t("pickContinueHere")}</strong>}
            {status && <strong>{status}</strong>}
            {due > 0 && <span>{t("pickBlockDue", { n: due })}</span>}
            {p && p.mastered > 0 && p.mastered < p.total && <span>{t("pickMastered", { n: p.mastered })}</span>}
            {o.difficulty && <DifficultyBadge level={o.difficulty.level} label={o.difficulty.label} />}
          </span>
        )}
      </span>
    </>
  );
}

"use client";

import { useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { useTranslations } from "next-intl";
import { Check, CheckCircle2, Circle, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { DeckSave, type DeckSummary } from "@/components/student/deck-save";
import { Link } from "@/i18n/navigation";
import { parseWordIds } from "@/lib/practice-pick";
import type { WordStatus } from "@/lib/student-progress";
import { STATUS_DOT } from "@/lib/tracker-status";
import { cn } from "@/lib/utils";

export type TrackerWord = { senseId: string; hanzi: string; pinyin: string; meaning: string; status: WordStatus };

// Un color por estado (la leyenda que filtra, arriba, dice cuál es cuál). Las dominadas llevan
// además ✓: el verde y el ámbar no se distinguen solo por el tono para todos.
const TILE: Record<WordStatus, string> = {
  none: "bg-muted text-foreground/80",
  progress: "bg-rating-2 text-black",
  mastered: "bg-rating-3 text-black",
  known: "border-2 border-rating-3 text-foreground",
  dismissed: "border border-dashed border-muted-foreground text-muted-foreground",
};
const STATUS_KEY = { none: "chipNone", progress: "chipProgress", mastered: "statusMastered", known: "statusKnown", dismissed: "statusDismissed" } as const;
const done = (s: WordStatus) => s === "mastered" || s === "known";

/** Las palabras con 3 o más caracteres bajan de tamaño para no partirse en dos líneas. */
const hanziSize = (h: string) => (h.length <= 2 ? "text-xl" : h.length === 3 ? "text-lg" : "text-base");

/** Lo más que cabe en una práctica (Practicar recorta ?palabras= a este número). */
const MAX_SELECTED = 60;

/**
 * El mapa (fichas con hanzi y pinyin) o la lista (hanzi, pinyin, significado y estado) de las
 * palabras de un nivel. Tocar una abre su ficha corta, con «Practicar esta palabra» y el enlace
 * a la palabra completa; `backHref` es el rastreador tal como está (nivel, filtro, orden).
 * Con «Seleccionar palabras», tocar elige en vez de abrir, y una barra abajo lleva a practicar
 * justo esas (`exercise`: tarjeta o escribir, según la habilidad que se mira).
 */
export function TrackerWords({ words, view, backHref, exercise, decks }: { words: TrackerWord[]; view: "map" | "list"; backHref: string; exercise: "tarjeta" | "escribir"; decks: DeckSummary[] }) {
  const t = useTranslations("StudentWorkspace");
  const [open, setOpen] = useState<TrackerWord | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const full = selected.length >= MAX_SELECTED;
  const isOn = (id: string) => selected.includes(id);
  const tap = (w: TrackerWord) => {
    if (!selecting) return setOpen(w);
    setSelected((s) => (s.includes(w.senseId) ? s.filter((x) => x !== w.senseId) : s.length >= MAX_SELECTED ? s : [...s, w.senseId]));
  };
  const stop = () => {
    setSelecting(false);
    setSelected([]);
  };
  const visibleFree = words.filter((w) => !isOn(w.senseId)).slice(0, MAX_SELECTED - selected.length);
  const practiceHref = `/estudiante?repaso=estas&palabras=${parseWordIds(selected.join(",")).join(",")}&ejercicio=${exercise}`;
  // Marca de elegida: aro del color principal y un círculo con ✓ arriba a la izquierda.
  const chosen = "ring-3 ring-primary ring-offset-2 ring-offset-background";

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {selecting ? (
          <>
            <p className="text-sm text-muted-foreground" aria-live="polite">{full ? t("selectMax", { max: MAX_SELECTED }) : t("selectHint")}</p>
            {visibleFree.length > 0 && !full && (
              <button type="button" onClick={() => setSelected((s) => [...s, ...visibleFree.map((w) => w.senseId)])} className="inline-flex min-h-11 cursor-pointer items-center rounded-lg px-2 text-sm font-medium text-primary underline-offset-4 hover:underline">
                {t("selectVisible", { n: visibleFree.length })}
              </button>
            )}
          </>
        ) : (
          <button type="button" onClick={() => setSelecting(true)} className={cn(buttonVariants({ variant: "outline" }), "min-h-11 cursor-pointer gap-2 text-primary")}>
            <CheckCircle2 aria-hidden className="size-4" />
            {t("selectStart")}
          </button>
        )}
      </div>

      {view === "map" ? (
        <ul className="grid grid-cols-4 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))]">
          {words.map((w) => (
            <li key={w.senseId} className="relative">
              <button
                type="button"
                data-word-tile
                onClick={() => tap(w)}
                aria-pressed={selecting ? isOn(w.senseId) : undefined}
                aria-label={`${w.hanzi}, ${w.pinyin}: ${t(STATUS_KEY[w.status])}`}
                className={cn("flex min-h-16 w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-2 text-center transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", TILE[w.status], selecting && isOn(w.senseId) && chosen)}
              >
                <span lang="zh-Hans" className={cn("font-hanzi leading-tight whitespace-nowrap", hanziSize(w.hanzi))}>{w.hanzi}</span>
                <span className="max-w-full truncate text-[11px] leading-tight opacity-75">{w.pinyin}</span>
              </button>
              {done(w.status) && <Check aria-hidden strokeWidth={3} className="pointer-events-none absolute top-1 right-1 size-3 opacity-70" />}
              {selecting && (isOn(w.senseId)
                ? <CheckCircle2 aria-hidden className="pointer-events-none absolute -top-1.5 -left-1.5 size-5 rounded-full bg-background text-primary" />
                : <Circle aria-hidden className="pointer-events-none absolute top-1 left-1 size-4 opacity-40" />)}
            </li>
          ))}
        </ul>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {words.map((w) => (
            <li key={w.senseId}>
              <button
                type="button"
                data-word-row
                onClick={() => tap(w)}
                aria-pressed={selecting ? isOn(w.senseId) : undefined}
                className={cn("flex min-h-16 w-full cursor-pointer items-center gap-4 px-4 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring", selecting && isOn(w.senseId) && "bg-primary/10 hover:bg-primary/15")}
              >
                {selecting && (isOn(w.senseId)
                  ? <CheckCircle2 aria-hidden className="size-6 shrink-0 text-primary" />
                  : <Circle aria-hidden className="size-6 shrink-0 text-muted-foreground" />)}
                <span lang="zh-Hans" className="w-16 shrink-0 font-hanzi text-2xl leading-tight sm:w-20">{w.hanzi}</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-medium">
                    {w.pinyin}
                    {/* En el celular la etiqueta de la derecha se oculta: el estado se dice aquí, salvo «Por aprender», que es lo normal. */}
                    {w.status !== "none" && <span aria-hidden className="ml-2 text-xs font-normal text-muted-foreground sm:hidden">{t(STATUS_KEY[w.status])}</span>}
                  </span>
                  <span className="truncate text-sm text-muted-foreground">{w.meaning}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
                  <span aria-hidden className={cn("size-3 rounded-full", STATUS_DOT[w.status])} />
                  <span className="sr-only sm:not-sr-only">{t(STATUS_KEY[w.status])}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Barra de lo elegido: pegada abajo mientras se recorre la lista; en el celular, sobre el menú. */}
      {selecting && (
        <div className="sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-20 flex items-center gap-2 rounded-2xl border border-border bg-card/95 p-2 shadow-lg backdrop-blur sm:pl-4 lg:bottom-4">
          <button type="button" onClick={stop} aria-label={t("selectCancel")} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted sm:hidden"><X aria-hidden className="size-5" /></button>
          <p className="min-w-0 flex-1 text-sm font-medium whitespace-nowrap tabular-nums" aria-live="polite">{t("selectedCount", { n: selected.length })}</p>
          <button type="button" onClick={stop} className="hidden min-h-11 cursor-pointer items-center rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted sm:inline-flex">{t("selectCancel")}</button>
          <DeckSave senseIds={selected} decks={decks} onSaved={stop} />
          {selected.length > 0 ? (
            <Link href={practiceHref} className={cn(buttonVariants(), "min-h-11 px-3 sm:px-4")}><span className="sm:hidden">{t("practiceShort")}</span><span className="hidden sm:inline">{t("practiceNow")}</span></Link>
          ) : (
            <span aria-disabled className={cn(buttonVariants(), "pointer-events-none min-h-11 px-3 opacity-50 sm:px-4")}><span className="sm:hidden">{t("practiceShort")}</span><span className="hidden sm:inline">{t("practiceNow")}</span></span>
          )}
        </div>
      )}

      <Dialog.Root open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Popup className="fixed inset-x-0 bottom-0 z-50 rounded-t-2xl border border-border bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-foreground shadow-xl outline-none sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(24rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl">
            {open && (
              <>
                <div className="flex justify-end">
                  <Dialog.Close aria-label={t("trackerSheetClose")} className="-mt-2 -mr-2 grid size-11 cursor-pointer place-items-center rounded-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                    <X aria-hidden className="size-5" />
                  </Dialog.Close>
                </div>
                <Dialog.Title className="sr-only">{t("trackerSheetLabel", { hanzi: open.hanzi })}</Dialog.Title>
                <div className="flex flex-col items-center gap-1 text-center">
                  <span lang="zh-Hans" className="font-hanzi text-6xl leading-tight text-primary">{open.hanzi}</span>
                  <span className="mt-1 text-lg font-semibold">{open.pinyin}</span>
                  {open.meaning && <span className="text-muted-foreground">{open.meaning}</span>}
                  <span className="mt-3 inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-sm">
                    <span aria-hidden className={cn("size-3 rounded-full", STATUS_DOT[open.status])} />
                    {t(STATUS_KEY[open.status])}
                  </span>
                </div>
                <div className="mt-5 flex flex-col gap-2">
                  <Link href={`/estudiante?repaso=estas&palabras=${open.senseId}&ejercicio=tarjeta`} className={cn(buttonVariants({ size: "lg" }), "h-12 text-base")}>
                    {t("trackerSheetPractice")}
                  </Link>
                  <Link href={`/estudiante/palabra/${open.senseId}?volver=${encodeURIComponent(backHref)}`} className={cn(buttonVariants({ size: "lg", variant: "outline" }), "h-12 text-base")}>
                    {t("trackerSheetOpen")}
                  </Link>
                </div>
              </>
            )}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

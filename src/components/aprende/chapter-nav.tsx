"use client";

import { ChevronUp, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

// Navegación dentro de «Lecturas»: la lista de capítulos agrupada por dimensión,
// con el actual marcado y, debajo, sus secciones («En este artículo»). En pantallas
// anchas va fija a la izquierda; en el celular, en una hoja que abre un botón de
// abajo. Arriba, una barra fina muestra cuánto se ha leído.

export type TocGroup = { key: string; label: string; color: string; items: { slug: string; n: number; title: string }[] };
export type TocSection = { id: string; title: string };
type Labels = { readings: string; inThisArticle: string; open: string; close: string; all: string };

const focusRing = "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

/** Sección visible y fracción leída de la página. */
function useReading(sections: TocSection[]) {
  const [active, setActive] = useState(sections[0]?.id ?? "");
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      setProgress(max > 0 ? Math.min(1, doc.scrollTop / max) : 0);
      let current = sections[0]?.id ?? "";
      for (const s of sections) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top < 140) current = s.id;
      }
      // Al final de la página la última sección no llega arriba: se marca igual.
      if (max > 0 && doc.scrollTop >= max - 4 && sections.length) current = sections[sections.length - 1].id;
      setActive(current);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [sections]);
  return { active, progress };
}

function TocList({ groups, current, sections, active, inThisArticle, onPick, big }: {
  groups: TocGroup[];
  current: string;
  sections: TocSection[];
  active: string;
  inThisArticle: string;
  onPick?: () => void;
  big?: boolean;
}) {
  return (
    <div className="flex flex-col gap-5">
      {groups.map((g) => (
        <div key={g.key} style={{ "--a": g.color } as CSSProperties}>
          <p className="mb-1.5 flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span aria-hidden className="size-2 rounded-full bg-[var(--a)]" />
            {g.label}
          </p>
          <ol>
            {g.items.map((it) => {
              const isCurrent = it.slug === current;
              return (
                <li key={it.slug}>
                  <Link
                    href={`/aprende/${it.slug}`}
                    onClick={onPick}
                    aria-current={isCurrent ? "page" : undefined}
                    className={cn(
                      "flex gap-3 rounded-lg px-2.5 leading-snug hover:bg-card",
                      big ? "min-h-11 items-center py-2 text-base" : "py-1.5 text-sm",
                      isCurrent && "bg-card font-semibold shadow-[inset_3px_0_0_var(--a)]",
                      focusRing,
                    )}
                  >
                    <span className="w-5 shrink-0 text-muted-foreground tabular-nums">{it.n}</span>
                    <span>{it.title}</span>
                  </Link>
                  {isCurrent && sections.length > 0 && (
                    <ol aria-label={inThisArticle} className="my-1 ml-9 border-l border-border pl-3">
                      {sections.map((s) => (
                        <li key={s.id}>
                          <a
                            href={`#${s.id}`}
                            onClick={onPick}
                            aria-current={active === s.id ? "location" : undefined}
                            className={cn(
                              "block rounded py-1 text-[13px] leading-snug text-muted-foreground hover:text-foreground",
                              big && "min-h-10 py-2",
                              active === s.id && "font-medium text-foreground",
                              focusRing,
                            )}
                          >
                            {s.title}
                          </a>
                        </li>
                      ))}
                    </ol>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </div>
  );
}

/** Índice fijo a la izquierda, solo en pantallas anchas, y la barra de progreso. */
export function ChapterSidebar({ groups, current, sections, labels, inShell }: { groups: TocGroup[]; current: string; sections: TocSection[]; labels: Labels; inShell?: boolean }) {
  const { active, progress } = useReading(sections);
  return (
    <>
      <div aria-hidden className="fixed inset-x-0 top-0 z-50 h-[3px] origin-left bg-[var(--a)]" style={{ transform: `scaleX(${progress})` }} />
      <nav aria-label={labels.readings} className={cn("sticky overflow-y-auto pr-2 pb-8", inShell ? "top-24 max-h-[calc(100vh-7rem)]" : "top-6 max-h-[calc(100vh-3rem)]")}>
        <p className="mb-4 text-xs font-semibold text-muted-foreground">{labels.readings}</p>
        <TocList groups={groups} current={current} sections={sections} active={active} inThisArticle={labels.inThisArticle} />
        <Link href="/aprende" className={cn("mt-5 inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline", focusRing)}>{labels.all}</Link>
      </nav>
    </>
  );
}

/** Celular: botón abajo («3 / 10 · título») que abre la lista en una hoja. */
export function ChapterSheet({ groups, current, sections, labels, position, title, inShell }: {
  groups: TocGroup[];
  current: string;
  sections: TocSection[];
  labels: Labels;
  position: string;
  title: string;
  /** Dentro del marco con sesión: hasta lg hay barra inferior (el botón va encima) y el índice lateral empieza en xl. */
  inShell?: boolean;
}) {
  const { active, progress } = useReading(sections);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div className={inShell ? "xl:hidden" : "lg:hidden"}>
      {/* Hueco para que el botón no tape el final del texto. */}
      <div aria-hidden className="h-20" />
      <div className={cn("fixed inset-x-3 z-30", inShell ? "bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-[calc(0.75rem+env(safe-area-inset-bottom))] lg:left-[calc(16rem+0.75rem)]" : "bottom-[calc(0.75rem+env(safe-area-inset-bottom))]")}>
        <button
          ref={trigger}
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={open}
          className={cn("flex min-h-13 w-full items-center gap-3 rounded-2xl border border-[#D6AC69]/30 bg-[#191F23] px-4 text-left text-[15px] font-medium text-[#F5E9D6] shadow-lg", focusRing)}
        >
          <span className="text-[#D6AC69] tabular-nums">{position}</span>
          <span className="min-w-0 flex-1 truncate">{title}</span>
          <span aria-hidden className="h-1 w-9 overflow-hidden rounded-full bg-white/15">
            <span className="block h-full bg-[var(--a)] brightness-150" style={{ width: `${progress * 100}%` }} />
          </span>
          <ChevronUp aria-hidden className="size-4" />
          <span className="sr-only">{labels.open}</span>
        </button>
      </div>
      <div
        aria-hidden
        onClick={close}
        className={cn("fixed inset-0 z-40 bg-black/45 transition-opacity motion-reduce:transition-none", open ? "opacity-100" : "pointer-events-none opacity-0")}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={labels.readings}
        inert={!open}
        className={cn(
          "fixed inset-x-0 bottom-0 z-50 max-h-[85vh] overflow-y-auto rounded-t-3xl bg-background px-5 pt-2.5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl transition-[transform,visibility] duration-200 motion-reduce:transition-none",
          open ? "visible translate-y-0" : "invisible translate-y-full",
        )}
      >
        <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-semibold text-muted-foreground">{labels.readings}</p>
          <button ref={closeBtn} type="button" onClick={close} className={cn("-mr-2 inline-flex size-11 items-center justify-center rounded-lg hover:bg-muted", focusRing)}>
            <X aria-hidden className="size-5" />
            <span className="sr-only">{labels.close}</span>
          </button>
        </div>
        <TocList groups={groups} current={current} sections={sections} active={active} inThisArticle={labels.inThisArticle} onPick={() => setOpen(false)} big />
        <Link href="/aprende" onClick={() => setOpen(false)} className={cn("mt-4 inline-flex min-h-11 items-center font-medium text-primary", focusRing)}>{labels.all}</Link>
      </div>
    </div>
  );
}

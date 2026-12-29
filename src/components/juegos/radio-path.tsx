"use client";

import { useState } from "react";
import { ArrowLeft, Lock, Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { Seal } from "@/components/juegos/seal";
import { Link } from "@/i18n/navigation";
import { LEVEL_COUNT, RADIO_LEVELS, isUnlocked, nextLevel, passedCount, sealEarned, totalStars, type LevelStars } from "@/lib/radio-levels";
import { cn } from "@/lib/utils";

// El camino de «La radio de Xiaomo» (maqueta validada por Ever): nueve niveles en serpiente
// con el sello al final. Tocar un nodo abre su panel arriba (siempre a la vista): lo que cambia
// en ese nivel y, si está bloqueado, QUÉ falta. Sin datos propios: recibe las estrellas ya leídas.

const SEAL = 10;
// Filas de la serpiente: la 2.ª se recorre de derecha a izquierda.
const ROWS: { nodes: number[]; link: "right" | "left" | null; end?: boolean }[] = [
  { nodes: [1, 2, 3], link: "right" },
  { nodes: [6, 5, 4], link: "left" },
  { nodes: [7, 8, 9], link: "right" },
  { nodes: [SEAL], link: null, end: true },
];

export function RadioPath({ stars, unavailable }: { stars: Record<number, number>; unavailable: boolean }) {
  const t = useTranslations("Games.path");
  const map: LevelStars = new Map(Object.entries(stars).map(([k, v]) => [Number(k), v]));
  const [sel, setSel] = useState<number>(nextLevel(map) ?? 1);
  const star = (n: number) => map.get(n) ?? 0;
  const title = (n: number) => t(`levels.${n}.title`);
  const earned = sealEarned(map);
  const passed = passedCount(map);

  const nodeClass = (n: number) => {
    const open = isUnlocked(n, map);
    const done = star(n) > 0;
    return cn(
      "relative grid size-14 place-items-center rounded-full border-[3px] text-xl font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
      done ? "border-seal bg-seal text-white" : open ? "border-gold bg-card text-gold" : "border-dashed border-gold/40 bg-background text-muted-foreground",
      open && !done && "shadow-[0_0_0_4px_color-mix(in_oklab,var(--gold)_20%,transparent)]",
      sel === n && "ring-4 ring-gold/50",
    );
  };

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 py-5 sm:py-8">
      <header>
        <Link href="/juegos" className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> {t("back")}
        </Link>
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs tracking-widest text-muted-foreground uppercase">{t("episode")}</p>
            <h1 className="text-2xl font-semibold">{t("title")}</h1>
          </div>
          <p className="text-sm font-semibold text-gold">{t("starsTotal", { n: totalStars(map) })}</p>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">{t("intro")}</p>
      </header>

      {unavailable && <p role="status" className="rounded-xl border border-border bg-card p-3 text-sm text-muted-foreground">{t("unavailable")}</p>}

      <Panel sel={sel} map={map} earned={earned} passed={passed} onGo={setSel} />

      <ol className="flex flex-col gap-1.5" aria-label={t("episode")}>
        {ROWS.map((row, i) => (
          <li key={i} className="relative flex flex-col">
            <div className={cn("relative flex px-1", row.end ? "justify-end" : "justify-between")}>
              {!row.end && <span aria-hidden className="absolute inset-x-10 top-7 border-t-2 border-dashed border-gold/35" />}
              {row.nodes.map((n) =>
                n === SEAL ? (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setSel(n)}
                    aria-label={t("sealNode", { state: earned ? t("sealStateEarned") : t("sealStateLocked") })}
                    className={cn("relative z-10 flex min-h-11 flex-col items-center rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50", sel === n && "ring-4 ring-gold/50")}
                  >
                    <Seal earned={earned} progress={passed / LEVEL_COUNT} className="size-[60px]"><span className="text-[28px]">家</span></Seal>
                  </button>
                ) : (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setSel(n)}
                    aria-label={!isUnlocked(n, map) ? t("nodeLocked", { n, title: title(n) }) : star(n) ? t("nodeStars", { n, title: title(n), s: star(n) }) : t("nodeOpen", { n, title: title(n) })}
                    className="relative z-10 flex min-h-11 w-[72px] flex-col items-center gap-1"
                  >
                    <span className={nodeClass(n)}>{isUnlocked(n, map) ? n : <Lock className="size-5" aria-hidden />}</span>
                    <span className="flex h-4 items-center gap-0.5" aria-hidden>
                      {[1, 2, 3].map((k) => (
                        <Star key={k} className={cn("size-3.5", !isUnlocked(n, map) ? "text-transparent" : k <= star(n) ? "fill-gold text-gold" : "fill-muted text-muted-foreground/50")} />
                      ))}
                    </span>
                  </button>
                ),
              )}
            </div>
            {row.link && <span aria-hidden className={cn("h-3.5 border-gold/35", row.link === "right" ? "mr-9 self-end border-r-2 border-dashed" : "ml-9 self-start border-l-2 border-dashed")} />}
          </li>
        ))}
      </ol>
    </main>
  );
}

function Panel({ sel, map, earned, passed, onGo }: { sel: number; map: LevelStars; earned: boolean; passed: number; onGo: (n: number) => void }) {
  const t = useTranslations("Games.path");
  const btn = "flex min-h-12 items-center justify-center rounded-xl px-4 text-base font-semibold";
  if (sel === SEAL) {
    return (
      <section aria-live="polite" className="flex flex-col gap-2 rounded-2xl border-2 border-gold bg-card p-4">
        <p className="text-xs tracking-widest text-muted-foreground uppercase">{t("sealKicker")}</p>
        <h2 className="text-xl font-semibold">{t("sealTitle")}</h2>
        <p className="text-[15px] leading-relaxed">{earned ? t("sealEarned") : t("sealWhat")}</p>
        {!earned && (
          <>
            <p className="rounded-xl border border-dashed border-gold/60 bg-muted/40 p-3 text-[15px]"><b className="text-gold">{t("missingLabel")}</b> {t("sealMissing", { n: passed })}</p>
            <button type="button" onClick={() => onGo(RADIO_LEVELS.find((l) => isUnlocked(l.n, map) && (map.get(l.n) ?? 0) === 0)?.n ?? 1)} className={cn(btn, "border border-gold text-gold")}>
              {t("goLevel", { n: RADIO_LEVELS.find((l) => isUnlocked(l.n, map) && (map.get(l.n) ?? 0) === 0)?.n ?? 1 })}
            </button>
          </>
        )}
      </section>
    );
  }
  const n = sel;
  const open = isUnlocked(n, map);
  const s = map.get(n) ?? 0;
  return (
    <section aria-live="polite" className="flex flex-col gap-2 rounded-2xl border-2 border-gold bg-card p-4">
      <p className="text-xs tracking-widest text-muted-foreground uppercase">{s ? t("selectedStars", { n, s }) : t("selected", { n })}</p>
      <h2 className="text-xl font-semibold">{t(`levels.${n}.title`)}</h2>
      <p className="text-[15px] leading-relaxed">{t(`levels.${n}.what`)}</p>
      {open ? (
        <Link href={`/juegos/radio/${n}` as "/juegos/radio"} className={cn(btn, "bg-gold text-background hover:opacity-90")}>
          {s >= 3 ? t("again") : s ? t("improve") : t("play", { n })}
        </Link>
      ) : (
        <>
          <p className="rounded-xl border border-dashed border-gold/60 bg-muted/40 p-3 text-[15px]">
            <b className="text-gold">{t("missingLabel")}</b> {t("missingLevel", { n: n - 1, title: t(`levels.${n - 1}.title`).toLowerCase() })}
          </p>
          <button type="button" onClick={() => onGo(n - 1)} className={cn(btn, "border border-gold text-gold")}>{t("goLevel", { n: n - 1 })}</button>
        </>
      )}
    </section>
  );
}

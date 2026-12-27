"use client";

import { useState, useTransition } from "react";
import { SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { setDailyGoal } from "@/actions/student";
import { noteHomeChange } from "@/lib/home-freshness";

// Círculo de la meta diaria en minutos activos, con selector de la meta.
export function DailyGoal({ todayMs, goalMinutes, options, bare = false }: { todayMs: number; goalMinutes: number; options: number[]; /** Sin marco propio: va dentro de otra tarjeta. */ bare?: boolean }) {
  const t = useTranslations("StudentWorkspace");
  const [goal, setGoal] = useState(goalMinutes);
  const [editing, setEditing] = useState(false);
  const [, startTransition] = useTransition();
  const done = Math.floor(todayMs / 60_000);
  const ratio = Math.min(todayMs / (goal * 60_000), 1);
  const R = 26;
  const C = 2 * Math.PI * R;
  return (
    <section aria-labelledby="goal-title" className={bare ? undefined : "rounded-xl border border-border bg-card p-4"}>
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative size-14 shrink-0" aria-hidden>
        <svg viewBox="0 0 64 64" className="size-full -rotate-90">
          <circle cx="32" cy="32" r={R} fill="none" strokeWidth="7" className="stroke-border" />
          <circle cx="32" cy="32" r={R} fill="none" strokeWidth="7" strokeLinecap="round" className="stroke-primary" strokeDasharray={C} strokeDashoffset={C * (1 - ratio)} />
        </svg>
        <span className="absolute inset-0 grid place-items-center text-xs font-semibold tabular-nums">{Math.round(ratio * 100)}%</span>
        </div>
        <div className="min-w-40 flex-1">
          <h2 id="goal-title" className="text-base font-semibold">{t("goalTitle")}</h2>
          <p className="text-sm text-muted-foreground">{ratio >= 1 ? t("goalReached") : t("goalProgress", { done, goal })}</p>
        </div>
        <button type="button" onClick={() => setEditing((v) => !v)} aria-expanded={editing} aria-label={t("goalEdit")} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-primary hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
          <SlidersHorizontal className="size-5" aria-hidden />
        </button>
      </div>
      {editing && (
        <label className="mt-3 flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">{t("goalLabel")}</span>
          <select
            value={goal}
            onChange={(e) => {
              const next = Number(e.target.value);
              setGoal(next);
              startTransition(() => void noteHomeChange(setDailyGoal(next)));
            }}
            className="rounded-lg border border-border bg-background px-2 py-1.5"
          >
            {options.map((n) => (
              <option key={n} value={n}>{t("goalOption", { n })}</option>
            ))}
          </select>
        </label>
      )}
    </section>
  );
}

"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { setDailyGoal } from "@/actions/student";
import { noteHomeChange } from "@/lib/home-freshness";

// La meta diaria en un renglón de Inicio: minutos activos, una línea que se llena y cómo cambiarla.
// Perfil usa la del círculo (daily-goal.tsx).
export function GoalLine({ todayMs, goalMinutes, options }: { todayMs: number; goalMinutes: number; options: readonly number[] }) {
  const t = useTranslations("StudentWorkspace");
  const [goal, setGoal] = useState(goalMinutes);
  const [editing, setEditing] = useState(false);
  const [, startTransition] = useTransition();
  const ratio = Math.min(todayMs / (goal * 60_000), 1);
  return (
    <div className="ini-goal">
      <div>
        <h3>{t("goalTitle")}</h3>
        <p>{ratio >= 1 ? <><Check aria-hidden strokeWidth={2.5} />{t("goalMet")}</> : t("goalShort", { done: Math.floor(todayMs / 60_000), goal })}</p>
      </div>
      <button type="button" aria-expanded={editing} aria-label={t("goalEdit")} onClick={() => setEditing((v) => !v)}>{t("goalChange")}</button>
      {editing && (
        <label>
          {t("goalLabel")}
          <select
            value={goal}
            onChange={(e) => {
              const next = Number(e.target.value);
              setGoal(next);
              startTransition(() => void noteHomeChange(setDailyGoal(next)));
            }}
          >
            {options.map((n) => <option key={n} value={n}>{t("goalOption", { n })}</option>)}
          </select>
        </label>
      )}
      <div aria-hidden className="ini-bar"><span style={{ width: `${ratio * 100}%` }} /></div>
    </div>
  );
}

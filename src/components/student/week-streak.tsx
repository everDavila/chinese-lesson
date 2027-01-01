import { Check } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import type { Streak } from "@/lib/student-progress";

/** El carácter de cada día de la semana, de domingo a sábado. */
const DAY_GLYPH = "日一二三四五六";

// Racha de Inicio: días seguidos con práctica y los últimos 7, cada uno con su carácter, en tinta si se practicó.
// El check y el texto de cada día dicen lo mismo: no depende solo del tono.
export async function WeekStreak({ streak }: { streak: Streak }) {
  const [t, locale, format] = await Promise.all([getTranslations("StudentWorkspace"), getLocale(), getFormatter()]);
  const { current, best, rested, week } = streak;
  const weekday = (day: string, style: "narrow" | "long") => format.dateTime(new Date(`${day}T12:00:00Z`), { weekday: style, timeZone: "UTC" });
  return (
    <div className="ini-streak">
      <h3>{current > 0 ? t("streakDays", { n: current }) : t(best > 0 ? "streakRestart" : "streakFirst")}</h3>
      {current === 0 && best === 0 && <p>{t("streakHow")}</p>}
      {best > current && <p>{t("streakBest", { n: best })}</p>}
      {rested > 0 && <p>{t("streakRested", { n: rested })}</p>}
      <ol className="ini-days">
        {week.map((d) => (
          <li key={d.day} data-done={d.done || undefined} data-today={d.today || undefined} aria-current={d.today ? "date" : undefined}>
            <span lang="zh-Hans" aria-hidden className="cla-z">{DAY_GLYPH[new Date(`${d.day}T12:00:00Z`).getUTCDay()]}</span>
            {/* En chino la inicial sería el mismo carácter de la casilla. */}
            <span aria-hidden className="ini-day">{locale !== "zh" && weekday(d.day, "narrow")}{d.done && <Check strokeWidth={2.5} />}</span>
            <span className="sr-only">{weekday(d.day, "long")}: {t(d.done ? "streakDone" : "streakMissed")}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

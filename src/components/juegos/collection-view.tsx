import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { StreakEmblem, ThemeEmblem } from "@/components/juegos/badge-emblem";
import { Seal } from "@/components/juegos/seal";
import { Link } from "@/i18n/navigation";
import { tally } from "@/lib/badges";
import { startThemeHref } from "@/lib/practice-pick";
import type { StudentBadges } from "@/lib/student-badges";

const grid = "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4";
const card = "flex h-full flex-col items-center gap-2 rounded-2xl border border-border bg-card p-4 text-center";

export function CollectionView({ badges }: { badges: StudentBadges | null }) {
  const t = useTranslations("Games");
  const count = badges ? tally([...badges.mastery, ...badges.streak, ...badges.skill]) : null;
  // Ganadas primero; dentro de cada grupo, las más avanzadas antes. Las vacías van al final.
  const mastery = badges ? [...badges.mastery].sort((a, b) => Number(b.earned) - Number(a.earned) || b.mastered / b.words - a.mastered / a.words || a.title.localeCompare(b.title)) : [];
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-5 sm:px-6 sm:py-8">
      <header>
        <Link href="/juegos" className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> {t("back")}
        </Link>
        <h1 className="text-3xl font-semibold">{t("collectionTitle")}</h1>
        {count && <p className="mt-1 font-medium text-gold">{t("collectionCount", { earned: count.earned, total: count.total })}</p>}
        <p className="mt-2 max-w-2xl text-muted-foreground">{t("collectionIntro")}</p>
      </header>
      {!badges ? (
        <p role="status" className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">{t("loadError")}</p>
      ) : (
        <>
          <section aria-labelledby="streak-title" className="flex flex-col gap-3">
            <div>
              <h2 id="streak-title" className="text-lg font-semibold">{t("streakTitle")}</h2>
              <p className="text-sm text-muted-foreground">{t("streakHint")}</p>
            </div>
            <ul className={grid}>
              {badges.streak.map((b) => (
                <li key={b.id} className={card}>
                  <Seal earned={b.earned} progress={0}><StreakEmblem days={b.days} /></Seal>
                  <span className="font-medium">{t("streakDays", { n: b.days })}</span>
                  <span className="text-sm text-muted-foreground">{b.earned ? t("earned") : t("streakMissing", { n: b.missing })}</span>
                </li>
              ))}
            </ul>
          </section>
          {badges.skill.length > 0 && (
            <section aria-labelledby="skill-title" className="flex flex-col gap-3">
              <div>
                <h2 id="skill-title" className="text-lg font-semibold">{t("skillTitle")}</h2>
                <p className="text-sm text-muted-foreground">{t("skillHint")}</p>
              </div>
              <ul className={grid}>
                {badges.skill.map((b) => (
                  <li key={b.id}>
                    <Link href="/juegos/radio" className={`${card} transition-colors hover:bg-muted`}>
                      <Seal earned={b.earned} progress={b.passed / b.total}><span className="text-[28px]">家</span></Seal>
                      <span className="font-medium">{t("skillRadioFamily")}</span>
                      <span className="text-sm text-muted-foreground">{b.earned ? t("earned") : b.passed === 0 ? t("notStarted") : t("levelsPassed", { n: b.passed, total: b.total })}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section aria-labelledby="mastery-title" className="flex flex-col gap-3">
            <div>
              <h2 id="mastery-title" className="text-lg font-semibold">{t("masteryTitle")}</h2>
              <p className="text-sm text-muted-foreground">{t("masteryHint")}</p>
            </div>
            <ul className={grid}>
              {mastery.map((b) => {
                const icon = badges.themes.get(b.id)?.icon;
                return (
                  <li key={b.id}>
                    <Link href={startThemeHref(b.id)} className={`${card} transition-colors hover:bg-muted`}>
                      <Seal earned={b.earned} progress={b.mastered / b.words}>{icon && <ThemeEmblem title={b.title} icon={icon} />}</Seal>
                      <span className="font-medium">{b.title}</span>
                      <span className="text-sm text-muted-foreground">
                        {b.earned ? t("earned") : b.mastered === 0 ? t("notStarted") : t("missingWords", { n: b.missing })}
                      </span>
                      <span className="text-xs text-muted-foreground tabular-nums">{b.mastered}/{b.words}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
          <p className="text-sm text-muted-foreground">{t("noPlayRepaso")}</p>
        </>
      )}
    </main>
  );
}

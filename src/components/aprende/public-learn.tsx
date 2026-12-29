import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { CSSProperties } from "react";
import { DimensionGrid, darkPanel } from "@/components/aprende/dimension-grid";
import { Link } from "@/i18n/navigation";
import type { Chapter, Dimension } from "@/lib/aprende";
import { cn } from "@/lib/utils";

// «Lecturas» sin cuenta (y de la docente): una página editorial. Arriba, el título
// y la cuadrícula del Paso 0 como puerta; abajo, los capítulos agrupados por la
// dimensión del idioma que trabajan (sonido, leer, escribir). Conversar y traducir
// aún no tienen lecturas, y se dice.

type Item = { chapter: Chapter; title: string };

const focusRing = "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
const eyebrow = "text-xs font-semibold tracking-[0.12em] uppercase";
const strip = (title: string) => title.replace(/^(?:Cap\.|Paso) \d+ · /, "");

const ACCENT: Record<Dimension, string> = { sound: "var(--dim-fon)", read: "var(--dim-esc)", write: "var(--dim-esc)" };

async function Group({ dimension, items, className }: { dimension: Dimension; items: Item[]; className?: string }) {
  const t = await getTranslations("Learn");
  return (
    <section aria-labelledby={`group-${dimension}`} style={{ "--a": ACCENT[dimension] } as CSSProperties} className={cn("rounded-3xl border border-border bg-card p-5 sm:p-6", className)}>
      <p className={cn(eyebrow, "flex items-center gap-2 text-[var(--a)]")}>
        <span aria-hidden className="size-2 rounded-full bg-[var(--a)]" />
        {t(`dimension.${dimension}.eyebrow`)}
      </p>
      <h2 id={`group-${dimension}`} className="mt-2 font-display text-3xl leading-tight font-semibold tracking-tight">{t(`dimension.${dimension}.title`)}</h2>
      <p className="mt-1 text-muted-foreground">{t(`dimension.${dimension}.hint`)}</p>
      <ul className="mt-4">
        {items.map(({ chapter, title }) => (
          <li key={chapter.slug} className="border-t border-border">
            <Link href={`/aprende/${chapter.slug}`} className={cn("group flex min-h-16 items-center gap-4 rounded-lg py-3", focusRing)}>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-medium group-hover:underline group-hover:underline-offset-4">{strip(title)}</span>
                <span className="text-sm text-muted-foreground">{t("minutes", { n: chapter.minutes })}</span>
              </span>
              <ArrowRight aria-hidden className="size-4 shrink-0 text-[var(--a)] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export async function PublicLearn({ intro, groups, showInvite, extra }: { intro: Item | undefined; groups: Record<Dimension, Item[]>; showInvite: boolean; extra?: React.ReactNode }) {
  const t = await getTranslations("Learn");
  return (
    <div className="@container flex flex-col gap-10 sm:gap-14">
      <section className="grid items-center gap-8 @4xl:grid-cols-[1.1fr_0.9fr] @4xl:gap-12">
        <div className="flex flex-col gap-5">
          <p className={cn(eyebrow, "text-primary")}>{t("heroEyebrow")}</p>
          <h1 className="font-display text-5xl leading-[1.02] font-semibold tracking-tight @lg:text-6xl @4xl:text-7xl">{t("heroTitle")}</h1>
          <blockquote className="max-w-lg font-display text-xl leading-relaxed italic text-foreground/85">{t("heroQuote")}</blockquote>
          <p className="text-sm text-muted-foreground">{t("heroNote")}</p>
        </div>
        {intro && (
          <Link href={`/aprende/${intro.chapter.slug}`} className={cn(darkPanel, "group flex flex-col gap-5 p-5 transition-transform hover:-translate-y-0.5 motion-reduce:transition-none sm:p-6", focusRing)}>
            <span className={cn(eyebrow, "text-[#D6AC69]")}>{t("startHere", { n: intro.chapter.minutes })}</span>
            <DimensionGrid
              labels={{
                understand: t("grid.understand"),
                produce: t("grid.produce"),
                sound: t("grid.sound"),
                writing: t("grid.writing"),
                listen: t("grid.listen"),
                speak: t("grid.speak"),
                read: t("grid.read"),
                write: t("grid.write"),
                summary: t("grid.summary"),
              }}
            />
            <span className="flex items-end justify-between gap-4">
              <span className="font-display text-2xl leading-tight font-semibold">{strip(intro.title)}</span>
              <ArrowRight aria-hidden className="mb-1 size-5 shrink-0 text-[#D6AC69] transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
            </span>
          </Link>
        )}
      </section>

      {/* Móvil: sonido, leer, escribir, lo que falta. Ancho: leer ocupa la columna derecha. */}
      <div className="grid items-start gap-4 @4xl:grid-cols-2 @4xl:grid-rows-[auto_auto_1fr] @4xl:gap-6">
        <Group dimension="sound" items={groups.sound} className="@4xl:col-start-1 @4xl:row-start-1" />
        <Group dimension="read" items={groups.read} className="@4xl:col-start-2 @4xl:row-span-3 @4xl:row-start-1" />
        <Group dimension="write" items={groups.write} className="@4xl:col-start-1 @4xl:row-start-2" />
        <div className="flex flex-col gap-4 @4xl:col-start-1 @4xl:row-start-3">
          <p className="rounded-3xl border border-dashed border-border p-5 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{t("missingTitle")}</span> {t("missingText")}
          </p>
          {showInvite && (
            <div className="flex flex-col items-start gap-3 rounded-3xl border border-border bg-card p-5">
              <p className="font-display text-xl font-semibold">{t("inviteTitle")}</p>
              <p className="text-sm text-muted-foreground">{t("inviteText")}</p>
              <Link href="/alfa" className={cn("inline-flex min-h-11 items-center rounded-xl bg-primary px-4 font-medium text-primary-foreground hover:bg-primary/90", focusRing)}>{t("inviteCta")}</Link>
            </div>
          )}
          {extra}
        </div>
      </div>
    </div>
  );
}

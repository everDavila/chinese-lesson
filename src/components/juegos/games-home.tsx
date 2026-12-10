import Image from "next/image";
import { Radio } from "lucide-react";
import { useTranslations } from "next-intl";
import { Seal } from "@/components/juegos/seal";
import { ThemeEmblem } from "@/components/juegos/badge-emblem";
import { Link } from "@/i18n/navigation";
import { startThemeHref } from "@/lib/practice-pick";
import type { MasteryBadge } from "@/lib/badges";
import type { ThemeIconName } from "@/lib/theme-icons";

type Game = { key: "radio" | "cazador" | "ensambla"; href?: "/lab/la-radio" | "/lab/cazador-tonos"; cover?: string; state: "play" | "lab" | "soon" };

// Juegos de la sección. «lab»: ya se juega, pero sigue en su página del laboratorio.
const GAMES: Game[] = [
  { key: "radio", href: "/lab/la-radio", cover: "/juegos/la-radio/portada.webp", state: "play" },
  { key: "cazador", href: "/lab/cazador-tonos", state: "lab" },
  { key: "ensambla", state: "soon" },
];

/** Lo que la portada sabe de la colección: null si no se pudo cargar. */
export type CollectionSummary = { earned: number; total: number; next: (MasteryBadge & { icon: ThemeIconName }) | null } | null;

export function GamesHome({ collection }: { collection: CollectionSummary }) {
  const t = useTranslations("Games");
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-5 sm:px-6 sm:py-8">
      <header>
        <h1 className="text-3xl font-semibold">{t("title")}</h1>
        <p className="mt-1 max-w-2xl text-muted-foreground">{t("intro")}</p>
        {collection && <p className="mt-2 text-sm font-medium text-gold">{t("collectionCount", { earned: collection.earned, total: collection.total })}</p>}
      </header>
      {collection ? (
        <section aria-labelledby="next-badge" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-border bg-card p-4 sm:flex-nowrap">
          {collection.next ? (
            <>
              <Seal progress={collection.next.mastered / collection.next.words} earned={false}><ThemeEmblem title={collection.next.title} icon={collection.next.icon} /></Seal>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <h2 id="next-badge" className="text-xs tracking-widest text-muted-foreground uppercase">{t("nextTitle")}</h2>
                <span className="font-medium">{collection.next.title}</span>
                <span className="text-sm text-muted-foreground">{t("nextMissing", { n: collection.next.missing })}</span>
                <span className="mt-1 flex h-2 overflow-hidden rounded-full bg-border" aria-hidden>
                  <span className="bg-gold" style={{ width: `${(collection.next.mastered / collection.next.words) * 100}%` }} />
                </span>
              </div>
              <Link href={startThemeHref(collection.next.id)} className="basis-full rounded-lg border border-border px-3 py-2 text-center text-sm font-medium text-primary hover:bg-muted sm:basis-auto sm:shrink-0 sm:border-0">{t("practiceTheme")}</Link>
            </>
          ) : (
            <p id="next-badge" className="text-sm text-muted-foreground">{t("nextNone")}</p>
          )}
        </section>
      ) : (
        <p role="status" className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">{t("loadError")}</p>
      )}
      <ul className="grid gap-4 sm:grid-cols-2">
        {GAMES.map((g) => {
          const body = (
            <>
              <div className={`relative w-full overflow-hidden bg-muted ${g.cover ? "aspect-[16/9]" : "aspect-[16/5]"}`}>
                {g.cover ? (
                  <Image src={g.cover} alt="" fill sizes="(min-width: 640px) 50vw, 100vw" className="object-cover" />
                ) : (
                  <Radio className="absolute inset-0 m-auto size-10 text-muted-foreground/50" aria-hidden />
                )}
              </div>
              <div className="flex flex-1 flex-col gap-1 p-4">
                <span className="font-medium">{t(`${g.key}.title`)}</span>
                <span className="text-sm text-muted-foreground">{t(`${g.key}.hint`)}</span>
                <span className="mt-2 text-sm font-medium text-primary">
                  {g.state === "play" ? t("play") : g.state === "lab" ? t("lab") : t("soon")}
                </span>
              </div>
            </>
          );
          const cls = "flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card";
          return (
            <li key={g.key}>
              {g.href ? (
                <Link href={g.href} className={`${cls} transition-colors hover:bg-muted`}>{body}</Link>
              ) : (
                <div className={`${cls} opacity-70`}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
      <Link href="/juegos/coleccion" className="rounded-xl border border-border bg-card px-4 py-3 text-center font-medium transition-colors hover:bg-muted">{t("seeCollection")}</Link>
    </main>
  );
}

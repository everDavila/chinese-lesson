import Image from "next/image";
import { Radio } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

type Game = { key: "radio" | "cazador" | "ensambla"; href?: "/lab/la-radio" | "/lab/cazador-tonos"; cover?: string; state: "play" | "lab" | "soon" };

// Juegos de la sección. «lab»: ya se juega, pero sigue en su página del laboratorio.
const GAMES: Game[] = [
  { key: "radio", href: "/lab/la-radio", cover: "/juegos/la-radio/portada.webp", state: "play" },
  { key: "cazador", href: "/lab/cazador-tonos", state: "lab" },
  { key: "ensambla", state: "soon" },
];

export function GamesHome() {
  const t = useTranslations("Games");
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-5 sm:px-6 sm:py-8">
      <header>
        <h1 className="text-3xl font-semibold">{t("title")}</h1>
        <p className="mt-1 max-w-2xl text-muted-foreground">{t("intro")}</p>
      </header>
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
    </main>
  );
}

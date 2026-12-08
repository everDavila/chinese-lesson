import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

// Los ejercicios del alumno como tarjetas en el inicio, para verlos sin abrir el
// selector. Tarjetas y Escribir llevan cuántas palabras toca repasar (y arrancan
// ese repaso); el resto abre el selector con el ejercicio ya marcado. Los juegos
// de reconocimiento comparten la misma cola que Tarjetas, así que no repiten el
// contador.
type Tile = { id: string; glyph: string; title: string; hint: string; href: string; due?: number };

export async function ExerciseTiles({ dueCards, dueWrite }: { dueCards: number; dueWrite: number }) {
  const t = await getTranslations("StudentWorkspace");
  const pick = (id: string) => `/estudiante?ejercicio=${id}` as const;
  const learn: Tile[] = [
    { id: "estudiar", glyph: "学", title: t("exerciseStudy"), hint: t("exerciseStudyHint"), href: pick("estudiar") },
    { id: "tarjeta", glyph: "卡", title: t("exerciseCard"), hint: t("exerciseCardHint"), href: dueCards > 0 ? "/estudiante?repaso=1&ejercicio=tarjeta" : pick("tarjeta"), due: dueCards },
    { id: "escribir", glyph: "写", title: t("exerciseWrite"), hint: t("exerciseWriteHint"), href: dueWrite > 0 ? "/estudiante?repaso=1&ejercicio=escribir" : pick("escribir"), due: dueWrite },
  ];
  const games: Tile[] = [
    { id: "elegir", glyph: "选", title: t("exerciseChoose"), hint: t("exerciseChooseHint"), href: pick("elegir") },
    { id: "pinyin", glyph: "拼", title: t("exercisePinyin"), hint: t("exercisePinyinHint"), href: pick("pinyin") },
    { id: "sonidos", glyph: "音", title: t("exerciseSounds"), hint: t("exerciseSoundsHint"), href: pick("sonidos") },
    { id: "ordenar", glyph: "序", title: t("exerciseOrder"), hint: t("exerciseOrderHint"), href: pick("ordenar") },
    { id: "completar", glyph: "填", title: t("exerciseFill"), hint: t("exerciseFillHint"), href: pick("completar") },
    { id: "escuchar", glyph: "听", title: t("exerciseListen"), hint: t("exerciseListenHint"), href: pick("escuchar") },
    { id: "emparejar", glyph: "配", title: t("exercisePair"), hint: t("exercisePairHint"), href: pick("emparejar") },
    { id: "tonos", glyph: "声", title: t("exerciseTones"), hint: t("exerciseTonesHint"), href: pick("tonos") },
  ];
  return (
    <section aria-labelledby="practice-title" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="practice-title" className="text-lg font-semibold">{t("practiceTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("practiceHint")}</p>
        </div>
        <Link href="/estudiante" className="text-sm font-medium text-primary hover:underline">{t("tilesAll")}</Link>
      </div>
      <TileGroup label={t("tilesLearn")} tiles={learn} dueLabel={(n) => t("tileDue", { n })} />
      <TileGroup label={t("tilesGames")} tiles={games} dueLabel={(n) => t("tileDue", { n })} />
    </section>
  );
}

function TileGroup({ label, tiles, dueLabel }: { label: string; tiles: Tile[]; dueLabel: (n: number) => string }) {
  return (
    <div className="space-y-2">
      <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</h3>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {tiles.map((tile) => (
          <li key={tile.id}>
            <Link
              href={tile.href}
              className="relative flex h-full min-h-32 flex-col rounded-xl border border-border bg-card p-4 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {tile.due ? (
                <span className={cn("absolute top-3 right-3 rounded-full bg-seal px-2 py-0.5 text-xs font-semibold text-[oklch(0.991_0.01_87)] tabular-nums")}>{dueLabel(tile.due)}</span>
              ) : null}
              <span lang="zh-Hans" aria-hidden className="font-hanzi text-3xl leading-none text-gold">{tile.glyph}</span>
              <span className="mt-2 font-medium">{tile.title}</span>
              <span className="mt-1 text-sm text-muted-foreground">{tile.hint}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

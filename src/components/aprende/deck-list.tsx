"use client";

import { useState, useTransition, type CSSProperties } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { useTranslations } from "next-intl";
import { ChevronRight, Layers, Pencil, X } from "lucide-react";
import { deleteDeck, renameDeck } from "@/actions/decks";
import { Button } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export type DeckRow = { id: string; name: string; count: number };

const rowBox = "rounded-2xl border border-border/70 bg-card/70";
const focusRing = "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
const tile = { "--a": "var(--gold)" } as CSSProperties;

/**
 * Los mazos del alumno en «Mi biblioteca»: cada fila lleva a practicarlo; el lápiz abre
 * renombrar y borrar. Sin mazos, una fila que explica cómo hacerlos desde el rastreador.
 */
export function DeckList({ decks }: { decks: DeckRow[] }) {
  const t = useTranslations("Learn");
  const router = useRouter();
  const [editing, setEditing] = useState<DeckRow | null>(null);
  const [name, setName] = useState("");
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const [asking, setAsking] = useState(false);

  if (!decks.length) {
    return (
      <Link href="/aprende/hsk/1" className={cn(rowBox, "flex min-h-20 items-center gap-4 p-3 transition-colors hover:border-gold/60", focusRing)}>
        <span aria-hidden style={tile} className="learn-tile grid size-14 shrink-0 place-items-center rounded-2xl"><Layers className="size-7" /></span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-display text-lg leading-snug font-semibold">{t("decksTitle")}</span>
          <span className="text-sm text-muted-foreground">{t("decksEmpty")}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    );
  }

  const openEdit = (d: DeckRow) => {
    setEditing(d);
    setName(d.name);
    setFailed(false);
    setAsking(false);
  };
  const save = () => {
    if (!editing) return;
    const id = editing.id;
    start(async () => {
      if (await renameDeck(id, name)) {
        setEditing(null);
        router.refresh();
      } else setFailed(true);
    });
  };
  const remove = () => {
    if (!editing) return;
    const id = editing.id;
    start(async () => {
      if (await deleteDeck(id)) {
        setEditing(null);
        router.refresh();
      } else setFailed(true);
    });
  };

  return (
    <>
      <h3 id="learn-decks" className="mt-2 text-sm font-semibold text-muted-foreground">{t("decksTitle")}</h3>
      <ul className="flex flex-col gap-3" aria-labelledby="learn-decks">
        {decks.map((d) => (
          <li key={d.id} className={cn(rowBox, "flex min-h-20 items-center gap-2 p-3 pr-2")}>
            <Link href={`/estudiante?repaso=mazo&mazo=${d.id}`} className={cn("flex min-w-0 flex-1 items-center gap-4 rounded-xl", focusRing)}>
              <span aria-hidden style={tile} className="learn-tile grid size-14 shrink-0 place-items-center rounded-2xl"><Layers className="size-7" /></span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-display text-lg leading-snug font-semibold">{d.name}</span>
                <span className="text-sm text-muted-foreground">{t("deckCount", { n: d.count })}</span>
              </span>
            </Link>
            <button type="button" onClick={() => openEdit(d)} aria-label={t("deckEdit", { name: d.name })} className={cn("grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted", focusRing)}>
              <Pencil aria-hidden className="size-4" />
            </button>
          </li>
        ))}
      </ul>

      <Dialog.Root open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Popup className="fixed inset-x-0 bottom-0 z-50 rounded-t-2xl border border-border bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-foreground shadow-xl outline-none sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(24rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl">
            <div className="flex items-start justify-between gap-2">
              <Dialog.Title className="pt-2 text-lg font-semibold">{asking && editing ? t("deckDeleteTitle", { name: editing.name }) : t("deckEditTitle")}</Dialog.Title>
              <Dialog.Close aria-label={t("deckCancel")} className="-mt-2 -mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                <X aria-hidden className="size-5" />
              </Dialog.Close>
            </div>
            {asking ? (
              <div className="mt-3 flex flex-col gap-2">
                <p className="text-muted-foreground">{t("deckDeleteText")}</p>
                {failed && <p role="alert" className="text-sm text-destructive">{t("deckDeleteFailed")}</p>}
                <Button type="button" size="lg" variant="destructive" disabled={pending} onClick={remove} className="mt-2 h-12 text-base">{t("deckDelete")}</Button>
                <Button type="button" size="lg" variant="outline" onClick={() => setAsking(false)} className="h-12 text-base">{t("deckCancel")}</Button>
              </div>
            ) : (
            <form
              className="mt-3 flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
            >
              <label htmlFor="deck-rename" className="text-sm font-medium">{t("deckNameLabel")}</label>
              <input
                id="deck-rename"
                value={name}
                maxLength={40}
                onChange={(e) => setName(e.target.value)}
                className="min-h-11 rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              />
              {failed && <p role="alert" className="text-sm text-destructive">{t("deckRenameFailed")}</p>}
              <Button type="submit" size="lg" disabled={pending || !name.trim()} className="mt-2 h-12 text-base">{t("deckRename")}</Button>
              <Button type="button" size="lg" variant="outline" onClick={() => { setFailed(false); setAsking(true); }} className="h-12 text-base text-destructive">{t("deckDelete")}</Button>
            </form>
            )}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

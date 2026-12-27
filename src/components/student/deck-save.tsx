"use client";

import { useState, useTransition } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { useTranslations } from "next-intl";
import { Check, Layers, X } from "lucide-react";
import { addToDeck, createDeck, type DeckResult } from "@/actions/decks";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export type DeckSummary = { id: string; name: string; count: number };

const MAX_NAME = 40;
const MAX_WORDS = 60;
const MAX_DECKS = 30;

/**
 * «Guardar» de la selección del rastreador: crea un mazo con las palabras elegidas o las
 * suma a uno que ya existe. Al terminar ofrece practicar el mazo o seguir eligiendo.
 */
export function DeckSave({ senseIds, decks, onSaved }: { senseIds: string[]; decks: DeckSummary[]; onSaved: () => void }) {
  const t = useTranslations("StudentWorkspace");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ id: string; name: string; added: number } | null>(null);
  const [pending, start] = useTransition();
  const n = senseIds.length;

  const reset = () => {
    setName("");
    setError(null);
    setSaved(null);
  };
  const close = (keep: boolean) => {
    setOpen(false);
    if (saved && !keep) onSaved();
    reset();
  };
  const handle = (res: DeckResult, deckName: string) => {
    if (res.ok) {
      setSaved({ id: res.id, name: deckName, added: res.added });
      router.refresh();
    } else setError(t(res.error === "full" ? "deckErrorFull" : res.error === "decks" ? "deckErrorDecks" : res.error === "name" ? "deckErrorName" : "deckErrorFailed"));
  };
  const create = () => {
    const title = name.replace(/\s+/g, " ").trim();
    if (!title) return setError(t("deckErrorName"));
    setError(null);
    start(async () => handle(await createDeck(title, senseIds), title));
  };
  const add = (d: DeckSummary) => {
    setError(null);
    start(async () => handle(await addToDeck(d.id, senseIds), d.name));
  };

  return (
    <>
      <Button type="button" variant="outline" disabled={n === 0} onClick={() => setOpen(true)} className="min-h-11 gap-1.5 px-3">
        <Layers aria-hidden className="hidden size-4 sm:block" />
        {t("deckSave")}
      </Button>
      <Dialog.Root open={open} onOpenChange={(o) => !o && close(true)}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Popup className="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-2xl border border-border bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-foreground shadow-xl outline-none sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(26rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl">
            <div className="flex items-start justify-between gap-2">
              <Dialog.Title className="pt-2 text-lg font-semibold">{saved ? t("deckSavedTitle", { name: saved.name }) : t("deckSaveTitle", { n })}</Dialog.Title>
              <Dialog.Close aria-label={t("trackerSheetClose")} className="-mt-2 -mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                <X aria-hidden className="size-5" />
              </Dialog.Close>
            </div>

            {saved ? (
              <div className="mt-3 flex flex-col gap-4">
                <p className="flex items-center gap-2 text-muted-foreground" aria-live="polite">
                  <Check aria-hidden className="size-5 text-rating-3" />
                  {saved.added ? t("deckSavedText", { n: saved.added }) : t("deckSavedNone")}
                </p>
                <div className="flex flex-col gap-2">
                  <Link href={`/estudiante?repaso=mazo&mazo=${saved.id}`} className={cn(buttonVariants({ size: "lg" }), "h-12 text-base")}>
                    {t("deckPractice")}
                  </Link>
                  <Button type="button" size="lg" variant="outline" className="h-12 text-base" onClick={() => close(false)}>
                    {t("deckKeepPicking")}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mt-3 flex flex-col gap-5">
                <form
                  className="flex flex-col gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    create();
                  }}
                >
                  <label htmlFor="deck-name" className="text-sm font-medium">{t("deckNewLabel")}</label>
                  <div className="flex gap-2">
                    <input
                      id="deck-name"
                      value={name}
                      maxLength={MAX_NAME}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t("deckNewPlaceholder")}
                      disabled={decks.length >= MAX_DECKS}
                      className="min-h-11 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
                    />
                    <Button type="submit" disabled={pending || decks.length >= MAX_DECKS} className="min-h-11 px-4">{t("deckCreate")}</Button>
                  </div>
                  {decks.length >= MAX_DECKS && <p className="text-sm text-muted-foreground">{t("deckErrorDecks")}</p>}
                </form>

                {decks.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <p className="text-sm font-medium">{t("deckAddLabel")}</p>
                    <ul className="flex flex-col gap-2">
                      {decks.map((d) => {
                        const room = MAX_WORDS - d.count;
                        return (
                          <li key={d.id}>
                            <button
                              type="button"
                              disabled={pending || room <= 0}
                              onClick={() => add(d)}
                              className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <span className="min-w-0 truncate font-medium">{d.name}</span>
                              <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{room <= 0 ? t("deckFull") : t("deckWords", { n: d.count })}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              </div>
            )}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LessonItem } from "@/lib/lesson-types";
import { FichaEstudio } from "../ficha-estudio";

/**
 * La ficha de una palabra ya practicada, en una hoja sobre el resultado: su oración en
 * contexto, su audio y cómo se forma. Solo consulta, salvo lo que traiga `actions`.
 * Con Anterior y Siguiente se recorre la lista sin cerrar. `index` null: cerrada.
 */
export function WordSheet({ items, index, onIndexChange, actions }: { items: readonly LessonItem[]; index: number | null; onIndexChange: (index: number | null) => void; /** Lo que se puede hacer con la palabra, en una fila bajo la cabecera (Escribir). */ actions?: (item: LessonItem) => React.ReactNode }) {
  const body = useRef<HTMLDivElement>(null);
  // Cada palabra se lee desde arriba.
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [index]);

  const item = index === null ? undefined : items[index];
  return (
    <Dialog.Root open={item !== undefined} onOpenChange={(open) => !open && onIndexChange(null)}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Popup className="fixed inset-x-0 bottom-0 z-50 flex h-[88dvh] flex-col rounded-t-2xl border border-border bg-background text-foreground shadow-xl outline-none sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:h-[min(44rem,88dvh)] sm:w-[min(36rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl">
          {item && index !== null && (
            <>
              <header className="flex items-center justify-between gap-3 border-b border-border py-2 pr-2 pl-5">
                <Dialog.Title className="text-sm font-medium text-muted-foreground tabular-nums" aria-live="polite">
                  <span className="sr-only">Ficha de <span lang="zh-Hans">{item.word.hanzi}</span>, </span>
                  {index + 1} de {items.length}
                </Dialog.Title>
                <Dialog.Close aria-label="Cerrar la ficha" className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                  <X aria-hidden className="size-5" />
                </Dialog.Close>
              </header>
              {actions?.(item)}
              <div ref={body} className="min-h-0 flex-1 overflow-y-auto pb-6 [&>.fic]:border-t-0">
                <FichaEstudio key={index} item={item} />
              </div>
              {items.length > 1 && (
                <footer className="flex gap-2 border-t border-border px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                  {/* aria-disabled y no disabled: en los extremos el foco no se pierde. */}
                  <Button variant="outline" size="lg" className="flex-1 aria-disabled:opacity-50" aria-disabled={index === 0} onClick={() => index > 0 && onIndexChange(index - 1)}>
                    <ArrowLeft aria-hidden /> Anterior
                  </Button>
                  <Button variant="outline" size="lg" className="flex-1 aria-disabled:opacity-50" aria-disabled={index === items.length - 1} onClick={() => index < items.length - 1 && onIndexChange(index + 1)}>
                    Siguiente <ArrowRight aria-hidden />
                  </Button>
                </footer>
              )}
            </>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

"use client";

import { useTransition } from "react";
import { FreeCorrectionGame } from "@/components/student/free-correction-game";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import type { Task } from "@/lib/free-correction";
import { cn } from "@/lib/utils";

// Lo que rodea a «Corregir mi chino» en el laboratorio: el nivel y pedir otra tanda.
export function FreeCorrectionLab({ level, signedIn, tasks }: { level: number; signedIn: boolean; tasks: Task[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const [loading, startTransition] = useTransition();
  return (
    <>
      <nav aria-label="Nivel" className="mx-auto flex w-full max-w-2xl gap-2 px-4 pt-3 sm:px-6">
        {[1, 2, 3].map((l) => (
          <Link key={l} href={`${pathname}?nivel=${l}`} aria-current={l === level ? "page" : undefined} className={cn(buttonVariants({ variant: l === level ? "secondary" : "ghost" }), "min-h-11 flex-1")}>
            HSK {l}
          </Link>
        ))}
      </nav>
      {/* La clave son las palabras: con otra tanda, empieza de cero. */}
      <FreeCorrectionGame
        key={tasks.flat().map((w) => w.hanzi).join()}
        tasks={tasks}
        signedIn={signedIn}
        more={
          <Button size="lg" disabled={loading} onClick={() => startTransition(() => { router.refresh(); window.scrollTo({ top: 0 }); })}>
            {loading ? "Preparando…" : "Otras 5 frases"}
          </Button>
        }
      />
    </>
  );
}

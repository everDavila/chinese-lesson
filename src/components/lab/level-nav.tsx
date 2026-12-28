"use client";

import { buttonVariants } from "@/components/ui/button";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Elegir HSK 1, 2 o 3 en un piloto (`?nivel=`). */
export function LevelNav({ level, levels }: { level: number; levels: readonly number[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Nivel" className="mx-auto flex w-full max-w-2xl gap-2 px-4 pt-3 sm:px-6">
      {levels.map((l) => (
        <Link key={l} href={`${pathname}?nivel=${l}`} aria-current={l === level ? "page" : undefined} className={cn(buttonVariants({ variant: l === level ? "secondary" : "ghost" }), "min-h-11 flex-1")}>
          HSK {l}
        </Link>
      ))}
    </nav>
  );
}

"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Search, X } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Buscador del rastreador: escribe y, a los 250 ms, la página filtra en el servidor (`?q=`),
 * antes de paginar, así que sirve también en los niveles grandes. Cambiar la búsqueda vuelve
 * a la primera página. Mientras llega el resultado, el campo no se bloquea.
 */
export function TrackerSearch({ initial }: { initial: string }) {
  const t = useTranslations("StudentWorkspace");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [value, setValue] = useState(initial);
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const apply = (q: string) => {
    const next = new URLSearchParams(params.toString());
    if (q.trim()) next.set("q", q.trim());
    else next.delete("q");
    next.delete("pagina");
    const query = next.toString();
    startTransition(() => router.replace(`${pathname}${query ? `?${query}` : ""}`, { scroll: false }));
  };
  const change = (q: string) => {
    setValue(q);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => apply(q), 250);
  };

  return (
    <form role="search" onSubmit={(e) => { e.preventDefault(); clearTimeout(timer.current); apply(value); }} className="relative">
      <label htmlFor="tracker-search" className="sr-only">{t("searchLabel")}</label>
      <Search aria-hidden className={cn("pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground", pending && "motion-safe:animate-pulse")} />
      <input
        id="tracker-search"
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        value={value}
        onChange={(e) => change(e.target.value)}
        placeholder={t("searchPlaceholder")}
        className="h-12 w-full rounded-xl border border-border bg-card pr-12 pl-11 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" onClick={() => change("")} aria-label={t("searchClear")} className="absolute top-1/2 right-1 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted">
          <X aria-hidden className="size-4" />
        </button>
      )}
    </form>
  );
}

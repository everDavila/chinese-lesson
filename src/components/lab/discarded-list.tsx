"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Archive, Check, Copy, Mail } from "lucide-react";
import { CONTACT } from "@/lib/contact";
import { cn } from "@/lib/utils";

export type DiscardedCard = { slug: string; title: string; why: string; tag: string; mailHref: string };

const PREFIX = "#descartada-";

// Ideas descartadas del laboratorio. Cada una tiene su ancla (#descartada-<slug>): la portada
// enlaza a la idea concreta, que se resalta al llegar. El botón abre un correo con la idea ya
// nombrada; el correo va además a la vista, por si el equipo no tiene programa de correo.
export function DiscardedList({ items }: { items: DiscardedCard[] }) {
  const t = useTranslations("Lab");
  const [active, setActive] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // Con navegación del lado del cliente :target no se actualiza; se lee el hash a mano.
    const sync = () => {
      const h = window.location.hash;
      if (!h.startsWith(PREFIX)) return;
      const slug = decodeURIComponent(h.slice(PREFIX.length));
      setActive(slug);
      document.getElementById(`descartada-${slug}`)?.scrollIntoView({ block: "center" });
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Sin permiso de portapapeles: el correo sigue a la vista y se puede seleccionar.
    }
  };

  return (
    <section id="descartadas" className="scroll-mt-16 flex flex-col gap-4">
      <header className="flex flex-col gap-2">
        <h2 className="flex items-center gap-2 font-hanzi text-2xl font-semibold">
          <Archive className="size-6 text-muted-foreground" aria-hidden /> {t("discardedTitle")}
        </h2>
        <p className="max-w-2xl text-muted-foreground">{t("discardedText")}</p>
        <p className="text-sm text-muted-foreground">
          {t("emailHint")} <span className="font-medium text-foreground select-all">{CONTACT}</span>{" "}
          <button
            type="button"
            onClick={copy}
            className="ml-1 inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-xs hover:bg-muted"
          >
            {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
            {copied ? t("copied") : t("copy")}
          </button>
        </p>
      </header>
      <ul className="grid gap-3 sm:grid-cols-2">
        {items.map((d) => (
          <li
            key={d.slug}
            id={`descartada-${d.slug}`}
            className={cn(
              "flex scroll-mt-20 flex-col gap-2 rounded-2xl border border-dashed bg-card p-5 transition-shadow",
              active === d.slug ? "border-keyword-text ring-2 ring-keyword-text" : "border-border",
            )}
          >
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
              <Archive className="size-3.5" aria-hidden /> {d.tag}
            </span>
            <span className="font-hanzi text-lg font-semibold">{d.title}</span>
            <span className="text-sm text-muted-foreground">{d.why}</span>
            <a
              href={d.mailHref}
              className="mt-auto inline-flex w-fit items-center gap-2 pt-2 text-sm font-medium text-keyword-text underline-offset-4 hover:underline"
            >
              <Mail className="size-4" aria-hidden /> {t("rescueButton")}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

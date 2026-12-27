"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

// "HSK 1" a secas es ambiguo: el HSK 2.0 tenía 6 niveles y 150 palabras en el
// 1; el 3.0 tiene 9 y 300. Una sola nota al pie de toda la web dice cuál se
// usa. En clase (pantalla completa) no hay pie: lo dice el "HSK n" de la
// tarjeta al pasar el cursor.
export function HskNote() {
  const t = useTranslations("Common");
  const pathname = usePathname();
  if (pathname.startsWith("/present") || pathname.endsWith("/preview")) return null;
  // Enlaza la fuente oficial del temario (Chinese Test International).
  // Cada enlace lleva su «·» delante y no se parte: al saltar de línea, el punto no queda colgando.
  return (
    <footer className="px-4 py-3 text-center text-xs text-muted-foreground">
      <a href="https://www.chinesetest.cn/syllabus" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">
        {t("hskNote")}
      </a>
      {" "}
      <span className="whitespace-nowrap">
        <span aria-hidden>· </span>
        <Link href="/creditos" className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">
          {t("credits")}
        </Link>
      </span>
      {" "}
      <span className="whitespace-nowrap">
        <span aria-hidden>· </span>
        <Link href="/privacidad" className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">
          {t("privacy")}
        </Link>
      </span>
      {" "}
      <span className="whitespace-nowrap">
        <span aria-hidden>· </span>
        <Link href="/lab" className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">
          {t("lab")}
        </Link>
      </span>
    </footer>
  );
}

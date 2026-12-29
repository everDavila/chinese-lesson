"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

// "HSK 1" a secas es ambiguo: el HSK 2.0 tenía 6 niveles y 150 palabras en el
// 1; el 3.0 tiene 9 y 300. Una sola nota al pie de toda la web dice cuál se
// usa. En clase (pantalla completa, y en el celular del alumno) no hay pie: lo dice el "HSK n" de la
// tarjeta al pasar el cursor.
export function HskNote() {
  const t = useTranslations("Common");
  const pathname = usePathname();
  // En la clase en vivo del alumno (/live/<código>) tampoco: la votación entra entera en el celular.
  if (pathname.startsWith("/present") || pathname.startsWith("/live/") || pathname.endsWith("/preview")) return null;
  // Enlaza la fuente oficial del temario (Chinese Test International).
  // La nota del HSK va en su línea y los enlaces en otra, con «·» solo entre ellos: así ningún punto
  // queda colgando al final ni al principio de una línea.
  return (
    <footer data-site-footer className="px-4 py-3 text-center text-xs text-muted-foreground">
      <a href="https://www.chinesetest.cn/syllabus" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">
        {t("hskNote")}
      </a>
      <div>
        <Link href="/creditos" className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">
          {t("credits")}
        </Link>
        {" · "}
        <Link href="/privacidad" className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">
          {t("privacy")}
        </Link>
        {" · "}
        <Link href="/lab" className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">
          {t("lab")}
        </Link>
      </div>
    </footer>
  );
}

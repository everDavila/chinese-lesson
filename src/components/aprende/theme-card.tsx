import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { THEME_ICONS } from "@/components/student/theme-icon";
import { abstractGlyph } from "@/lib/theme-mark";
import type { ThemeIconName } from "@/lib/theme-icons";
import { themeArt } from "@/lib/theme-art";
import { cn } from "@/lib/utils";

// Piezas visuales de un tema en «Aprende» y «Colecciones». Sin hooks ni datos del servidor:
// sirven en componentes de servidor y de cliente. Orden de preferencia de lo que se dibuja:
//   1. su ilustración (src/lib/theme-art.ts), si ya existe;
//   2. un tema abstracto (gramática, funciones): su propio hanzi;
//   3. un tema con motivo: su icono de trazo fino (provisional hasta que llegue el arte).

const focusRing = "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

// El arte se ancla a la derecha y se desvanece hacia el texto: la zona del texto queda limpia
// pinte lo que pinte el dibujante. Lo garantizado es el 70 % derecho del lienzo.
const FADE = "[mask-image:linear-gradient(to_left,black_55%,transparent)]";

/** Ficha cuadrada con la marca del tema (icono o hanzi). Decorativa: el título de al lado ya lo dice. */
export function ThemeTile({ title, icon, className }: { title: string; icon: ThemeIconName; className?: string }) {
  const art = themeArt(title);
  const glyph = abstractGlyph(title);
  const Icon = THEME_ICONS[icon];
  return (
    <span aria-hidden className={cn("learn-tile grid shrink-0 place-items-center overflow-hidden rounded-xl", glyph && "font-hanzi", className)} lang={glyph ? "zh-Hans" : undefined}>
      {art ? <Image src={art} alt="" width={96} height={96} className="size-full object-contain object-right" /> : glyph ?? <Icon className="size-[55%]" strokeWidth={1.5} />}
    </span>
  );
}

function Art({ title, icon }: { title: string; icon: ThemeIconName }) {
  const art = themeArt(title);
  const glyph = abstractGlyph(title);
  const Icon = THEME_ICONS[icon];
  if (art) {
    return (
      <div aria-hidden className={cn("pointer-events-none absolute inset-y-0 right-0 w-[58%]", FADE)}>
        <Image src={art} alt="" width={480} height={480} sizes="(max-width: 640px) 60vw, 320px" className="size-full object-contain object-right" />
      </div>
    );
  }
  if (glyph) {
    return <span lang="zh-Hans" aria-hidden className="learn-watermark pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 font-hanzi text-8xl leading-none">{glyph}</span>;
  }
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-y-0 right-0 flex w-[58%] items-center justify-end pr-3 text-[var(--a)]", FADE)}>
      <span className="absolute right-[-12%] size-40 rounded-full bg-[var(--a)]/15 blur-2xl" />
      <Icon strokeWidth={0.9} className="relative size-24 opacity-70" />
    </div>
  );
}

/** Tarjeta ancha de un tema: texto a la izquierda (62 %), ilustración a la derecha. Todo el bloque es el enlace. */
export function ThemeWideCard({ href, title, icon, accent, eyebrow, children }: { href: string; title: string; icon: ThemeIconName; accent: string; eyebrow?: string; children: ReactNode }) {
  return (
    <Link href={href} style={{ "--a": accent } as CSSProperties} className={cn("learn-panel learn-card relative flex min-h-24 items-center overflow-hidden rounded-2xl", focusRing)}>
      <Art title={title} icon={icon} />
      <span className="relative z-10 flex w-[62%] flex-col gap-1.5 px-4 py-3.5">
        {eyebrow && <span className="text-[0.7rem] font-medium tracking-widest text-muted-foreground uppercase">{eyebrow} <span aria-hidden>→</span></span>}
        <span className="line-clamp-2 font-display text-lg leading-snug font-semibold [overflow-wrap:anywhere]">{title}</span>
        {children}
      </span>
    </Link>
  );
}

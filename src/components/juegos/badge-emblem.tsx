import { Flame } from "lucide-react";
import { THEME_ICONS } from "@/components/student/theme-icon";
import type { ThemeIconName } from "@/lib/theme-icons";
import { abstractGlyph } from "@/lib/theme-mark";

/** Lo que se dibuja dentro del sello de un tema: su hanzi si es abstracto, o su icono. */
export function ThemeEmblem({ title, icon }: { title: string; icon: ThemeIconName }) {
  const glyph = abstractGlyph(title);
  const Icon = THEME_ICONS[icon];
  return glyph ? <>{glyph}</> : <Icon className="size-7" strokeWidth={1.6} />;
}

export function StreakEmblem({ days }: { days: number }) {
  return (
    <span className="flex flex-col items-center leading-none">
      <Flame className="size-4" strokeWidth={1.8} />
      <span className="font-sans text-lg font-semibold">{days}</span>
    </span>
  );
}

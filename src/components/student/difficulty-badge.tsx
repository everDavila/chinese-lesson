import { SignalHigh, SignalLow, SignalMedium } from "lucide-react";
import type { Difficulty } from "@/lib/practice-pick";

const ICON = { basic: SignalLow, intermediate: SignalMedium, advanced: SignalHigh } as const;

// Dificultad de un tema: iconito de barras y su nombre (el icono no va solo, así
// no depende de ver la forma). `label` ya viene traducido.
export function DifficultyBadge({ level, label }: { level: Difficulty; label: string }) {
  const Icon = ICON[level];
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
      <Icon className="size-3.5" aria-hidden /> {label}
    </span>
  );
}

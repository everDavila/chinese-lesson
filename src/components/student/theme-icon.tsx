import {
  Apple, Briefcase, Bus, BrushCleaning, CalendarDays, CaseSensitive, CloudSun, Clapperboard, Clock, Dumbbell, GraduationCap, Hash,
  HeartPulse, House, Landmark, Laptop, Leaf, Library, MapPin, MessageCircle, PawPrint, Palette, Plane, Shapes, Shirt, ShoppingBag,
  Smile, Users, Utensils, Wallet, type LucideIcon,
} from "lucide-react";
import type { ThemeGroup } from "@/lib/practice-pick";
import type { ThemeIconName } from "@/lib/theme-icons";
import { cn } from "@/lib/utils";

const ICONS: Record<ThemeIconName, LucideIcon> = {
  utensils: Utensils, apple: Apple, "shopping-bag": ShoppingBag, bus: Bus, plane: Plane, "heart-pulse": HeartPulse,
  "calendar-days": CalendarDays, briefcase: Briefcase, laptop: Laptop, users: Users, leaf: Leaf, "cloud-sun": CloudSun,
  shirt: Shirt, smile: Smile, house: House, "brush-cleaning": BrushCleaning, clapperboard: Clapperboard, landmark: Landmark,
  shapes: Shapes, palette: Palette, "graduation-cap": GraduationCap, dumbbell: Dumbbell, wallet: Wallet, "paw-print": PawPrint,
  clock: Clock, "map-pin": MapPin, hash: Hash, "case-sensitive": CaseSensitive, "message-circle": MessageCircle, library: Library,
};

// Cada grupo de temas tiene su matiz de fondo; el icono va en tinta para que
// contraste. Decorativo: el título de al lado ya dice de qué es el tema.
const TINT: Record<ThemeGroup, string> = {
  situations: "bg-rating-4/25",
  topics: "bg-rating-3/25",
  wordTypes: "bg-rating-2/30",
  functions: "bg-rating-1/20",
  other: "bg-muted",
};

export function ThemeIcon({ name, group, className, tone = "tinted" }: { name: ThemeIconName; group: ThemeGroup; className?: string; /** «onPrimary»: sobre un fondo primario, en vez del matiz del grupo. */ tone?: "tinted" | "onPrimary" }) {
  const Icon = ICONS[name];
  return (
    <span aria-hidden className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl text-foreground", tone === "tinted" ? TINT[group] : "bg-primary-foreground/15 text-primary-foreground", className)}>
      <Icon className="size-6" />
    </span>
  );
}

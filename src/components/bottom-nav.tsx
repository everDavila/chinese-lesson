import type { ComponentProps } from "react";
import type { LucideIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export type BottomNavItem = {
  href: ComponentProps<typeof Link>["href"];
  label: string;
  icon: LucideIcon;
  active: boolean;
  /** Punto de aviso (p. ej. repaso pendiente) y su texto para lectores de pantalla. */
  badge?: string;
};

/** Altura de la barra, para reservar ese espacio al final del contenido. */
export const BOTTOM_NAV_PADDING = "pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0";

// Navegación principal en móvil: fija abajo, al alcance del pulgar. En
// escritorio la sustituye la barra lateral (lg:hidden).
export function BottomNav({ items, label }: { items: BottomNavItem[]; label: string }) {
  return (
    <nav
      aria-label={label}
      data-bottom-nav
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto flex max-w-xl">
        {items.map(({ href, label: text, icon: Icon, active, badge }) => (
          <li key={text} className="min-w-0 flex-1">
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-16 flex-col items-center justify-center gap-0.5 px-1 text-xs font-medium text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50",
                active && "text-primary",
              )}
            >
              <span className="relative">
                <Icon className="size-6" aria-hidden />
                {badge && <span role="img" aria-label={badge} className="absolute -top-0.5 -right-1 size-2.5 rounded-full bg-destructive ring-2 ring-background" />}
              </span>
              <span className="line-clamp-2 max-w-full text-center leading-tight break-words">{text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

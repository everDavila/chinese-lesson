"use client";

import { useEffect, useState } from "react";
import { BookOpen,ChevronDown, CircleUserRound, FlaskConical, Gamepad2, Home, LogOut, PenLine } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { signOut } from "@/actions/auth";
import { BOTTOM_NAV_PADDING, BottomNav } from "@/components/bottom-nav";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Link, usePathname } from "@/i18n/navigation";
import { flushOutbox } from "@/lib/outbox";
import { setCurrentAccount } from "@/lib/outbox-account";
import { cn } from "@/lib/utils";

// Marco del espacio del alumno: el de la docente sin crear lecciones ni
// colecciones. Solo enlaza lo que existe; las colecciones de estudio y el
// progreso se suman cuando haya con qué llenarlos. Muestra quién tiene la
// sesión abierta.
export function StudentShellClient({ name, dueCountPromise, accountPromise, children }: { name: string; dueCountPromise: Promise<number>; accountPromise: Promise<string | null>; children: React.ReactNode }) {
  // El punto de aviso llega cuando el servidor termina de contar; el marco no lo espera.
  const [dueCount, setDueCount] = useState(0);
  useEffect(() => {
    let alive = true;
    dueCountPromise.then((n) => alive && setDueCount(n), () => {});
    return () => {
      alive = false;
    };
  }, [dueCountPromise]);
  // De quién es lo que se responda aquí; lo suyo que quedó sin enviar sale ahora.
  useEffect(() => {
    let alive = true;
    accountPromise.then((id) => {
      if (!alive || !id) return;
      setCurrentAccount(id);
      void flushOutbox();
    }, () => {});
    return () => {
      alive = false;
    };
  }, [accountPromise]);
  const t = useTranslations("StudentWorkspace");
  const tc = useTranslations("Common");
  const tl = useTranslations("Lab");
  const pathname = usePathname();
  // Dentro de un ejercicio (con ?fuente o ?repaso) la barra inferior estorba: los ejercicios traen su propia barra de acciones abajo.
  const params = useSearchParams();
  // «Clase de hoy» y la prueba de nivel traen su barra y se abren desde Inicio.
  const inClass = pathname === "/estudiante/clase" || pathname === "/estudiante/prueba-de-nivel";
  const inExercise = inClass || (pathname === "/estudiante" && (params.has("fuente") || params.has("repaso"))) || /^\/juegos\/radio\/\d/.test(pathname);
  // En la tarjeta de estudio, en celular, la cabecera general sobra: la tarjeta trae la suya (salir, avance) y cada píxel cuenta.
  const inCardStudy = inExercise && params.get("ejercicio") === "tarjeta";
  // Cuatro pestañas (el máximo cómodo en móvil son cinco). «Perfil» reúne lo que
  // antes colgaba del inicio: progreso, favoritas, datos. «Practicar» avisa con un
  // punto cuando hay repaso pendiente.
  const inProfile = pathname.startsWith("/estudiante/perfil") || pathname.startsWith("/estudiante/frases");
  const nav = [
    { href: "/" as const, label: t("home"), icon: Home, active: pathname === "/" || inClass || pathname === "/estudiante/semana" },
    { href: "/aprende" as const, label: t("learn"), icon: BookOpen, active: pathname.startsWith("/aprende") },
    { href: "/estudiante" as const, label: t("practice"), icon: PenLine, active: pathname === "/estudiante", badge: dueCount > 0 ? t("dueBadge") : undefined },
    { href: "/juegos" as const, label: t("games"), icon: Gamepad2, active: pathname.startsWith("/juegos") },
    { href: "/estudiante/perfil" as const, label: t("profile"), icon: CircleUserRound, active: inProfile },
  ];

  return (
    <div className="flex min-h-screen flex-1 bg-background">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-4 py-5 lg:flex">
        <Link href="/" lang="zh-Hans" aria-label="Renshi" className="px-3 font-hanzi text-2xl font-semibold tracking-wide">认识</Link>
        <nav className="mt-8 flex flex-col gap-1" aria-label={t("navLabel")}>
          {nav.map(({ href, label, icon: Icon, active, badge }) => (
            <Link key={href} href={href} className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors hover:bg-sidebar-accent", active && "bg-sidebar-accent text-primary")}>
              <Icon className="size-5" aria-hidden /> {label}
              {badge && <span role="img" aria-label={badge} className="ml-auto size-2.5 rounded-full bg-destructive" />}
            </Link>
          ))}
          {/* Secundario, como en el espacio del docente. En celular no cabe otra pestaña: está en Perfil. */}
          <Link href="/lab" className="mt-5 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors hover:bg-sidebar-accent">
            <FlaskConical className="size-5" aria-hidden /> {tl("title")}
          </Link>
        </nav>
      </aside>
      <div className={cn("flex min-w-0 flex-1 flex-col", !inExercise && BOTTOM_NAV_PADDING)}>
        <header className={cn("sticky top-0 z-20 border-b border-border bg-background/95 px-4 pt-[max(0.25rem,env(safe-area-inset-top))] pb-1 backdrop-blur sm:px-6 sm:pt-[max(0.75rem,env(safe-area-inset-top))] sm:pb-3", inCardStudy && "max-sm:hidden")}>
          <div className="mx-auto flex max-w-7xl items-center gap-3">
            <Link href="/" lang="zh-Hans" aria-label="Renshi" className="mr-auto inline-flex min-h-11 items-center font-hanzi text-xl font-semibold lg:hidden">认识</Link>
            <div className="ml-auto flex shrink-0 items-center gap-1">
              <ThemeToggle />
              <LanguageSwitcher />
              <details className="group relative">
                <summary className="flex h-12 cursor-pointer list-none items-center gap-2 rounded-xl px-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                  <CircleUserRound className="size-8 text-muted-foreground" aria-hidden />
                  <span className="hidden flex-col items-start leading-tight sm:flex">
                    <span>{name}</span>
                    <span className="text-xs font-normal text-muted-foreground">{t("role")}</span>
                  </span>
                  <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <div className="absolute top-full right-0 z-30 mt-2 min-w-44 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg">
                  <form action={signOut}>
                    <Button type="submit" variant="ghost" className="w-full justify-start">
                      <LogOut aria-hidden /> {tc("signOut")}
                    </Button>
                  </form>
                </div>
              </details>
            </div>
          </div>
        </header>
        {children}
      </div>
      {!inExercise && <BottomNav items={nav} label={t("navLabel")} />}
    </div>
  );
}

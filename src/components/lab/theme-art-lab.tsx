import { Apple, Bus, PawPrint, Plane, Search, ShoppingBag, Users, Utensils, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Maqueta del arte de los temas (piloto, sin base de datos): tarjeta ancha con el
// texto a la izquierda y la ilustración a la derecha. La ilustración es de relleno
// (un icono de trazo fino o un carácter): lo que se valida aquí es la composición,
// el contraste en claro y oscuro y el peso, no el arte. El fondo y el degradado los
// pone la interfaz con los colores de Renshi; el arte solo aporta el motivo.

type Motif = { kind: "scene"; icon: LucideIcon } | { kind: "glyph"; char: string };
type Sample = { title: string; studied: number; words: number; motif: Motif };

const FEATURED: Sample = { title: "Palabras interrogativas", studied: 2, words: 12, motif: { kind: "glyph", char: "问" } };
const RECENT: Sample[] = [
  { title: "Comidas", studied: 14, words: 59, motif: { kind: "scene", icon: Utensils } },
  { title: "Compras", studied: 6, words: 35, motif: { kind: "scene", icon: ShoppingBag } },
];
const GROUPS: { name: string; count: number; items: Sample[] }[] = [
  {
    name: "Situaciones",
    count: 10,
    items: [
      { title: "Comer fuera", studied: 0, words: 36, motif: { kind: "scene", icon: Utensils } },
      { title: "Transporte", studied: 9, words: 33, motif: { kind: "scene", icon: Bus } },
      { title: "Viajes", studied: 27, words: 27, motif: { kind: "scene", icon: Plane } },
    ],
  },
  {
    name: "Temas",
    count: 15,
    items: [
      { title: "Animales", studied: 3, words: 39, motif: { kind: "scene", icon: PawPrint } },
      { title: "Frutas", studied: 0, words: 17, motif: { kind: "scene", icon: Apple } },
      { title: "Familia", studied: 11, words: 48, motif: { kind: "scene", icon: Users } },
    ],
  },
  {
    name: "Tipo de palabra",
    count: 10,
    items: [
      { title: "Verbos", studied: 5, words: 275, motif: { kind: "glyph", char: "动" } },
      { title: "Partículas y conectores", studied: 6, words: 34, motif: { kind: "glyph", char: "的" } },
    ],
  },
];

// El arte se desvanece hacia la izquierda: la zona del texto queda siempre limpia, pinte lo que pinte el dibujante.
const FADE = "[mask-image:linear-gradient(to_left,black_55%,transparent)]";

function Art({ motif }: { motif: Motif }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-y-0 right-0 flex w-[58%] items-center justify-end pr-3 text-gold", FADE)}>
      {/* Lavado de tinta de relleno: en el arte real sería parte de la ilustración. */}
      <span className="absolute right-[-12%] size-40 rounded-full bg-gold/15 blur-2xl" />
      {motif.kind === "glyph" ? (
        <span lang="zh-Hans" className="relative font-hanzi text-[5.5rem] leading-none opacity-70">{motif.char}</span>
      ) : (
        <motif.icon strokeWidth={0.9} className="relative size-24 opacity-70" />
      )}
    </div>
  );
}

function Card({ item, eyebrow }: { item: Sample; eyebrow?: string }) {
  const pct = (item.studied / item.words) * 100;
  return (
    // En la app real sería un enlace a toda la tarjeta (alto mínimo 44 px, aquí 96).
    <div
      className="relative flex min-h-24 items-center overflow-hidden rounded-2xl border border-border bg-card"
      style={{ backgroundImage: "radial-gradient(120% 150% at 92% 50%, color-mix(in oklab, var(--gold) 20%, transparent), transparent 70%)" }}
    >
      <Art motif={item.motif} />
      <div className="relative z-10 flex w-[62%] flex-col gap-1.5 px-4 py-3.5">
        {/* La flecha va junto al rótulo y no a la derecha: ahí vive la ilustración y chocaban. */}
        {eyebrow && <span className="text-[0.7rem] font-medium tracking-widest text-muted-foreground uppercase">{eyebrow} <span aria-hidden>→</span></span>}
        <span className="text-lg leading-snug font-semibold text-foreground">{item.title}</span>
        <span className="flex h-1.5 overflow-hidden rounded-full bg-border" aria-hidden>
          <span className="bg-primary" style={{ width: `${pct}%` }} />
        </span>
        <span className="text-sm text-muted-foreground">{item.studied} de {item.words} estudiadas</span>
      </div>
    </div>
  );
}

function Phone({ title, dark = false, children }: { title: string; dark?: boolean; children: React.ReactNode }) {
  return (
    <figure className="flex w-[360px] max-w-full flex-col gap-2">
      <figcaption className="text-sm font-medium">{title}</figcaption>
      <div data-frame={dark ? "oscuro" : "claro"} className={cn(dark && "dark", "flex flex-col gap-4 rounded-3xl border border-border bg-background p-4 text-foreground")}>
        {children}
      </div>
    </figure>
  );
}

function Proposal({ dark }: { dark: boolean }) {
  return (
    <Phone title={`Propuesta · ${dark ? "oscuro" : "claro"} · 360 px`} dark={dark}>
      <section className="flex flex-col gap-3" aria-label="Inicio">
        <h3 className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">Inicio · 3 temas</h3>
        <Card item={FEATURED} eyebrow="Sigue aprendiendo" />
        {RECENT.map((r) => <Card key={r.title} item={r} />)}
      </section>
      <section className="flex flex-col gap-3" aria-label="Colecciones">
        <h3 className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">Colecciones · 40 temas</h3>
        <label className="relative block">
          <span className="sr-only">Buscar un tema</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input readOnly type="search" placeholder="Buscar un tema" className="h-11 w-full rounded-xl border border-border bg-card pr-3 pl-9 text-sm placeholder:text-muted-foreground" />
        </label>
        {GROUPS.map((g) => (
          <div key={g.name} className="flex flex-col gap-3">
            <h4 className="mt-1 text-base font-semibold">{g.name} <span className="font-normal text-muted-foreground">· {g.count}</span></h4>
            {g.items.map((i) => <Card key={i.title} item={i} />)}
          </div>
        ))}
      </section>
    </Phone>
  );
}

// Aproximación de la tarjeta de hoy (dos columnas, icono y barra apilados), solo para comparar.
function Today() {
  const all = [FEATURED, ...RECENT, ...GROUPS.flatMap((g) => g.items)].slice(0, 6);
  return (
    <Phone title="Hoy (aproximación) · 2 columnas · 360 px">
      <h3 className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">Colecciones</h3>
      <div className="grid grid-cols-2 gap-3">
        {all.map((i) => (
          <div key={i.title} className="relative flex min-h-44 flex-col gap-2 overflow-hidden rounded-2xl border border-border bg-card p-3">
            <span aria-hidden className="flex size-11 items-center justify-center rounded-xl bg-muted font-hanzi text-xl text-gold">字</span>
            <span className="text-base leading-snug font-semibold">{i.title}</span>
            <span className="mt-auto flex h-1.5 overflow-hidden rounded-full bg-border" aria-hidden>
              <span className="bg-primary" style={{ width: `${(i.studied / i.words) * 100}%` }} />
            </span>
            <span className="text-sm text-muted-foreground">{i.studied} de {i.words} estudiadas</span>
          </div>
        ))}
      </div>
    </Phone>
  );
}

export function ThemeArtLab() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="flex max-w-3xl flex-col gap-2">
        <h1 className="text-3xl font-semibold">Arte de los temas: maqueta de la tarjeta ancha</h1>
        <p className="text-muted-foreground">
          Una tarjeta por fila: texto a la izquierda, ilustración a la derecha. El fondo, el degradado y el contraste los pone la interfaz;
          la ilustración solo aporta el motivo y se desvanece hacia el texto. <strong className="font-medium text-foreground">El arte de aquí es de relleno</strong> (iconos
          de trazo fino y caracteres): se valida la composición, no el dibujo. Los temas y los avances son de ejemplo.
        </p>
      </header>
      <div className="flex flex-wrap items-start gap-6">
        <Proposal dark={false} />
        <Proposal dark />
        <Today />
      </div>
    </main>
  );
}

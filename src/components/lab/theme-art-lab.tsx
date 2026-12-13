import { Bus, Search, Users, Utensils, type LucideIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

// Maqueta del arte de los temas (piloto, sin base de datos). Usa las mismas clases que
// «Aprende» (`learn-panel`, `learn-tile`, barras) para que lo que se ve se parezca a lo
// real. Vistas: «Aprende» (sigue aprendiendo + colecciones destacadas a todo el ancho) y
// «Catálogo» (/aprende/colecciones: búsqueda y una sección por familia). El arte es de
// relleno (iconos de trazo fino): se valida la composición, el contraste y el respaldo sin
// ilustración, no el dibujo. La ilustración real irá sin texto ni hanzi dentro; el anclaje
// a la derecha y el desvanecido hacia el texto los pone la interfaz.

const accent = (a: string) => ({ "--a": a }) as CSSProperties;
const OCHRE = "var(--dim-voc)";

type Sample = { title: string; studied: number; words: number; art?: LucideIcon; glyph: string };

const FEATURED: Sample = { title: "Palabras interrogativas", studied: 2, words: 12, glyph: "问" };
const PICKS: Sample[] = [
  { title: "Comidas", studied: 14, words: 59, art: Utensils, glyph: "食" },
  { title: "Transporte", studied: 9, words: 33, art: Bus, glyph: "车" },
  { title: "Verbos", studied: 5, words: 275, glyph: "动" },
];
const FAMILIES: { name: string; hanzi: string; hint: string; items: Sample[] }[] = [
  { name: "Lenguaje esencial", hanzi: "语", hint: "Verbos, adjetivos, pronombres, partículas…", items: [PICKS[2], FEATURED] },
  { name: "Vida cotidiana", hanzi: "生", hint: "Comidas, compras, ropa, hogar y salud", items: [PICKS[0]] },
  { name: "Personas y relaciones", hanzi: "人", hint: "Familia, emociones, trabajo y sociedad", items: [{ title: "Familia", studied: 11, words: 48, art: Users, glyph: "家" }] },
];

// El arte se ancla a la derecha y se desvanece hacia la izquierda: la zona del texto queda limpia
// pinte lo que pinte el dibujante. Lo garantizado es el 70 % derecho del lienzo.
const FADE = "[mask-image:linear-gradient(to_left,black_55%,transparent)]";

function Art({ art: Icon }: { art: LucideIcon }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-y-0 right-0 flex w-[58%] items-center justify-end pr-3 text-[var(--a)]", FADE)}>
      <span className="absolute right-[-12%] size-40 rounded-full bg-[var(--a)]/15 blur-2xl" />
      <Icon strokeWidth={0.9} className="relative size-24 opacity-70" />
    </div>
  );
}

function Bar({ item }: { item: Sample }) {
  const pct = (item.studied / item.words) * 100;
  return (
    <span className="flex h-2 overflow-hidden rounded-full bg-border" aria-hidden>
      <span className="learn-bar-done" style={{ width: `${pct}%` }} />
    </span>
  );
}

// Tarjeta ancha. Con arte: ilustración a la derecha. Sin arte: el respaldo de hoy (hanzi de marca de agua).
function WideCard({ item, eyebrow }: { item: Sample; eyebrow?: string }) {
  return (
    // En la app sería un enlace a toda la tarjeta (alto mínimo 44 px; aquí 96).
    <div style={accent(OCHRE)} className="learn-panel learn-card relative flex min-h-24 items-center overflow-hidden rounded-2xl">
      {item.art ? <Art art={item.art} /> : <span lang="zh-Hans" aria-hidden className="learn-watermark absolute top-1/2 right-3 -translate-y-1/2 font-hanzi text-8xl leading-none">{item.glyph}</span>}
      <div className="relative z-10 flex w-[62%] flex-col gap-1.5 px-4 py-3.5">
        {/* La flecha va junto al rótulo y no a la derecha: ahí vive la ilustración y chocaban. */}
        {eyebrow && <span className="text-[0.7rem] font-medium tracking-widest text-muted-foreground uppercase">{eyebrow} <span aria-hidden>→</span></span>}
        <span className="font-display text-lg leading-snug font-semibold">{item.title}</span>
        <Bar item={item} />
        <span className="text-sm text-muted-foreground tabular-nums">{item.studied} de {item.words} estudiadas</span>
      </div>
    </div>
  );
}

function Phone({ title, dark = false, vista, children }: { title: string; dark?: boolean; vista: string; children: React.ReactNode }) {
  return (
    <figure className="flex w-[360px] max-w-full flex-col gap-2">
      <figcaption className="text-sm font-medium">{title}</figcaption>
      <div data-frame={dark ? "oscuro" : "claro"} data-vista={vista} className={cn(dark && "dark", "flex flex-col gap-4 rounded-3xl border border-border bg-background p-4 text-foreground")}>
        {children}
      </div>
    </figure>
  );
}

const label = (dark: boolean) => `${dark ? "oscuro" : "claro"} · 360 px`;
const eyebrowCls = "text-xs font-semibold tracking-widest text-muted-foreground uppercase";

function Aprende({ dark }: { dark: boolean }) {
  return (
    <Phone title={`Aprende · propuesta · ${label(dark)}`} dark={dark} vista="aprende">
      <WideCard item={FEATURED} eyebrow="Sigue aprendiendo" />
      <h3 className={eyebrowCls}>Colecciones</h3>
      {PICKS.map((p) => <WideCard key={p.title} item={p} />)}
      <p className="flex min-h-12 items-center justify-center gap-2 rounded-xl text-sm font-medium text-primary">Explorar todas las colecciones →</p>
    </Phone>
  );
}

function Catalogo({ dark }: { dark: boolean }) {
  return (
    <Phone title={`Catálogo · propuesta · ${label(dark)}`} dark={dark} vista="catalogo">
      <label className="relative block">
        <span className="sr-only">Buscar un tema</span>
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input readOnly type="search" placeholder="Buscar una colección" className="h-12 w-full rounded-xl border border-input bg-card pr-4 pl-12 text-base placeholder:text-muted-foreground" />
      </label>
      {FAMILIES.map((f) => (
        <section key={f.name} style={accent(OCHRE)} className="learn-panel flex flex-col gap-3 rounded-3xl p-3">
          <div className="flex items-center gap-3">
            <span lang="zh-Hans" aria-hidden className="learn-tile grid size-12 shrink-0 place-items-center rounded-xl font-hanzi text-2xl">{f.hanzi}</span>
            <div className="min-w-0">
              <h4 className="font-display text-lg leading-tight font-semibold">{f.name}</h4>
              <p className="text-sm text-muted-foreground">{f.hint}</p>
            </div>
          </div>
          {f.items.map((i) => <WideCard key={i.title} item={i} />)}
        </section>
      ))}
    </Phone>
  );
}

// La tarjeta de hoy en cuadrícula de dos columnas, con las mismas clases que la real (`CollectionCard`).
function Today() {
  return (
    <Phone title="Hoy · 2 columnas · claro · 360 px" vista="hoy">
      <h3 className={eyebrowCls}>Colecciones</h3>
      <ul className="grid grid-cols-2 gap-3">
        {[...PICKS, FEATURED].map((x) => (
          <li key={x.title}>
            <div style={accent(OCHRE)} className="learn-panel learn-card relative flex h-full min-h-40 flex-col overflow-hidden rounded-2xl p-4">
              <span lang="zh-Hans" aria-hidden className="learn-watermark absolute -top-2 -right-1 font-hanzi text-7xl leading-none">{x.glyph}</span>
              <span lang="zh-Hans" aria-hidden className="learn-tile grid size-11 place-items-center rounded-xl font-hanzi text-2xl">{x.glyph}</span>
              <span className="mt-3 line-clamp-2 font-display text-base leading-snug font-semibold [overflow-wrap:anywhere]">{x.title}</span>
              <span className="mt-auto flex flex-col gap-2 pt-3">
                <Bar item={x} />
                <span className="text-sm text-muted-foreground tabular-nums">{x.studied} de {x.words} estudiadas</span>
              </span>
            </div>
          </li>
        ))}
      </ul>
    </Phone>
  );
}

export function ThemeArtLab() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="flex max-w-3xl flex-col gap-2">
        <h1 className="text-3xl font-semibold">Arte de los temas: maqueta de la tarjeta ancha</h1>
        <p className="text-muted-foreground">
          Las tarjetas principales ocupan todo el ancho en el móvil: texto a la izquierda, ilustración a la derecha. El catálogo completo vive en su propia
          página, con búsqueda y una sección por familia. Fondo, degradado y contraste los pone la interfaz; la ilustración solo aporta el motivo y se
          desvanece hacia el texto. <strong className="font-medium text-foreground">El arte de aquí es de relleno</strong> (iconos de trazo fino): se valida la composición, no
          el dibujo. «Verbos» y «Palabras interrogativas» no tienen arte y muestran el respaldo (el hanzi de siempre). Los avances son de ejemplo.
        </p>
      </header>
      <div className="flex flex-wrap items-start gap-6">
        <Aprende dark={false} />
        <Aprende dark />
        <Catalogo dark={false} />
        <Catalogo dark />
        <Today />
      </div>
    </main>
  );
}

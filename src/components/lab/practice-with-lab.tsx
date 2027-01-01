"use client";

import "./practice-with-lab.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ArrowRight, Check, ChevronDown, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { NAV_START } from "@/components/nav-progress";
import { RiceLines } from "@/components/hanzi/calligraphy-grid";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { DIMENSIONS } from "@/lib/practice-dimensions";
import { PRACTICE_AMOUNTS, DEFAULT_AMOUNT, type ExerciseId } from "@/lib/practice-pick";

// Piloto «Practicar con»: contenido × habilidad. Arriba de la hoja se ve con qué palabras se va a practicar; se cambia
// en una hoja aparte (Para hoy, Colecciones, Nivel HSK, Mis listas) y se recuerda. La casilla elige el ejercicio y el pie
// dice qué sesión sale, «contenido · ejercicio», antes de empezar en /estudiante, que no cambia (propuesta del
// 2027-01-01, a partir del recorrido que trajo Ever). Gramática y Responde no usan palabras: siguen yendo solas.

export type ContentOption = {
  id: string;
  title: string;
  detail: string;
  /** Cuántas palabras tiene; 0 la deja a la vista pero sin poder practicar. */
  count: number;
  /** Una lista cerrada: estos parámetros van tal cual a /estudiante. */
  list?: Record<string, string>;
  /** Una fuente del catálogo (nivel o colección): se elige si solo lo visto o todo. */
  source?: string;
  seen?: number;
  total?: number;
  started?: boolean;
};
export type ContentGroup = { key: "hoy" | "colecciones" | "hsk" | "listas"; label: string; options: ContentOption[] };

/** Con una fuente del catálogo: solo lo que ya vio y aún no domina, o todo (lo que toca y luego palabras nuevas). */
type Scope = "vistas" | "todo";
type Choice = { id: string; scope: Scope; amount: number; exercise?: ExerciseId };

const STORE = "renshi-lab-practicar-con";
const NO_WORDS: readonly ExerciseId[] = ["gramatica", "responde"];

export function PracticeWithLab({ groups, replyLevel }: { groups: ContentGroup[]; replyLevel: number | null }) {
  const t = useTranslations("StudentWorkspace");
  const router = useRouter();
  const all = useMemo(() => groups.flatMap((g) => g.options), [groups]);
  const [choice, setChoice] = useState<Choice>({ id: "hoy", scope: "vistas", amount: DEFAULT_AMOUNT });
  const [open, setOpen] = useState(false);

  // Lo elegido la última vez, si sigue existiendo.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? "null") as Choice | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- se lee una vez al montar: localStorage no existe en el servidor.
      if (saved && all.some((o) => o.id === saved.id)) setChoice(saved);
    } catch {}
  }, [all]);
  const save = (next: Choice) => {
    setChoice(next);
    try { localStorage.setItem(STORE, JSON.stringify(next)); } catch {}
  };

  const current = all.find((o) => o.id === choice.id) ?? all[0];
  // Con «solo lo visto», lo que cuenta es cuántas vio; con «todo», el total.
  const usable = current.source ? (choice.scope === "vistas" ? (current.seen ?? 0) : current.count) : current.count;
  const fresh = current.source && current.total !== undefined ? current.total - (current.seen ?? 0) : 0;

  const start = (exercise: ExerciseId) => {
    const q = new URLSearchParams();
    if (exercise === "gramatica") q.set("n", String(choice.amount));
    else if (exercise === "responde") { if (replyLevel) q.set("nivel", String(replyLevel)); }
    else if (current.list) for (const [k, v] of Object.entries(current.list)) q.set(k, v);
    else if (current.source) {
      q.set("fuente", current.source);
      q.set("n", String(choice.amount));
      if (choice.scope === "vistas") q.set("vistas", "si");
    }
    q.set("ejercicio", exercise);
    window.dispatchEvent(new Event(NAV_START));
    router.push(`/estudiante?${q.toString()}`);
  };

  const exercises = DIMENSIONS.flatMap((d) => d.exercises).filter((e) => e.id !== "responde" || replyLevel);
  const picked = exercises.find((e) => e.id === choice.exercise);
  const pickedOwn = picked ? NO_WORDS.includes(picked.id) : false;
  const canStart = Boolean(picked) && (pickedOwn || usable > 0);

  const summary = current.source
    ? choice.scope === "vistas"
      ? `${current.seen ?? 0} que ya viste`
      : fresh > 0 ? `${current.count} palabras · ${fresh} nuevas para ti` : `${current.count} palabras`
    : current.detail;

  return (
    <div className="pwl-col">
      <div className="pra-sheet pwl-sheet">
        <button type="button" className="pwl-with" onClick={() => setOpen(true)} aria-haspopup="dialog">
          <span className="pwl-label">Practicar con</span>
          <span className="pwl-what">
            <b>{current.title}</b>
            <span>{summary}</span>
          </span>
          <span className="pwl-change">Cambiar <ChevronDown aria-hidden className="size-4" /></span>
        </button>
        {usable === 0 && (
          <p className="pwl-empty" role="status">
            {current.source ? "Todavía no viste palabras de aquí. Elige «Todo» para practicar también las nuevas." : "Aquí no hay palabras todavía: elige otro contenido."}
          </p>
        )}
        {DIMENSIONS.map((d) => (
          <section key={d.key} aria-labelledby={`pwl-${d.key}`} style={{ "--a": `var(--dim-${d.key})` } as React.CSSProperties} className="pra-row">
            <div className="pra-side">
              <h2 id={`pwl-${d.key}`}>{t(d.title)}</h2>
              <p>{t(`${d.title}Hint`)}</p>
            </div>
            <div className="pra-cells">
              {d.exercises.filter((e) => e.id !== "responde" || replyLevel).map((e) => {
                const own = NO_WORDS.includes(e.id);
                return (
                  <button key={e.id} type="button" className="pra-cell" aria-pressed={choice.exercise === e.id} disabled={!own && usable === 0} title={t(`${e.name}Hint`)} onClick={() => save({ ...choice, exercise: e.id })}>
                    <span lang="zh-Hans" aria-hidden className="pra-z"><RiceLines /><span>{e.glyph}</span></span>
                    <span className="pra-name">{t(e.name)}{own && <span className="pwl-own">sin tus palabras</span>}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <div className="pwl-next" role="region" aria-label="Tu próxima sesión">
        <div className="pwl-next-in">
          <p className="pwl-next-what" aria-live="polite">
            <span>Tu próxima sesión</span>
            {picked ? (
              <b>{pickedOwn ? <>{t(picked.name)} <em>· sin tus palabras</em></> : <>{current.title} · {t(picked.name)}</>}</b>
            ) : (
              <b className="pwl-next-none">Elige un ejercicio</b>
            )}
          </p>
          <Button size="lg" className="pwl-go h-13 text-base font-semibold" disabled={!canStart} onClick={() => picked && start(picked.id)}>
            Empezar <ArrowRight aria-hidden />
          </Button>
        </div>
      </div>

      <ContentSheet open={open} onOpenChange={setOpen} groups={groups} choice={choice} onPick={(next) => { save(next); setOpen(false); }} />
    </div>
  );
}

function ContentSheet({ open, onOpenChange, groups, choice, onPick }: { open: boolean; onOpenChange: (v: boolean) => void; groups: ContentGroup[]; choice: Choice; onPick: (c: Choice) => void }) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [draft, setDraft] = useState(choice);
  const [tab, setTab] = useState<ContentGroup["key"]>(() => groups.find((g) => g.options.some((o) => o.id === choice.id))?.key ?? "hoy");
  const [query, setQuery] = useState("");
  // Al abrir, parte de lo que está elegido.
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la hoja se reinicia cada vez que se abre.
    setDraft(choice);
    setTab(groups.find((g) => g.options.some((o) => o.id === choice.id))?.key ?? "hoy");
    setQuery("");
  }, [open, choice, groups]);

  const group = groups.find((g) => g.key === tab) ?? groups[0];
  const picked = groups.flatMap((g) => g.options).find((o) => o.id === draft.id);
  const q = query.trim().toLowerCase();
  const options = group.options.filter((o) => !q || o.title.toLowerCase().includes(q));
  const started = tab === "colecciones" && !q ? options.filter((o) => o.started) : [];
  const rest = tab === "colecciones" && !q ? options.filter((o) => !o.started) : options;

  const radio = (name: string, value: string, checked: boolean, onChange: () => void, body: React.ReactNode, className?: string) => (
    <label key={value} className={className}>
      <input type="radio" name={name} value={value} className="sr-only" checked={checked} onChange={onChange} />
      {body}
    </label>
  );
  const row = (o: ContentOption) =>
    radio("contenido", o.id, draft.id === o.id, () => setDraft({ ...draft, id: o.id }), (
      <>
        <span className="pal-ring" aria-hidden><Check className="size-3.5" strokeWidth={3.5} /></span>
        <span className="pal-body">
          <span className="pal-line"><b>{o.title}</b><span>{o.count === 0 && !o.source ? "vacía" : ""}</span></span>
          <span className="pal-extra"><span>{o.detail}</span></span>
          {o.source && o.total ? <span className="pal-bar" aria-hidden><i style={{ width: `${((o.seen ?? 0) / o.total) * 100}%` }} /></span> : null}
        </span>
      </>
    ), cn("pal-op", o.count === 0 && "pwl-dim"));

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Popup initialFocus={titleRef} className="fixed inset-x-0 bottom-0 z-50 flex max-h-[94dvh] flex-col overflow-hidden rounded-t-2xl border border-border bg-card text-card-foreground shadow-xl outline-none sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(35rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl">
          <form className="pal" onSubmit={(e) => { e.preventDefault(); onPick(draft); }}>
            <header className="pal-head">
              <div>
                <Dialog.Title ref={titleRef} tabIndex={-1}>¿Con qué palabras?</Dialog.Title>
                <Dialog.Description>Se queda elegido para todos los ejercicios.</Dialog.Description>
              </div>
              <Dialog.Close aria-label="Cerrar" className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                <X aria-hidden className="size-5" />
              </Dialog.Close>
            </header>

            <div className="pal-tabs" role="radiogroup" aria-label="Contenido">
              {groups.map((g) => radio("grupo", g.key, tab === g.key, () => { setTab(g.key); setQuery(""); }, g.label))}
            </div>

            <div key={tab} className="pal-list" role="radiogroup" aria-label={group.label}>
              {(tab === "colecciones") && (
                <label className="pal-search">
                  <span className="sr-only">Buscar colección</span>
                  <Search className="pointer-events-none absolute top-1/2 left-7 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar colección" className="min-h-11 w-full rounded-lg border border-input bg-background py-2 pr-3 pl-9 text-base outline-none" />
                </label>
              )}
              {started.length > 0 && <><h3>Las que empezaste</h3>{started.map(row)}</>}
              {started.length > 0 && rest.length > 0 && <h3>Sin empezar</h3>}
              {rest.map(row)}
              {options.length === 0 && <p className="pal-tip">{tab === "listas" ? "Todavía no tienes listas." : "No hay nada con ese nombre."}</p>}
            </div>

            {picked?.source && (
            <div className="pal-many">
                <>
                  <b id="pwl-scope">Qué palabras</b>
                  <div className="pal-seg pwl-seg" role="radiogroup" aria-labelledby="pwl-scope">
                    {radio("alcance", "vistas", draft.scope === "vistas", () => setDraft({ ...draft, scope: "vistas" }), "Las que ya vi")}
                    {radio("alcance", "todo", draft.scope === "todo", () => setDraft({ ...draft, scope: "todo" }), "Todo")}
                  </div>
                  <p>{draft.scope === "vistas"
                    ? "Solo las que ya viste y todavía no dominas."
                    : "Primero lo que te toca repasar; después palabras que aún no viste. Sirve si ya sabes el nivel y quieres entrenarlo directo."}</p>
                </>
                <>
                  <b id="pwl-many">Cuántas</b>
                  <div className="pal-seg" role="radiogroup" aria-labelledby="pwl-many">
                    {PRACTICE_AMOUNTS.map((n) => radio("cuantas", String(n), draft.amount === n, () => setDraft({ ...draft, amount: n }), n))}
                  </div>
                </>
            </div>
            )}

            <footer className="pal-foot">
              <Button type="submit" size="lg" className="h-auto min-h-[50px] w-full text-base font-semibold whitespace-normal">
                {picked ? `Practicar con «${picked.title}»` : "Elige con qué palabras"}
              </Button>
            </footer>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

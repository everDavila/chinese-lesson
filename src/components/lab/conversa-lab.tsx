"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Check } from "lucide-react";
import { ConversaGame } from "@/components/student/conversa-game";
import { buttonVariants } from "@/components/ui/button";
import { Link, usePathname } from "@/i18n/navigation";
import type { Scene } from "@/lib/conversa";
import { cn } from "@/lib/utils";

// «Conversa» en el laboratorio: el nivel, la lista de escenas y la escena elegida. Las escenas hechas se
// recuerdan solo en este navegador: en el piloto no hay tabla de avance.
const DONE_KEY = "renshi:conversa:hechas";

const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
const snapshot = () => {
  try {
    return localStorage.getItem(DONE_KEY) ?? "[]";
  } catch {
    return "[]";
  }
};

function parseDone(raw: string): Set<string> {
  try {
    const v: unknown = JSON.parse(raw);
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export function ConversaLab({ level, scenes, openers, signedIn }: { level: number; scenes: Scene[]; openers: Record<string, string>; signedIn: boolean }) {
  const pathname = usePathname();
  const [picked, setPicked] = useState<Scene | null>(null);
  const raw = useSyncExternalStore(subscribe, snapshot, () => "[]");
  const done = useMemo(() => parseDone(raw), [raw]);

  const markDone = (id: string) => {
    try {
      localStorage.setItem(DONE_KEY, JSON.stringify([...parseDone(snapshot()).add(id)]));
    } catch {}
    listeners.forEach((cb) => cb());
  };

  if (picked) {
    return <ConversaGame key={picked.id} scene={picked} openerPinyin={openers[picked.id] ?? ""} signedIn={signedIn} onExit={() => { setPicked(null); window.scrollTo({ top: 0 }); }} onDone={markDone} />;
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-4 py-5">
      <div>
        <p className="text-xs font-semibold tracking-[0.14em] text-gold">PRÁCTICA · CONVERSAR</p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Conversa</h1>
        <p className="mt-1 text-muted-foreground">Escenas cortas con una meta. Escribes en chino y te corrige al final, no a mitad.</p>
      </div>
      <nav aria-label="Nivel" className="grid grid-cols-3 gap-1.5 rounded-xl bg-muted p-1">
        {[1, 2, 3].map((l) => (
          <Link key={l} href={`${pathname}?nivel=${l}`} aria-current={l === level ? "page" : undefined} className={cn(buttonVariants({ variant: l === level ? "secondary" : "ghost" }), "min-h-11", l === level && "bg-card shadow-sm")}>
            HSK {l}
          </Link>
        ))}
      </nav>
      <ul className="flex flex-col gap-2.5">
        {scenes.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => { setPicked(s); window.scrollTo({ top: 0 }); }} className="flex w-full items-center gap-3.5 rounded-xl border border-border bg-card p-3.5 text-left transition-colors hover:bg-accent/40">
              <span lang="zh-Hans" className="w-24 shrink-0 font-hanzi text-xl">{s.zh}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{s.es}</span>
                <span className="text-sm text-muted-foreground">{s.resumen}</span>
              </span>
              {done.has(s.id) ? (
                <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-rating-3"><Check className="size-3.5" aria-hidden />Hecha</span>
              ) : (
                <span className="shrink-0 text-xs font-semibold text-gold">{s.metas.length} metas</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <p className="text-center text-sm text-muted-foreground">Las escenas son un borrador sin revisar. La IA solo hace de la otra persona.</p>
    </main>
  );
}

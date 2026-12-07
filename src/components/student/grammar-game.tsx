"use client";

import { useRef, useState } from "react";
import { recordSessionTime } from "@/actions/student";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { checkSentence, type CheckResult } from "@/lib/grammar-check";
import type { GrammarItem } from "@/lib/grammar-practice";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { usePracticeClock } from "./use-practice-clock";

// Ejercicio «Gramática»: se lee una consigna en español y se escribe la frase en
// chino con el punto de gramática pedido (teclado pinyin). La revisión es
// mínima: compara con las respuestas modelo y busca las piezas del patrón, así
// que «usa la estructura» no es acierto ni fallo. No toca el repaso de
// palabras; solo suma tiempo a la sesión. Texto en español mientras sea piloto.

type Verdict = Exclude<CheckResult["kind"], "empty" | "not-hanzi">;

const PANEL = { match: "right", pattern: "neutral", avoid: "wrong", missing: "wrong", gave: "wrong" } as const;
const TITLE = {
  match: "¡Bien!",
  pattern: "Usa la estructura",
  avoid: "Cuidado con esto",
  missing: "Falta una pieza",
  gave: "Esta era una respuesta",
} as const;

export function GrammarGame({ items, signedIn = false }: { items: GrammarItem[]; signedIn?: boolean }) {
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [verdict, setVerdict] = useState<(Verdict | "gave") | null>(null);
  const [detail, setDetail] = useState("");
  const [warn, setWarn] = useState(false);
  const [tally, setTally] = useState({ match: 0, pattern: 0, wrong: 0 });
  const [finished, setFinished] = useState(false);
  const sessionId = useRef<string | null>(null);
  const saves = useRef<Promise<unknown>>(Promise.resolve());
  const { touch, activeMs } = usePracticeClock(() => {});

  const item = items[index] as GrammarItem | undefined;
  if (!item) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">No hay consignas</h1>
        <Link href="/estudiante" className={cn(buttonVariants())}>Elegir otra práctica</Link>
      </main>
    );
  }
  const { point, prompt } = item;
  const count = items.length;
  const checked = verdict !== null;

  const saveTime = () => {
    if (!signedIn) return;
    sessionId.current ??= crypto.randomUUID();
    const input = { sessionId: sessionId.current, activeMs: activeMs() };
    saves.current = saves.current.then(() => recordSessionTime(input)).catch(() => false);
  };

  const settle = (v: Verdict | "gave", why = "") => {
    setVerdict(v);
    setDetail(why);
    setTally((t) => (v === "match" ? { ...t, match: t.match + 1 } : v === "pattern" ? { ...t, pattern: t.pattern + 1 } : { ...t, wrong: t.wrong + 1 }));
    saveTime();
  };

  const check = () => {
    if (checked || !typed.trim()) return;
    touch();
    const r = checkSentence(typed, prompt);
    if (r.kind === "empty") return;
    if (r.kind === "not-hanzi") {
      setWarn(true);
      return;
    }
    settle(r.kind, r.kind === "avoid" ? r.why : r.kind === "missing" ? `Falta «${r.piece}» o está en otro orden.` : "");
  };

  const give = () => {
    touch();
    settle("gave");
  };

  const next = () => {
    touch();
    if (index === count - 1) {
      saveTime();
      setFinished(true);
      return;
    }
    setIndex(index + 1);
    setTyped("");
    setVerdict(null);
    setDetail("");
    setWarn(false);
  };

  if (finished) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
        <h1 className="text-3xl font-semibold">¡Listo!</h1>
        <p className="text-muted-foreground">
          {tally.match} de {count} coinciden con una respuesta modelo
          {tally.pattern > 0 ? `, ${tally.pattern} usan la estructura` : ""}
          {tally.wrong > 0 ? `, ${tally.wrong} para repasar` : ""}.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/estudiante?ejercicio=gramatica&n=10" className={cn(buttonVariants())}>Otra ronda</Link>
          <Link href="/estudiante" className={cn(buttonVariants({ variant: "outline" }))}>Elegir otra práctica</Link>
          <Link href="/" className={cn(buttonVariants({ variant: "ghost" }))}>Volver al inicio</Link>
        </div>
      </main>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-2 px-4 py-3 sm:px-6">
        <Link href="/estudiante" className={cn(buttonVariants({ variant: "ghost" }))}>Salir</Link>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="truncate text-center text-sm text-muted-foreground">Gramática · HSK 1</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-border" role="progressbar" aria-label="Avance de la práctica" aria-valuemin={0} aria-valuemax={count} aria-valuenow={index + 1}>
            <div className="h-full bg-primary transition-[width]" style={{ width: `${((index + 1) / count) * 100}%` }} />
          </div>
        </div>
        <span className="text-sm tabular-nums text-muted-foreground">{index + 1} / {count}</span>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 overflow-y-auto px-4 pb-4 sm:px-6">
        <h1 className="text-lg font-medium">Arma la frase en chino</h1>
        <div className="rounded-xl border border-border bg-card px-4 py-6">
          <p className="text-sm text-muted-foreground">
            {point.title}
            {point.pattern && <span lang="zh-Hans" className="ml-2 font-hanzi">{point.pattern}</span>}
          </p>
          <p className="mt-2 text-2xl font-medium">{prompt.es}</p>
          <p className="mt-1 text-sm text-muted-foreground">{prompt.hint}</p>
        </div>
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            check();
          }}
        >
          <label htmlFor="grammar-answer" className="sr-only">Tu frase en chino</label>
          <input
            id="grammar-answer"
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              setWarn(false);
            }}
            readOnly={checked}
            lang="zh-Hans"
            autoFocus
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            placeholder="我…"
            className={cn(
              "min-h-14 w-full rounded-xl border-2 bg-card px-4 text-center font-hanzi text-2xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              !checked && "border-input",
              verdict === "match" && "border-rating-3 bg-rating-3/10",
              verdict === "pattern" && "border-rating-2 bg-rating-2/10",
              (verdict === "avoid" || verdict === "missing" || verdict === "gave") && "border-destructive bg-destructive/10",
            )}
          />
          {warn && <p role="alert" className="text-center text-sm text-destructive">Escríbela en caracteres: en el celular, con el teclado de chino pinyin.</p>}
          {!checked && (
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="lg" onClick={give}>No sé</Button>
              <Button type="submit" size="lg" className="flex-1" disabled={!typed.trim()}>Comprobar</Button>
            </div>
          )}
        </form>
      </main>
      {checked && (
        <FeedbackPanel result={PANEL[verdict]} title={TITLE[verdict]} actionLabel={index === count - 1 ? "Terminar" : "Siguiente"} onAction={next}>
          {detail && <p className="text-sm">{detail}</p>}
          {verdict === "pattern" && <p className="text-sm">No coincide con las respuestas que tengo, pero puede estar bien. Compárala con el modelo.</p>}
          <p className="mt-1 text-sm text-muted-foreground">{prompt.answers.length > 1 ? "Respuestas modelo" : "Respuesta modelo"}</p>
          <ul lang="zh-Hans" className="font-hanzi text-2xl">
            {prompt.answers.map((a) => <li key={a}>{a}</li>)}
          </ul>
          <p className="mt-2 text-sm">{point.explanation}</p>
          <p className="mt-1 text-sm">
            <span lang="zh-Hans" className="font-hanzi text-base">{point.example.zh}</span>{" "}
            <span className="text-muted-foreground">{point.example.es}</span>
          </p>
        </FeedbackPanel>
      )}
    </div>
  );
}

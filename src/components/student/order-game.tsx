"use client";

import { useMemo, useRef, useState } from "react";
import { Check, Volume2, X } from "lucide-react";
import { markStudied, recordPracticeEvent } from "@/actions/student";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { checkOrder, isCorrect, scramble, type OrderDiagnosis, type OrderItem, type OrderTile } from "@/lib/order";
import { seedFrom, seededRng } from "@/lib/pairing";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { ToneText } from "./tone-text";
import { clock, usePracticeClock } from "./use-practice-clock";

// Ejercicio «Ordenar»: se lee la frase en español y se ponen en orden las palabras
// de la frase en chino (se tocan para colocarlas y para quitarlas). Las frases no
// guardan segmentación: las parte el servidor con el catálogo y el pinyin (ver
// src/lib/order.ts). Como Elegir y Pinyin, es reconocimiento: acertar a la primera
// NO sube el intervalo de repaso (solo marca la palabra como vista y suma tiempo);
// fallar la deja frágil. Lo fallado vuelve una vez al final. Texto en español
// mientras sea piloto.

type Entry = { item: OrderItem; mixed: OrderTile[] };

export function OrderGame({ items, title, signedIn = false }: { items: OrderItem[]; title: string; signedIn?: boolean }) {
  const initial = useMemo<Entry[]>(() => {
    const rng = seededRng(seedFrom(items.map((i) => i.id).join(",")));
    return items.map((item) => ({ item, mixed: scramble(item.tiles, rng) }));
  }, [items]);
  const [queue, setQueue] = useState<Entry[]>(initial);
  const [index, setIndex] = useState(0);
  const [placed, setPlaced] = useState<OrderTile[]>([]);
  const [verdict, setVerdict] = useState<"right" | "wrong" | null>(null);
  const [firstMisses, setFirstMisses] = useState<OrderItem[]>([]);
  const [showPinyin, setShowPinyin] = useState(false);
  const [finished, setFinished] = useState(false);
  const sessionId = useRef<string | null>(null);
  const startedAt = useRef(clock());
  const { touch, activeMs } = usePracticeClock(() => {});

  const entry = queue[index] as Entry | undefined;

  if (!entry) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">No hay frases para ordenar</h1>
        <p className="text-muted-foreground">Ordenar necesita frases de ejemplo de entre 3 y 8 palabras. Elige otra fuente.</p>
        <Link href="/estudiante" className={cn(buttonVariants())}>Elegir otra práctica</Link>
      </main>
    );
  }

  const { item, mixed } = entry;
  const count = queue.length;
  const checked = verdict !== null;
  const right = verdict === "right";
  const isRetry = queue.slice(0, index).some((q) => q.item.id === item.id);
  // Al fallar: qué piezas estaban en su sitio y qué tipo de error fue.
  const result = checked && !right ? checkOrder(placed, item.tiles) : null;
  const bank = mixed.filter((t) => !placed.some((p) => p.id === t.id));

  const place = (tile: OrderTile) => {
    if (checked) return;
    touch();
    setPlaced([...placed, tile]);
  };
  const remove = (tile: OrderTile) => {
    if (checked) return;
    touch();
    setPlaced(placed.filter((p) => p.id !== tile.id));
  };

  const check = () => {
    if (checked || placed.length !== item.tiles.length) return;
    touch();
    const hit = isCorrect(placed, item.tiles);
    setVerdict(hit ? "right" : "wrong");
    if (!hit && !isRetry) {
      setFirstMisses([...firstMisses, item]);
      setQueue([...queue, entry]);
    }
    if (signedIn && !isRetry && !item.id.startsWith("n")) {
      sessionId.current ??= crypto.randomUUID();
      if (hit) {
        void markStudied({ sessionId: sessionId.current, senseId: item.id, activeMs: activeMs() });
      } else {
        void recordPracticeEvent({
          skill: "recognize",
          sessionId: sessionId.current,
          senseId: item.id,
          outcome: "wrong",
          rating: null,
          mistakes: 1,
          strokesTotal: null,
          failedStrokes: [],
          usedHelp: false,
          msToFirstAction: null,
          msTotal: clock() - startedAt.current,
          activeMs: activeMs(),
        });
      }
    }
  };

  const next = () => {
    touch();
    if (index === count - 1) {
      setFinished(true);
      return;
    }
    setIndex(index + 1);
    setPlaced([]);
    setVerdict(null);
  };

  const sentence = item.tiles.map((t) => t.zh).join("") + item.tail;

  if (finished) {
    const total = initial.length;
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
        <h1 className="text-3xl font-semibold">¡Listo!</h1>
        <p className="text-muted-foreground">
          {total - firstMisses.length} de {total} a la primera.
          {firstMisses.length > 0 ? " Estas conviene volver a verlas:" : ""}
        </p>
        {firstMisses.length > 0 && (
          <ul className="flex flex-col gap-2">
            {firstMisses.map((m) => (
              <li key={m.id} lang="zh-Hans" className="font-hanzi text-xl">{m.tiles.map((t) => t.zh).join("") + m.tail}</li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/estudiante?repaso=1&ejercicio=tarjeta" className={cn(buttonVariants())}>Repasar con tarjetas</Link>
          <Link href="/estudiante" className={cn(buttonVariants({ variant: "outline" }))}>Elegir otra práctica</Link>
          <Link href="/" className={cn(buttonVariants({ variant: "ghost" }))}>Volver al inicio</Link>
        </div>
      </main>
    );
  }

  // `fit`: solo tras fallar. Verde y ✓ si la pieza estaba en su sitio, rojo y ✗ si no (el color no es lo único que informa).
  const tileButton = (tile: OrderTile, onClick: () => void, label: string, fit?: boolean) => (
    <button
      key={tile.id}
      type="button"
      onClick={onClick}
      disabled={checked}
      aria-label={fit === undefined ? label : `${tile.zh}: ${fit ? "en su sitio" : "fuera de su sitio"}`}
      className={cn(
        "relative flex min-h-14 min-w-14 flex-col items-center justify-center rounded-xl border-2 border-border bg-card px-3 py-2 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-100",
        fit === true && "border-rating-3 bg-rating-3/15",
        fit === false && "border-destructive bg-destructive/15",
      )}
    >
      {fit !== undefined && (
        <span aria-hidden className={cn("absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full text-black", fit ? "bg-rating-3" : "bg-rating-1")}>
          {fit ? <Check className="size-3.5" /> : <X className="size-3.5" />}
        </span>
      )}
      {showPinyin && <span className="text-xs text-muted-foreground">{tile.pinyin}</span>}
      <span lang="zh-Hans" className="font-hanzi text-2xl">{tile.zh}</span>
    </button>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-2 px-4 py-3 sm:px-6">
        <Link href="/estudiante" className={cn(buttonVariants({ variant: "ghost" }))}>Salir</Link>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="line-clamp-2 text-center text-sm leading-tight text-muted-foreground">{title}</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-border" role="progressbar" aria-label="Avance de la práctica" aria-valuemin={0} aria-valuemax={count} aria-valuenow={index + 1}>
            <div className="h-full bg-primary transition-[width]" style={{ width: `${((index + 1) / count) * 100}%` }} />
          </div>
        </div>
        <span className="text-sm tabular-nums text-muted-foreground">{index + 1} / {count}</span>
        <Button variant={showPinyin ? "secondary" : "outline"} aria-pressed={showPinyin} onClick={() => setShowPinyin(!showPinyin)}>Pinyin</Button>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 overflow-y-auto px-4 pb-4 sm:px-6">
        <h1 className="text-lg font-medium">Ordena la frase</h1>
        {isRetry && !checked && <p className="-mt-4 text-sm font-medium text-primary">Otra vez, la fallaste antes</p>}
        <div className="rounded-xl border border-border bg-card px-4 py-6 text-center">
          <p className="text-xl">{item.es}</p>
        </div>
        <div
          aria-label="Tu frase"
          className={cn(
            "flex min-h-20 flex-wrap items-center gap-2 rounded-xl border-2 border-dashed p-3",
            !checked && "border-input",
            checked && right && "border-rating-3 bg-rating-3/10",
            checked && !right && "border-destructive bg-destructive/10",
          )}
        >
          {placed.length === 0 && <span className="w-full text-center text-sm text-muted-foreground">Toca las palabras en orden</span>}
          {placed.map((t, i) => tileButton(t, () => remove(t), `Quitar ${t.zh}`, result ? result.fits[i] : undefined))}
          {placed.length > 0 && item.tail && <span lang="zh-Hans" className="font-hanzi text-2xl text-muted-foreground">{item.tail}</span>}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2" aria-label="Palabras">
          {bank.map((t) => tileButton(t, () => place(t), `Poner ${t.zh}`))}
        </div>
        {!checked && <Button size="lg" disabled={placed.length !== item.tiles.length} onClick={check}>Comprobar</Button>}
      </main>
      {checked && (
        <FeedbackPanel xiaomo result={right ? "right" : "wrong"} title={right ? "¡Bien!" : "Era así"} actionLabel={index === count - 1 ? "Terminar" : "Siguiente"} onAction={next}>
          {result?.diagnosis && <p className="text-sm font-medium">{describeOrder(result.diagnosis)}</p>}
          <p lang="zh-Hans" className="font-hanzi text-2xl">{sentence}</p>
          <ToneText pinyin={item.tiles.map((t) => t.pinyin).join(" ")} colored className="text-lg" />
          <p className="text-sm text-muted-foreground">{item.es}</p>
          <Button variant="outline" className="mt-2" onClick={() => speakChinese(sentence)}><Volume2 aria-hidden /> Oír la frase</Button>
          {!right && <p className="mt-1 text-sm text-muted-foreground">Esta vuelve al final.</p>}
        </FeedbackPanel>
      )}
    </div>
  );
}

// Lo que falló, en una frase. Solo habla de posiciones: no explica la gramática.
function describeOrder(d: OrderDiagnosis): string {
  if (d.kind === "swap") return `«${d.a}» y «${d.b}» están cambiadas de sitio.`;
  if (d.kind === "moved") {
    if (d.after === null) return `«${d.tile}» va al principio, antes de «${d.before}».`;
    if (d.before === null) return `«${d.tile}» va al final, después de «${d.after}».`;
    return `«${d.tile}» va entre «${d.after}» y «${d.before}».`;
  }
  return `${d.wrong} de ${d.total} palabras estaban fuera de su sitio.${d.first ? ` La frase empieza por «${d.first}».` : ""}`;
}

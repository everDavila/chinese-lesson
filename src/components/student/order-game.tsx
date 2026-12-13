"use client";

import { useMemo, useState } from "react";
import { Check, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { checkOrder, isCorrect, scramble, type OrderDiagnosis, type OrderItem, type OrderTile } from "@/lib/order";
import { seedFrom, seededRng } from "@/lib/pairing";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { ToneText } from "./tone-text";
import { ANSWER_TONE } from "./practice/answer-tone";
import { PracticeBody, PracticeEmpty, PracticeFinished, PracticeFrame, PracticeHeader, firstTrySummary, nextLabel } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";

// Ejercicio «Ordenar»: se lee la frase en español y se ponen en orden las palabras
// de la frase en chino (se tocan para colocarlas y para quitarlas). Las frases no
// guardan segmentación: las parte el servidor con el catálogo y el pinyin (ver
// src/lib/order.ts). Es reconocimiento; el recorrido, el registro y los colores
// vienen de practice/. Aquí van las fichas, su corrección pieza a pieza y el
// diagnóstico del error.

type Entry = { item: OrderItem; mixed: OrderTile[] };
const itemOf = (entry: Entry) => entry.item;
const sentenceOf = (item: OrderItem) => item.tiles.map((t) => t.zh).join("") + item.tail;

export function OrderGame({ items, title, signedIn = false }: { items: OrderItem[]; title: string; signedIn?: boolean }) {
  const initial = useMemo<Entry[]>(() => {
    const rng = seededRng(seedFrom(items.map((i) => i.id).join(",")));
    return items.map((item) => ({ item, mixed: scramble(item.tiles, rng) }));
  }, [items]);
  const session = usePracticeSession({ initial, card: itemOf, signedIn });
  const [placed, setPlaced] = useState<OrderTile[]>([]);
  const [verdict, setVerdict] = useState<"right" | "wrong" | null>(null);
  const [showPinyin, setShowPinyin] = useState(false);

  const entry = session.question;
  if (!entry) return <PracticeEmpty title="No hay frases para ordenar" reason="Ordenar necesita frases de ejemplo de entre 3 y 8 palabras. Elige otra fuente." />;
  if (session.finished) {
    return (
      <PracticeFinished summary={firstTrySummary({ total: session.total, missed: session.firstMisses.length })}>
        {session.firstMisses.length > 0 && (
          <ul className="flex flex-col gap-2">
            {session.firstMisses.map((m) => <li key={m.id} lang="zh-Hans" className="font-hanzi text-xl">{sentenceOf(m)}</li>)}
          </ul>
        )}
      </PracticeFinished>
    );
  }

  const { item, mixed } = entry;
  const checked = verdict !== null;
  const right = verdict === "right";
  // Al fallar: qué piezas estaban en su sitio y qué tipo de error fue.
  const result = checked && !right ? checkOrder(placed, item.tiles) : null;
  const bank = mixed.filter((t) => !placed.some((p) => p.id === t.id));
  const sentence = sentenceOf(item);

  const place = (tile: OrderTile) => {
    if (checked) return;
    session.touch();
    setPlaced([...placed, tile]);
  };
  const remove = (tile: OrderTile) => {
    if (checked) return;
    session.touch();
    setPlaced(placed.filter((p) => p.id !== tile.id));
  };
  const check = () => {
    if (checked || placed.length !== item.tiles.length) return;
    const hit = isCorrect(placed, item.tiles);
    setVerdict(hit ? "right" : "wrong");
    session.answer(hit);
  };
  const next = () => {
    if (!session.next()) return;
    setPlaced([]);
    setVerdict(null);
  };

  // `fit`: solo tras fallar. Verde y ✓ si la pieza estaba en su sitio, rojo y ✗ si no (el color no es lo único que informa).
  const tileButton = (tile: OrderTile, onClick: () => void, label: string, fit?: boolean) => {
    const tone = fit === undefined ? null : ANSWER_TONE[fit ? "right" : "wrong"];
    return (
      <button
        key={tile.id}
        type="button"
        onClick={onClick}
        disabled={checked}
        aria-label={fit === undefined ? label : `${tile.zh}: ${fit ? "en su sitio" : "fuera de su sitio"}`}
        className={cn(
          "relative flex min-h-14 min-w-14 flex-col items-center justify-center rounded-xl border-2 border-border bg-card px-3 py-2 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-100",
          tone?.surface,
        )}
      >
        {tone && (
          <span aria-hidden className={cn("absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full", tone.solid)}>
            {fit ? <Check className="size-3.5" /> : <X className="size-3.5" />}
          </span>
        )}
        {showPinyin && <span className="text-xs text-muted-foreground">{tile.pinyin}</span>}
        <span lang="zh-Hans" className="font-hanzi text-2xl">{tile.zh}</span>
      </button>
    );
  };

  return (
    <PracticeFrame>
      <PracticeHeader title={title} index={session.index} count={session.count}>
        <Button variant={showPinyin ? "secondary" : "outline"} aria-pressed={showPinyin} onClick={() => setShowPinyin(!showPinyin)}>Pinyin</Button>
      </PracticeHeader>
      <PracticeBody prompt="Ordena la frase" retry={session.isRetry && !checked}>
        <div className="rounded-xl border border-border bg-card px-4 py-6 text-center">
          <p className="text-xl">{item.es}</p>
        </div>
        <div
          aria-label="Tu frase"
          className={cn(
            "flex min-h-20 flex-wrap items-center gap-2 rounded-xl border-2 border-dashed p-3",
            !checked && "border-input",
            checked && ANSWER_TONE[right ? "right" : "wrong"].surface,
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
      </PracticeBody>
      {checked && (
        <FeedbackPanel xiaomo result={right ? "right" : "wrong"} title={right ? "¡Bien!" : "Era así"} actionLabel={nextLabel(session.isLast)} onAction={next}>
          {result?.diagnosis && <p className="text-sm font-medium">{describeOrder(result.diagnosis)}</p>}
          <p lang="zh-Hans" className="font-hanzi text-2xl">{sentence}</p>
          <ToneText pinyin={item.tiles.map((t) => t.pinyin).join(" ")} colored className="text-lg" />
          <p className="text-sm text-muted-foreground">{item.es}</p>
          <Button variant="outline" className="mt-2" onClick={() => speakChinese(sentence)}><Volume2 aria-hidden /> Oír la frase</Button>
          {!right && <p className="mt-1 text-sm text-muted-foreground">Esta vuelve al final.</p>}
        </FeedbackPanel>
      )}
    </PracticeFrame>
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

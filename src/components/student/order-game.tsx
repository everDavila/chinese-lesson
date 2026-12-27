"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import { checkOrder, isCorrect, scramble, type OrderDiagnosis, type OrderItem, type OrderTile } from "@/lib/order";
import { seedFrom, seededRng } from "@/lib/pairing";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { ToneText } from "./tone-text";
import { ANSWER_TONE } from "./practice/answer-tone";
import { itemsById, PracticeResults } from "./practice/practice-results";
import { PracticeBody, PracticeEmpty, PracticeFrame, PracticeHeader, nextLabel } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";
import { PinyinToggle } from "./practice/word-result";
import { rescramble } from "@/lib/reorder";

// Ejercicio «Ordenar»: se lee la frase en español y se ponen en orden las palabras
// de la frase en chino (se tocan para colocarlas y para quitarlas). Las frases no
// guardan segmentación: las parte el servidor con el catálogo y el pinyin (ver
// src/lib/order.ts). Es reconocimiento; el recorrido, el registro y los colores
// vienen de practice/. Aquí van las fichas, su corrección pieza a pieza y el
// diagnóstico del error.
// Feedback: al fallar, tu frase se queda (en rojo, pieza por pieza) y debajo, en «Era así»,
// las mismas piezas bajan una a una desde tu frase hasta su sitio. El panel solo dice el
// resultado.

type Entry = { item: OrderItem; mixed: OrderTile[] };
const itemOf = (entry: Entry) => entry.item;
const sentenceOf = (item: OrderItem) => item.tiles.map((t) => t.zh).join("") + item.tail;

export function OrderGame({ items, lesson, signedIn = false, seed = 0 }: { items: OrderItem[]; lesson: Lesson; signedIn?: boolean; seed?: number }) {
  const initial = useMemo<Entry[]>(() => {
    const rng = seededRng(seedFrom(items.map((i) => i.id).join(",")) + seed);
    return items.map((item) => ({ item, mixed: scramble(item.tiles, rng) }));
  }, [items, seed]);
  const session = usePracticeSession({
    initial,
    card: itemOf,
    signedIn,
    exercise: "ordenar",
    reorder: (e) => ({ ...e, mixed: rescramble(e.mixed, (tiles) => tiles.every((t, i) => t.id === i)) }),
  });
  const [placed, setPlaced] = useState<OrderTile[]>([]);
  const [verdict, setVerdict] = useState<"right" | "wrong" | null>(null);
  const [showPinyin, setShowPinyin] = useState(false);
  const placedRow = useRef<HTMLDivElement>(null);

  const entry = session.question;
  if (!entry) return <PracticeEmpty title="No hay frases para ordenar" reason="Ordenar necesita frases de ejemplo de entre 3 y 8 palabras. Elige otra fuente." />;
  if (session.finished) {
    return (
      <PracticeResults
        {...session.results}
        rows={session.cards.map((c) => ({ id: c.id, hanzi: sentenceOf(c), meaning: c.es, wide: true }))}
        items={itemsById(lesson)}
        nouns={["frase", "frases"]}
      />
    );
  }

  const { item, mixed } = entry;
  const checked = verdict !== null;
  const right = verdict === "right";
  // Al fallar: qué piezas estaban en su sitio y qué tipo de error fue.
  const result = checked && !right ? checkOrder(placed, item.tiles, item.others) : null;
  const bank = mixed.filter((t) => !placed.some((p) => p.id === t.id));
  const sentence = sentenceOf(item);
  // Acertó con otro orden válido: se le enseña también el de la frase original.
  const otherOrder = right && placed.some((t, i) => t.zh !== item.tiles[i]?.zh);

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
    const hit = isCorrect(placed, item.tiles, item.others);
    setVerdict(hit ? "right" : "wrong");
    session.answer(hit, { kind: "order", chosen: placed.map((p) => p.zh).join(" "), expected: item.tiles.map((p) => p.zh).join(" ") });
  };
  const next = () => {
    session.next();
    setPlaced([]);
    setVerdict(null);
  };

  // `fit`: solo tras fallar. Verde y ✓ si la pieza estaba en su sitio, rojo y ✗ si no (el color no es lo único que informa).
  const tileButton = (tile: OrderTile, onClick: () => void, label: string, fit?: boolean) => {
    const tone = fit === undefined ? null : ANSWER_TONE[fit ? "right" : "wrong"];
    return (
      <button
        key={tile.id}
        data-order-tile={tile.id}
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
      <PracticeHeader title={session.reinforcing ? "Frases para reforzar" : lesson.title} index={session.index} count={session.count}>
        <PinyinToggle on={showPinyin} onChange={setShowPinyin} />
      </PracticeHeader>
      <PracticeBody prompt="Ordena la frase">
        <div className="rounded-xl border border-border bg-card px-4 py-6 text-center">
          <p className="text-xl">{item.es}</p>
        </div>
        {checked && !right && <p className={cn("-mb-4 text-xs font-semibold tracking-[0.12em] uppercase", ANSWER_TONE.wrong.text)}>Tu orden</p>}
        <div
          ref={placedRow}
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
          {checked && right && <PlayButton sentence={sentence} />}
        </div>
        {checked && !right ? (
          <OrderAnswer
            key={`${session.index}-${item.id}`}
            tiles={result?.answer ?? item.tiles}
            tail={item.tail}
            sentence={result ? result.answer.map((t) => t.zh).join("") + item.tail : sentence}
            source={placedRow}
            explanation={result?.diagnosis ? describeOrder(result.diagnosis) : null}
          />
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-2" aria-label="Palabras">
            {bank.map((t) => tileButton(t, () => place(t), `Poner ${t.zh}`))}
          </div>
        )}
        {!checked && <Button size="lg" disabled={placed.length !== item.tiles.length} onClick={check}>Comprobar</Button>}
      </PracticeBody>
      {checked && (
        <FeedbackPanel
          result={right ? "right" : "wrong"}
          title={right ? "¡Bien!" : "No era así"}
          actionLabel={nextLabel(session.isLast)}
          onAction={next}
          report={{
            signedIn,
            target: {
              exercise: "ordenar",
              itemId: item.id,
              question: `Ordena la frase: ${item.es}`,
              expected: sentence,
              answer: placed.map((t) => t.zh).join(" ") + item.tail,
              correct: right,
            },
          }}
        >
          {otherOrder && (
            <p className="text-sm">
              Tu orden también vale. La frase original: <span lang="zh-Hans" className="inline-block font-hanzi text-base">{sentence}</span>
            </p>
          )}
        </FeedbackPanel>
      )}
    </PracticeFrame>
  );
}

function PlayButton({ sentence }: { sentence: string }) {
  return (
    <Button size="icon-lg" className="ml-auto rounded-full" aria-label="Oír la frase" onClick={() => speakChinese(sentence)}>
      <Volume2 aria-hidden />
    </Button>
  );
}

// «Era así»: las piezas en su orden. Cada una sale de donde la pusiste en tu frase y baja a
// su sitio, una tras otra (unos 1,2 s en total). Tocar la fila lo salta; con movimiento
// reducido aparece ya armada. Al terminar la fila se pone verde y salen el audio y el porqué.
function OrderAnswer({
  tiles,
  tail,
  sentence,
  source,
  explanation,
}: {
  tiles: OrderTile[];
  tail: string;
  sentence: string;
  source: React.RefObject<HTMLDivElement | null>;
  explanation: string | null;
}) {
  const row = useRef<HTMLDivElement>(null);
  const animations = useRef<Animation[]>([]);
  const [done, setDone] = useState(false);

  useLayoutEffect(() => {
    const target = row.current;
    const from = source.current;
    if (!target || !from || typeof target.animate !== "function" || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDone(true);
      return;
    }
    const step = tiles.length > 1 ? Math.min(220, 600 / (tiles.length - 1)) : 0;
    const list = tiles.flatMap((tile, i) => {
      const el = target.querySelector<HTMLElement>(`[data-answer-tile="${CSS.escape(String(tile.id))}"]`);
      const origin = from.querySelector<HTMLElement>(`[data-order-tile="${CSS.escape(String(tile.id))}"]`);
      if (!el || !origin) return [];
      const a = origin.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      const dx = a.left + a.width / 2 - (b.left + b.width / 2);
      const dy = a.top + a.height / 2 - (b.top + b.height / 2);
      return [
        el.animate(
          [
            { transform: `translate(${dx}px, ${dy}px)`, opacity: 0 },
            { transform: `translate(${dx}px, ${dy - 6}px) scale(1.06)`, opacity: 1, offset: 0.15 },
            { transform: "translate(0, 3px) scale(1.02)", offset: 0.85 },
            { transform: "none", opacity: 1 },
          ],
          { duration: 550, delay: 150 + i * step, easing: "ease-in-out", fill: "backwards" },
        ),
      ];
    });
    animations.current = list;
    let alive = true;
    Promise.all(list.map((an) => an.finished))
      .then(() => alive && setDone(true))
      .catch(() => {});
    return () => {
      alive = false;
      list.forEach((an) => an.cancel());
    };
  }, [tiles, source]);

  const skip = () => {
    if (!done) animations.current.forEach((an) => an.finish());
  };

  return (
    <section aria-label="Era así" className="flex flex-col gap-3">
      <p className="-mb-1 text-xs font-semibold tracking-[0.12em] text-tone-2 uppercase">Era así</p>
      <div
        ref={row}
        onClick={skip}
        className={cn(
          "flex min-h-20 flex-wrap items-center gap-2 rounded-xl border-2 p-3 transition-colors duration-300",
          done ? ANSWER_TONE.right.surface : "border-dashed border-border",
        )}
      >
        {tiles.map((t) => (
          <span
            key={t.id}
            data-answer-tile={t.id}
            className="flex min-h-14 min-w-14 flex-col items-center justify-center rounded-xl border-2 border-border bg-card px-3 py-2"
          >
            <ToneText pinyin={t.pinyin} colored className="text-xs" />
            <span lang="zh-Hans" className="font-hanzi text-2xl">{t.zh}</span>
          </span>
        ))}
        {tail && <span lang="zh-Hans" className="font-hanzi text-2xl text-muted-foreground">{tail}</span>}
      </div>
      {done && (
        <div className="flex animate-in items-center gap-3 fade-in">
          <p className="flex-1 text-[15px]">{explanation}</p>
          <PlayButton sentence={sentence} />
        </div>
      )}
    </section>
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

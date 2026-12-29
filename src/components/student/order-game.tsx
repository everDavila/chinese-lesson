"use client";

import "./order-game.css";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { splitMeaning } from "@/lib/choose-text";
import type { Lesson } from "@/lib/lesson-types";
import { checkOrder, isCorrect, orderWhy, scramble, writeOrder, type OrderDiagnosis, type OrderItem, type OrderTile } from "@/lib/order";
import { seedFrom, seededRng } from "@/lib/pairing";
import { rescramble } from "@/lib/reorder";
import { FeedbackPanel } from "./feedback-panel";
import { ToneText } from "./tone-text";
import { MixedText, NotebookSay } from "./practice/notebook";
import { itemsById, PracticeResults } from "./practice/practice-results";
import { PracticeActionBar, PracticeEmpty, PracticeFrame, PracticeHeader, nextLabel } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";
import { PinyinToggle } from "./practice/word-result";

// Ejercicio «Ordenar»: se lee la frase en español y se escribe en chino tocando sus palabras. Las
// frases no guardan segmentación: las parte el servidor con el catálogo y el pinyin (ver
// src/lib/order.ts). Es reconocimiento; el recorrido, el registro y los colores vienen de practice/.
// Sobre la hoja de cuaderno (D36): la frase va en un renglón con cursor y cada palabra tiene abajo su
// casilla fija, que queda vacía al usarla: nada salta. Al fallar, en rojo solo las palabras que hay
// que mover; esas viajan a su sitio en la respuesta, que ocupa las casillas ya vacías, con el porqué.

type Entry = { item: OrderItem; mixed: OrderTile[] };
type Vars = React.CSSProperties & Record<`--${string}`, string | number>;
const vars = (v: Vars) => v;
const itemOf = (entry: Entry) => entry.item;
const sentenceOf = (item: OrderItem) => writeOrder(item.tiles, item.tail).join("");

/** De dónde sale cada palabra que va a cambiar de sitio y adónde llega (atributos data-ord-*). */
type Flight = { ids: readonly number[]; to: "bank" | "line" | "answer"; from: Map<number, { x: number; y: number; size: number }>; ms: number; delay: number };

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
  // Dónde entra la siguiente palabra: al final, o en el hueco de la última que se quitó.
  const [cursor, setCursor] = useState(0);
  const [checked, setChecked] = useState(false);
  const [showPinyin, setShowPinyin] = useState(false);
  const sheet = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const flight = useRef<Flight | null>(null);

  const glyph = (where: Flight["to"], id: number) => sheet.current?.querySelector<HTMLElement>(`[data-ord-${where}="${id}"] .ord-zh`);
  /** Antes de cambiar el estado: anota de dónde sale cada palabra. */
  const depart = (ids: readonly number[], where: Flight["to"], to: Flight["to"], ms: number, delay = 0) => {
    const from: Flight["from"] = new Map();
    for (const id of ids) {
      const e = glyph(where, id);
      if (!e) continue;
      const r = e.getBoundingClientRect();
      from.set(id, { x: r.left + r.width / 2, y: r.top + r.height / 2, size: parseFloat(getComputedStyle(e).fontSize) });
    }
    flight.current = { ids, to, from, ms, delay };
  };

  useLayoutEffect(() => {
    const f = flight.current;
    flight.current = null;
    if (!f || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    f.ids.forEach((id, k) => {
      const e = glyph(f.to, id);
      const a = f.from.get(id);
      if (!e || !a) return;
      const b = e.getBoundingClientRect();
      const move = `translate(${a.x - b.left - b.width / 2}px, ${a.y - b.top - b.height / 2}px) scale(${a.size / parseFloat(getComputedStyle(e).fontSize)})`;
      e.animate([{ transform: move }, { transform: "none" }], { duration: f.ms, delay: f.delay && f.delay + k * 90, fill: "backwards", easing: "cubic-bezier(.2,.7,.2,1)" });
    });
  }, [placed, checked]);

  // «Comprobar» desaparece al usarlo: el foco pasa a «Siguiente», que ocupa su sitio.
  useLayoutEffect(() => {
    if (checked) panel.current?.querySelector<HTMLElement>("button:last-of-type")?.focus({ preventScroll: true });
  }, [checked]);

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
  const right = checked && isCorrect(placed, item.tiles, item.others);
  const result = checked && !right ? checkOrder(placed, item.tiles, item.others, item.note) : null;
  const sentence = sentenceOf(item);
  // Acertó con otro orden válido: se le enseña también el de la frase original.
  const otherOrder = right && placed.some((t, i) => t.zh !== item.tiles[i].zh);
  const answer = right ? placed : (result?.answer ?? item.tiles);
  const written = writeOrder(answer, item.tail);
  const cols = item.tiles.length <= 4 ? 2 : item.tiles.length <= 6 ? 3 : 4;

  const place = (tile: OrderTile) => {
    if (checked || placed.includes(tile)) return;
    session.touch();
    depart([tile.id], "bank", "line", 170);
    setPlaced([...placed.slice(0, cursor), tile, ...placed.slice(cursor)]);
    setCursor(cursor + 1);
  };
  const remove = (tile: OrderTile) => {
    if (checked) return;
    session.touch();
    depart([tile.id], "line", "bank", 170);
    setPlaced(placed.filter((p) => p !== tile));
    setCursor(placed.indexOf(tile));
    // El botón que se quitó ya no existe: el foco sigue a la palabra hasta su casilla.
    sheet.current?.querySelector<HTMLElement>(`[data-ord-bank="${tile.id}"]`)?.focus({ preventScroll: true });
  };
  const check = () => {
    if (checked || placed.length !== item.tiles.length) return;
    const hit = isCorrect(placed, item.tiles, item.others);
    if (!hit) {
      const { moved, answer: goal } = checkOrder(placed, item.tiles, item.others, item.note);
      depart(goal.filter((t) => moved.has(t.id)).map((t) => t.id), "line", "answer", 480, 250);
    }
    setChecked(true);
    session.answer(hit, { kind: "order", chosen: placed.map((p) => p.zh).join(" "), expected: item.tiles.map((p) => p.zh).join(" ") });
  };
  const next = () => {
    session.next();
    setPlaced([]);
    setCursor(0);
    setChecked(false);
  };

  const caret = !checked && <span className="ord-cursor" aria-hidden />;
  const tail = item.tail && <span lang="zh-Hans" className="ord-tail">{item.tail}</span>;
  
  return (
    <PracticeFrame>
      <PracticeHeader title={session.reinforcing ? "Frases para reforzar" : lesson.title} index={session.index} count={session.count} notebook>
        <PinyinToggle on={showPinyin} onChange={setShowPinyin} />
      </PracticeHeader>
      <main ref={sheet} className="cua ord">
        <h1 className="sr-only">Ordena la frase</h1>
        <section className="cua-ask ord-ask">
          <p className="ord-es">{item.es}</p>
          <div className="ord-lines">
            {/* La frase completa, invisible: reserva los renglones que harán falta (con pinyin, que puede ser más ancho), y nada se mueve al escribir. */}
            <div className="ord-line invisible" aria-hidden inert>
              {item.tiles.map((t) => <span key={t.id} className="ord-word"><span className="ord-py">{t.pinyin}</span><span className="ord-zh">{t.zh}</span></span>)}
            </div>
            <div className="ord-line" role="group" aria-label="Tu frase" onClick={() => setCursor(placed.length)}>
              {placed.length === 0 && <span className="ord-hint">Toca las palabras en orden</span>}
              {placed.map((t, i) => {
                const wrong = result?.moved.has(t.id) ?? false;
                return (
                  <span key={t.id} className="contents">
                    {cursor === i && caret}
                    <button
                      type="button"
                      className="ord-word"
                      data-ord-line={t.id}
                      data-move={wrong || undefined}
                      disabled={checked}
                      aria-label={checked ? `${t.zh}${wrong ? ": va en otro sitio" : ""}` : `Quitar ${t.zh}`}
                      onClick={(e) => { e.stopPropagation(); remove(t); }}
                    >
                      {wrong && <span className="ord-x" aria-hidden><X strokeWidth={3.5} /></span>}
                      {showPinyin && <span lang="zh-Latn" className="ord-py">{t.pinyin}</span>}
                      <span lang="zh-Hans" className="ord-zh">{t.zh}</span>
                    </button>
                  </span>
                );
              })}
              {cursor === placed.length && caret}
              {placed.length === item.tiles.length && tail}
            </div>
          </div>
        </section>
        <div className="ord-low">
          {checked ? (
            <section className="ord-answer" aria-label={right ? "La frase" : "Era así"}>
              <p className="ord-right">
                {answer.map((t, i) => (
                  <span key={t.id} data-ord-answer={t.id} data-move={result?.moved.has(t.id) || undefined}>
                    <ToneText pinyin={t.pinyin} colored className="ord-py" />
                    <span lang="zh-Hans" className="ord-zh">{written[i]}</span>
                  </span>
                ))}
              </p>
              <NotebookSay text={written.join("")} label="Oír la frase" />
              <p className="ord-why">
                {result ? (
                  <MixedText text={orderWhy(item.note, placed, result) ?? (result.diagnosis ? describeOrder(result.diagnosis) : "")} />
                ) : otherOrder ? (
                  <MixedText text={`También vale. La frase original: ${sentence}`} />
                ) : (
                  <MixedText text={`${item.hanzi} · ${splitMeaning(item.meaning).main}`} />
                )}
              </p>
            </section>
          ) : (
            <ul className="ord-bank" aria-label="Palabras" style={vars({ "--cols": cols, "--max": Math.max(2, ...item.tiles.map((t) => Array.from(t.zh).length)) })}>
              {mixed.map((t) => {
                const used = placed.includes(t);
                return (
                  <li key={t.id}>
                    <button type="button" className="ord-tile" data-ord-bank={t.id} aria-disabled={used || undefined} aria-label={used ? `${t.zh}, ya puesta` : `Poner ${t.zh}`} onClick={() => place(t)}>
                      {showPinyin && <span lang="zh-Latn" className="ord-py">{t.pinyin}</span>}
                      <span lang="zh-Hans" className="ord-zh">{t.zh}</span>
                    </button>
                  </li>
                );
              })}
              {Array.from({ length: cols * 2 - mixed.length }, (_, i) => <li key={`v${i}`} aria-hidden />)}
            </ul>
          )}
        </div>
      </main>
      <div ref={panel} className="contents">
        {checked ? (
          <FeedbackPanel
            compact
            result={right ? "right" : "wrong"}
            title={right ? "¡Bien!" : <span className="text-xl font-semibold">No era así</span>}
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
          />
        ) : (
          <PracticeActionBar notebook>
            <Button className="h-13 flex-1 px-5 text-base font-semibold lg:ml-auto lg:min-w-50 lg:flex-none" disabled={placed.length !== item.tiles.length} onClick={check}>Comprobar</Button>
          </PracticeActionBar>
        )}
      </div>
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
  return `${d.wrong} de ${d.total} palabras van en otro sitio.${d.first ? ` La frase empieza por «${d.first}».` : ""}`;
}

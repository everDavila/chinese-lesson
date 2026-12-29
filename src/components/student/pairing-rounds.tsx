"use client";

import "./pairing-rounds.css";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { alignMatch, layoutRound, rowMeaning, seededRng, tap, type PairCard, type Pick } from "@/lib/pairing";
import { speakChinese } from "@/lib/speech";
import { FeedbackPanel } from "./feedback-panel";
import { muteStore } from "./ficha-estudio";
import { ExampleSentence, type Example } from "./practice/example-sentence";
import { MixedText, NotebookSay } from "./practice/notebook";
import { nextLabel, PracticeActionBar, PracticeFrame, PracticeHeader } from "./practice/practice-shell";
import { PinyinToggle } from "./practice/word-result";

// El tablero de Emparejar (D41): una tabla de cuaderno, el hanzi a la izquierda y el significado a la derecha,
// en renglones de alto fijo. Sobra un significado, para que la última pareja no salga por descarte. Debajo, un
// solo sitio para lo que se aprende en cada toque: qué no es, la pista o la oración de la palabra acertada.
// La ronda resuelta queda a la vista hasta tocar «Siguiente». Lo usan la práctica y «Reforzar»; qué se guarda
// y qué viene después lo decide PairingGame.

type Side = "left" | "right";
type Vars = React.CSSProperties & Record<`--${string}`, string | number>;
const sizeOf = (text: string) => (text.length > 40 ? "xlong" : text.length > 22 ? "long" : undefined);

export function PairingRounds({ rounds, spares, examples, seed, title, showPinyin, onShowPinyin, onMatch, onComplete }: {
  rounds: readonly PairCard[][];
  /** El significado que sobra en cada ronda, si hay. */
  spares: readonly (PairCard | null)[];
  examples: ReadonlyMap<string, Example | undefined>;
  seed: number;
  title: string;
  showPinyin: boolean;
  onShowPinyin: (on: boolean) => void;
  /** Una palabra emparejada: con cuántos fallos y si se usó la pista. */
  onMatch?: (card: PairCard, mistakes: number, hinted: boolean) => void;
  /** Todas las rondas hechas: ids de las falladas o resueltas con pista. */
  onComplete: (weak: ReadonlySet<string>) => void;
}) {
  const layouts = useMemo(() => rounds.map((r, i) => layoutRound(r, seededRng(seed + i), spares[i])), [rounds, spares, seed]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [pick, setPick] = useState<Pick>(null);
  const [matched, setMatched] = useState<ReadonlySet<string>>(new Set());
  const [mistakes, setMistakes] = useState<Readonly<Record<string, number>>>({});
  const [hinted, setHinted] = useState<ReadonlySet<string>>(new Set());
  const [hintVisible, setHintVisible] = useState(false);
  // La pareja fallada se queda marcada hasta el siguiente toque.
  const [wrong, setWrong] = useState<Readonly<Record<Side, string>> | null>(null);
  const [last, setLast] = useState<PairCard | null>(null);
  // Orden de la columna derecha por ronda, una vez que los aciertos movieron significados (ver alignMatch).
  const [rightOrders, setRightOrders] = useState<Readonly<Record<number, string[]>>>({});
  const rightEls = useRef(new Map<string, HTMLElement>());
  // Dónde estaba cada significado antes de reordenar: el efecto lo desliza desde ahí (FLIP).
  const slideFrom = useRef<Map<string, DOMRect> | null>(null);
  const header = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const round = rounds[roundIndex];
  const spare = spares[roundIndex];
  const { left, right: firstRight } = layouts[roundIndex];
  const right = (rightOrders[roundIndex] ?? firstRight.map((c) => c.id)).map((id) => firstRight.find((c) => c.id === id)!);
  const done = round.every((c) => matched.has(c.id));
  const total = rounds.reduce((n, r) => n + r.length, 0);
  const hint = hintVisible && pick ? right.find((c) => c.id === pick.id) : undefined;

  useLayoutEffect(() => {
    const before = slideFrom.current;
    slideFrom.current = null;
    if (!before || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const [id, el] of rightEls.current) {
      const dy = (before.get(id)?.top ?? 0) - el.getBoundingClientRect().top;
      if (!before.has(id) || !dy) continue;
      el.animate([{ transform: `translateY(${dy}px)` }, { transform: "translateY(0)" }], { duration: 260, easing: "cubic-bezier(0.2, 0, 0, 1)" });
    }
  }, [rightOrders]);
  useLayoutEffect(() => {
    if (roundIndex === 0) return;
    header.current?.scrollIntoView({ block: "start" });
    header.current?.focus({ preventScroll: true });
  }, [roundIndex]);
  // Ronda resuelta: no queda nada que tocar en la tabla, el foco pasa a «Siguiente».
  useLayoutEffect(() => {
    if (done) panel.current?.querySelector<HTMLElement>("button:last-of-type")?.focus({ preventScroll: true });
  }, [done]);

  const advance = () => {
    if (roundIndex === rounds.length - 1) return onComplete(new Set([...Object.keys(mistakes), ...hinted]));
    setRoundIndex(roundIndex + 1);
    setPick(null);
    setLast(null);
  };

  const press = (side: Side, card: PairCard) => {
    if (matched.has(card.id) || done) return;
    if (side === "left" && !muteStore.snapshot()) speakChinese(card.hanzi);
    // Tras un fallo, volver a tocar la misma la deja elegida: no la suelta.
    const again = !!wrong && pick?.side === side && pick.id === card.id;
    const result = again ? { pick } : tap(pick, side, card.id);
    setWrong(null);
    setHintVisible(false);
    if ("mistake" in result && result.mistake && pick) {
      // El fallo es de la palabra del primer toque, salvo que sea la que sobra: esa no se practica.
      const blame = result.mistake === spare?.id ? card.id : result.mistake;
      setMistakes({ ...mistakes, [blame]: (mistakes[blame] ?? 0) + 1 });
      setWrong(side === "left" ? { left: card.id, right: pick.id } : { left: pick.id, right: card.id });
      return;
    }
    setPick(result.pick);
    if (!("matched" in result) || !result.matched) return;
    const order = alignMatch(left, right.map((c) => c.id), card.id);
    if (order.some((id, i) => id !== right[i].id)) {
      slideFrom.current = new Map([...rightEls.current].map(([id, el]) => [id, el.getBoundingClientRect()]));
      setRightOrders({ ...rightOrders, [roundIndex]: order });
    }
    const word = round.find((c) => c.id === card.id)!;
    setMatched(new Set([...matched, word.id]));
    setLast(word);
    onMatch?.(word, mistakes[word.id] ?? 0, hinted.has(word.id));
  };

  const showHint = () => {
    if (!pick) return;
    setWrong(null);
    setHintVisible(true);
    if (pick.id !== spare?.id) setHinted(new Set([...hinted, pick.id]));
  };

  const stateOf = (side: Side, card: PairCard) => (wrong?.[side] === card.id ? "wrong" : hint?.id === card.id && pick?.side !== side ? "hint" : undefined);
  const cell = (side: Side, card: PairCard, children: React.ReactNode) => {
    const state = stateOf(side, card);
    const ok = matched.has(card.id);
    return (
      <button
        key={`${side}-${card.id}`}
        ref={side === "right" ? (el) => { if (el) rightEls.current.set(card.id, el); else rightEls.current.delete(card.id); } : undefined}
        type="button"
        className={side === "left" ? "par-zh" : "par-es"}
        lang={side === "left" ? "zh-Hans" : "es"}
        data-state={state}
        aria-pressed={!wrong && pick?.side === side && pick.id === card.id}
        disabled={ok || done}
        onClick={() => press(side, card)}
      >
        {children}
        {state === "wrong" && <span className="par-mark" aria-hidden><X strokeWidth={4} /></span>}
        {ok && side === "right" && <span className="par-mark" aria-hidden><Check strokeWidth={4} /></span>}
      </button>
    );
  };
  const word = (card: PairCard, pinyin: boolean) => (
    <>
      {pinyin && card.pinyin && <i lang="zh-Latn">{card.pinyin}</i>}
      <b style={{ "--n": Array.from(card.hanzi).length } as Vars}>{card.hanzi}</b>
    </>
  );
  const nameOf = (id: string) => rowMeaning(right.find((c) => c.id === id)!.meaning).main;

  const example = last && examples.get(last.id);
  let note: React.ReactNode;
  if (wrong) {
    const missed = left.find((c) => c.id === wrong.left)!;
    note = (
      <div className="cua-line">
        <p><MixedText text={`${missed.hanzi} no es «${nameOf(wrong.right)}».`} /> Prueba con otro.</p>
        <NotebookSay text={missed.hanzi} label={`Oír ${missed.hanzi}`} />
      </div>
    );
  } else if (hint) {
    note = <p>{hint.id === spare?.id ? `Pista: «${nameOf(hint.id)}» es el que sobra.` : <MixedText text={`Pista: ${hint.hanzi} es «${nameOf(hint.id)}».`} />}</p>;
  } else if (last && example) {
    note = <ExampleSentence key={last.id} word={{ ...last, pinyin: last.pinyin ?? "" }} sentence={example} notebook />;
  } else if (last) {
    note = <p><MixedText text={`${last.hanzi}${last.pinyin ? ` ${last.pinyin}` : ""} es «${nameOf(last.id)}».`} /></p>;
  } else {
    note = <p>Une cada palabra con su significado.{spare && " Uno sobra."}</p>;
  }

  return (
    <PracticeFrame>
      <PracticeHeader
        headerRef={header}
        label={`Ronda ${roundIndex + 1} de ${rounds.length}`}
        title={title}
        index={matched.size}
        count={total}
        progress={{ value: matched.size, max: total, label: "Palabras emparejadas" }}
        segments={rounds.map((r) => r.filter((c) => matched.has(c.id)).length / r.length)}
        notebook
      >
        <PinyinToggle on={showPinyin} onChange={onShowPinyin} />
      </PracticeHeader>
      <main className="cua par" style={{ "--rows": right.length } as Vars}>
        <h1 className="sr-only">Une cada palabra con su significado</h1>
        <ul key={roundIndex}>
          {right.map((meaning, i) => {
            const mine = left[i] as PairCard | undefined;
            const { main, rest } = rowMeaning(meaning.meaning);
            return (
              <li key={mine?.id ?? "sobra"} data-ok={(mine && matched.has(mine.id)) || undefined} data-spare={(done && !mine) || undefined}>
                {mine ? cell("left", mine, word(mine, showPinyin || matched.has(mine.id))) : <span className="par-zh" lang="zh-Hans">{done && word(meaning, true)}</span>}
                {cell("right", meaning, (
                  <>
                    <b data-size={sizeOf(main)}>{main}</b>
                    {rest && sizeOf(main) !== "xlong" && <small>{rest}</small>}
                  </>
                ))}
              </li>
            );
          })}
        </ul>
        <section className="par-note" role="status" aria-live="polite">{note}</section>
      </main>
      <div ref={panel} className="contents">
        {done ? (
          <FeedbackPanel compact result="right" title={roundIndex === rounds.length - 1 ? `¡Las ${total}!` : "Ronda completa"} actionLabel={nextLabel(roundIndex === rounds.length - 1)} onAction={advance} />
        ) : (
          <PracticeActionBar notebook>
            <Button variant="outline" className="h-13 flex-1 text-base font-semibold lg:ml-auto lg:max-w-50" disabled={!pick} onClick={showHint}>Pista</Button>
          </PracticeActionBar>
        )}
      </div>
    </PracticeFrame>
  );
}

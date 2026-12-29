"use client";

import "./pinyin-game.css";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, currentTone, judgePinyin, setLastTone, squash, typePinyin, type PinyinCard, type PinyinResult, type PinyinSyllable } from "@/lib/pinyin-answer";
import { FeedbackPanel } from "./feedback-panel";
import { ExampleSentence, pickExample } from "./practice/example-sentence";
import { MixedText, NotebookCells, NotebookSay } from "./practice/notebook";
import { itemsById, PracticeResults, REINFORCE_TITLE } from "./practice/practice-results";
import { PracticeEmpty, PracticeFrame, PracticeHeader, nextLabel } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";

// Ejercicio «Pinyin»: se ve la palabra (y su significado, por si hay homógrafos) y se escribe su pinyin.
// Es reconocimiento; el recorrido, el registro y los colores vienen de practice/.
// Sobre la hoja de cuaderno (D39): se escribe en el renglón de cuatro líneas de los cuadernos chinos
// (四线三格), con el tono en botones encima del teclado o con números («ni3»). Al fallar, en rojo solo la
// sílaba que falló, con la correcta justo debajo y el motivo. El pinyin va en tinta, sin color por tono,
// para que el rojo solo diga «fallaste». Letras bien con el tono mal cuenta como fallo, pero lo avisa.

const identity = (card: PinyinCard) => card;
const TONES = [["ā", "1.er tono"], ["á", "2.º tono"], ["ǎ", "3.er tono"], ["à", "4.º tono"]] as const;
type Tone = 1 | 2 | 3 | 4;
type Vars = React.CSSProperties & Record<`--${string}`, string | number>;
const vars = (v: Vars) => v;
/** Tocar un tono no le quita el foco al campo: el teclado del teléfono sigue abierto. */
const keepFocus = (e: React.SyntheticEvent) => e.preventDefault();

export function PinyinGame({ lesson, signedIn = false }: { lesson: Lesson; signedIn?: boolean }) {
  const initial = useMemo<PinyinCard[]>(
    () =>
      buildQuestions(
        lesson.items.map((it, i) => {
          const sense = it.word.senses[it.senseIndex];
          return { id: it.senseId ?? `n${i}`, hanzi: it.word.hanzi, pinyin: sense?.pinyin ?? "", meaning: sense?.meaning.es ?? "" };
        }),
      ),
    [lesson],
  );
  // La oración de cada palabra, para mostrarla al responder (regla: siempre en contexto).
  const examples = useMemo(() => new Map(lesson.items.map((it, i) => [it.senseId ?? `n${i}`, pickExample(it.word.senses[it.senseIndex]?.sentences)])), [lesson]);
  const session = usePracticeSession({ initial, card: identity, signedIn, exercise: "pinyin" });
  const [typed, setTyped] = useState("");
  // Los botones de tono actúan sobre la sílaba donde está el cursor, no siempre sobre la última.
  const [caret, setCaret] = useState(0);
  const [result, setResult] = useState<PinyinResult | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const moveTo = useRef<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);

  // Al cambiar «hao3» por «hǎo», el cursor se queda donde estaba.
  useLayoutEffect(() => {
    if (moveTo.current !== null) input.current?.setSelectionRange(moveTo.current, moveTo.current);
    moveTo.current = null;
  }, [typed]);
  // En un teléfono lento se puede escribir antes de que React arranque: se recoge lo que ya había.
  useLayoutEffect(() => {
    const early = input.current?.value;
    if (!early) return;
    const shown = typePinyin(early);
    moveTo.current = shown.length;
    setTyped(shown);
    setCaret(shown.length);
  }, []);
  // El campo desaparece al comprobar: el foco pasa a «Siguiente».
  useLayoutEffect(() => {
    if (result) panel.current?.querySelector<HTMLElement>("button:last-of-type")?.focus({ preventScroll: true });
  }, [result]);

  const card = session.question;
  if (!card) return <PracticeEmpty title="No hay palabras con pinyin" reason="Estas palabras no tienen pinyin guardado. Elige otra fuente." />;
  if (session.finished) return <PracticeResults {...session.results} rows={session.cards} items={itemsById(lesson)} />;

  const right = result?.verdict === "right";
  const example = examples.get(card.id);
  const chars = Array.from(card.hanzi).length;
  const tone = currentTone(typed.slice(0, caret));

  const follow = (e: React.SyntheticEvent<HTMLInputElement>) => setCaret(e.currentTarget.selectionStart ?? typed.length);
  const write = (raw: string, at: number) => {
    const next = typePinyin(raw);
    const to = typePinyin(raw.slice(0, at)).length;
    if (next !== raw) moveTo.current = to;
    setTyped(next);
    setCaret(to);
  };
  const putTone = (t: Tone) => {
    const at = input.current?.selectionStart ?? caret;
    const head = typed.slice(0, at);
    const toned = setLastTone(head, currentTone(head) === t ? 5 : t);
    moveTo.current = toned.length;
    setTyped(toned + typed.slice(at));
  };
  const check = () => {
    if (result || !squash(typed)) return;
    const r = judgePinyin(typed, card);
    setResult(r);
    session.answer(r.verdict === "right", { kind: r.verdict === "tones" ? "tone" : "syllable", chosen: typed.trim(), expected: card.pinyin });
  };
  const next = () => {
    session.next();
    setTyped("");
    setCaret(0);
    setResult(null);
  };

  return (
    <PracticeFrame>
      <PracticeHeader title={session.reinforcing ? REINFORCE_TITLE : lesson.title} index={session.index} count={session.count} notebook />
      <main className="cua pin" style={vars({ "--n": chars })}>
        <h1 className="sr-only">Escribe el pinyin</h1>
        <section className="pin-word">
          <NotebookCells hanzi={card.hanzi} />
          {card.meaning && <p className="pin-es" data-long={card.meaning.length > 55 || undefined}>{card.meaning}</p>}
        </section>
        {result ? (
          <section className="pin-work" aria-label="Corrección">
            <Line label="Escribiste:" result={result} mine />
            {(!right || result.syllables.some((s) => s.state === "alone")) && <Line label="Se escribe:" result={result} />}
            <div className="cua-line pin-why">
              <p><MixedText text={result.why || `Así suena ${card.hanzi}.`} /></p>
              <NotebookSay text={card.hanzi} label={`Oír ${card.pinyin} otra vez`} />
            </div>
            {example && <ExampleSentence word={card} sentence={example} notebook className="pin-ex" />}
          </section>
        ) : (
          <form className="pin-work" onSubmit={(e) => { e.preventDefault(); check(); }}>
            <div className="pin-line">
              <input
                ref={input}
                id="pinyin-answer"
                aria-label="Escribe el pinyin"
                aria-describedby="pinyin-help"
                lang="zh-Latn"
                value={typed}
                onChange={(e) => write(e.target.value, e.target.selectionStart ?? e.target.value.length)}
                // onSelect no llega en la primera pregunta: el navegador da el foco antes de que React escuche.
                onSelect={follow}
                onKeyUp={follow}
                onClick={follow}
                maxLength={60}
                autoFocus
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                inputMode="text"
                enterKeyHint="done"
                placeholder="Escribe el pinyin"
              />
            </div>
            <div className="pin-keys">
              {TONES.map(([mark, name], i) => (
                <button key={mark} type="button" aria-label={name} aria-pressed={tone === i + 1} disabled={!tone} onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={() => putTone((i + 1) as Tone)}>
                  {mark}
                  <kbd aria-hidden>{i + 1}</kbd>
                </button>
              ))}
              <Button type="submit" className="pin-check" disabled={!squash(typed)}>Comprobar</Button>
            </div>
            <p id="pinyin-help" className="pin-help">Escribe una sílaba y toca su tono. Sin tono, es neutro. La ü es la v.</p>
          </form>
        )}
      </main>
      <div ref={panel} className="contents">
        {result ? (
          <FeedbackPanel
            compact
            result={right ? "right" : "wrong"}
            title={right ? "¡Bien!" : <span className="text-xl font-semibold">{result.verdict === "tones" ? "Casi: el tono" : "No era así"}</span>}
            actionLabel={nextLabel(session.isLast)}
            onAction={next}
            report={{
              signedIn,
              target: { exercise: "pinyin", itemId: card.id, question: `Escribe el pinyin: ${card.hanzi} · ${card.meaning}`, expected: card.pinyin, answer: typed, correct: right },
            }}
          />
        ) : (
          <div className="cua-gap" aria-hidden />
        )}
      </div>
    </PracticeFrame>
  );
}

/** Un renglón ya corregido, cada sílaba bajo sus caracteres: lo que escribiste (`mine`) o cómo se escribe. */
function Line({ label, result, mine = false }: { label: string; result: PinyinResult; mine?: boolean }) {
  const right = result.verdict === "right";
  const width = (s: PinyinSyllable) => Math.max(1, Array.from(s.zh).length);
  // Letras por casilla en la sílaba más apretada: de ahí sale el tamaño, el mismo en los dos renglones.
  const fit = Math.max(...result.syllables.map((s) => Math.max(s.pinyin.length, Math.min(s.typed.length, 7)) / width(s)));
  return (
    <p className="pin-line pin-syls" lang="zh-Latn" style={vars({ "--fit": fit })}>
      <span className="sr-only" lang="es">{label} </span>
      {result.syllables.map((s, i) => {
        const wrong = s.state === "wrong";
        const state = mine ? (right ? "right" : wrong ? "wrong" : undefined) : s.state === "right" ? undefined : "right";
        return (
          <span key={i} className="pin-syl" data-state={state} style={vars({ "--w": width(s) })}>
            <span>{(mine ? s.typed : s.pinyin) || "·"}</span>
            {mine && state && <span className="pin-mark" aria-hidden>{wrong ? <X strokeWidth={4} /> : <Check strokeWidth={4} />}</span>}
            {mine && wrong && <span className="sr-only" lang="es"> (incorrecta)</span>}{" "}
          </span>
        );
      })}
    </p>
  );
}

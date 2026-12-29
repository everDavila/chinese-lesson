"use client";

import "./tone-practice.css";
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import { withTone } from "@/lib/pinyin";
import { TONE } from "@/lib/pinyin-answer";
import { stopChinese } from "@/lib/speech";
import { allRight, gradeTones, toneItem, toneWhy, type Tone, type ToneItem, type ToneTwins } from "@/lib/tone-quiz";
import { FeedbackPanel } from "./feedback-panel";
import { AutoAudioToggle, VoiceRateButton, useAutoMuted } from "./practice/audio-controls";
import { ExampleSentence, pickExample } from "./practice/example-sentence";
import type { MixedStep } from "./practice/mixed-step";
import { MixedText, NotebookSay } from "./practice/notebook";
import { lineFit, PinyinLine, PinyinWord, unitWidth, vars } from "./practice/pinyin-sheet";
import { itemsById, PracticeResults, REINFORCE_TITLE } from "./practice/practice-results";
import { PracticeActionBar, PracticeEmpty, PracticeFrame, PracticeHeader, nextLabel } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";
import { useVoice, VoiceDrop } from "./practice/voice-drop";

// Ejercicio «Tonos»: se oye la palabra y se decide qué tono lleva cada sílaba, sobre su pinyin sin marcas.
// En la hoja de cuaderno (D40): la voz arriba, la palabra en el renglón de cuatro líneas y un solo juego de
// cinco teclas abajo; al poner un tono pasa sola a la sílaba siguiente. El significado y los hanzi salen al
// corregir: antes solo ayudarían a acertar sin oír. Una sola sílaba se corrige al tocar; las demás con
// «Comprobar», y se puede volver a las ya contestadas. Las teclas llevan la marca del pinyin y no la curva
// del tono (D34, pendiente). No guarda avance por palabra (`record: "time"`): el tono no es lo mismo que
// reconocer la palabra, y mezclarlos movería el repaso sin motivo; solo suma tiempo a la sesión.

const KEYS: readonly (readonly [tone: Tone, mark: string, name: string, shape: string])[] = [
  [1, "ā", "1.º", "plano"],
  [2, "á", "2.º", "sube"],
  [3, "ǎ", "3.º", "baja y sube"],
  [4, "à", "4.º", "baja"],
  [5, "a", "neutro", "corto"],
];
type Given = (Tone | null)[];
const identity = (item: ToneItem) => item;

export function TonePractice({ lesson, twins, signedIn = false, step }: {
  lesson: Lesson;
  /** La palabra real que sale con otro tono (买 / 卖), para compararlas de oído al fallar. */
  twins?: ToneTwins;
  signedIn?: boolean;
  step?: MixedStep;
}) {
  const items = useMemo<ToneItem[]>(
    () =>
      lesson.items.flatMap((it, i) => {
        const sense = it.word.senses[it.senseIndex];
        const q = sense && toneItem({ id: it.senseId ?? `n${i}`, hanzi: it.word.hanzi, meaning: sense.meaning.es, pinyin: sense.pinyin });
        return q ? [q] : [];
      }),
    [lesson],
  );
  // La oración de cada palabra, para mostrarla al responder (regla: siempre en contexto).
  const examples = useMemo(() => new Map(lesson.items.map((it, i) => [it.senseId ?? `n${i}`, pickExample(it.word.senses[it.senseIndex]?.sentences)])), [lesson]);
  const session = usePracticeSession({ initial: items, card: identity, signedIn, exercise: "tonos", record: "time", step });
  // Lo marcado de la palabra en curso, la sílaba en turno y lo ya contestado de cada posición (para volver atrás).
  const [given, setGiven] = useState<Given>([]);
  const [at, setAt] = useState(0);
  const [done, setDone] = useState<Readonly<Record<number, Given>>>({});
  // Alto de la voz al corregir: la explicación puede ser más larga que las teclas y el renglón no debe moverse.
  const [tall, setTall] = useState<number>();
  const ask = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const muted = useAutoMuted();
  const { say, playing } = useVoice();

  const { question: item, index, finished } = session;
  const checked = index in done;

  // Al entrar en la palabra suena sola; la pausa evita que suene a medias si se pasa rápido.
  useEffect(() => {
    if (muted || finished || !item) return;
    const timer = setTimeout(() => say(item.hanzi), 400);
    return () => clearTimeout(timer);
  }, [item, muted, finished, say]);
  // Las teclas desaparecen al corregir: el foco pasa a «Siguiente».
  useLayoutEffect(() => {
    if (checked) panel.current?.querySelector<HTMLElement>("button:last-of-type")?.focus({ preventScroll: true });
  }, [checked, index]);

  const count = item?.answer.length ?? 0;
  const current: Given = checked ? done[index] : given.length === count ? given : Array(count).fill(null);
  const ready = count > 0 && current.every((t) => t !== null);

  const check = (answers: Given) => {
    if (!item) return;
    setTall(ask.current?.offsetHeight);
    setDone({ ...done, [index]: answers });
    session.answer(allRight(gradeTones(item.answer, answers)), { kind: "tone", chosen: answers.join("-"), expected: item.answer.join("-") });
  };
  const choose = (tone: Tone) => {
    session.touch();
    const answers = current.map((t, i) => (i === at ? tone : t));
    setGiven(answers);
    // Una sola sílaba: no hay nada más que decidir.
    if (count === 1) return check(answers);
    const free = Array.from({ length: count }, (_, k) => (at + 1 + k) % count).find((k) => answers[k] === null);
    if (free !== undefined) setAt(free);
  };

  // Con teclado: del 1 al 5 y Enter.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const from = e.target instanceof Element ? e.target : null;
    if (!item || finished || checked || e.repeat || e.ctrlKey || e.metaKey || e.altKey || from?.closest("input, textarea, select, [role=dialog], [role=alertdialog]")) return;
    if (/^[1-5]$/.test(e.key)) choose(Number(e.key) as Tone);
    else if (e.key === "Enter" && ready && !from?.closest("button, a")) {
      e.preventDefault(); // si no, el mismo Enter tocaría «Siguiente», que recibe el foco
      check(current);
    }
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  if (!item) {
    return (
      <PracticeEmpty
        xiaomo
        title="No hay palabras para tonos aquí"
        reason="Se saltan las que no suenan como se escriben (como 你好) y las de más de cuatro sílabas. Elige otra fuente."
      />
    );
  }
  if (finished) {
    const { onReinforce, ...results } = session.results;
    return (
      <PracticeResults
        {...results}
        // Lo contestado se guarda por posición: el refuerzo empieza en blanco.
        onReinforce={() => {
          setDone({});
          onReinforce();
        }}
        rows={session.cards}
        items={itemsById(lesson)}
        qualifier="con todos los tonos bien a la primera"
        more={null}
      />
    );
  }

  const { hanzi, units, syllables, answer } = item;
  const grade = gradeTones(answer, current);
  const right = allRight(grade);
  const hits = grade.filter(Boolean).length;
  const fit = lineFit(units.map((u) => ({ zh: u.zh, letters: u.pinyin.length })));
  const example = examples.get(item.id);
  const only = count === 1 ? current[0] : null;
  const twin = checked && !right && only ? twins?.[item.id]?.[only] : undefined;

  const move = (go: () => void) => () => {
    stopChinese();
    go();
    setGiven([]);
    setAt(0);
  };
  const back = index > 0 ? move(session.back) : undefined;

  return (
    <PracticeFrame>
      <PracticeHeader title={session.reinforcing ? REINFORCE_TITLE : lesson.title} index={session.shown.index} count={session.shown.count} notebook />
      <main className="cua ton" data-done={checked || undefined} style={vars({ "--n": Array.from(hanzi).length, ...(checked && tall ? { "--tall": `${tall}px` } : {}) })}>
        <section className="ton-ask" ref={ask}>
          {checked ? (
            <>
              <h1 className="sr-only">Corrección</h1>
              <PinyinWord hanzi={hanzi} meaning={item.meaning} />
            </>
          ) : (
            <>
              <VoiceDrop playing={playing} onSay={() => say(hanzi)} />
              <div className="ton-q">
                <h1>{muted ? "Toca para oírla" : count > 1 ? "¿Qué tonos oyes?" : "¿Qué tono oyes?"}</h1>
                <VoiceRateButton />
                <AutoAudioToggle />
              </div>
            </>
          )}
        </section>
        <section className="ton-work" aria-label={checked ? "Explicación" : "Tu respuesta"}>
          {checked ? (
            <>
              <PinyinLine label="Elegiste:" fit={fit} mine syllables={units.map((u, i) => ({ zh: u.zh, text: withTone(syllables[i], current[i] ?? 5), state: right ? "right" : grade[i] ? undefined : "wrong" }))} />
              <div className="ton-low">
                {!right && <PinyinLine label="Es:" fit={fit} syllables={units.map((u, i) => ({ zh: u.zh, text: u.pinyin, state: grade[i] ? undefined : "right" }))} />}
                <div className="cua-line pin-why">
                  <p><MixedText text={right ? `Así suena ${hanzi}.` : toneWhy(item, current)} /></p>
                  <NotebookSay text={hanzi} label={`Oír ${item.pinyin} otra vez`} />
                </div>
                {twin && only && (
                  <div className="cua-line pin-why ton-twin">
                    <p><MixedText text={`En ${TONE[only]} sería otra palabra: ${twin.hanzi}\u00a0${twin.pinyin}, ${twin.meaning}.`} /></p>
                    <NotebookSay text={twin.hanzi} label={`Oír ${twin.pinyin}`} />
                  </div>
                )}
                {example && <ExampleSentence word={item} sentence={example} notebook className="pin-ex" />}
              </div>
            </>
          ) : (
            <>
              <div className="pin-line pin-syls" lang="zh-Latn" style={vars({ "--fit": fit })}>
                {units.map((u, i) => {
                  const text = withTone(syllables[i], current[i] ?? 5);
                  return (
                    <button key={i} type="button" className="pin-syl" data-todo={current[i] === null || undefined} aria-current={i === at || undefined} aria-label={`Sílaba ${i + 1}: ${text}${current[i] === null ? ", sin tono elegido" : ""}`} style={vars({ "--w": unitWidth(u.zh) })} onClick={() => setAt(i)}>
                      <span>{text}</span>
                    </button>
                  );
                })}
              </div>
              <div className="ton-low">
                <div className="ton-keys" role="group" aria-label={`Tono de la sílaba ${at + 1}: ${syllables[at]}`}>
                  {KEYS.map(([tone, mark, name, shape]) => (
                    <button key={tone} type="button" aria-pressed={current[at] === tone} aria-label={`${name}, ${shape}`} onClick={() => choose(tone)}>
                      <b lang="zh-Latn">{mark}</b>
                      <small><span>{name}</span>{shape}</small>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </section>
      </main>
      <div ref={panel} className="contents">
        {checked ? (
          <FeedbackPanel
            compact
            result={right ? "right" : "wrong"}
            title={right ? "¡Bien!" : <span className="text-xl font-semibold">{count === 1 ? "No era ese" : hits ? `${hits} de ${count} bien` : "No eran esos"}</span>}
            actionLabel={nextLabel(session.isLast)}
            onAction={move(session.next)}
            onBack={back}
            backLabel="Palabra anterior"
            report={{
              signedIn,
              target: {
                exercise: "tonos",
                itemId: item.id,
                question: `Elige el tono de cada sílaba: ${hanzi} · ${item.meaning}`,
                expected: item.pinyin,
                answer: syllables.map((syllable, s) => `${syllable}${current[s] ?? "?"}`).join(" "),
                correct: right,
              },
            }}
          />
        ) : back || count > 1 ? (
          <PracticeActionBar notebook>
            {back && <Button variant="ghost" className="-ml-3 size-12 shrink-0 text-muted-foreground" aria-label="Palabra anterior" onClick={back}><ArrowLeft className="size-5" /></Button>}
            {count > 1 && <Button className="h-13 flex-1 text-base font-semibold lg:ml-auto lg:max-w-50" onClick={() => check(current)} disabled={!ready}>Comprobar</Button>}
          </PracticeActionBar>
        ) : (
          <div className="cua-gap" aria-hidden />
        )}
      </div>
    </PracticeFrame>
  );
}

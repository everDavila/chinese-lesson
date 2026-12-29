"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import { displayMeaning } from "@/lib/pairing";
import { stopChinese } from "@/lib/speech";
import { fillForced, judgeTyped, type TypeQuestion, undoPick } from "@/lib/type-word";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { ANSWER_TONE } from "./practice/answer-tone";
import { itemsById, PracticeResults, REINFORCE_TITLE } from "./practice/practice-results";
import { nextLabel, PracticeBody, PracticeEmpty, PracticeFrame, PracticeHeader } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";
import { ReplayButton } from "./practice/word-result";
import { ToneText } from "./tone-text";

// Ejercicio «Teclea la palabra»: una frase con hueco; se recuerda la palabra y se escribe como en un
// teclado chino: primero el pinyin sin tonos y después cada carácter entre los que suenan igual. Con
// teclado chino se escribe la palabra y se salta el segundo paso. Las preguntas llegan armadas del
// servidor (src/lib/type-word.ts).
// El pinyin se corrige al comprobar, no mientras se escribe: si los caracteres aparecieran solos al
// acertar, se podría ir probando. Feedback: tu respuesta se queda en su sitio y el hueco muestra la buena.

/** `gave`: lo que respondió, ya corregido. */
type Step = { at: "typing" } | { at: "picking"; picked: string[] } | { at: "checked"; gave: string; right: boolean; /** El pinyin estaba bien y fallaron los caracteres. */ almost: boolean };

export function TypeWordGame({ lesson, questions, signedIn = false, more }: { lesson: Lesson; questions: readonly TypeQuestion[]; signedIn?: boolean; /** Para seguir al terminar; por defecto, «N palabras más». */ more?: React.ReactNode }) {
  const session = usePracticeSession({ initial: questions, card: (q: TypeQuestion) => q.card, signedIn, exercise: "teclear" });
  const [typed, setTyped] = useState("");
  const [step, setStep] = useState<Step>({ at: "typing" });
  const picker = useRef<HTMLDivElement>(null);
  // El campo desaparece al acertar el pinyin: el foco pasa a los caracteres.
  const syllable = step.at === "picking" ? step.picked.length : -1;
  useEffect(() => {
    if (syllable >= 0) picker.current?.focus({ preventScroll: true });
  }, [syllable]);
  useEffect(() => stopChinese, []);

  const { question } = session;
  if (!question) return <PracticeEmpty title="No hay frases" reason="Estas palabras aún no tienen frases de ejemplo. Elige otra fuente." />;
  if (session.finished) return <PracticeResults {...session.results} rows={session.cards.map((c) => ({ id: c.id, hanzi: c.hanzi, pinyin: c.pinyin, meaning: c.meaning }))} items={itemsById(lesson)} more={more} />;

  const { card, before, after, syllables } = question;
  const checked = step.at === "checked";

  const finish = (gave: string, right: boolean, almost = false) => {
    setStep({ at: "checked", gave, right, almost });
    // Pinyin bien y caracteres mal, o la palabra equivocada en chino: es otra palabra; si no, son otras letras.
    session.answer(right, { kind: almost || /\p{Script=Han}/u.test(gave) ? "word" : "syllable", chosen: gave, expected: almost ? card.hanzi : `${card.hanzi} ${card.pinyin}` });
  };
  // Pasa a la siguiente sílaba con algo que elegir, o corrige si ya no queda ninguna.
  const advance = (chosen: readonly string[]) => {
    const picked = fillForced(chosen, syllables);
    if (picked.length < syllables.length) return setStep({ at: "picking", picked });
    const word = picked.join("");
    finish(word, word === card.hanzi, word !== card.hanzi);
  };
  const check = () => {
    if (step.at !== "typing" || !typed.trim()) return;
    const verdict = judgeTyped(typed, question);
    if (verdict === "sound") advance([]);
    else finish(typed.trim(), verdict === "word");
  };
  const choose = (char: string) => {
    if (step.at !== "picking") return;
    advance([...step.picked, char]);
  };
  const next = () => {
    stopChinese();
    session.next();
    setTyped("");
    setStep({ at: "typing" });
  };

  // Mientras se elige, el hueco se va llenando; lo que falta, un guion por carácter.
  const filled = step.at === "picking" ? step.picked : [];

  return (
    <PracticeFrame>
      <PracticeHeader title={session.reinforcing ? REINFORCE_TITLE : lesson.title} index={session.index} count={session.count} />
      <PracticeBody prompt="Teclea la palabra que falta">
        <div className="relative rounded-xl border border-border bg-card px-4 py-6 text-center">
          <p lang="zh-Hans" className="font-hanzi text-3xl leading-relaxed">
            {before}
            <span className={cn("mx-1 inline-block border-b-2 border-foreground px-2 whitespace-nowrap", checked && ANSWER_TONE.right.border)}>
              {checked ? card.hanzi : syllables.map((_, i) => <span key={i} className={cn(!filled[i] && "text-muted-foreground/40")}>{filled[i] ?? "＿"}</span>)}
            </span>
            {/* Ya corregida, la frase entera: `after` puede llevar tapada la misma palabra. */}
            {checked ? card.zh.slice(before.length + card.hanzi.length) : after}
          </p>
          {checked && <ToneText pinyin={card.zhPinyin} colored={false} className="mt-2 text-sm text-muted-foreground" />}
          <p className={cn("mt-3", checked && "px-10")}>{card.es}</p>
          <p className={cn("mt-1 text-sm text-muted-foreground", checked && "px-10")}>
            {checked && <><ToneText pinyin={card.pinyin} colored className="font-medium" />{" · "}</>}
            {displayMeaning(card.meaning)}
          </p>
          {checked && <ReplayButton text={card.zh} label="Oír la frase" />}
        </div>

        {step.at === "typing" && (
          <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); check(); }}>
            <label htmlFor="type-word-answer" className="sr-only">Pinyin de la palabra, sin tonos</label>
            <input
              id="type-word-answer"
              key={session.index}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoFocus
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              placeholder="pinyin sin tonos"
              className="min-h-14 w-full rounded-xl border-2 border-input bg-card px-4 text-center text-2xl placeholder:text-lg focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            />
            <p className="text-center text-sm text-muted-foreground">La ü se escribe v. Si tienes teclado chino, escribe la palabra.</p>
            <Button type="submit" size="lg" disabled={!typed.trim()}>Comprobar</Button>
          </form>
        )}

        {step.at === "picking" && (
          <div ref={picker} tabIndex={-1} role="group" aria-label={`Elige el carácter ${syllable + 1} de ${syllables.length}: ${syllables[syllable].typed}`} className="flex flex-col items-center gap-3 outline-none">
            <p className="text-muted-foreground">
              {syllables.length > 1 ? `Carácter ${syllable + 1} de ${syllables.length}: ` : "Elige el carácter: "}
              <strong className="font-semibold text-foreground">{syllables[syllable].typed}</strong>
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {syllables[syllable].options.map((c) => (
                <Button key={c} variant="outline" lang="zh-Hans" className="size-16 bg-card font-hanzi text-3xl" onClick={() => choose(c)}>{c}</Button>
              ))}
            </div>
            {step.picked.some((_, i) => syllables[i].options.length > 1) && <Button variant="ghost" onClick={() => setStep({ at: "picking", picked: undoPick(step.picked, syllables) })}>Borrar el último</Button>}
          </div>
        )}

        {step.at === "checked" && (
          <div className={cn("flex min-h-14 flex-col items-center justify-center rounded-xl border-2 px-4 py-2 text-center", ANSWER_TONE[step.right ? "right" : "wrong"].surface)}>
            <span className="text-sm text-muted-foreground">Escribiste</span>
            <span lang="zh-Hans" className="max-w-full font-hanzi text-2xl wrap-break-word">{step.gave}</span>
          </div>
        )}
      </PracticeBody>
      {step.at === "checked" && (
        <FeedbackPanel result={step.right ? "right" : "wrong"} title={step.right ? "¡Bien!" : step.almost ? "Casi: los caracteres" : "No era esa"} actionLabel={nextLabel(session.isLast)} onAction={next} />
      )}
    </PracticeFrame>
  );
}

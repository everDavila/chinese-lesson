"use client";

import "./grammar-game.css";
import { useRef, useState } from "react";
import { recordSessionTime } from "@/actions/student";
import { noteHomeChange } from "@/lib/home-freshness";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { ErrorKind } from "@/lib/answer-memory";
import { enqueueAnswer } from "@/lib/outbox";
import type { GrammarAiResult } from "@/actions/grammar-ai";
import { aiVerdictTitle, needsAi } from "@/lib/grammar-ai";
import { checkSentence, normalize, type CheckResult } from "@/lib/grammar-check";
import type { GrammarItem } from "@/lib/grammar-practice";
import type { LessonItem } from "@/lib/lesson-types";
import { closestAnswer, diffTitle, isMarkable, sentenceDiff, type Change } from "@/lib/sentence-diff";
import { speakChinese, stopChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { usePracticeClock } from "./use-practice-clock";
import { AI_VERDICT_TONE, GrammarAiLoading, GrammarAiSource } from "./practice/grammar-ai-feedback";
import { MixedText, NotebookSay } from "./practice/notebook";
import { useGrammarAi, type GrammarAiCalls } from "./practice/use-grammar-ai";
import { PracticeResults } from "./practice/practice-results";
import { stepPosition, type MixedStep, type StepOutcome } from "./practice/mixed-step";
import { PracticeEmpty, PracticeFrame, PracticeHeader, nextLabel } from "./practice/practice-shell";
import { WritingPaper } from "./practice/writing-paper";

// Ejercicio «Gramática»: se lee una consigna en español y se escribe la frase en
// chino con el punto de gramática pedido (teclado pinyin), en papel de redacción: la corrección va encima
// de lo escrito (D46, prototipo: design/practicar/gramatica/prototipo.html). La regla sale al corregir, no antes. La revisión es
// mínima: compara con las respuestas modelo y busca las piezas del patrón, así
// que «usa la estructura» no es acierto ni fallo. No toca el repaso de
// palabras; solo suma tiempo a la sesión. Lo fallado no vuelve a la tanda: el
// final (D25) lo muestra con lo que escribiste y ofrece reforzarlo aparte, sin
// guardar esas respuestas. La cabecera, el final y los colores vienen de practice/.
// Con sesión, si la frase no coincide con la base ni es un error típico escrito, la revisa la IA
// como en el piloto /lab/gramatica (BRIEF-GRAMATICA-IA.md; practice/use-grammar-ai.ts). Su
// veredicto es la respuesta de esa consigna (10 son 10: nada vuelve a la tanda). Si la IA no
// responde, sigue con el mensaje de siempre. Sin sesión no se llama a la IA, salvo que el banco
// de pruebas pase `ai` con llamadas simuladas.

type Verdict = Exclude<CheckResult["kind"], "empty" | "not-hanzi">;

const PANEL = { match: "right", pattern: "partial", avoid: "wrong", missing: "wrong", gave: "wrong" } as const;

const focusAnswer = (el: HTMLDivElement | null) => el?.focus({ preventScroll: true });

type AiVerdictResult = Extract<GrammarAiResult, { kind: "verdict" }>;

/** Lo que se enseña al corregir: la frase buena, las marcas sobre la del alumno, el título y el porqué. */
type Lesson = { title: string; answer: string; pinyin?: string; others: string[]; changes: readonly Change[]; rule?: string; why: string };

function lessonOf({ point, prompt }: GrammarItem, typed: string, verdict: Verdict | "gave", detail: string, ai: AiVerdictResult | null): Lesson {
  const near = closestAnswer(typed, prompt.answers, prompt.hint);
  const known = (answer: string) => prompt.answers.findIndex((a) => normalize(a) === normalize(answer));
  // Una frase de la IA que no está en el material va sin pinyin: no se inventa.
  const shown = (answer: string) => { const i = known(answer); return { answer: i < 0 ? answer : prompt.answers[i], pinyin: prompt.pinyin?.[i], others: [] as string[] }; };
  const model = shown(near.answer);
  if (ai) {
    const title = aiVerdictTitle(ai.verdict, prompt.hint);
    if (ai.verdict === "right") return { ...model, title, changes: [], why: ai.explanation };
    if (!ai.suggested) return { ...model, title, changes: [], why: ai.explanation };
    const d = sentenceDiff(typed, ai.suggested, prompt.hint);
    const marked = ai.verdict === "wrong" && isMarkable(typed, d);
    return { ...shown(ai.suggested), title: (marked && diffTitle(d.changes)) || title, changes: marked ? d.changes : [], why: ai.explanation };
  }
  if (verdict === "match") return { ...model, others: prompt.answers.filter((a) => a !== model.answer).slice(0, 2), title: "¡Bien!", changes: [], rule: point.title, why: "" };
  if (verdict === "gave") return { ...shown(prompt.answers[0]), title: "Era así", changes: [], rule: point.title, why: point.explanation };
  if (verdict === "pattern") return { ...model, title: "Puede estar bien", changes: [], why: "No coincide con las respuestas que tengo. Compárala con esta." };
  const marked = isMarkable(typed, near);
  return { ...model, title: (marked && diffTitle(near.changes)) || "Mira qué cambia", changes: marked ? near.changes : [], rule: detail ? undefined : point.title, why: detail || point.explanation };
}

/** La consigna, siempre la misma aunque cambie de posición al reforzar. */
const keyOf = ({ point, prompt }: GrammarItem) => prompt.id ?? `${point.id}|${prompt.es}`;

/** Cómo salió una consigna: `null` si usa la estructura y no se pudo confirmar. `typed` vacío: no la sabía. */
type Outcome = { hit: boolean | null; typed: string; sentence: string };

const NO_ITEMS: ReadonlyMap<string, LessonItem> = new Map();

export function GrammarGame({ items: all, signedIn = false, ai: aiCalls, step }: { items: GrammarItem[]; signedIn?: boolean; ai?: GrammarAiCalls; step?: MixedStep }) {
  // La tanda en curso: todas o, al reforzar, solo las pendientes.
  const [items, setItems] = useState<readonly GrammarItem[]>(all);
  const [reinforced, setReinforced] = useState(false);
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [verdict, setVerdict] = useState<(Verdict | "gave") | null>(null);
  const [detail, setDetail] = useState("");
  const [aiVerdict, setAiVerdict] = useState<AiVerdictResult | null>(null);
  const [aiDown, setAiDown] = useState(false);
  const [warn, setWarn] = useState(false);
  // La primera respuesta de cada consigna, que es la que cuenta, y las que aún no salen bien.
  const [outcomes, setOutcomes] = useState<ReadonlyMap<string, Outcome>>(new Map());
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [finished, setFinished] = useState(false);
  const sessionId = useRef<string | null>(step?.sessionId ?? null);
  const saves = useRef<Promise<unknown>>(Promise.resolve());
  const { touch, activeMs } = usePracticeClock(() => {});
  const aiOn = signedIn || aiCalls !== undefined;
  const ai = useGrammarAi(aiCalls);

  const item = items[index] as GrammarItem | undefined;
  if (!item) return <PracticeEmpty title="No hay consignas" />;
  const { point, prompt } = item;
  const count = items.length;
  const shown = stepPosition(step, index, count);
  const checked = verdict !== null;
  const reviewing = ai.state?.kind === "loading";

  const saveTime = () => {
    if (!signedIn) return;
    sessionId.current ??= crypto.randomUUID();
    const input = { sessionId: sessionId.current, activeMs: activeMs() };
    saves.current = saves.current.then(() => recordSessionTime(input)).catch(() => false);
      noteHomeChange(saves.current);
  };

  // La memoria guarda la consigna y el tipo de error, nunca la frase. «Usa la estructura» sin veredicto
  // de la IA no se guarda: no se sabe si estaba bien.
  const remember = (v: Verdict | "gave", byAi: AiVerdictResult | null) => {
    if (!signedIn || reinforced || !prompt.id || (v === "pattern" && !byAi)) return;
    const kind: ErrorKind | null = byAi
      ? byAi.verdict === "meaning" ? "meaning" : byAi.verdict === "wrong" ? "incorrect" : null
      : v === "match" ? null : v === "avoid" ? "typical" : v === "gave" ? "gave_up" : "missing_piece";
    sessionId.current ??= crypto.randomUUID();
    enqueueAnswer({ exercise: "gramatica", sessionId: sessionId.current, item: prompt.id, hit: kind === null, detail: kind ? { kind } : undefined });
  };

  const settle = (v: Verdict | "gave", why = "", byAi: AiVerdictResult | null = null) => {
    setVerdict(v);
    setDetail(why);
    setAiVerdict(byAi);
    const bucket = byAi ? (byAi.verdict === "right" || byAi.verdict === "pattern" ? "good" : "wrong") : v === "match" ? "good" : v === "pattern" ? "pattern" : "wrong";
    const { answer } = lessonOf(item, typed, v, why, byAi);
    speakChinese(answer);
    const key = keyOf(item);
    const hit = bucket === "good" ? true : bucket === "wrong" ? false : null;
    // Si la IA dio por buena otra forma de decirlo, la frase correcta es la que escribiste.
    if (!reinforced) setOutcomes(new Map(outcomes).set(key, { hit, typed: v === "gave" ? "" : typed.trim(), sentence: byAi?.verdict === "right" ? typed.trim() : answer }));
    if (hit === false) setPending(new Set([...pending, key]));
    else if (hit) setPending(new Set([...pending].filter((k) => k !== key)));
    remember(v, byAi);
    saveTime();
  };

  // La IA decide si es chino correcto y si dice lo pedido; el patrón ya lo decidió checkSentence.
  const review = async (code: "pattern" | "missing", why: string) => {
    const r = await ai.ask(prompt.id ?? "", typed);
    if (!r) return;
    if (r.kind === "verdict") return settle(code, "", r);
    setAiDown(r.kind === "unavailable");
    settle(code, why);
  };

  const check = () => {
    if (checked || reviewing || !typed.trim()) return;
    touch();
    const r = checkSentence(typed, prompt);
    if (r.kind === "empty") return;
    if (r.kind === "not-hanzi") {
      setWarn(true);
      return;
    }
    const why = r.kind === "avoid" ? r.why : "";
    if ((r.kind === "pattern" || r.kind === "missing") && aiOn && prompt.id && needsAi(typed, prompt)) return void review(r.kind, why);
    settle(r.kind, why);
  };

  const give = () => {
    touch();
    setTyped("");
    settle("gave");
  };

  const start = (at: number) => {
    setIndex(at);
    setTyped("");
    setVerdict(null);
    setDetail("");
    setWarn(false);
    setAiVerdict(null);
    setAiDown(false);
    ai.reset();
  };

  const reinforce = () => {
    setItems(all.filter((it) => pending.has(keyOf(it))));
    setReinforced(true);
    start(0);
    setFinished(false);
  };

  const next = () => {
    touch();
    stopChinese();
    if (index === count - 1) {
      saveTime();
      if (step) return step.onFinish(all.flatMap((it): StepOutcome[] => { const o = outcomes.get(keyOf(it)); return o ? [{ id: keyOf(it), hit: o.hit }] : []; }));
      setFinished(true);
      return;
    }
    start(index + 1);
  };

  if (finished) {
    const by = (hit: boolean | null) => new Set([...outcomes].flatMap(([key, o]) => (o.hit === hit ? [key] : [])));
    return (
      <PracticeResults
        rows={all.flatMap((it) => {
          const key = keyOf(it);
          const o = outcomes.get(key);
          if (!o) return [];
          const wrote = o.typed && <>Escribiste <span lang="zh-Hans">{o.typed}</span></>;
          return [{ id: key, hanzi: o.sentence, meaning: it.prompt.es, wide: true, wrong: o.hit === false ? wrote || "No la sabías" : undefined, note: o.hit === null ? wrote : undefined }];
        })}
        items={NO_ITEMS}
        missed={by(false)}
        pending={pending}
        unsure={{ ids: by(null), hint: "Usaste la estructura, pero la frase no está entre las que conozco." }}
        reinforced={reinforced}
        onReinforce={reinforce}
        qualifier="bien"
        nouns={["frase", "frases"]}
        more={<Link href="/estudiante?ejercicio=gramatica&n=10" className={cn(buttonVariants({ size: "lg", variant: pending.size > 0 ? "outline" : "default" }))}>Otra ronda</Link>}
      />
    );
  }

  const lesson = verdict ? lessonOf(item, typed, verdict, detail, aiVerdict) : null;
  const tone = verdict && (aiVerdict ? AI_VERDICT_TONE[aiVerdict.verdict] : PANEL[verdict]);

  return (
    <PracticeFrame>
      <PracticeHeader title={step?.title ?? (reinforced ? "Frases para reforzar" : "Gramática · HSK 1")} index={shown.index} count={shown.count} notebook />
      <main className="gra">
        <section className="gra-ask">
          <h1 className="gra-es"><span className="sr-only">Escribe en chino: </span>{prompt.es}</h1>
          <p className="gra-hint"><MixedText text={prompt.hint} /></p>
        </section>
        <section className="gra-work">
          <WritingPaper
            key={index}
            label="Tu frase en chino"
            value={typed}
            onChange={(v) => {
              setTyped(v);
              setWarn(false);
            }}
            onSubmit={check}
            busy={reviewing}
            checked={checked}
            right={tone === "right"}
            changes={lesson?.changes}
          />
          <div className="gra-under">
            {lesson ? (
              <>
                {/* El campo ya no está: el foco pasa a la respuesta, para que el teclado y el lector sigan desde aquí. */}
                <div className="gra-good" tabIndex={-1} ref={focusAnswer}>
                  <div>
                    {/* Si escribiste justo esa frase, ya está en el papel: aquí solo su pinyin. */}
                    {(verdict !== "match" || !lesson.pinyin) && <p lang="zh-Hans" className="gra-zh">{lesson.answer}</p>}
                    {lesson.pinyin && <p lang="zh-Latn" className="gra-py">{lesson.pinyin}</p>}
                  </div>
                  <NotebookSay text={lesson.answer} label="Oír la frase otra vez" />
                </div>
                {lesson.others.length > 0 && <p className="gra-also">También: <MixedText text={lesson.others.map((a) => a.replace(/[。？]$/, "")).join(" · ")} /></p>}
                <div className="gra-why">
                  {lesson.rule && <strong><MixedText text={lesson.rule} /></strong>}
                  {lesson.why && <p><MixedText text={lesson.why} /></p>}
                  {aiDown && <p className="mt-1 text-sm text-muted-foreground">No pude revisarla con IA ahora.</p>}
                </div>
                {aiVerdict && <GrammarAiSource reviewed={aiVerdict.reviewed} disputed={ai.disputed} onDispute={() => ai.dispute(prompt.id ?? "", typed)} />}
              </>
            ) : reviewing ? (
              <div aria-live="polite"><GrammarAiLoading className="gra-busy" /></div>
            ) : (
              <>
                {warn && <p role="alert" className="gra-warn">Escríbela en caracteres, con el teclado chino de pinyin.</p>}
                <div className="gra-acts">
                  <Button type="button" variant="outline" className="h-13 px-5 text-base font-semibold" onClick={give}>No sé</Button>
                  <Button type="button" className="h-13 flex-1 text-base font-semibold" disabled={!typed.trim()} onClick={check}>Comprobar</Button>
                </div>
                {aiOn && <p className="gra-privacy">Si no está entre mis respuestas, la revisa una IA externa (DeepSeek, en China), sin tu nombre. No escribas datos personales.</p>}
              </>
            )}
          </div>
        </section>
      </main>
      {!lesson && <div className="cua-gap hidden lg:block" aria-hidden />}
      {lesson && tone && (
        <FeedbackPanel
          compact
          result={tone}
          title={<span className={lesson.title.length <= 20 ? "text-lg font-semibold lg:text-xl" : undefined}><MixedText text={lesson.title} /></span>}
          actionLabel={nextLabel(shown.isLast)}
          onAction={next}
          report={{
            signedIn,
            target: {
              exercise: "gramatica",
              itemId: prompt.id ?? point.id,
              question: `${prompt.es} (${prompt.hint})`,
              expected: prompt.answers.join(" / "),
              answer: verdict === "gave" ? "" : typed,
              correct: aiVerdict ? aiVerdict.verdict === "right" || aiVerdict.verdict === "pattern" : verdict === "match",
            },
          }}
        />
      )}
    </PracticeFrame>
  );
}

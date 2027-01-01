"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { checkSentence, type CheckResult } from "@/lib/grammar-check";
import { aiVerdictTitle, needsAi } from "@/lib/grammar-ai";
import { WRITE_LEVELS, writeItemsOf, type WriteLevel } from "@/lib/grammar-write";
import { cn } from "@/lib/utils";
import { ANSWER_TONE } from "@/components/student/practice/answer-tone";
import { AI_VERDICT_TONE, GrammarAiLoading, GrammarAiSource, GrammarAiSuggested } from "@/components/student/practice/grammar-ai-feedback";
import { useGrammarAi } from "@/components/student/practice/use-grammar-ai";
import data from "../../../contenido/gramatica-hsk1-piloto.json";

// Piloto (no enlazado): armar una frase con un punto de gramática de HSK 1, 2 o 3.
// Dos usos: el alumno practica solo y escribe con el teclado pinyin, o la
// profesora proyecta la consigna en Zoom y los alumnos responden por el chat.
// Solo en español: si sirve en clase, se lleva a las lecciones.
// Cuando la frase no coincide con la base ni es un error típico escrito, la revisa la IA
// (BRIEF-GRAMATICA-IA.md; src/actions/grammar-ai.ts): con sesión, desde el caché compartido o, si
// es nueva, con DeepSeek. Si la IA no responde, no se inventa un veredicto: se dice y se ofrece
// reintentar. En el modo de clase se puede pegar una respuesta del chat para revisarla.

const BY_LEVEL = { 1: writeItemsOf(1), 2: writeItemsOf(2), 3: writeItemsOf(3) } satisfies Record<WriteLevel, unknown>;
const pointsOf = (level: WriteLevel) => [...new Map(BY_LEVEL[level].map(({ point }) => [point.id, point])).values()];

// Mismos colores que Practicar (practice/answer-tone.ts): verde, ámbar, rojo.
const TONE: Record<Exclude<CheckResult["kind"], "empty">, string> = {
  match: ANSWER_TONE.right.surface,
  pattern: ANSWER_TONE.partial.surface,
  "not-hanzi": ANSWER_TONE.partial.surface,
  avoid: ANSWER_TONE.wrong.surface,
  missing: ANSWER_TONE.wrong.surface,
};

function feedbackText(result: CheckResult): string {
  switch (result.kind) {
    case "match":
      return "Coincide con una respuesta modelo.";
    case "pattern":
      return "Usa la estructura en el orden correcto, pero no coincide con las respuestas modelo.";
    case "avoid":
      return result.why;
    case "missing":
      return `Falta «${result.piece}» o está en otro orden.`;
    case "not-hanzi":
      return "Escríbela en caracteres: en el celular, con el teclado de chino pinyin.";
    case "empty":
      return "";
  }
}

export function GrammarLab() {
  const [level, setLevel] = useState<WriteLevel>(1);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<CheckResult | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [projecting, setProjecting] = useState(false);
  const { state: ai, disputed, ask, show, reset, dispute } = useGrammarAi();
  const items = BY_LEVEL[level];
  const points = pointsOf(level);
  const { point, prompt } = items[index];

  const clear = () => {
    setResult(null);
    reset();
  };
  const go = (next: number) => {
    setIndex((next + items.length) % items.length);
    setAnswer("");
    clear();
    setRevealed(false);
  };
  const changeLevel = (next: WriteLevel) => {
    if (next === level) return;
    setLevel(next);
    go(0);
  };
  const askAi = (text: string) => void ask(prompt.id ?? "", text);
  const check = () => {
    const r = checkSentence(answer, prompt);
    setResult(r);
    if (r.kind !== "pattern" && r.kind !== "missing") return show(null);
    // Solo hanzi y corta: lo demás no va a la IA (ni al caché), y se dice por qué.
    if (!needsAi(answer, prompt)) return show({ kind: "not-hanzi-only" });
    askAi(answer);
  };
  const shown = result && result.kind !== "empty" ? result : null;
  const loading = ai?.kind === "loading";
  const aiResult = ai && ai.kind !== "loading" && ai.kind !== "skip" ? ai : null;

  return (
    <main className={cn("mx-auto flex w-full flex-1 flex-col gap-5 px-4 py-6", projecting ? "max-w-3xl" : "max-w-md")}>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Gramática: arma la frase · piloto</h1>
        <p className="text-sm text-muted-foreground">
          HSK {level} · {points.length} puntos · {items.length} frases. Consignas sin revisar.{level > 1 && " Solo en el Laboratorio: en Practicar está HSK 1."}
        </p>
        {/* El ejercicio ya está en Practicar (franja verde), pero la revisión con IA es piloto: se avisa aquí. */}
        <p role="note" className="mt-1 rounded-lg border border-rating-2 bg-rating-2/15 px-3 py-2 text-sm">
          <strong>Revisión con IA: piloto en prueba.</strong> Si tu frase no está en las respuestas modelo y tienes sesión iniciada, la enviamos a DeepSeek (un servicio externo que la procesa en China) y la guardamos sin tu nombre para revisarla con el equipo. No escribas datos personales.
        </p>
      </header>

      <div role="group" aria-label="Nivel" className="grid grid-cols-3 gap-2">
        {WRITE_LEVELS.map((l) => (
          <Button key={l} className="h-12" variant={l === level ? "default" : "outline"} aria-pressed={l === level} onClick={() => changeLevel(l)}>
            HSK {l}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Punto de gramática</span>
          <select
            value={point.id}
            onChange={(e) => go(items.findIndex((i) => i.point.id === e.target.value))}
            className="h-11 rounded-lg border border-input bg-background px-2"
          >
            {points.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </label>
        <Button variant={projecting ? "default" : "outline"} aria-pressed={projecting} onClick={() => setProjecting((v) => !v)}>
          Proyectar en clase
        </Button>
      </div>

      <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">
            {point.title}
            {point.pattern && <span className="ml-2 font-hanzi">{point.pattern}</span>}
          </p>
          <p className={cn("font-medium", projecting ? "text-4xl leading-tight" : "text-2xl")}>{prompt.es}</p>
          <p className={cn("text-muted-foreground", projecting ? "text-xl" : "text-sm")}>{prompt.hint}</p>
        </div>

        {projecting && <p className="text-sm text-muted-foreground">Los alumnos escriben su frase en el chat de Zoom. Pega aquí solo la frase, sin el nombre, para revisarla con todos.</p>}
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            check();
          }}
        >
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">{projecting ? "Respuesta del chat" : "Tu frase en chino"}</span>
            <input
              value={answer}
              onChange={(e) => {
                setAnswer(e.target.value);
                clear();
              }}
              maxLength={60}
              lang="zh-CN"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              className={cn("rounded-lg border border-input bg-background px-3 font-hanzi", projecting ? "h-16 text-4xl" : "h-12 text-2xl")}
            />
          </label>
          <Button type="submit" disabled={!answer.trim() || loading}>
            {loading ? "Revisando…" : "Revisar"}
          </Button>
        </form>

        <div aria-live="polite" className={cn(projecting && "text-lg")}>
          {loading ? (
            <GrammarAiLoading />
          ) : aiResult?.kind === "verdict" ? (
            <div className={cn("flex flex-col gap-1 rounded-lg border px-3 py-2 text-sm", ANSWER_TONE[AI_VERDICT_TONE[aiResult.verdict]].surface)}>
              <p>
                <strong>{aiVerdictTitle(aiResult.verdict, prompt.hint)}</strong> {aiResult.explanation}
              </p>
              <GrammarAiSuggested verdict={aiResult.verdict} suggested={aiResult.suggested} />
              <GrammarAiSource reviewed={aiResult.reviewed} disputed={disputed} onDispute={() => dispute(prompt.id ?? "", answer)} />
            </div>
          ) : aiResult ? (
            <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
              <p>
                <strong>
                  {aiResult.kind === "signin"
                    ? "Inicia sesión para que la IA revise tu frase."
                    : aiResult.kind === "not-hanzi-only"
                      ? "Para revisarla con IA, escríbela solo en caracteres chinos, sin letras ni números."
                      : "No pude revisarla ahora."}
                </strong>{" "}
                Mientras tanto, compárala con la respuesta modelo:{" "}
                <span lang="zh-Hans" className="font-hanzi text-lg whitespace-nowrap">{prompt.answers[0]}</span>
              </p>
              {aiResult.kind === "unavailable" && (
                <Button variant="outline" onClick={() => askAi(answer)}>
                  Reintentar
                </Button>
              )}
            </div>
          ) : (
            shown && <p className={cn("rounded-lg border px-3 py-2 text-sm", TONE[shown.kind])}>{feedbackText(shown)}</p>
          )}
        </div>

        {revealed ? (
          <div className="flex flex-col gap-3 border-t border-border pt-4">
            <div>
              <p className="text-sm text-muted-foreground">
                {prompt.answers.length > 1 ? "Respuestas modelo" : "Respuesta modelo"}
              </p>
              <ul className={cn("font-hanzi", projecting ? "text-4xl" : "text-2xl")}>
                {prompt.answers.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </div>
            <div className="text-sm">
              <p>{point.explanation}</p>
              <p className="mt-1">
                <span className="font-hanzi text-base">{point.example.zh}</span>{" "}
                <span className="text-muted-foreground">{point.example.es}</span>
              </p>
            </div>
          </div>
        ) : (
          <Button variant="outline" onClick={() => setRevealed(true)}>
            Ver respuesta
          </Button>
        )}
      </section>

      <div className="flex items-center justify-between gap-3">
        <Button variant="outline" onClick={() => go(index - 1)}>
          Anterior
        </Button>
        <span className="text-sm tabular-nums text-muted-foreground">
          {index + 1} / {items.length}
        </span>
        <Button variant="outline" onClick={() => go(index + 1)}>
          Siguiente
        </Button>
      </div>

      <footer className="text-xs text-muted-foreground">
        {level === 1 && (
          <>
            Explicaciones y ejemplos de cada punto:{" "}
            <a href={data.metadata.points.page} className="underline" target="_blank" rel="noreferrer">
              Gushi
            </a>
            , CC BY-SA 4.0.{" "}
          </>
        )}
        {level === 1 ? "Consignas y respuestas" : "Consignas, respuestas y explicaciones"}: borrador generado con IA, sin revisión humana.
      </footer>
    </main>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Volume2, X } from "lucide-react";
import { ANSWER_TONE } from "@/components/student/practice/answer-tone";
import { PracticeActionBar } from "@/components/student/practice/practice-shell";
import { Button } from "@/components/ui/button";
import { LEVELS, pinyinOf, sentenceOf, type Level } from "@/lib/grammar-levels";
import { FAMILIES, familiesOf, nextTopic, topicCard, topicsOf, type FamilyId, type Progress, type Topic } from "@/lib/grammar-topics";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";

// Entrada del piloto de Gramática: nivel → tema → ficha del tema → practicar. Prototipo aprobado por
// Ever el 2026-12-27 (BRIEF-GRAMATICA-NIVELES.md, «Entrada por temas»).

const FOCUS = "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
/** Desde aquí el resultado lleva ✓: con menos, el tema está visto, pero no sabido. */
const GOOD = 0.8;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function GrammarEntry({ level, onLevel, progress, openFamilies, onToggle, onTopic, onMixed }: {
  level: Level;
  onLevel: (l: Level) => void;
  progress: Progress;
  openFamilies: readonly FamilyId[];
  onToggle: (f: FamilyId) => void;
  onTopic: (t: Topic) => void;
  onMixed: () => void;
}) {
  const next = nextTopic(level, progress);
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-3xl font-semibold">Gramática</h1>
        <p className="text-muted-foreground">Sigue el orden del nivel o elige el tema que quieras.</p>
      </div>

      <div role="group" aria-label="Nivel" className="grid grid-cols-3 gap-2">
        {LEVELS.map((l) => {
          const topics = topicsOf(l);
          return (
            <button key={l} type="button" aria-pressed={level === l} onClick={() => onLevel(l)} className={cn("rounded-xl border-2 px-2 py-2.5 text-center transition-colors", FOCUS, level === l ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-muted")}>
              <span className="block font-semibold">HSK {l}</span>
              <span className="block text-xs text-muted-foreground tabular-nums">{topics.filter((t) => progress[t.key]).length} de {topics.length}</span>
            </button>
          );
        })}
      </div>

      <section aria-label={next.review ? "Repasa" : "Sigue con"} className="flex flex-col gap-3 rounded-2xl border border-border bg-linear-to-br from-card to-accent p-4 shadow-[0_10px_30px_rgba(60,40,20,.08)]">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold text-gold">{next.review ? "Repasa" : "Sigue con"}</p>
          <h2 className="font-display text-[1.375rem] leading-tight font-semibold text-balance">{next.topic.title}</h2>
          <p lang="zh-Hans" className="font-hanzi text-xl text-hanzi-ink">{sentenceOf(topicCard(next.topic).example)}</p>
        </div>
        <Button size="lg" onClick={() => onTopic(next.topic)}>Ver el tema</Button>
      </section>

      <button type="button" onClick={onMixed} className={cn("flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 text-left hover:bg-muted", FOCUS)}>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Todo mezclado</span>
          <span className="block text-sm text-muted-foreground">Para ver si reconoces el tema sin que te lo digan</span>
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
      </button>

      <section aria-labelledby="gramatica-temas" className="flex flex-col gap-2">
        <h2 id="gramatica-temas" className="mb-1 font-display text-xl font-semibold">Por tema</h2>
        {familiesOf(level).map((f) => {
          const open = openFamilies.includes(f.id);
          const done = f.topics.filter((t) => progress[t.key]).length;
          return (
            <div key={f.id} className="overflow-hidden rounded-2xl border border-border bg-card">
              <h3>
                <button type="button" aria-expanded={open} aria-controls={`familia-${f.id}`} onClick={() => onToggle(f.id)} className={cn("flex min-h-15 w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left hover:bg-muted focus-visible:ring-inset", FOCUS)}>
                  <span aria-hidden lang="zh-Hans" className="grid size-10.5 shrink-0 place-items-center rounded-xl bg-accent font-hanzi text-[1.375rem] text-hanzi-ink">{f.glyph}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block leading-snug font-semibold">{f.title}</span>
                    <span className="block text-xs text-muted-foreground">
                      {plural(f.topics.length, "tema", "temas")}
                      {done > 0 && ` · ${plural(done, "practicado", "practicados")}`}
                    </span>
                  </span>
                  <ChevronDown aria-hidden className={cn("size-5 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none", open && "rotate-180")} />
                </button>
              </h3>
              <ul id={`familia-${f.id}`} hidden={!open}>
                {f.topics.map((t) => {
                  const last = progress[t.key];
                  const good = !!last && last[0] / last[1] >= GOOD;
                  return (
                    <li key={t.key} className="border-t border-border">
                      <button type="button" onClick={() => onTopic(t)} className={cn("flex min-h-12.5 w-full items-center gap-3 px-4 py-2 text-left hover:bg-muted focus-visible:ring-inset", FOCUS)}>
                        <span className="min-w-0 flex-1 leading-snug">{t.title}</span>
                        {last && (
                          <span className={cn("flex shrink-0 items-center gap-1 text-sm tabular-nums", good ? "font-semibold text-(--dim-ctx)" : "text-muted-foreground")}>
                            {good && <Check aria-hidden className="size-4" />}
                            <span className="sr-only">Practicado: </span>
                            {last[0]}/{last[1]}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </section>
      <p className="text-sm text-muted-foreground">Contenido en borrador, sin revisar por la profesora. Tu avance se guarda solo en este navegador.</p>
    </main>
  );
}

/** La ficha de un tema: la regla, un ejemplo que se oye y el error típico. */
export function GrammarTopic({ topic, size, onBack, onTopic, onPractice }: { topic: Topic; size: number; onBack: () => void; onTopic: (t: Topic) => void; onPractice: () => void }) {
  const { example, error, continues } = topicCard(topic);
  const heading = useRef<HTMLHeadingElement>(null);
  // El botón que trajo hasta aquí ya no existe: el foco pasa al título, para teclado y lector de pantalla.
  useEffect(() => heading.current?.focus({ preventScroll: true }), [topic.key]);
  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col">
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-4 py-3 sm:px-6">
        <Button variant="ghost" size="lg" className="-ml-2.5 self-start text-muted-foreground" onClick={onBack}>
          <ChevronLeft aria-hidden /> Todos los temas
        </Button>
        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-semibold text-(--dim-ctx)">{FAMILIES.find((f) => f.id === topic.family)!.title} · HSK {topic.level}</p>
          <h1 ref={heading} tabIndex={-1} className="font-display text-[1.75rem] leading-tight font-semibold text-balance outline-none">{topic.title}</h1>
        </div>
        <p className="leading-relaxed">{topic.explanation}</p>
        <section aria-label="Ejemplo" className="flex items-start gap-3 rounded-2xl border border-border bg-linear-to-br from-card to-accent p-4 shadow-[0_10px_30px_rgba(60,40,20,.08)]">
          <div className="min-w-0 flex-1">
            <p lang="zh-Hans" className="font-hanzi text-[1.75rem] leading-snug text-hanzi-ink">
              {example.pieces.map((p, i) => (
                <span key={i} className="inline-block">{p}{i === example.pieces.length - 1 && example.end}</span>
              ))}
            </p>
            <p lang="zh-Latn" className="mt-1 text-sm text-muted-foreground">{pinyinOf(example.pinyin)}</p>
            <p className="mt-1">{example.es}</p>
          </div>
          <Button size="icon-lg" variant="outline" className="shrink-0 rounded-full" aria-label="Oír el ejemplo" onClick={() => speakChinese(sentenceOf(example))}>
            <Volume2 aria-hidden />
          </Button>
        </section>
        <section aria-labelledby="gramatica-error" className="flex flex-col gap-2">
          <h2 id="gramatica-error" className="font-display text-lg font-semibold">El error típico</h2>
          <p className="flex items-start gap-2.5">
            <X aria-hidden className={cn("mt-1 size-5 shrink-0", ANSWER_TONE.wrong.text)} />
            <span className="sr-only">Mal: </span>
            <span lang="zh-Hans" className="font-hanzi text-xl text-hanzi-ink">
              {error.pieces.map((p, i) => (i === error.wrongAt ? <s key={i} className={cn("inline-block decoration-2", ANSWER_TONE.wrong.text)}>{p}</s> : <span key={i} className="inline-block">{p}</span>))}
              {error.end}
            </span>
          </p>
          <div className="flex items-start gap-2.5">
            <Check aria-hidden className={cn("mt-1 size-5 shrink-0", ANSWER_TONE.right.text)} />
            <p>
              <span className="sr-only">Bien: </span>
              <span lang="zh-Hans" className="font-hanzi text-xl text-hanzi-ink">{error.right}</span>
              <span className="block text-sm text-muted-foreground">{error.es}</span>
            </p>
          </div>
          <p className="leading-relaxed">{error.why}</p>
        </section>
        {continues && (
          <button type="button" onClick={() => onTopic(continues)} className={cn("flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-left hover:bg-muted", FOCUS)}>
            <span className="min-w-0 flex-1">
              <span className="block text-sm text-muted-foreground">Sigue en HSK {continues.level}</span>
              <span className="block font-semibold">{continues.title}</span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
          </button>
        )}
      </main>
      <PracticeActionBar className="justify-center">
        <Button size="lg" className="w-full max-w-sm" onClick={onPractice}>Practicar {size} ejercicios</Button>
      </PracticeActionBar>
    </div>
  );
}

"use client";

import "@/components/student/practice-hub.css";
import "./guided-learn-lab.css";
import { useCallback, useMemo, useState } from "react";
import { Check } from "lucide-react";
import { RiceLines } from "@/components/hanzi/calligraphy-grid";
import { Xiaomo } from "@/components/mascot";
import { ClozeGame } from "@/components/student/cloze-game";
import { ListeningGame } from "@/components/student/listening-game";
import { PairingGame } from "@/components/student/pairing-game";
import { GuidedStudyCard } from "./guided-study-card";
import { ClassFlowProvider } from "@/components/student/practice/class-flow";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import type { Lesson } from "@/lib/lesson-types";
import type { ListenCard } from "@/lib/listening";
import type { PairCard } from "@/lib/pairing";
import type { ClozeMaterial } from "@/lib/student-practice";
import { cn } from "@/lib/utils";

// Piloto «Aprende con sesión guiada»: una sesión de Aprender en tres pasos con los ejercicios de Practicar. Los ejercicios
// van dentro de ClassFlowProvider, como en «Clase de hoy»: al terminar avisan en vez de mostrar su resultado, y la sesión
// pasa al siguiente. Sin id de clase: las respuestas se guardan como las de cualquier práctica.

export type GuidedSource = { fuente: string; title: string; seen: number; total: number };

type Phase = "descubrir" | "comprender" | "aplicar";
const PHASES: { key: Phase; glyph: string; title: string; text: string }[] = [
  { key: "descubrir", glyph: "学", title: "Descubrir", text: "Conoces cada palabra: cómo se escribe, cómo suena y qué significa." },
  { key: "comprender", glyph: "句", title: "Comprender", text: "La ves dentro de una frase y eliges la que falta." },
  { key: "aplicar", glyph: "练", title: "Aplicar", text: "La usas en dos ejercicios cortos: emparejar y escuchar." },
];
/** Cada pantalla de la sesión: antes de cada paso, su portada; «Aplicar» lleva dos ejercicios seguidos. */
type Step = { kind: "intro"; phase: Phase } | { kind: "study" } | { kind: "cloze" } | { kind: "pair" } | { kind: "listen" } | { kind: "closing" };
const STEPS: Step[] = [
  { kind: "intro", phase: "descubrir" },
  { kind: "study" },
  { kind: "intro", phase: "comprender" },
  { kind: "cloze" },
  { kind: "intro", phase: "aplicar" },
  { kind: "pair" },
  { kind: "listen" },
  { kind: "closing" },
];
const phaseOf = (s: Step): Phase | null => (s.kind === "intro" ? s.phase : s.kind === "study" ? "descubrir" : s.kind === "cloze" ? "comprender" : s.kind === "pair" || s.kind === "listen" ? "aplicar" : null);

export function GuidedLearnLab({ fuente, title, lesson, seed, cloze, spares, ear, bookmarked, favorites }: { fuente: string; title: string; lesson: Lesson; seed: number; cloze: ClozeMaterial; spares: PairCard[]; ear: { others: ListenCard[]; tones: boolean }; bookmarked: string[]; favorites: string[] }) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const step = STEPS[index];
  const next = useCallback(() => setIndex((i) => Math.min(i + 1, STEPS.length - 1)), []);
  const flow = useMemo(() => ({ classId: "", href: `/lab/aprende-guiado?fuente=${encodeURIComponent(fuente)}`, finish: next, timeUp: () => false, leave: () => router.push("/lab/aprende-guiado") }), [fuente, router, next]);
  const words = lesson.items.map((i) => ({ hanzi: i.word.hanzi, pinyin: i.word.senses[i.senseIndex]?.pinyin ?? "", meaning: i.word.senses[i.senseIndex]?.meaning.es ?? "" }));

  if (step.kind === "intro") return <PhaseIntro title={title} phase={step.phase} words={step.phase === "descubrir" ? words : null} onBegin={next} />;
  if (step.kind === "closing") return <Closing title={title} fuente={fuente} words={words} />;
  return (
    <ClassFlowProvider value={flow}>
      <div className="gl-flow flex min-h-[calc(100svh-6rem)] flex-col">
        <Strip current={phaseOf(step)} compact />
        {step.kind === "study" ? (
          <GuidedStudyCard key="study" lesson={lesson} bookmarked={bookmarked} favorites={favorites} />
        ) : step.kind === "cloze" ? (
          <ClozeGame key="cloze" lesson={lesson} signedIn seed={seed} material={cloze} />
        ) : step.kind === "pair" ? (
          <PairingGame key="pair" lesson={lesson} signedIn seed={seed} spares={spares} />
        ) : (
          <ListeningGame key="listen" lesson={lesson} signedIn seed={seed} others={ear.others} tones={ear.tones} />
        )}
      </div>
    </ClassFlowProvider>
  );
}

/** Los tres pasos en fila, cada uno en su casilla de caligrafía; el actual en tinta y los hechos con su marca. */
function Strip({ current, compact = false }: { current: Phase | null; compact?: boolean }) {
  const at = PHASES.findIndex((p) => p.key === current);
  return (
    <ol className={cn("gl-strip", compact && "gl-strip-compact")} aria-label="Pasos de la sesión">
      {PHASES.map((p, i) => (
        <li key={p.key} data-state={i < at ? "done" : i === at ? "now" : "next"} aria-current={i === at ? "step" : undefined}>
          <span lang="zh-Hans" aria-hidden className="pra-z gl-z"><RiceLines /><span>{p.glyph}</span></span>
          <span className="gl-step-name">{i < at && <Check aria-hidden className="size-3.5" strokeWidth={3} />}{p.title}</span>
        </li>
      ))}
    </ol>
  );
}

function PhaseIntro({ title, phase, words, onBegin }: { title: string; phase: Phase; words: { hanzi: string; pinyin: string; meaning: string }[] | null; onBegin: () => void }) {
  const p = PHASES.find((x) => x.key === phase)!;
  const n = PHASES.indexOf(p) + 1;
  return (
    <main className="gl-page">
      <div className="gl-card">
        <p className="gl-over">Aprender · {title}</p>
        <Strip current={phase} />
        <h1 className="gl-title">Paso {n} de 3 · {p.title}</h1>
        <p className="gl-text">{p.text}</p>
        {words && (
          <ul className="gl-words" aria-label="Las palabras de hoy">
            {words.map((w) => <li key={w.hanzi} lang="zh-Hans">{w.hanzi}</li>)}
          </ul>
        )}
        <div className="gl-actions">
          <Button size="lg" className="gl-go" onClick={onBegin} autoFocus>{n === 1 ? `Empezar con ${words?.length ?? ""} palabras` : "Seguir"}</Button>
          {n === 1 && <Link href="/aprende" className="gl-link">Ahora no</Link>}
        </div>
      </div>
    </main>
  );
}

function Closing({ title, fuente, words }: { title: string; fuente: string; words: { hanzi: string; pinyin: string; meaning: string }[] }) {
  return (
    <main className="gl-page">
      <div className="gl-card">
        <Xiaomo expression="happy" size={120} animation="appear" className="gl-xm" />
        <p className="gl-over">Aprender · {title}</p>
        <h1 className="gl-title">Aprendiste {words.length} palabras</h1>
        <p className="gl-text">Ya están en tu repaso: te las vuelvo a pedir cuando toque, en Practicar.</p>
        <ul className="gl-learned">
          {words.map((w) => (
            <li key={w.hanzi}>
              <span lang="zh-Hans" className="gl-h">{w.hanzi}</span>
              <span className="gl-py">{w.pinyin}</span>
              <span className="gl-es">{w.meaning}</span>
            </li>
          ))}
        </ul>
        <div className="gl-actions">
          {/* Enlace normal, no del router: la página se carga de nuevo y trae las siguientes palabras nuevas del tema. */}
          <a href={`/lab/aprende-guiado?fuente=${encodeURIComponent(fuente)}`} className={cn(buttonVariants({ size: "lg" }), "gl-go")}>Seguir con «{title}»</a>
          <Link href="/aprende" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "gl-go")}>Volver a Aprende</Link>
          <Link href="/lab/practicar-con" className="gl-link">Entrenarlas en Practicar</Link>
        </div>
      </div>
    </main>
  );
}

/** Sin tema elegido: de dónde aprender. Lo primero, el tema que dejó a medias. */
export function GuidedLearnPicker({ next, hsk, themes, error }: { next: GuidedSource | null; hsk: GuidedSource[]; themes: GuidedSource[]; error?: string }) {
  const item = (s: GuidedSource) => (
    <li key={s.fuente}>
      <Link href={`/lab/aprende-guiado?fuente=${encodeURIComponent(s.fuente)}`} className="gl-src">
        <b>{s.title}</b>
        <span>{s.total ? (s.seen ? `${s.seen} de ${s.total} vistas` : `${s.total} palabras · sin empezar`) : ""}</span>
        {s.total > 0 && <i aria-hidden className="gl-bar"><i style={{ width: `${(s.seen / s.total) * 100}%` }} /></i>}
      </Link>
    </li>
  );
  return (
    <main className="gl-page">
      <div className="gl-card gl-pick">
        <p className="gl-over">Aprender</p>
        <h1 className="gl-title">¿Qué quieres aprender?</h1>
        <p className="gl-text">Cada sesión son seis palabras nuevas en tres pasos: descubrir, comprender y aplicar.</p>
        <Strip current={null} />
        {error && <p className="gl-error" role="status">{error}</p>}
        {next && <><h2 className="gl-h2">Sigue donde ibas</h2><ul className="gl-list">{item(next)}</ul></>}
        {hsk.length > 0 && <><h2 className="gl-h2">Por nivel HSK</h2><ul className="gl-list">{hsk.map(item)}</ul></>}
        {themes.length > 0 && <><h2 className="gl-h2">Colecciones</h2><ul className="gl-list">{themes.map(item)}</ul></>}
        {error && <div className="gl-actions"><Link href="/lab/aprende-guiado" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "gl-go")}>Elegir otro tema</Link><Link href="/lab/practicar-con" className="gl-link">Ir a Practicar</Link></div>}
      </div>
    </main>
  );
}

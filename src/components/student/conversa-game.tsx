"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, Lightbulb, SendHorizontal, Volume2, X } from "lucide-react";
import { conversaHint, conversaReview, conversaTurn, openingAudio, type Reviewed, type ScaffoldPinyin } from "@/actions/conversa";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { goalsMet, lineProblem, mine, missesInARow, MISSES_BEFORE_HELP, MAX_TURNS, repeatsLast, wordsUsed, HINT_MAX, type Line, type Scene } from "@/lib/conversa";
import { bare, cleanIntent, diffSentences, hideAnswer } from "@/lib/free-correction";
import type { Hint, Scaffold } from "@/lib/conversa";
import { GAP } from "@/lib/conversa";
import { enqueueAnswer } from "@/lib/outbox";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { Marked } from "./free-correction-game";
import { ANSWER_TONE } from "./practice/answer-tone";
import { ResultsLayout } from "./practice/practice-results";
import { ToneText } from "./tone-text";

// «Conversa» (BRIEF-CONVERSA.md): una escena con metas. Ella (la IA) contesta con su voz; las correcciones
// llegan al final, frase por frase. En la memoria quedan el punto de gramática y si acertó; la conversación no.

/** Lo que ve el alumno cuando se acabó el cupo del día: reintentar no sirve. */
const LIMIT_TEXT = "Por hoy se acabó la práctica con IA. Vuelve mañana.";

type Said = { es: string; pinyin: string; audio: string | null; understood: boolean; scaffold?: { help: Scaffold; pinyin: ScaffoldPinyin } | null };
type Phase = "intro" | "chat" | "reviewing" | "summary";

const LABEL = "text-xs font-semibold tracking-[0.14em] text-gold";
const FIELD = "min-h-12 w-full min-w-0 rounded-xl border-2 border-input bg-card px-4 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

let playing: HTMLAudioElement | null = null;
function play(zh: string, audio: string | null) {
  playing?.pause();
  if (!audio) return speakChinese(zh);
  playing = new Audio(audio);
  playing.play().catch(() => speakChinese(zh));
}

function PlayButton({ zh, audio }: { zh: string; audio: string | null }) {
  return (
    <Button type="button" size="icon" className="size-9 shrink-0 rounded-full" aria-label="Oír otra vez" onClick={(e) => { e.stopPropagation(); play(zh, audio); }}>
      <Volume2 className="size-4" aria-hidden />
    </Button>
  );
}

/** Tres tramos bajo el título, uno por meta: se pintan al cumplirla (diseño de Ever, 2026-12-29). */
function GoalTrack({ scene, goals }: { scene: Scene; goals: string[] }) {
  return (
    <div className="flex gap-1" aria-hidden>
      {scene.metas.map((g) => (
        <span key={g.id} className="h-1 flex-1 overflow-hidden rounded-full bg-border">
          <span className={cn("block h-full bg-gold transition-[width] duration-700 ease-out motion-reduce:transition-none", goals.includes(g.id) ? "w-full" : "w-0")} />
        </span>
      ))}
    </div>
  );
}

/** La lista de metas: check de acierto la cumplida, dorado y en negrita la que sigue, gris lo que falta. */
function GoalList({ scene, goals, fresh = [], summary = false }: { scene: Scene; goals: string[]; fresh?: string[]; summary?: boolean }) {
  const next = summary ? undefined : scene.metas.find((g) => !goals.includes(g.id))?.id;
  return (
    <ul className="flex flex-col">
      {scene.metas.map((g) => {
        const done = goals.includes(g.id);
        return (
          <li key={g.id} className={cn("flex items-center gap-2.5 py-1 text-[15px] leading-snug", g.id === next ? "font-semibold text-foreground" : "text-muted-foreground")}>
            <span className={cn("flex size-4 shrink-0 items-center justify-center rounded-full", done ? ANSWER_TONE.right.solid : g.id === next ? "bg-gold" : "bg-muted-foreground/50", fresh.includes(g.id) && "motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:duration-500")} aria-hidden>
              {done && <Check className="size-3" strokeWidth={3} />}
            </span>
            {g.es.replace(/\.$/, "")}
            <span className="sr-only">{done ? ": cumplida" : ": pendiente"}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** La cara de Xiaomo: recorte del ícono aprobado, a la espera de un recurso propio de solo la cabeza. */
function XiaomoFace() {
  const img = "absolute top-[-48%] left-[-62%] h-auto w-[190%] max-w-none";
  return (
    <span className="relative block size-11 shrink-0 overflow-hidden rounded-full border border-gold/45 bg-card" aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/mascot/xiaomo/vector/xiaomo-light.svg" alt="" className={cn(img, "dark:hidden")} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/mascot/xiaomo/vector/xiaomo-dark.svg" alt="" className={cn(img, "hidden dark:block")} />
    </span>
  );
}

/** Xiaomo, el tutor, habla aparte de ella: qué le preguntan, un molde con hueco y, si lo pide, un ejemplo. */
function XiaomoHelp({ help, pinyin, onClose }: { help: Scaffold; pinyin: ScaffoldPinyin; onClose: () => void }) {
  const [example, setExample] = useState(false);
  const [before, after] = help.frame.split(GAP);
  return (
    <aside aria-label="Ayuda de Xiaomo" className="relative grid grid-cols-[2.75rem_1fr] gap-2.5 rounded-2xl border border-gold/45 bg-gold/10 py-3 pr-3 pl-2.5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2">
      <XiaomoFace />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="pr-8 text-xs font-semibold text-gold">Xiaomo te ayuda</p>
        <p>Te está preguntando <strong>{help.asks}</strong>.</p>
        <p>Puedes responder así:</p>
        <p lang="zh-Hans" className="font-hanzi text-2xl font-semibold">{before}<span className="mx-1 inline-block w-10 -translate-y-1.5 border-b-2 border-foreground" aria-label="hueco" />{after}</p>
        <p className="text-sm text-muted-foreground"><ToneText pinyin={pinyin.frame} colored /> · {help.frameEs}</p>
        {example ? (
          <div className="mt-1 flex flex-wrap items-center gap-2.5 border-t border-dashed border-border pt-2">
            <span lang="zh-Hans" className="font-hanzi text-xl">{help.example}</span>
            <PlayButton zh={help.example} audio={null} />
            <span className="text-sm text-muted-foreground">{help.exampleEs}</span>
          </div>
        ) : (
          <Button type="button" variant="outline" className="mt-1 self-start" onClick={() => setExample(true)}>Ver un ejemplo</Button>
        )}
      </div>
      <Button type="button" variant="ghost" size="icon" className="absolute top-1 right-1" aria-label="Cerrar la ayuda" onClick={onClose}><X aria-hidden /></Button>
    </aside>
  );
}

export function ConversaGame({ scene, openerPinyin, signedIn, onExit, onDone }: { scene: Scene; openerPinyin: string; signedIn: boolean; onExit: () => void; onDone: (id: string) => void }) {
  const [phase, setPhase] = useState<Phase>("intro");
  const [lines, setLines] = useState<Line[]>([{ who: "ella", zh: scene.abre.zh }]);
  const [said, setSaid] = useState<Record<number, Said>>({ 0: { es: scene.abre.es, pinyin: openerPinyin, audio: null, understood: true } });
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [goals, setGoals] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [warning, setWarning] = useState("");
  const [busy, setBusy] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [want, setWant] = useState("");
  const [hint, setHint] = useState<{ hint: Hint; pinyin: string } | null>(null);
  const [helpWarning, setHelpWarning] = useState("");
  const [helpBusy, setHelpBusy] = useState(false);
  const [helps, setHelps] = useState(0);
  /** Desde qué frase cuentan los «no te entendí» para el freno: avanza al saltar el freno y al recibir una ayuda, así salta una vez por racha. */
  const [hintAt, setHintAt] = useState(0);
  /** La ayuda se abrió por el freno de los «no te entendí»: lo dice arriba. */
  const [braked, setBraked] = useState(false);
  /** La frase de ella cuya ayuda muestra Xiaomo, o null. */
  const [tutor, setTutor] = useState<number | null>(null);
  /** Escribió con letras latinas: se le ofrece decirlo en chino con «¿Cómo lo digo?». */
  const [latin, setLatin] = useState(false);
  /** Metas recién cumplidas, para marcarlas con una animación breve. */
  const [fresh, setFresh] = useState<string[]>([]);
  const [review, setReview] = useState<Reviewed[] | null>(null);
  const [reviewFailed, setReviewFailed] = useState<false | "unavailable" | "limit">(false);
  const bottom = useRef<HTMLDivElement>(null);

  const myLines = mine(lines);
  const allGoals = goals.length === scene.metas.length;
  const outOfTurns = myLines.length >= MAX_TURNS;

  useEffect(() => {
    if (phase === "chat") bottom.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [lines.length, busy, phase, helpOpen, tutor]);

  const start = async () => {
    setPhase("chat");
    if (!signedIn) return;
    const audio = await openingAudio(scene.id).catch(() => null);
    setSaid((s) => ({ ...s, 0: { ...s[0], audio } }));
    play(scene.abre.zh, audio);
  };

  const send = async () => {
    if (busy || outOfTurns) return;
    const problem = lineProblem(typed);
    if (problem === "empty") return;
    if (problem === "latin") { setWarning(""); return setLatin(true); }
    if (problem === "not-hanzi") return setWarning("Escríbela solo en caracteres chinos, sin letras ni números.");
    if (problem === "nonsense") return setWarning("Eso no parece una frase. Escribe lo que quieres decir o pide «¿Cómo lo digo?».");
    if (problem === "long") return setWarning("Muy larga: mejor una idea por frase.");
    // Los dos frenos no llaman a la IA: repetir la misma frase o seguir a ciegas tras dos «no te entendí».
    if (repeatsLast(lines, typed)) return setWarning("Ya lo dijiste. Prueba otra forma o pide «¿Cómo lo digo?».");
    const herUnderstood = lines.flatMap((l, i) => (l.who === "ella" && i > 0 && i >= hintAt ? [said[i]?.understood ?? true] : []));
    if (missesInARow(herUnderstood) >= MISSES_BEFORE_HELP) {
      setWarning("");
      setHintAt(lines.length);
      // Tercer escalón: Xiaomo con el molde de su última pregunta. Sin molde, «¿Cómo lo digo?» como antes.
      const last = lines.length - 1;
      if (said[last]?.scaffold) setTutor(last);
      else { setBraked(true); setHelpOpen(true); }
      return;
    }
    setWarning("");
    const next: Line[] = [...lines, { who: "yo", zh: typed.trim() }];
    setLines(next);
    setTyped("");
    setBusy(true);
    const r = await conversaTurn(scene.id, next, goals).catch(() => ({ kind: "unavailable" as const }));
    setBusy(false);
    if (r.kind !== "turn") {
      // Se quita la frase para que pueda reenviarla tal cual.
      setLines(lines);
      setTyped(next.at(-1)!.zh);
      setWarning(r.kind === "signin" ? "Tu sesión se cerró. Entra de nuevo para seguir." : r.kind === "limit" ? LIMIT_TEXT : "No me llegó su respuesta. Tu frase sigue aquí: prueba de nuevo.");
      return;
    }
    setLines([...next, { who: "ella", zh: r.turn.zh }]);
    setSaid((s) => ({ ...s, [next.length]: { es: r.turn.es, pinyin: r.pinyin, audio: r.audio, understood: r.turn.understood, scaffold: r.turn.scaffold && r.scaffoldPinyin && { help: r.turn.scaffold, pinyin: r.scaffoldPinyin } } }));
    setTutor(null);
    const met = goalsMet(scene, r.goals, mine(next), goals);
    setFresh(met.filter((g) => !goals.includes(g)));
    setGoals(met);
    play(r.turn.zh, r.audio);
  };

  const askHelp = async () => {
    if (helpBusy || !want.trim()) return;
    if (cleanIntent(want) === null) return setHelpWarning("Sin correos, enlaces ni teléfonos.");
    setHelpWarning("");
    setHelpBusy(true);
    const r = await conversaHint(scene.id, lines, want).catch(() => ({ kind: "unavailable" as const }));
    setHelpBusy(false);
    if (r.kind !== "hint") return setHelpWarning(r.kind === "signin" ? "Tu sesión se cerró." : r.kind === "limit" ? LIMIT_TEXT : "No pude buscarlo ahora. Prueba de nuevo.");
    setHint(r);
    setHelps((n) => n + 1);
    setHintAt(lines.length);
    setBraked(false);
  };

  const finish = async () => {
    if (!myLines.length) return onExit();
    setPhase("reviewing");
    setReviewFailed(false);
    const r = await conversaReview(scene.id, lines).catch(() => ({ kind: "unavailable" as const }));
    if (r.kind !== "review") {
      setReviewFailed(r.kind === "limit" ? "limit" : "unavailable");
      return;
    }
    setReview(r.lines);
    setPhase("summary");
    if (allGoals) onDone(scene.id);
    // A la memoria: el punto de gramática y si estaba bien. La frase no.
    const sessionId = crypto.randomUUID();
    for (const { correction } of r.lines) {
      if (!correction?.point) continue;
      const kind = correction.reasons[0]?.kind;
      enqueueAnswer({ exercise: "conversa", sessionId, item: correction.point, hit: correction.correct, detail: kind && { kind, expected: scene.zh } });
    }
  };

  if (phase === "intro") {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-4 py-4">
        <button type="button" onClick={onExit} className="-ml-2 flex min-h-11 items-center gap-1 self-start text-sm text-muted-foreground"><ChevronLeft className="size-4" aria-hidden />Escenas</button>
        <div className="relative rounded-2xl bg-linear-to-b from-card to-accent px-5 py-6 text-center shadow-lg">
          <div className="pointer-events-none absolute inset-2 rounded-xl border border-seal/80" aria-hidden />
          <p className={LABEL}>ESCENA · HSK {scene.nivel}</p>
          <h1 lang="zh-Hans" className="mt-1 font-hanzi text-4xl font-semibold">{scene.zh}</h1>
          <p className="text-muted-foreground">{scene.es}</p>
          <p className="mt-3 text-sm">{scene.tu} Hablas con {scene.ella} (<span lang="zh-Hans" className="font-hanzi">{scene.ellaZh}</span>).</p>
        </div>
        <section>
          <h2 className={cn(LABEL, "mb-2")}>TUS METAS</h2>
          <ol className="flex flex-col gap-2">
            {scene.metas.map((g, i) => (
              <li key={g.id} className="flex items-baseline gap-2.5">
                <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full border-[1.5px] border-seal text-xs font-semibold text-seal">{i + 1}</span>
                {g.es}
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h2 className={cn(LABEL, "mb-2")}>PALABRAS QUE TE SIRVEN</h2>
          <ul className="flex flex-wrap gap-2">
            {scene.palabras.map((w) => (
              <li key={w.zh} className="rounded-xl border border-border bg-card px-3 py-1.5 text-sm">
                <span lang="zh-Hans" className="font-hanzi text-lg">{w.zh}</span> <ToneText pinyin={w.py} colored /> · {w.es}
              </li>
            ))}
          </ul>
        </section>
        <div className="mt-auto flex flex-col gap-3">
          {signedIn ? (
            <p className="text-center text-sm text-muted-foreground">Escribe con el teclado chino o díctale al celular. Sin cronómetro.</p>
          ) : (
            <p className="text-center text-sm">Entra con tu cuenta para conversar: cada respuesta la escribe una IA.</p>
          )}
          {signedIn ? (
            <Button size="lg" onClick={() => void start()}>Empezar</Button>
          ) : (
            <Link href="/login" className={buttonVariants({ size: "lg" })}>Entrar</Link>
          )}
        </div>
      </main>
    );
  }

  if (phase === "summary" && review) {
    const fixes = review.filter((r) => r.correction && !r.correction.correct).length;
    const used = wordsUsed(scene, myLines);
    return (
      <ResultsLayout
        title={allGoals ? "¡Escena completada!" : "Escena terminada"}
        summary={`${goals.length} de ${scene.metas.length} metas · ${myLines.length} ${myLines.length === 1 ? "frase tuya" : "frases tuyas"}${helps ? ` · ${helps} ${helps === 1 ? "ayuda" : "ayudas"}` : ""}`}
        bar={
          <>
            <Button size="lg" onClick={onExit}>Otra escena</Button>
            <Button size="lg" variant="outline" onClick={() => { setLines([{ who: "ella", zh: scene.abre.zh }]); setGoals([]); setHelps(0); setHintAt(0); setBraked(false); setTutor(null); setFresh([]); setReview(null); setReviewFailed(false); setOpen(new Set()); setPhase("intro"); }}>Repetir la escena</Button>
          </>
        }
      >
        <section className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
          <h2 className="text-sm font-medium text-muted-foreground">Metas de la conversación</h2>
          <GoalList scene={scene} goals={goals} summary />
          {!allGoals && <p className="text-sm text-muted-foreground">Las pendientes te esperan si repites la escena.</p>}
        </section>
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between"><h2 className={LABEL}>TUS FRASES</h2><span className="text-sm text-muted-foreground">{fixes ? `${fixes} para corregir` : "Todas bien"}</span></div>
          {review.map(({ correction, pinyin }, i) => {
            const line = myLines[i];
            if (!correction) return (
              <div key={i} className="rounded-xl border border-border bg-card p-4">
                <p lang="zh-Hans" className="font-hanzi text-xl">{line}</p>
                <p className="text-sm text-muted-foreground">Esta no se pudo revisar.</p>
              </div>
            );
            if (correction.correct) return (
              <div key={i} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card p-4">
                <p lang="zh-Hans" className="font-hanzi text-xl">{line}</p>
                <span className={cn("shrink-0 text-sm font-semibold", ANSWER_TONE.right.text)}>✓ Bien</span>
              </div>
            );
            return <FixCard key={i} line={line} corrected={correction.corrected} reasons={correction.reasons.map((r) => r.text)} pinyin={pinyin} />;
          })}
          <p className="text-xs text-muted-foreground">Revisadas con IA: puede equivocarse.</p>
        </section>
        <section className="flex flex-col gap-2">
          <h2 className={LABEL}>PALABRAS DE LA ESCENA</h2>
          <ul className="flex flex-wrap gap-2 text-sm">
            {scene.palabras.map((w) => (
              <li key={w.zh} className="rounded-xl border border-border bg-card px-3 py-1">
                <span lang="zh-Hans" className="font-hanzi text-lg">{w.zh}</span> {used.includes(w.zh) ? "✓ la usaste" : <span className="text-muted-foreground">no la usaste</span>}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">Los puntos de gramática que fallaste van a «Lo que te cuesta», en Perfil.</p>
        </section>
      </ResultsLayout>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-xl min-h-0 flex-1 flex-col">
      <header className="sticky top-[var(--lab-banner-h,0px)] z-10 flex flex-col gap-2 border-b border-border bg-background px-4 pt-2 pb-3">
        <div className="flex items-center gap-2">
          <button type="button" onClick={onExit} aria-label="Salir de la escena" className="-ml-2 flex size-11 items-center justify-center"><ChevronLeft className="size-5" aria-hidden /></button>
          <h1 lang="zh-Hans" className="font-hanzi text-lg font-semibold">{scene.zh}</h1>
          <span className="ml-auto text-sm whitespace-nowrap text-muted-foreground">{goals.length} de {scene.metas.length} metas</span>
        </div>
        <GoalTrack scene={scene} goals={goals} />
      </header>

      {/* Fijos solo el título y los tramos (D37): la lista se ve al empezar y sube con la conversación, para que con el teclado abierto quede espacio. */}
      <section aria-label="Metas de la conversación" className="mx-4 mt-3 rounded-xl border border-border bg-card px-3.5 pt-2.5 pb-1.5">
        <h2 className="mb-0.5 text-[13px] font-medium text-muted-foreground">Metas de la conversación</h2>
        <GoalList scene={scene} goals={goals} fresh={fresh} />
      </section>

      <main className="flex flex-1 flex-col gap-2.5 px-4 py-4" aria-live="polite">
        {lines.map((l, i) => {
          if (l.who === "yo") return <p key={i} lang="zh-Hans" className="max-w-[85%] self-end rounded-2xl rounded-tr-sm bg-accent px-3 py-2 font-hanzi text-xl">{l.zh}</p>;
          const s = said[i];
          const shown = open.has(i);
          return (
            <div key={i} className="flex max-w-[85%] flex-col gap-1.5 self-start">
              {/* La burbuja no puede ser un <button>: lleva dentro el de audio. Un botón la cubre entera y el de audio va encima. */}
              <div className="relative flex flex-col gap-1 rounded-2xl rounded-tl-sm border border-border bg-card px-3 py-2 text-left">
                <button
                  type="button"
                  aria-expanded={shown}
                  aria-label={shown ? "Ocultar pinyin y traducción" : "Ver pinyin y traducción"}
                  onClick={() => setOpen((o) => { const n = new Set(o); if (n.has(i)) n.delete(i); else n.add(i); return n; })}
                  className="absolute inset-0 rounded-[inherit] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                />
                <span className="flex items-center gap-2.5">
                  <span lang="zh-Hans" className="font-hanzi text-xl">{l.zh}</span>
                  {s && <span className="relative"><PlayButton zh={l.zh} audio={s.audio} /></span>}
                </span>
                {shown && s && (
                  <span className="border-t border-dashed border-border pt-1 text-sm text-muted-foreground">
                    <ToneText pinyin={s.pinyin} colored />
                    <span className="block">{s.es}</span>
                  </span>
                )}
              </div>
              {s && !s.understood && i === lines.length - 1 && tutor === null && (
                i >= 3 && said[i - 2] && !said[i - 2].understood
                  ? <p className="ml-1.5 text-xs text-muted-foreground">Te lo preguntó de otra forma.</p>
                  : <p className="rounded-xl bg-gold/12 px-3 py-2 text-sm">No te entendió, como pasaría de verdad. Dilo de otra forma o pide «¿Cómo lo digo?».</p>
              )}
            </div>
          );
        })}
        {lines.length === 1 && <p className="text-center text-xs text-muted-foreground">Toca una frase suya para ver el pinyin y qué dice.</p>}
        {tutor !== null && said[tutor]?.scaffold && <XiaomoHelp key={tutor} help={said[tutor]!.scaffold!.help} pinyin={said[tutor]!.scaffold!.pinyin} onClose={() => setTutor(null)} />}
        {busy && <p className="self-start rounded-2xl border border-border bg-card px-3 py-2 text-muted-foreground" aria-label="Está escribiendo">…</p>}
        {allGoals && !busy && <p className="text-center text-xs text-muted-foreground">Lograste las metas. Puedes seguir conversando o terminar.</p>}
        <div ref={bottom} />
      </main>

      <div className="sticky bottom-0 flex flex-col gap-2 border-t border-border bg-card px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {phase === "reviewing" ? (
          <div className="flex flex-col gap-2 py-2 text-center">
            {reviewFailed === "limit" ? (
              <>
                <p>{LIMIT_TEXT} La revisión de tus frases también usa la IA.</p>
                <Button size="lg" variant="ghost" onClick={() => setPhase("chat")}>Volver a la conversación</Button>
              </>
            ) : reviewFailed ? (
              <>
                <p>No pude revisar tus frases ahora.</p>
                <Button size="lg" onClick={() => void finish()}>Probar de nuevo</Button>
                <Button size="lg" variant="ghost" onClick={() => setPhase("chat")}>Volver a la conversación</Button>
              </>
            ) : (
              <p className="text-muted-foreground">Revisando tus frases…</p>
            )}
          </div>
        ) : helpOpen ? (
          <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void askHelp(); }}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold">¿Cómo lo digo?</h2>
              <Button type="button" variant="ghost" onClick={() => { setHelpOpen(false); setHint(null); setWant(""); setHelpWarning(""); setBraked(false); }}>Cerrar</Button>
            </div>
            {hint ? (
              <div className="flex flex-col gap-2 rounded-xl border border-border bg-background p-3">
                <p className={LABEL}>ASÍ SE DICE</p>
                <p lang="zh-Hans" className="font-hanzi text-2xl font-semibold">{hint.hint.zh}</p>
                <div className="flex items-center gap-2"><PlayButton zh={hint.hint.zh} audio={null} /><ToneText pinyin={hint.pinyin} colored /></div>
                {hint.hint.why && <p className="text-sm">{hint.hint.why}</p>}
                <p className="text-sm text-muted-foreground">Escríbela tú en la conversación: no se copia sola.</p>
                <Button type="button" variant="outline" onClick={() => { setHint(null); setWant(""); }}>Preguntar otra cosa</Button>
              </div>
            ) : (
              <>
                {braked && <p className="rounded-xl bg-gold/12 px-3 py-2 text-sm">Dos veces no te entendió. Antes de intentarlo otra vez, mira cómo se dice.</p>}
                <label htmlFor="conversa-want" className="text-sm text-muted-foreground">Escríbelo en español</label>
                <input id="conversa-want" lang="es" autoComplete="off" maxLength={HINT_MAX} value={want} onChange={(e) => { setWant(e.target.value); setHelpWarning(""); }} className={FIELD} />
                {helpWarning && <p role="alert" className="text-sm text-destructive">{helpWarning}</p>}
                <Button type="submit" size="lg" disabled={!want.trim() || helpBusy}>{helpBusy ? "Buscando…" : "¿Cómo se dice?"}</Button>
              </>
            )}
          </form>
        ) : (
          <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); void send(); }}>
            {outOfTurns ? (
              <p className="text-center text-sm">Llegaste a {MAX_TURNS} frases: termina para ver las correcciones.</p>
            ) : (
              <div className="flex gap-2">
                <label htmlFor="conversa-line" className="sr-only">Tu respuesta en chino</label>
                <input id="conversa-line" lang="zh-Hans" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} placeholder="Escribe en chino…" value={typed} readOnly={busy} onChange={(e) => { setTyped(e.target.value); setWarning(""); setLatin(false); }} className={cn(FIELD, "font-hanzi text-xl placeholder:font-sans placeholder:text-base")} />
                <Button type="submit" size="icon-lg" className="size-12 shrink-0" aria-label="Enviar" disabled={busy || !typed.trim()}><SendHorizontal aria-hidden /></Button>
              </div>
            )}
            {warning && <p role="alert" className="text-sm text-destructive">{warning}</p>}
            {latin && (
              <>
                <p role="status" className="text-sm">Aquí se escribe en caracteres chinos.</p>
                <Button type="button" variant="outline" onClick={() => { setWant(cleanIntent(typed) ? typed.trim().slice(0, HINT_MAX) : ""); setTyped(""); setLatin(false); setHelpOpen(true); }}>Ayúdame a decirlo en chino</Button>
              </>
            )}
            {myLines.length > 0 && (allGoals || outOfTurns) && <Button type="button" size="lg" onClick={() => void finish()} disabled={busy}>Terminar y ver correcciones</Button>}
            <div className="flex items-center justify-between gap-2">
              <Button type="button" variant="ghost" className="-ml-3" onClick={() => setHelpOpen(true)} disabled={busy}><Lightbulb aria-hidden />¿Cómo lo digo?</Button>
              {myLines.length > 0 && !(allGoals || outOfTurns) && <Button type="button" variant="ghost" onClick={() => void finish()} disabled={busy}>Terminar aquí</Button>}
            </div>
            <p className="text-xs text-muted-foreground">Responde una IA externa (DeepSeek, en China) sin tu nombre. No escribas datos personales. Renshi no guarda la conversación.</p>
          </form>
        )}
      </div>
    </div>
  );
}

/** Una frase corregida y, si quiere, reescribirla de memoria con la corrección tapada. Se comprueba aquí, sin otra llamada. */
function FixCard({ line, corrected, reasons, pinyin }: { line: string; corrected: string; reasons: string[]; pinyin: string }) {
  const [state, setState] = useState<"read" | "writing" | "fixed">("read");
  const [again, setAgain] = useState("");
  const [warning, setWarning] = useState("");
  const diff = diffSentences(line, corrected);
  const writing = state === "writing";
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
      <Marked parts={diff.from} as="del" className="text-xl" />
      {!writing && (
        <>
          <Marked parts={diff.to} as="ins" className="text-xl" />
          <div className="flex items-center gap-2">
            <PlayButton zh={corrected} audio={null} />
            <ToneText pinyin={pinyin} colored />
          </div>
        </>
      )}
      <ul className="flex flex-col gap-1 text-sm">{reasons.map((r) => <li key={r}>{writing ? hideAnswer(r, corrected) : r}</li>)}</ul>
      {state === "read" && <Button type="button" variant="outline" onClick={() => setState("writing")}>Escríbela de nuevo</Button>}
      {state === "fixed" && <p className={cn("text-sm font-semibold", ANSWER_TONE.right.text)}>✓ Ahora sí</p>}
      {writing && (
        <form className="flex flex-col gap-2 border-t border-border pt-2" onSubmit={(e) => { e.preventDefault(); if (bare(again) === bare(corrected)) setState("fixed"); else setWarning("Todavía no es igual a la corregida."); }}>
          <label className="sr-only" htmlFor={`again-${line}`}>La frase corregida, de memoria</label>
          <input id={`again-${line}`} lang="zh-Hans" autoFocus autoComplete="off" value={again} onChange={(e) => { setAgain(e.target.value); setWarning(""); }} className={cn(FIELD, "font-hanzi text-xl")} />
          {warning && <p role="alert" className="text-sm text-destructive">{warning}</p>}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => { setWarning(""); setState("read"); }}>Ver la corrección</Button>
            <Button type="submit" className="flex-1" disabled={!again.trim()}>Comprobar</Button>
          </div>
        </form>
      )}
    </div>
  );
}

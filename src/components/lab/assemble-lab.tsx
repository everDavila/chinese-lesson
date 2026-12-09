"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Eye, EyeOff, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { muteStore } from "@/components/student/ficha-estudio";
import { ToneText } from "@/components/student/tone-text";
import { buildRound, buildTray, gradeSlots, place, ROUND_SIZE, solved, type AssembleChar, type Part } from "@/lib/assemble";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";

// Piloto «Ensambla el hanzi»: se ve un carácter y hay que armarlo con sus piezas.
// Se elige entre cinco fichas (las dos buenas y tres de relleno) y se colocan en el
// marco, en su sitio: izquierda-derecha o arriba-abajo según el carácter. Se puede
// tocar la ficha (va al primer hueco libre) o arrastrarla a un hueco; tocar un hueco
// la devuelve. Al acertar, las piezas se funden en el carácter y se explica qué
// aporta cada una (significado o sonido) con los colores de «Cómo se forma».
// Antes de acertar las fichas no llevan color, para no delatar la respuesta.
// Individual y sin base de datos. Todo en español, como los otros pilotos.

const DRAG_THRESHOLD = 6;
const WRONG_MS = 800;
const ROLE_NAME = { semantic: "significado", phonetic: "sonido", other: "forma" } as const;

type Phase = "idle" | "playing" | "solved" | "over";
type Drag = { piece: string; x: number; y: number };

function roleClass(p: Part) {
  return p.role === "semantic" ? "text-radical" : p.role === "phonetic" ? "text-phonetic" : "";
}

export function AssembleLab({ chars }: { chars: AssembleChar[] }) {
  // La ronda y su bandeja se arman al pulsar «Empezar» (no al renderizar): `Math.random` en el render haría que servidor y cliente no coincidan.
  const [round, setRound] = useState<AssembleChar[]>([]);
  const [tray, setTray] = useState<string[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [index, setIndex] = useState(0);
  const [slots, setSlots] = useState<(string | null)[]>([null, null]);
  const [wrong, setWrong] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [firstTry, setFirstTry] = useState<boolean[]>([]);
  const [guide, setGuide] = useState(true);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragStart = useRef<{ piece: string; x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const muted = useSyncExternalStore(muteStore.subscribe, muteStore.snapshot, muteStore.serverSnapshot);

  const pool = useMemo(() => chars.flatMap((c) => c.parts.map((p) => p.char)), [chars]);
  const target = round[index] as AssembleChar | undefined;

  const load = (list: AssembleChar[], i: number) => {
    setIndex(i);
    setTray(buildTray(list[i], pool, Math.random));
    setSlots([null, null]);
    setWrong(false);
    setMistakes(0);
    setPhase("playing");
  };
  const start = () => {
    const list = buildRound(chars, ROUND_SIZE, Math.random);
    setRound(list);
    setFirstTry([]);
    load(list, 0);
  };
  const next = () => {
    if (index === round.length - 1) return setPhase("over");
    load(round, index + 1);
  };

  /** Coloca una ficha y, con los dos huecos llenos, corrige. */
  const put = (piece: string, at?: number) => {
    if (!target || phase !== "playing" || wrong) return;
    const nextSlots = place(slots, piece, at);
    setSlots(nextSlots);
    const grade = gradeSlots(target, nextSlots);
    if (grade.includes("empty")) return;
    if (solved(grade)) {
      setFirstTry((f) => [...f, mistakes === 0]);
      setPhase("solved");
      if (!muted) speakChinese(target.char);
      return;
    }
    // Falló: las que estaban bien se quedan, las mal vuelven a la bandeja.
    setWrong(true);
    setMistakes((m) => m + 1);
    setTimeout(() => {
      setSlots(nextSlots.map((s, i) => (grade[i] === "right" ? s : null)));
      setWrong(false);
    }, WRONG_MS);
  };
  const remove = (i: number) => {
    if (phase !== "playing" || wrong) return;
    setSlots((s) => s.map((x, k) => (k === i ? null : x)));
  };

  // Arrastre con Pointer Events (dedo y ratón), como en Emparejar. Un toque sin mover coloca la ficha.
  const slotAt = (x: number, y: number) => {
    const n = Number(document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-slot]")?.dataset.slot);
    return Number.isInteger(n) ? n : undefined;
  };
  const onDown = (piece: string) => (e: React.PointerEvent) => {
    if (phase !== "playing" || wrong) return;
    dragStart.current = { piece, x: e.clientX, y: e.clientY };
    dragged.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const s = dragStart.current;
    if (!s) return;
    if (!dragged.current && Math.hypot(e.clientX - s.x, e.clientY - s.y) < DRAG_THRESHOLD) return;
    dragged.current = true;
    setDrag({ piece: s.piece, x: e.clientX, y: e.clientY });
  };
  const onUp = (e: React.PointerEvent) => {
    const s = dragStart.current;
    dragStart.current = null;
    setDrag(null);
    if (!s) return;
    if (!dragged.current) return put(s.piece);
    const at = slotAt(e.clientX, e.clientY);
    if (at !== undefined) put(s.piece, at);
  };
  const onCancel = () => {
    dragStart.current = null;
    setDrag(null);
  };

  if (phase === "idle") {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center gap-6 px-4 py-10 text-center">
        <h1 className="font-hanzi text-4xl font-semibold">Ensambla el hanzi</h1>
        <p className="text-muted-foreground">
          Casi todos los caracteres se arman con dos piezas: una que da el <span className="font-medium text-radical">significado</span> y otra que da el <span className="font-medium text-phonetic">sonido</span>. Mira el carácter y arma sus piezas: tócalas o arrástralas a su sitio.
        </p>
        <div className="flex items-center gap-3 font-hanzi text-6xl" aria-hidden>
          <span className="text-radical">讠</span>
          <span className="text-2xl text-muted-foreground">+</span>
          <span className="text-phonetic">青</span>
          <span className="text-2xl text-muted-foreground">=</span>
          <span>请</span>
        </div>
        <p className="text-sm text-muted-foreground">{chars.length} caracteres de HSK 1–2, en rondas de {ROUND_SIZE}.</p>
        <Button size="lg" onClick={start}>Empezar</Button>
        <p className="text-xs text-muted-foreground">
          Descomposición: Make Me a Hanzi (LGPL-3.0-or-later). Significados de los caracteres: borrador de Gushi (CC BY-SA 4.0), sin revisar.
        </p>
      </main>
    );
  }

  if (phase === "over") {
    const good = firstTry.filter(Boolean).length;
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center gap-6 px-4 py-10 text-center">
        <h1 className="text-xl font-semibold text-muted-foreground">¡Ronda completa!</h1>
        <p className="font-hanzi text-7xl font-semibold text-primary tabular-nums" aria-label={`${good} de ${round.length} a la primera`}>
          {good} <span className="text-muted-foreground/60">/</span> {round.length}
        </p>
        <p className="text-muted-foreground">armados a la primera</p>
        <ul className="grid w-full grid-cols-2 gap-2 text-left sm:grid-cols-4">
          {round.map((c, i) => (
            <li key={c.char} className="flex items-center gap-2 rounded-xl border border-border bg-card p-2">
              <span lang="zh-Hans" className="font-hanzi text-3xl">{c.char}</span>
              <span className="flex flex-col text-xs leading-tight">
                <span className="font-hanzi text-sm">
                  <span className={roleClass(c.parts[0])}>{c.parts[0].char}</span> + <span className={roleClass(c.parts[1])}>{c.parts[1].char}</span>
                </span>
                <span className="text-muted-foreground">{firstTry[i] ? "a la primera" : "con errores"}</span>
              </span>
            </li>
          ))}
        </ul>
        <Button size="lg" onClick={start}>Otra ronda</Button>
      </main>
    );
  }

  if (!target) return null;
  const grade = gradeSlots(target, slots);
  const done = phase === "solved";
  const horizontal = target.layout === "lr";
  const free = tray.filter((p) => !slots.includes(p));

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center gap-4 px-4 py-4">
      <div className="flex w-full items-center justify-between text-sm text-muted-foreground tabular-nums">
        <span>{index + 1} / {round.length}</span>
        <button type="button" onClick={() => setGuide((g) => !g)} aria-pressed={guide} className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 hover:bg-muted">
          {guide ? <Eye className="size-4" aria-hidden /> : <EyeOff className="size-4" aria-hidden />} Guía del carácter
        </button>
      </div>

      <section className="flex flex-col items-center gap-1 text-center" aria-live="polite">
        <ToneText pinyin={target.pinyin} colored className="text-3xl font-medium" />
        <p className="h-5 text-sm text-muted-foreground">{target.meaning ?? " "}</p>
      </section>

      {/* El marco: dos huecos en la disposición del carácter, con el carácter de guía detrás. */}
      <div
        data-frame
        className={cn(
          "relative flex size-52 rounded-2xl border border-border bg-card p-2",
          horizontal ? "flex-row" : "flex-col",
          done ? "gap-0" : "gap-2",
          "transition-[gap] duration-500",
          wrong && "motion-safe:animate-[shake_0.4s_ease-in-out]",
        )}
      >
        <span
          lang="zh-Hans"
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 flex items-center justify-center font-hanzi text-[10.5rem] leading-none transition-opacity duration-500",
            done ? "opacity-100" : guide ? "opacity-15" : "opacity-0",
          )}
        >
          {target.char}
        </span>
        {target.parts.map((part, i) => {
          const piece = slots[i];
          return (
            <button
              key={i}
              type="button"
              data-slot={i}
              onClick={() => piece && remove(i)}
              disabled={done}
              aria-label={piece ? `Quitar ${piece}` : `Hueco ${horizontal ? (i === 0 ? "izquierdo" : "derecho") : i === 0 ? "de arriba" : "de abajo"}`}
              className={cn(
                "relative z-10 flex flex-1 items-center justify-center rounded-xl border-2 transition-colors duration-500",
                done ? "border-transparent" : "border-dashed border-muted-foreground/40",
                !done && !piece && "hover:bg-muted/60",
                grade[i] === "wrong" && wrong && "border-solid border-foreground/70 bg-muted",
                grade[i] === "right" && !done && "border-solid border-rating-3 bg-rating-3/10",
              )}
            >
              {piece && (
                <span lang="zh-Hans" className={cn("font-hanzi text-7xl leading-none transition-opacity duration-500", done && "opacity-0")}>
                  {piece}
                </span>
              )}
              {grade[i] === "wrong" && wrong && <span className="absolute top-1 right-2 text-lg" aria-hidden>✕</span>}
              <span className="sr-only">{done ? part.char : ""}</span>
            </button>
          );
        })}
      </div>

      {done ? (
        <section className="flex w-full flex-col items-center gap-3">
          <p className="text-sm font-medium text-rating-3">{mistakes === 0 ? "¡A la primera!" : `¡Armado! (${mistakes} ${mistakes === 1 ? "error" : "errores"})`}</p>
          <ul className="grid w-full grid-cols-2 gap-2">
            {target.parts.map((p) => (
              <li key={p.char} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
                <span lang="zh-Hans" className={cn("font-hanzi text-5xl leading-none", roleClass(p))}>{p.char}</span>
                <span className="flex min-w-0 flex-col text-left text-sm leading-tight">
                  <span className={cn("font-medium", roleClass(p))}>{ROLE_NAME[p.role]}</span>
                  {p.role === "phonetic" && p.pinyin ? (
                    <span className="text-muted-foreground">suena «{p.pinyin}», el carácter se lee «{target.pinyin}»</span>
                  ) : (
                    <span className="truncate text-muted-foreground">{p.meaning ?? p.pinyin ?? ""}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => speakChinese(target.char)} aria-label="Oír el carácter"><Volume2 aria-hidden /> Oír</Button>
            <Button onClick={next}>{index === round.length - 1 ? "Ver resultado" : "Siguiente →"}</Button>
          </div>
        </section>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">Arma {target.char}: toca o arrastra las piezas</p>
          <ul className="flex flex-wrap justify-center gap-2" aria-label="Piezas">
            {tray.map((p) => {
              const used = !free.includes(p);
              return (
                <li key={p}>
                  <button
                    type="button"
                    lang="zh-Hans"
                    disabled={used}
                    onPointerDown={onDown(p)}
                    onPointerMove={onMove}
                    onPointerUp={onUp}
                    onPointerCancel={onCancel}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); put(p); } }}
                    aria-label={p}
                    className={cn(
                      "flex size-16 cursor-grab touch-none items-center justify-center rounded-xl border-2 border-border bg-card font-hanzi text-4xl leading-none shadow-sm select-none transition-opacity",
                      used && "opacity-25",
                      drag?.piece === p && "opacity-40",
                    )}
                  >
                    {p}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {drag && (
        <div aria-hidden className="pointer-events-none fixed z-50" style={{ left: drag.x, top: drag.y, transform: "translate(-50%, -50%)" }}>
          <span lang="zh-Hans" className="flex size-20 items-center justify-center rounded-2xl border-2 border-primary bg-card font-hanzi text-5xl shadow-lg">{drag.piece}</span>
        </div>
      )}
    </main>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, Heart, RotateCcw, Volume2, VolumeX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { muteStore } from "@/components/student/ficha-estudio";
import { ToneCurve } from "@/components/student/tone-curves";
import { TONE_COLOR, ToneText } from "@/components/student/tone-text";
import { chineseVoiceStore, speakChinese, stopChinese } from "@/lib/speech";
import { playToneContour, soundPrefStore } from "@/lib/tone-sound";
import {
  buildRound,
  HEAL_EVERY,
  HUNT_TONES,
  LIVES,
  nextLives,
  pointsFor,
  ROUND_SIZE,
  timeLimitMs,
  type HuntItem,
  type HuntTone,
} from "@/lib/tone-hunt";
import { cn } from "@/lib/utils";
import { ANSWER_TONE } from "@/components/student/practice/answer-tone";

// Piloto «Cazador de tonos»: suena un carácter y hay que cazar su tono antes de
// que se cierre el anillo, que solo corre DESPUÉS de oír (fase «listening»: se
// espera a que termine el audio, con un tope por si el navegador no avisa).
// El sonido es el objetivo: con voz china disponible y sin silenciar, el carácter
// se esconde hasta responder. Sin voz china (o si se prefiere) suena un «sonido
// de práctica»: la melodía del tono con WebAudio; entonces el carácter se muestra.
// La respuesta se da arrastrando el «eco» (el círculo del objetivo) a una curva, o
// tocando la curva (o con las teclas 1–4). Tocar el eco lo vuelve a oír. En la
// corrección sale el significado, del borrador sin curar de Gushi (se avisa). Al acertar, la curva elegida viaja al pulso y la
// ficha pasa a su casilla de la colección, que es también el progreso de la
// ronda; al fallar se marca (con ✕, no solo con color), se dibuja la curva
// correcta, la palabra suena otra vez y se avanza con «Siguiente tono». Cada tres
// aciertos seguidos se recupera un corazón. Lo que se escapa se repasa en una
// ronda corta. Los puntos son secundarios. Individual, sin base de datos; solo
// guarda el mejor puntaje de las rondas normales en este navegador.
// Color: el rojo/salmón y el verde ya son colores de tono, así que el acierto y
// el fallo se distinguen además por forma (✓ y ✕, borde sólido o discontinuo).

const NAME: Record<HuntTone, string> = { 1: "plano", 2: "sube", 3: "baja y sube", 4: "baja" };
const BEST_KEY = "renshi:lab:cazador-tonos:mejor";
/** Tras un acierto se avanza solo, lo justo para ver la captura. Al fallar no: hay que oír y leer. */
const RIGHT_MS = 900;
/** Si el audio no avisa que terminó (pasa en algunos navegadores), el reloj arranca igual. */
const LISTEN_FALLBACK_MS = 3500;
const RING = { r: 61, c: 2 * Math.PI * 61 };
/** Lo que hay que mover el dedo antes de que un toque cuente como arrastre. */
const DRAG_THRESHOLD = 6;

type Phase = "idle" | "listening" | "playing" | "feedback" | "over";
type Mode = "normal" | "rescue";
type Answer = HuntTone | "timeout";
type Result = "hit" | "miss";
type Drag = { x: number; y: number; over: HuntTone | null };

/** Aviso de la fuente de los significados (CC BY-SA 4.0 exige atribuir). */
const MEANINGS_NOTE = "Significados: borrador de Gushi (CC BY-SA 4.0), sin revisar.";

/**
 * Anillo alrededor del objetivo, con el pulso detrás. Mientras se escucha
 * (`running` falso) está completo y quieto; al empezar el reloj se cierra en `ms`,
 * y en los últimos 2 s el pulso se acelera.
 */
function TimeRing({ ms, running }: { ms: number; running: boolean }) {
  const [go, setGo] = useState(false);
  const [urgent, setUrgent] = useState(false);
  useEffect(() => {
    if (!running) return;
    const frame = requestAnimationFrame(() => setGo(true));
    const timer = setTimeout(() => setUrgent(true), Math.max(0, ms - 2000));
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [ms, running]);
  return (
    <>
      <span className="pointer-events-none absolute inset-2 rounded-full bg-primary/25 motion-safe:animate-ping" style={{ animationDuration: urgent ? "450ms" : undefined }} aria-hidden />
      <svg viewBox="0 0 128 128" className="pointer-events-none absolute inset-0 size-full -rotate-90" fill="none" strokeWidth="5" strokeLinecap="round" aria-hidden>
        <circle cx="64" cy="64" r={RING.r} className="stroke-muted" />
        <circle
          cx="64"
          cy="64"
          r={RING.r}
          className="stroke-primary"
          strokeDasharray={RING.c}
          style={{ strokeDashoffset: go ? RING.c : 0, transition: go ? `stroke-dashoffset ${ms}ms linear` : "none" }}
        />
      </svg>
    </>
  );
}

function Lives({ lives }: { lives: number }) {
  return (
    <span className="flex items-center gap-1" role="img" aria-label={`${lives} de ${LIVES} vidas`}>
      {Array.from({ length: LIVES }, (_, i) => (
        <Heart key={i} className={cn("size-5", i < lives ? "fill-rating-1 text-rating-1" : "text-muted-foreground/40")} aria-hidden />
      ))}
    </span>
  );
}

/** Una ficha con su pinyin en el color de su tono; al tocarla suena. */
function Chip({ item, onPlay }: { item: HuntItem; onPlay: (item: HuntItem) => void }) {
  return (
    <li>
      <button type="button" onClick={() => onPlay(item)} className="flex flex-col items-center rounded-lg px-2 py-1 hover:bg-muted" aria-label={`Oír ${item.pinyin}`}>
        <span lang="zh-Hans" className="font-hanzi text-3xl">{item.hanzi}</span>
        <ToneText pinyin={item.pinyin} colored className="text-sm" />
        {item.meaning && <span className="max-w-[9rem] truncate text-xs text-muted-foreground">{item.meaning}</span>}
      </button>
    </li>
  );
}

/**
 * La colección de la ronda, que es también su progreso: una casilla por palabra.
 * Acertada: el carácter con el color de su tono. Escapada: ✕. En el cierre
 * (`interactive`) cada casilla suena al tocarla y las escapadas muestran su carácter.
 */
function Collection({
  round,
  results,
  index,
  interactive,
  onPlay,
  slotRef,
}: {
  round: HuntItem[];
  results: (Result | undefined)[];
  index: number;
  interactive: boolean;
  onPlay?: (item: HuntItem) => void;
  slotRef?: (i: number, el: HTMLElement | null) => void;
}) {
  const hits = results.filter((r) => r === "hit").length;
  return (
    <section className="flex flex-col gap-2" aria-label="Tu colección">
      <div className="flex items-baseline justify-between text-sm">
        <h2 className="font-medium">Tu colección</h2>
        <p className="text-muted-foreground tabular-nums">{hits} de {round.length} capturados</p>
      </div>
      <ul className="grid grid-cols-8 gap-1.5 sm:grid-cols-[repeat(15,minmax(0,1fr))]">
        {round.map((r, i) => {
          const result = results[i];
          const body =
            result === "hit" ? (
              <span lang="zh-Hans" className={cn("font-hanzi text-lg leading-none", TONE_COLOR[r.tone])}>{r.hanzi}</span>
            ) : result === "miss" ? (
              interactive ? (
                <>
                  <span lang="zh-Hans" className="font-hanzi text-lg leading-none text-muted-foreground">{r.hanzi}</span>
                  <X className="absolute -top-1 -right-1 size-3.5 rounded-full bg-background text-foreground" aria-hidden />
                </>
              ) : (
                <X className="size-4 text-muted-foreground" aria-hidden />
              )
            ) : (
              <span className="size-1 rounded-full bg-muted-foreground/40" aria-hidden />
            );
          const cls = cn(
            "relative flex aspect-square items-center justify-center rounded-lg border",
            result === "hit" ? "border-border bg-card" : "border-dashed border-muted-foreground/40",
            result === "miss" && "bg-muted/40",
            i === index && !result && !interactive && "border-solid border-primary ring-2 ring-primary/40",
          );
          return (
            <li key={r.hanzi} ref={(el) => slotRef?.(i, el)}>
              {interactive && result ? (
                <button type="button" onClick={() => onPlay?.(r)} className={cn(cls, "w-full hover:bg-muted")} aria-label={`Oír ${r.pinyin}${result === "miss" ? " (se escapó)" : ""}`}>
                  {body}
                </button>
              ) : (
                <span className={cn(cls, "w-full")} aria-label={result === "hit" ? "Capturado" : result === "miss" ? "Se escapó" : undefined}>
                  {body}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function ToneHuntLab({ items }: { items: HuntItem[] }) {
  // La ronda se arma al pulsar «Empezar» (no al renderizar): `Math.random` en el render haría que servidor y cliente no coincidan.
  const [round, setRound] = useState<HuntItem[]>([]);
  const [mode, setMode] = useState<Mode>("normal");
  const [phase, setPhase] = useState<Phase>("idle");
  const [index, setIndex] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [healed, setHealed] = useState(false);
  const [results, setResults] = useState<(Result | undefined)[]>([]);
  const [best, setBest] = useState<{ score: number; isNew: boolean } | null>(null);
  const shownAt = useRef(0);
  const targetRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<(HTMLElement | null)[]>([]);
  const toneRefs = useRef<Partial<Record<HuntTone, HTMLButtonElement | null>>>({});
  const muted = useSyncExternalStore(muteStore.subscribe, muteStore.snapshot, muteStore.serverSnapshot);
  const hasVoice = useSyncExternalStore(chineseVoiceStore.subscribe, chineseVoiceStore.snapshot, chineseVoiceStore.serverSnapshot);
  const pref = useSyncExternalStore(soundPrefStore.subscribe, soundPrefStore.snapshot, soundPrefStore.serverSnapshot);
  // «auto»: la voz del dispositivo si hay voz china; si no, el sonido de práctica.
  const practice = pref === "practica" || (pref === "auto" && !hasVoice);
  // Solo el oído decide cuando suena la voz de verdad; con el sonido de práctica o en silencio, el carácter queda a la vista.
  const listenOnly = !practice && hasVoice && !muted;
  const playId = useRef(0);
  // Cuántas veces se repitió el audio durante la escucha: cada una reinicia el tope de espera.
  const [replays, setReplays] = useState(0);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);

  const item = round[index] as HuntItem | undefined;
  const hits = results.filter((r) => r === "hit").length;
  const limit = timeLimitMs(hits);

  /**
   * Suena la palabra (voz o sonido de práctica). `onDone` solo se llama si nadie
   * pidió otro sonido después: cortar un audio dispara su `onend`, y ese aviso
   * viejo no debe arrancar el reloj de la pregunta siguiente.
   */
  const play = useCallback(
    (it: HuntItem, onDone?: () => void) => {
      const id = ++playId.current;
      const done = () => {
        if (id === playId.current) onDone?.();
      };
      if (practice) void playToneContour(it.tone).then(done);
      else speakChinese(it.hanzi, undefined, done);
    },
    [practice],
  );

  const finish = useCallback((finalScore: number, finalMode: Mode) => {
    if (finalMode === "normal") {
      let previous = 0;
      try {
        previous = Number(localStorage.getItem(BEST_KEY)) || 0;
        if (finalScore > previous) localStorage.setItem(BEST_KEY, String(finalScore));
      } catch {}
      setBest({ score: Math.max(previous, finalScore), isNew: finalScore > previous });
    }
    setPhase("over");
  }, []);

  const respond = useCallback(
    (given: Answer) => {
      if ((phase !== "playing" && phase !== "listening") || !item) return;
      const right = given === item.tone;
      setAnswer(given);
      setPhase("feedback");
      setResults((r) => {
        const next = [...r];
        next[index] = right ? "hit" : "miss";
        return next;
      });
      if (right) {
        // Si se contesta antes de que acabe el audio, el reloj no había empezado: tiempo completo.
        const remaining = phase === "listening" ? limit : limit - (performance.now() - shownAt.current);
        const lifeAfter = nextLives(lives, streak + 1);
        setScore((s) => s + pointsFor(remaining, limit, streak));
        setStreak(streak + 1);
        setBestStreak((b) => Math.max(b, streak + 1));
        setLives(lifeAfter);
        setHealed(lifeAfter > lives);
      } else {
        setStreak(0);
        setLives((l) => l - 1);
        setHealed(false);
      }
    },
    [phase, item, index, limit, lives, streak],
  );

  /** Pasa a la siguiente palabra, o al resultado si se acabaron las vidas o las palabras. */
  const advance = useCallback(() => {
    if (phase !== "feedback") return;
    if (lives <= 0 || index === round.length - 1) return finish(score, mode);
    setIndex(index + 1);
    setAnswer(null);
    setHealed(false);
    setPhase(muted ? "playing" : "listening");
  }, [phase, lives, index, round.length, score, mode, muted, finish]);

  // Se acaba el tiempo: cuenta como fallo.
  useEffect(() => {
    if (phase !== "playing") return;
    const timer = setTimeout(() => respond("timeout"), limit);
    return () => clearTimeout(timer);
  }, [phase, index, limit, respond]);

  // Un acierto avanza solo; un fallo espera a «Siguiente tono».
  useEffect(() => {
    if (phase !== "feedback" || !item || answer !== item.tone) return;
    const timer = setTimeout(advance, RIGHT_MS);
    return () => clearTimeout(timer);
  }, [phase, item, answer, advance]);

  /** Termina la escucha y arranca el reloj. */
  const begin = useCallback(() => setPhase((p) => (p === "listening" ? "playing" : p)), []);

  // Al aparecer el carácter suena solo; el reloj arranca cuando termina el audio.
  useEffect(() => {
    if (phase !== "listening" || !item) return;
    const first = setTimeout(() => play(item, begin), 120);
    return () => clearTimeout(first);
  }, [phase, index, item, play, begin]);

  // Si el navegador no avisa que el audio terminó (pasa en algunos), el reloj arranca a los 3,5 s.
  useEffect(() => {
    if (phase !== "listening") return;
    const fallback = setTimeout(begin, LISTEN_FALLBACK_MS);
    return () => clearTimeout(fallback);
  }, [phase, index, replays, begin]);

  // El reloj de puntos corre desde que empieza el tiempo de respuesta.
  useEffect(() => {
    if (phase === "playing") shownAt.current = performance.now();
  }, [phase, index]);

  // Animaciones de la corrección (Web Animations: se cancelan solas al pasar a la siguiente).
  // Acierto: la curva elegida viaja al pulso y la ficha pasa a su casilla, donde el carácter aparece al llegar.
  // Fallo: se dibuja la curva correcta y la palabra suena otra vez. Con movimiento reducido no hay animación.
  useEffect(() => {
    if (phase !== "feedback" || !item || answer === null) return;
    const animations: Animation[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const center = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    };
    const target = targetRef.current;
    if (answer === item.tone) {
      const curve = toneRefs.current[answer]?.querySelector("[data-curve] svg");
      const slot = slotRefs.current[index];
      if (!reduce && target && curve) {
        const from = center(curve);
        const to = center(target);
        animations.push(
          curve.animate(
            [{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${to.x - from.x}px,${to.y - from.y}px) scale(1.5)`, opacity: 0 }],
            { duration: 380, easing: "ease-in" },
          ),
        );
      }
      if (!reduce && target && slot) {
        const from = center(target);
        const to = center(slot);
        // Si la casilla queda bajo el borde de la pantalla, la ficha se encoge hacia el borde en vez de salirse.
        const toY = Math.min(to.y, window.innerHeight - 24);
        animations.push(
          target.animate(
            [{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${to.x - from.x}px,${toY - from.y}px) scale(0.12)`, opacity: 0.8 }],
            { duration: 420, delay: 400, easing: "ease-in", fill: "forwards" },
          ),
          // El carácter ya está en la casilla, pero no se ve hasta que la ficha llega.
          slot.animate([{ opacity: 0, transform: "scale(1)" }, { opacity: 1, transform: "scale(1.35)" }, { opacity: 1, transform: "scale(1)" }], { duration: 300, delay: 780, easing: "ease-out", fill: "backwards" }),
        );
      }
    } else {
      const path = toneRefs.current[item.tone]?.querySelector<SVGPathElement>("[data-curve] path");
      if (!reduce && path) {
        const length = path.getTotalLength();
        animations.push(path.animate([{ strokeDasharray: length, strokeDashoffset: length }, { strokeDasharray: length, strokeDashoffset: 0 }], { duration: 650, delay: 250, easing: "ease-out", fill: "backwards" }));
      }
      // Que se oiga lo que se escapó, mientras la curva sube.
      if (!muted) timer = setTimeout(() => play(item), 350);
    }
    return () => {
      animations.forEach((a) => a.cancel());
      clearTimeout(timer);
    };
  }, [phase, item, answer, muted, index, play]);

  // Teclas: 1–4 para elegir; →/Intro para seguir tras un fallo.
  useEffect(() => {
    if (phase !== "playing" && phase !== "listening" && phase !== "feedback") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (phase !== "feedback") {
        const tone = Number(e.key);
        if (tone >= 1 && tone <= 4) respond(tone as HuntTone);
      } else if (e.key === "ArrowRight" || (e.key === "Enter" && document.activeElement === document.body)) {
        if (answer !== item?.tone) advance();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, respond, advance, answer, item]);

  const start = (pool: HuntItem[], nextMode: Mode) => {
    setRound(buildRound(pool, ROUND_SIZE, Math.random));
    setMode(nextMode);
    setIndex(0);
    setLives(LIVES);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setAnswer(null);
    setHealed(false);
    setResults([]);
    setBest(null);
    setPhase(muted ? "playing" : "listening");
  };

  const toggleMute = () => {
    if (!muted) stopChinese();
    muteStore.set(!muted);
  };

  if (phase === "idle") {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center gap-6 px-4 py-10 text-center">
        <h1 className="font-hanzi text-4xl font-semibold">Cazador de tonos</h1>
        <p className="text-muted-foreground">
          Escucha el carácter y atrapa su tono: el anillo se cierra cuando termina el sonido, no antes. Con voz china, el carácter se revela al responder; si no la hay, suena un tono de práctica. Cada acierto acorta el tiempo y cada fallo cuesta una de tus {LIVES} vidas; cada {HEAL_EVERY} aciertos seguidos te devuelven una.
        </p>
        <ul className="flex gap-4" aria-label="Los cuatro tonos">
          {HUNT_TONES.map((t) => (
            <li key={t} className={cn("flex flex-col items-center gap-1 text-sm", TONE_COLOR[t])}>
              <ToneCurve tone={t} className="h-8 w-10" />
              <span className="text-foreground/80">{NAME[t]}</span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">Arrastra el eco a una curva, tócala o usa las teclas 1, 2, 3 y 4. Mejor con sonido.</p>
        <Button size="lg" onClick={() => start(items, "normal")}>Empezar</Button>
        <p className="text-xs text-muted-foreground">{MEANINGS_NOTE}</p>
      </main>
    );
  }

  if (phase === "over") {
    const cleared = lives > 0;
    const escaped = round.filter((_, i) => results[i] === "miss");
    const rescue = mode === "rescue";
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center gap-6 px-4 py-8 text-center">
        <h1 className="text-xl font-semibold text-muted-foreground">{cleared ? (rescue ? "¡Repaso completo!" : "¡Ronda completa!") : "Se acabaron las vidas"}</h1>
        <div>
          <p className="font-hanzi text-7xl font-semibold text-primary tabular-nums" aria-label={`${hits} de ${round.length} capturados`}>
            {hits} <span className="text-muted-foreground/60">/</span> {round.length}
          </p>
          <p className="mt-1 text-muted-foreground">tonos capturados · mejor racha {bestStreak}</p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {score} puntos{best?.isNew ? " · ¡nuevo récord en este navegador!" : best ? ` · récord ${best.score}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          {escaped.length > 0 && <Button size="lg" onClick={() => start(escaped, "rescue")}>Recuperar los que se escaparon ({escaped.length})</Button>}
          <Button size="lg" variant={escaped.length > 0 ? "outline" : "default"} onClick={() => start(items, "normal")}><RotateCcw aria-hidden /> Nueva ronda</Button>
        </div>
        <div className="w-full text-left">
          <Collection round={round} results={results} index={-1} interactive onPlay={play} />
          <p className="mt-2 text-xs text-muted-foreground">Toca una casilla para volver a oírla.</p>
        </div>
        {escaped.length > 0 && (
          <section className="flex flex-col items-center gap-2">
            <h2 className="text-sm font-medium text-muted-foreground">Se escaparon</h2>
            <ul className="flex flex-wrap justify-center gap-x-4 gap-y-2">
              {escaped.map((m) => <Chip key={m.hanzi} item={m} onPlay={play} />)}
            </ul>
          </section>
        )}
        <p className="text-xs text-muted-foreground">{MEANINGS_NOTE}</p>
      </main>
    );
  }

  if (!item) return null;
  const right = answer === item.tone;
  const resolved = phase === "feedback";

  const replay = () => {
    if (phase === "listening") setReplays((r) => r + 1);
    play(item, phase === "listening" ? begin : undefined);
  };

  // Arrastre del eco con Pointer Events (dedo y ratón), como en Emparejar. Un toque sin mover lo vuelve a oír.
  const toneAt = (x: number, y: number): HuntTone | null => {
    const tone = Number(document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-tone]")?.dataset.tone);
    return tone >= 1 && tone <= 4 ? (tone as HuntTone) : null;
  };
  const onEcoDown = (e: React.PointerEvent) => {
    if (resolved) return;
    dragStart.current = { x: e.clientX, y: e.clientY };
    dragged.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onEcoMove = (e: React.PointerEvent) => {
    const start = dragStart.current;
    if (!start) return;
    if (!dragged.current && Math.hypot(e.clientX - start.x, e.clientY - start.y) < DRAG_THRESHOLD) return;
    dragged.current = true;
    setDrag({ x: e.clientX, y: e.clientY, over: toneAt(e.clientX, e.clientY) });
  };
  const onEcoUp = (e: React.PointerEvent) => {
    const start = dragStart.current;
    dragStart.current = null;
    setDrag(null);
    if (!start) return;
    if (!dragged.current) return replay();
    const tone = toneAt(e.clientX, e.clientY);
    if (tone) respond(tone);
  };
  const onEcoCancel = () => {
    dragStart.current = null;
    setDrag(null);
  };

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 py-4">
      <div className="flex items-center justify-between gap-3">
        <Lives lives={lives} />
        <p className="flex items-baseline gap-2 text-sm tabular-nums">
          {mode === "rescue" && <span className="font-medium text-primary">Repaso</span>}
          {streak > 1 && <span className="font-medium text-primary">racha {streak}</span>}
        </p>
        <p className="text-xs text-muted-foreground tabular-nums">{score} pts</p>
      </div>

      {/* Zona del objetivo: aparte de los controles. Antes de elegir manda el sonido; después, la ficha. */}
      <section className="relative flex flex-col items-center gap-1 px-4 py-3 text-center" aria-live="polite">
        <span className="pointer-events-none absolute inset-0 rounded-3xl border border-border bg-[radial-gradient(circle_at_50%_30%,color-mix(in_oklab,var(--color-primary)_16%,transparent),transparent_65%)]" aria-hidden />
        <span className="pointer-events-none absolute inset-0 rounded-3xl text-foreground/10 [background-image:radial-gradient(currentColor_1px,transparent_1px)] [background-size:14px_14px] [mask-image:radial-gradient(circle_at_50%_30%,transparent_28%,black_90%)]" aria-hidden />
        <div className="relative size-32 p-2">
          {!resolved && <TimeRing key={index} ms={limit} running={phase === "playing"} />}
          <div
            ref={targetRef}
            onPointerDown={onEcoDown}
            onPointerMove={onEcoMove}
            onPointerUp={onEcoUp}
            onPointerCancel={onEcoCancel}
            className={cn(
              "relative z-10 flex size-full items-center justify-center border-2 bg-card transition-[border-radius,border-color] duration-300",
              !resolved && "cursor-grab touch-none select-none",
              drag && "opacity-40",
              !resolved && "rounded-full border-primary/60",
              resolved && "rounded-3xl",
              resolved && (right ? ANSWER_TONE.right.border : "border-dashed border-muted-foreground"),
            )}
          >
            {resolved || !listenOnly ? (
              <span lang="zh-Hans" className="font-hanzi text-6xl leading-none">{item.hanzi}</span>
            ) : (
              <Volume2 className="size-10 text-primary" aria-hidden />
            )}
          </div>
        </div>
        {resolved ? (
          <p className="relative flex w-full flex-col items-center">
            <ToneText pinyin={item.pinyin} colored className="text-3xl font-medium" />
            <span className={cn("text-sm font-medium", right ? ANSWER_TONE.right.text : "text-foreground")}>
              {right
                ? healed ? "¡Capturado! · +1 corazón" : "¡Capturado!"
                : `${answer === "timeout" ? "Se acabó el tiempo" : "Se escapó"} · era el tono ${item.tone} (${NAME[item.tone]})`}
            </span>
            <span className="h-5 max-w-full truncate text-sm leading-5 text-foreground/80">{item.meaning ?? "\u00a0"}</span>
          </p>
        ) : (
          <p className="relative flex flex-col items-center">
            <span lang="zh-Latn" className="text-3xl font-medium text-muted-foreground">{item.syllable}</span>
            <span className="text-sm text-muted-foreground">
              {phase === "listening" ? `Tienes ${Math.round(limit / 1000)} s después de escuchar` : "Escucha y atrapa el tono"}
            </span>
            <span className="h-5 text-sm leading-5 text-muted-foreground">Arrastra el eco a una curva, o tócala</span>
          </p>
        )}
        <div className="relative flex gap-2">
          <Button variant="outline" size="sm" onClick={replay} aria-label="Oír otra vez"><Volume2 aria-hidden /> Oír otra vez</Button>
          <Button variant="ghost" size="sm" onClick={toggleMute} aria-pressed={muted} aria-label={muted ? "Activar sonido" : "Silenciar"}>
            {muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
          </Button>
          {resolved && !right && (
            <Button size="sm" onClick={advance} autoFocus>{lives <= 0 || index === round.length - 1 ? "Ver resultado" : "Siguiente tono →"}</Button>
          )}
        </div>
        <p className="relative text-xs text-muted-foreground">
          {practice ? (
            hasVoice ? (
              <>Sonido de práctica · <button type="button" onClick={() => soundPrefStore.set("voz")} className="inline-flex min-h-6 items-center underline underline-offset-2">Usar la voz del dispositivo</button></>
            ) : (
              "Sin voz china: suena un tono de práctica"
            )
          ) : (
            <>Audio · voz del dispositivo · <button type="button" onClick={() => soundPrefStore.set("practica")} className="inline-flex min-h-6 items-center underline underline-offset-2">Usar sonido de práctica</button></>
          )}
        </p>
      </section>

      <div className="grid grid-cols-4 gap-2 sm:gap-3" role="group" aria-label="Tono">
        {HUNT_TONES.map((t) => {
          const isAnswer = t === item.tone;
          const isPicked = answer === t;
          return (
            <button
              key={t}
              ref={(el) => { toneRefs.current[t] = el; }}
              data-tone={t}
              type="button"
              disabled={resolved}
              onClick={() => respond(t)}
              aria-label={`Tono ${t}, ${NAME[t]}`}
              className={cn(
                "relative flex flex-col items-center gap-1 rounded-2xl border-2 bg-card px-1 pt-6 pb-3 transition-colors sm:px-3 sm:py-4",
                !resolved && "hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                !resolved && drag?.over === t && "border-primary bg-muted ring-2 ring-primary/50",
                resolved && isAnswer && ANSWER_TONE.right.surface,
                resolved && isPicked && !isAnswer && "border-foreground/60 bg-muted",
                resolved && !isAnswer && !isPicked && "opacity-50",
              )}
            >
              <span aria-hidden className={cn("absolute inset-x-4 top-0 h-1 rounded-b-full bg-current", TONE_COLOR[t])} />
              <span className="absolute top-2 left-2 text-xs text-muted-foreground tabular-nums" aria-hidden>{t}</span>
              {resolved && isAnswer && <Check className={cn("absolute top-1.5 right-1.5 size-4", ANSWER_TONE.right.text)} aria-hidden />}
              {resolved && isPicked && !isAnswer && <X className="absolute top-1.5 right-1.5 size-4 text-foreground" aria-hidden />}
              <span data-curve><ToneCurve tone={t} className={cn("h-8 w-11 sm:h-10 sm:w-14", TONE_COLOR[t])} /></span>
              <span className="text-center text-[11px] leading-tight text-foreground/80 sm:text-xs">{NAME[t]}</span>
            </button>
          );
        })}
      </div>

      {drag && !resolved && (
        <div aria-hidden className="pointer-events-none fixed z-50" style={{ left: drag.x, top: drag.y, transform: "translate(-50%, -50%)" }}>
          <span className="flex size-16 items-center justify-center rounded-full border-2 border-primary bg-card shadow-lg">
            {listenOnly ? <Volume2 className="size-7 text-primary" /> : <span lang="zh-Hans" className="font-hanzi text-3xl leading-none">{item.hanzi}</span>}
          </span>
        </div>
      )}

      <Collection round={round} results={results} index={index} interactive={false} slotRef={(i, el) => { slotRefs.current[i] = el; }} />
    </main>
  );
}

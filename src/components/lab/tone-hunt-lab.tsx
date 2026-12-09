"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Heart, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { muteStore } from "@/components/student/ficha-estudio";
import { ToneCurve } from "@/components/student/tone-curves";
import { TONE_COLOR, ToneText } from "@/components/student/tone-text";
import { chineseVoiceStore, speakChinese } from "@/lib/speech";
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

// Piloto «Cazador de tonos»: suena un carácter y hay que cazar su tono antes de
// que se acabe la barra. El sonido es el objetivo: con voz china disponible y
// sin silenciar, el carácter se esconde hasta responder (si no, se muestra, para
// que el juego se pueda jugar). Al acertar, la curva elegida viaja al pulso y la
// ficha con el carácter pasa a la colección de la ronda; al fallar se marca la
// elegida, se dibuja la correcta y la palabra suena otra vez. Cada tres aciertos
// seguidos se recupera un corazón. Lo que se escapa se puede repasar en una
// ronda corta. Individual, sin base de datos; solo guarda el mejor puntaje de las
// rondas normales en este navegador. Todo en español, como los otros pilotos.

const NAME: Record<HuntTone, string> = { 1: "plano", 2: "sube", 3: "baja y sube", 4: "baja" };
const BEST_KEY = "renshi:lab:cazador-tonos:mejor";
// Lo justo para ver la animación de captura (acierto) o leer la corrección (fallo).
const FEEDBACK_MS = { right: 900, wrong: 1600 } as const;

type Phase = "idle" | "playing" | "feedback" | "over";
type Mode = "normal" | "rescue";
type Answer = HuntTone | "timeout";
type Result = "hit" | "miss";

/** Barra que se vacía en `ms`. Se remonta con `key` en cada pregunta. */
function TimeBar({ ms }: { ms: number }) {
  const [go, setGo] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setGo(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div className="h-3 w-full overflow-hidden rounded-full bg-muted" role="presentation">
      <div
        className="h-full origin-left rounded-full bg-keyword-text"
        style={{ transform: `scaleX(${go ? 0 : 1})`, transition: go ? `transform ${ms}ms linear` : "none" }}
      />
    </div>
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

/** Una ficha de la colección: el carácter con su pinyin en el color de su tono; al tocarla suena. */
function Chip({ item }: { item: HuntItem }) {
  return (
    <li>
      <button type="button" onClick={() => speakChinese(item.hanzi)} className="flex flex-col items-center rounded-lg px-2 py-1 hover:bg-muted" aria-label={`Oír ${item.pinyin}`}>
        <span lang="zh-Hans" className="font-hanzi text-3xl">{item.hanzi}</span>
        <ToneText pinyin={item.pinyin} colored className="text-sm" />
      </button>
    </li>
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
  const dotRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const toneRefs = useRef<Partial<Record<HuntTone, HTMLButtonElement | null>>>({});
  const muted = useSyncExternalStore(muteStore.subscribe, muteStore.snapshot, muteStore.serverSnapshot);
  const hasVoice = useSyncExternalStore(chineseVoiceStore.subscribe, chineseVoiceStore.snapshot, chineseVoiceStore.serverSnapshot);
  // Solo el oído decide cuando suena de verdad; en silencio o sin voz china, el carácter queda a la vista.
  const listenOnly = hasVoice && !muted;

  const item = round[index] as HuntItem | undefined;
  const hits = results.filter((r) => r === "hit").length;
  const limit = timeLimitMs(hits);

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
      if (phase !== "playing" || !item) return;
      const right = given === item.tone;
      setAnswer(given);
      setPhase("feedback");
      setResults((r) => {
        const next = [...r];
        next[index] = right ? "hit" : "miss";
        return next;
      });
      if (right) {
        const remaining = limit - (performance.now() - shownAt.current);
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

  // Se acaba el tiempo: cuenta como fallo.
  useEffect(() => {
    if (phase !== "playing") return;
    const timer = setTimeout(() => respond("timeout"), limit);
    return () => clearTimeout(timer);
  }, [phase, index, limit, respond]);

  // Tras mostrar el resultado, sigue la siguiente o termina.
  useEffect(() => {
    if (phase !== "feedback" || !item) return;
    const timer = setTimeout(() => {
      if (lives <= 0 || index === round.length - 1) return finish(score, mode);
      setIndex(index + 1);
      setAnswer(null);
      setHealed(false);
      setPhase("playing");
    }, answer === item.tone ? FEEDBACK_MS.right : FEEDBACK_MS.wrong);
    return () => clearTimeout(timer);
  }, [phase, item, answer, lives, index, round.length, score, mode, finish]);

  // Al aparecer el carácter suena solo y arranca el reloj de puntos.
  useEffect(() => {
    if (phase !== "playing" || !item) return;
    shownAt.current = performance.now();
    if (muted) return;
    const timer = setTimeout(() => speakChinese(item.hanzi), 120);
    return () => clearTimeout(timer);
  }, [phase, index, item, muted]);

  // Animaciones de la corrección (Web Animations: se cancelan solas al pasar a la siguiente).
  // Acierto: la curva elegida viaja al pulso y la ficha con el carácter pasa a su punto de la colección.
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
      const curve = toneRefs.current[answer]?.querySelector("svg");
      const dot = dotRefs.current[index];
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
      if (!reduce && target && dot) {
        const from = center(target);
        const to = center(dot);
        animations.push(
          target.animate(
            [{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${to.x - from.x}px,${to.y - from.y}px) scale(0.1)`, opacity: 0.8 }],
            { duration: 420, delay: 400, easing: "ease-in", fill: "forwards" },
          ),
          dot.animate([{ transform: "scale(1)" }, { transform: "scale(2)" }, { transform: "scale(1)" }], { duration: 260, delay: 780 }),
        );
      }
    } else {
      const path = toneRefs.current[item.tone]?.querySelector("path");
      if (!reduce && path) {
        const length = path.getTotalLength();
        animations.push(path.animate([{ strokeDasharray: length, strokeDashoffset: length }, { strokeDasharray: length, strokeDashoffset: 0 }], { duration: 650, delay: 250, easing: "ease-out", fill: "backwards" }));
      }
      // Que se oiga lo que se escapó, mientras la curva sube.
      if (!muted) timer = setTimeout(() => speakChinese(item.hanzi), 350);
    }
    return () => {
      animations.forEach((a) => a.cancel());
      clearTimeout(timer);
    };
  }, [phase, item, answer, muted, index]);

  // Teclas 1–4.
  useEffect(() => {
    if (phase !== "playing") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tone = Number(e.key);
      if (tone >= 1 && tone <= 4) respond(tone as HuntTone);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, respond]);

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
    setPhase("playing");
  };

  const toggleMute = () => {
    if (!muted && typeof window !== "undefined") window.speechSynthesis?.cancel();
    muteStore.set(!muted);
  };

  if (phase === "idle") {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center gap-6 px-4 py-10 text-center">
        <h1 className="text-3xl font-semibold">Cazador de tonos</h1>
        <p className="text-muted-foreground">
          Escucha el carácter y atrapa su tono antes de que se acabe la barra. Con sonido, el carácter se revela al responder. Cada acierto acorta el tiempo y cada fallo cuesta una de tus {LIVES} vidas; cada {HEAL_EVERY} aciertos seguidos te devuelven una.
        </p>
        <ul className="flex gap-4" aria-label="Los cuatro tonos">
          {HUNT_TONES.map((t) => (
            <li key={t} className={cn("flex flex-col items-center gap-1 text-sm", TONE_COLOR[t])}>
              <ToneCurve tone={t} className="h-8 w-10" />
              <span className="text-muted-foreground">{NAME[t]}</span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">Con el teclado: teclas 1, 2, 3 y 4. Mejor con sonido.</p>
        <Button size="lg" onClick={() => start(items, "normal")}>Empezar</Button>
      </main>
    );
  }

  if (phase === "over") {
    const cleared = lives > 0;
    const captured = round.filter((_, i) => results[i] === "hit");
    const escaped = round.filter((_, i) => results[i] === "miss");
    const rescue = mode === "rescue";
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center gap-6 px-4 py-10 text-center">
        <h1 className="text-3xl font-semibold">{cleared ? (rescue ? "¡Repaso completo!" : "¡Ronda completa!") : "Te quedaste sin vidas"}</h1>
        <p className="text-5xl font-semibold tabular-nums" aria-label={`${score} puntos`}>{score}</p>
        <p className="text-muted-foreground">
          {hits} de {round.length} cazados · mejor racha {bestStreak}
          {best?.isNew ? " · ¡nuevo récord en este navegador!" : best ? ` · récord ${best.score}` : ""}
        </p>
        {captured.length > 0 && (
          <section className="flex flex-col items-center gap-2">
            <h2 className="text-sm font-medium text-muted-foreground">Tu colección · toca para oír</h2>
            <ul className="flex flex-wrap justify-center gap-x-4 gap-y-2">
              {captured.map((m) => <Chip key={m.hanzi} item={m} />)}
            </ul>
          </section>
        )}
        {escaped.length > 0 && (
          <section className="flex flex-col items-center gap-2">
            <h2 className="text-sm font-medium text-muted-foreground">Se escaparon</h2>
            <ul className="flex flex-wrap justify-center gap-x-4 gap-y-2">
              {escaped.map((m) => <Chip key={m.hanzi} item={m} />)}
            </ul>
          </section>
        )}
        <div className="flex flex-wrap justify-center gap-3">
          {escaped.length > 0 && (
            <Button size="lg" onClick={() => start(escaped, "rescue")}>Cazar lo que se escapó ({escaped.length})</Button>
          )}
          <Button size="lg" variant={escaped.length > 0 ? "outline" : "default"} onClick={() => start(items, "normal")}><RotateCcw aria-hidden /> Otra ronda</Button>
        </div>
      </main>
    );
  }

  if (!item) return null;
  const right = answer === item.tone;
  const resolved = phase === "feedback";

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 py-4">
      <div className="flex items-center justify-between gap-3">
        <Lives lives={lives} />
        <p className="text-sm text-muted-foreground tabular-nums">
          {mode === "rescue" && <span className="mr-2 font-medium text-keyword-text">Repaso</span>}
          {index + 1} / {round.length}
        </p>
        <p className="flex items-baseline gap-2 tabular-nums">
          {streak > 1 && <span className="text-sm font-medium text-keyword-text">racha {streak}</span>}
          <span className="text-2xl font-semibold">{score}</span>
        </p>
      </div>

      <div className="h-3">
        {resolved ? null : <TimeBar key={index} ms={limit} />}
      </div>

      {/* Colección de la ronda: un punto por palabra; el acierto toma el color de su tono. */}
      <div className="flex flex-wrap justify-center gap-1" role="img" aria-label={`${hits} de ${round.length} capturados`}>
        {round.map((r, i) => (
          <span
            key={r.hanzi}
            ref={(el) => { dotRefs.current[i] = el; }}
            className={cn(
              "size-3 rounded-full",
              results[i] === "hit" ? cn("bg-current", TONE_COLOR[r.tone]) : results[i] === "miss" ? "border-2 border-destructive" : "bg-muted",
              i === index && !results[i] && "ring-2 ring-keyword-text/70",
            )}
          />
        ))}
      </div>

      {/* Zona del objetivo: aparte de los controles. Antes de elegir manda el sonido; después, la ficha. */}
      <section className="flex flex-col items-center gap-1 py-2 text-center" aria-live="polite">
        <div className="relative size-28">
          {!resolved && <span className="pointer-events-none absolute inset-0 rounded-full bg-keyword-text/30 motion-safe:animate-ping" aria-hidden />}
          <div
            ref={targetRef}
            className={cn(
              "relative z-10 flex size-full items-center justify-center border-2 bg-card transition-[border-radius,border-color] duration-300",
              !resolved && "rounded-full border-keyword-text",
              resolved && "rounded-3xl",
              resolved && (right ? "border-rating-3" : "border-destructive"),
            )}
          >
            {resolved || !listenOnly ? (
              <span lang="zh-Hans" className="font-hanzi text-6xl leading-none">{item.hanzi}</span>
            ) : (
              <Volume2 className="size-10 text-keyword-text" aria-hidden />
            )}
          </div>
        </div>
        {resolved ? (
          <p className="flex flex-col items-center">
            <ToneText pinyin={item.pinyin} colored className="text-3xl font-medium" />
            <span className={cn("text-sm font-medium", right ? "text-rating-3" : "text-destructive")}>
              {right ? (healed ? "¡Cazado! · +1 corazón" : "¡Cazado!") : answer === "timeout" ? "Se acabó el tiempo" : `Era el tono ${item.tone}: ${NAME[item.tone]}`}
            </span>
          </p>
        ) : (
          <p className="flex flex-col items-center">
            <span lang="zh-Latn" className="text-3xl font-medium text-muted-foreground">{item.syllable}</span>
            <span className="text-sm text-muted-foreground">Escucha y atrapa el tono</span>
          </p>
        )}
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => speakChinese(item.hanzi)} aria-label="Oír otra vez"><Volume2 aria-hidden /> Oír otra vez</Button>
          <Button variant="ghost" size="sm" onClick={toggleMute} aria-pressed={muted} aria-label={muted ? "Activar sonido" : "Silenciar"}>
            {muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
          </Button>
        </div>
      </section>

      <div className="grid grid-cols-4 gap-2 sm:gap-3" role="group" aria-label="Tono">
        {HUNT_TONES.map((t) => {
          const isAnswer = t === item.tone;
          const isPicked = answer === t;
          return (
            <button
              key={t}
              ref={(el) => { toneRefs.current[t] = el; }}
              type="button"
              disabled={resolved}
              onClick={() => respond(t)}
              aria-label={`Tono ${t}, ${NAME[t]}`}
              className={cn(
                "relative flex flex-col items-center gap-1 rounded-2xl border-2 bg-card px-1 pt-6 pb-3 transition-colors sm:px-3 sm:py-4",
                !resolved && "hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                resolved && isAnswer && "border-rating-3 bg-rating-3/20",
                resolved && isPicked && !isAnswer && "border-destructive bg-destructive/10",
                resolved && !isAnswer && !isPicked && "opacity-50",
              )}
            >
              <span className="absolute top-1.5 left-2 text-xs text-muted-foreground tabular-nums" aria-hidden>{t}</span>
              <ToneCurve tone={t} className={cn("h-8 w-11 sm:h-10 sm:w-14", TONE_COLOR[t])} />
              <span className="text-center text-[11px] leading-tight text-muted-foreground sm:text-xs">{NAME[t]}</span>
            </button>
          );
        })}
      </div>
    </main>
  );
}

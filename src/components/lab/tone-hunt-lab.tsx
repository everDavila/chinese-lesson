"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Heart, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { muteStore } from "@/components/student/ficha-estudio";
import { ToneCurve } from "@/components/student/tone-curves";
import { TONE_COLOR, ToneText } from "@/components/student/tone-text";
import { speakChinese } from "@/lib/speech";
import {
  buildRound,
  HUNT_TONES,
  LIVES,
  pointsFor,
  ROUND_SIZE,
  timeLimitMs,
  type HuntItem,
  type HuntTone,
} from "@/lib/tone-hunt";
import { cn } from "@/lib/utils";

// Piloto «Cazador de tonos»: suena un carácter y hay que cazar su tono antes de
// que se acabe la barra. Cada acierto acorta el tiempo; cada fallo (o tiempo
// agotado) cuesta una de tres vidas. Puntos por rapidez y por racha. Individual,
// sin base de datos; solo guarda el mejor puntaje en este navegador. Todo en
// español, como los otros pilotos.

const NAME: Record<HuntTone, string> = { 1: "plano", 2: "sube", 3: "baja y sube", 4: "baja" };
const BEST_KEY = "renshi:lab:cazador-tonos:mejor";
const FEEDBACK_MS = { right: 700, wrong: 1500 } as const;

type Phase = "idle" | "playing" | "feedback" | "over";
type Answer = HuntTone | "timeout";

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
        className="h-full origin-left rounded-full bg-keyword-text ease-linear"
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

export function ToneHuntLab({ items }: { items: HuntItem[] }) {
  // La ronda se arma al pulsar «Empezar» (no al renderizar): `Math.random` en el render haría que servidor y cliente no coincidan.
  const [round, setRound] = useState<HuntItem[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [index, setIndex] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [hits, setHits] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [missed, setMissed] = useState<HuntItem[]>([]);
  const [best, setBest] = useState<{ score: number; isNew: boolean } | null>(null);
  const shownAt = useRef(0);
  const muted = useSyncExternalStore(muteStore.subscribe, muteStore.snapshot, muteStore.serverSnapshot);

  const item = round[index] as HuntItem | undefined;
  const limit = timeLimitMs(hits);

  const finish = useCallback((finalScore: number) => {
    let previous = 0;
    try {
      previous = Number(localStorage.getItem(BEST_KEY)) || 0;
      if (finalScore > previous) localStorage.setItem(BEST_KEY, String(finalScore));
    } catch {}
    setBest({ score: Math.max(previous, finalScore), isNew: finalScore > previous });
    setPhase("over");
  }, []);

  const respond = useCallback(
    (given: Answer) => {
      if (phase !== "playing" || !item) return;
      const right = given === item.tone;
      setAnswer(given);
      setPhase("feedback");
      if (right) {
        const remaining = limit - (performance.now() - shownAt.current);
        setScore((s) => s + pointsFor(remaining, limit, streak));
        setStreak((s) => s + 1);
        setBestStreak((b) => Math.max(b, streak + 1));
        setHits((h) => h + 1);
      } else {
        setStreak(0);
        setLives((l) => l - 1);
        setMissed((m) => (m.some((x) => x.hanzi === item.hanzi) ? m : [...m, item]));
      }
    },
    [phase, item, limit, streak],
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
      if (lives <= 0 || index === round.length - 1) return finish(score);
      setIndex(index + 1);
      setAnswer(null);
      setPhase("playing");
    }, answer === item.tone ? FEEDBACK_MS.right : FEEDBACK_MS.wrong);
    return () => clearTimeout(timer);
  }, [phase, item, answer, lives, index, round.length, score, finish]);

  // Al aparecer el carácter suena solo y arranca el reloj de puntos.
  useEffect(() => {
    if (phase !== "playing" || !item) return;
    shownAt.current = performance.now();
    if (muted) return;
    const timer = setTimeout(() => speakChinese(item.hanzi), 120);
    return () => clearTimeout(timer);
  }, [phase, index, item, muted]);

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

  const start = () => {
    setRound(buildRound(items, ROUND_SIZE, Math.random));
    setIndex(0);
    setLives(LIVES);
    setScore(0);
    setStreak(0);
    setHits(0);
    setBestStreak(0);
    setAnswer(null);
    setMissed([]);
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
          Suena un carácter. Caza su tono antes de que se acabe la barra: cada acierto acorta el tiempo y cada fallo cuesta una de tus {LIVES} vidas.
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
        <Button size="lg" onClick={start}>Empezar</Button>
      </main>
    );
  }

  if (phase === "over") {
    const cleared = lives > 0;
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center gap-6 px-4 py-10 text-center">
        <h1 className="text-3xl font-semibold">{cleared ? "¡Ronda completa!" : "Te quedaste sin vidas"}</h1>
        <p className="text-5xl font-semibold tabular-nums" aria-label={`${score} puntos`}>{score}</p>
        <p className="text-muted-foreground">
          {hits} de {round.length} cazados · mejor racha {bestStreak}
          {best?.isNew ? " · ¡nuevo récord en este navegador!" : best ? ` · récord ${best.score}` : ""}
        </p>
        {missed.length > 0 && (
          <section className="flex flex-col items-center gap-2">
            <h2 className="text-sm font-medium text-muted-foreground">Para volver a oír</h2>
            <ul className="flex flex-wrap justify-center gap-x-6 gap-y-3">
              {missed.map((m) => (
                <li key={m.hanzi}>
                  <button type="button" onClick={() => speakChinese(m.hanzi)} className="flex flex-col items-center rounded-lg px-2 py-1 hover:bg-muted" aria-label={`Oír ${m.pinyin}`}>
                    <span lang="zh-Hans" className="font-hanzi text-3xl">{m.hanzi}</span>
                    <ToneText pinyin={m.pinyin} colored className="text-sm" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <Button size="lg" onClick={start}><RotateCcw aria-hidden /> Otra ronda</Button>
      </main>
    );
  }

  if (!item) return null;
  const right = answer === item.tone;
  const resolved = phase === "feedback";

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <Lives lives={lives} />
        <p className="text-sm text-muted-foreground tabular-nums">{index + 1} / {round.length}</p>
        <p className="flex items-baseline gap-2 tabular-nums">
          {streak > 1 && <span className="text-sm font-medium text-keyword-text">racha {streak}</span>}
          <span className="text-2xl font-semibold">{score}</span>
        </p>
      </div>

      <div className="h-3">
        {resolved ? null : <TimeBar key={index} ms={limit} />}
      </div>

      <section className="flex flex-col items-center gap-2 py-4 text-center" aria-live="polite">
        <span lang="zh-Hans" className="font-hanzi text-8xl leading-none">{item.hanzi}</span>
        {resolved ? (
          <p className="flex flex-col items-center gap-1">
            <ToneText pinyin={item.pinyin} colored className="text-3xl font-medium" />
            <span className={cn("text-sm font-medium", right ? "text-rating-3" : "text-destructive")}>
              {right ? "¡Cazado!" : answer === "timeout" ? "Se acabó el tiempo" : `Era el tono ${item.tone}: ${NAME[item.tone]}`}
            </span>
          </p>
        ) : (
          <p className="flex flex-col items-center gap-1">
            <span lang="zh-Latn" className="text-3xl font-medium text-muted-foreground">{item.syllable}</span>
            <span className="text-sm text-muted-foreground">¿Con qué tono suena?</span>
          </p>
        )}
        <div className="mt-1 flex gap-2">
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

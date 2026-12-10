"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, Check, Star, Volume2, VolumeX, X } from "lucide-react";
import { saveRadioResult } from "@/actions/games";
import { Xiaomo, type XiaomoExpression } from "@/components/mascot";
import { muteStore } from "@/components/student/ficha-estudio";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { LEVEL_COUNT, starsFor, type RadioLevel, type Stars } from "@/lib/radio-levels";
import { TonePad, type PadCompare } from "@/components/lab/radio-pad";
import { playHeights, playSfx, playToneHeights, startStatic, cutStatic, stopSignal, stopStatic, unlockRadioAudio, vibrate } from "@/lib/radio-sound";
import { chineseVoiceStore, speakChinese, stopChinese } from "@/lib/speech";
import {
  captured,
  HEAL_EVERY,
  hit,
  isComplete,
  isLast,
  messageView,
  miss,
  newGame,
  next,
  RADIO_TONES,
  rematchOrder,
  revealedWords,
  sequence,
  START_MS,
  strokeError,
  tapVerdict,
  toneCurve,
  verdict,
  type Game,
  type HuntItem,
  type HuntTone,
  type Level,
  type MessageWord,
  type Verdict,
} from "@/lib/tone-radio";
import { cn } from "@/lib/utils";

// Piloto «La radio de Xiaomo» (BRIEF-LA-RADIO.md): rediseño de Cazador de tonos. Suena un
// carácter entre la estática de una radio y se dibuja con el dedo cómo sube o baja su tono; al
// capturarlo la estática se corta y la voz se oye limpia. Tres cargas de batería, 6 s para
// EMPEZAR a trazar (el reloj se pausa mientras suena el audio y mientras el dedo está en
// pantalla), un reintento gratis si se falla cerca, y la alternativa de tocar una silueta
// (o las teclas 1–4). Cada carácter recuperado destapa una palabra de la grabación (que lo
// contiene); la partida termina al recuperarlos todos, sin batería o sin fragmentos. Son dos
// pasadas: la segunda es una oportunidad más para lo que se escapó en la primera.
// Nivel 1 muestra el carácter; nivel 2 (solo oído) lo esconde hasta capturarlo.
// La zona de trazo se bloquea a la vista («Escucha…») mientras suena el audio.
// No guarda nada (el progreso, las insignias y el candado de niveles son la fase 2).
// Los umbrales de acierto están sin calibrar. Acierto y fallo se distinguen además por forma
// (✓/✕, trazo continuo y discontinuo), porque el rojo y el verde ya son colores de tono.

type Screen = "intro" | "round" | "end";
type Phase = "hearing" | "ready" | "feedback";
type Feedback = { kind: "hit" | "retry" | "lost"; text: string; compare: PadCompare | null };

const TONE_NAME: Record<HuntTone, string> = { 1: "plano y alto", 2: "sube", 3: "baja y sube", 4: "baja" };
/** Si el audio no avisa que terminó (pasa en algunos navegadores), el trazo se habilita igual. */
const LISTEN_FALLBACK_MS = 2200;
const MEANINGS_NOTE = "Significados en borrador, sin revisar.";

const POSE: Record<string, XiaomoExpression> = { listening: "thinking", hit: "happy", retry: "confused", lost: "confused" };

/** Modo «camino»: un nivel de los nueve, con su dificultad, que guarda las estrellas al terminar. */
export type RadioPathMode = { level: RadioLevel; title: string; what: string; bestStars: number; backHref: "/juegos/radio" };

export function RadioLab({ items, message, path }: { items: HuntItem[]; message: MessageWord[]; path?: RadioPathMode }) {
  const [screen, setScreen] = useState<Screen>("intro");
  const [level, setLevel] = useState<Level>(1);
  const [game, setGame] = useState<Game>(() => newGame([]));
  const [phase, setPhase] = useState<Phase>("hearing");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [tap, setTap] = useState(false);
  const [run, setRun] = useState(0);
  const [note, setNote] = useState("");
  const [earned, setEarned] = useState<{ stars: Stars; saved: boolean | null } | null>(null);

  const muted = useSyncExternalStore(muteStore.subscribe, muteStore.snapshot, muteStore.serverSnapshot);
  const hasVoice = useSyncExternalStore(chineseVoiceStore.subscribe, chineseVoiceStore.snapshot, chineseVoiceStore.serverSnapshot);

  const gameRef = useRef(game);
  const drawing = useRef(false);
  const hearing = useRef(false);
  const left = useRef(START_MS);
  const bar = useRef<HTMLDivElement>(null);
  const playId = useRef(0);

  const item = game.order[game.index] as HuntItem | undefined;
  // La dificultad: en el camino la fija el nivel; en el piloto del laboratorio, los dos niveles de siempre.
  const showCharLevel = path ? path.level.showChar : level === 1;
  const staticLevel = path ? path.level.staticIntensity : level;
  const startCharges = path?.level.charges;

  const apply = (g: Game) => {
    gameRef.current = g;
    setGame(g);
  };

  /** Suena la voz (o el tono de práctica si no hay voz china). `done` solo si nadie pidió otro sonido después. */
  const say = (it: HuntItem, done?: () => void) => {
    const id = ++playId.current;
    const finish = () => {
      if (id === playId.current) done?.();
    };
    if (muted) return finish();
    if (hasVoice) speakChinese(it.hanzi, undefined, finish);
    else void playToneHeights(it.tone).then(finish);
  };

  const judge = (v: Verdict | "timeout", mine: number[] | null) => {
    const g = gameRef.current;
    const it = g.order[g.index];
    if (!it) return;
    stopSignal();
    drawing.current = false;
    if (v === "hit") {
      const step = hit(g);
      const opened = message.find((w) => w.fragment === it.hanzi && !captured(g).has(it.hanzi));
      apply(step.game);
      cutStatic();
      if (!muted) {
        playSfx("hit");
        setTimeout(() => say(it), 300);
        if (step.kind === "hit" && step.healed) setTimeout(() => playSfx("charge"), 1300);
      }
      vibrate(30);
      const streakText = step.kind === "hit" && step.completedStreak ? (step.healed ? ` Racha de ${HEAL_EVERY}: recuperas una carga.` : ` Racha de ${HEAL_EVERY}, la batería ya está llena.`) : "";
      const wordText = opened ? ` Se destapa «${opened.hanzi}» en la grabación.` : "";
      setFeedback({ kind: "hit", compare: null, text: `Capturado. La estática se corta.${wordText}${streakText}` });
      setPhase("feedback");
      return;
    }
    const step = v === "timeout" ? miss({ ...g, attempt: 1 }, false) : miss(g, v === "near");
    apply(step.game);
    if (!muted) playSfx(step.kind === "retry" ? "near" : "miss");
    vibrate([20, 40, 20]);
    const compare: PadCompare = { tone: it.tone, mine };
    if (step.kind === "retry") {
      setFeedback({ kind: "retry", compare, text: "Cerca. Compara las dos curvas y ajusta. Este reintento no gasta carga." });
    } else {
      const why = v === "timeout" ? "Se acabó el tiempo. " : "";
      const dark = step.game.charges <= 0 ? " Te quedaste sin batería." : "";
      setFeedback({ kind: "lost", compare, text: `${why}Se gasta una carga. Era el tono ${it.tone} (${TONE_NAME[it.tone]}).${dark}` });
    }
    setPhase("feedback");
  };

  // Lo último de cada render, para que los efectos y temporizadores no lean valores viejos.
  const latest = useRef({ say, judge, muted, level: staticLevel });
  useEffect(() => {
    latest.current = { say, judge, muted, level: staticLevel };
  });

  // Empieza cada fragmento: estática, la voz y, al terminar, se habilita el trazo.
  useEffect(() => {
    if (screen !== "round") return;
    const g = gameRef.current;
    const it = g.order[g.index];
    if (!it) return;
    const L = latest.current;
    // La ronda es más alta que una pantalla de 640 px: cada fragmento arranca desde arriba, no
    // donde quedó el botón «Siguiente» (que está al fondo).
    window.scrollTo({ top: 0 });
    hearing.current = true;
    setPhase("hearing");
    setFeedback(null);
    setNote("");
    if (!L.muted) startStatic(L.level);
    const ready = () => {
      hearing.current = false;
      setPhase((p) => (p === "hearing" ? "ready" : p));
    };
    const first = setTimeout(() => L.say(it, ready), 150);
    const fallback = setTimeout(ready, LISTEN_FALLBACK_MS);
    return () => {
      clearTimeout(first);
      clearTimeout(fallback);
    };
  }, [screen, run, game.index]);

  // El reloj de 6 s para empezar a trazar: no corre mientras suena el audio ni con el dedo en pantalla.
  useEffect(() => {
    if (screen !== "round" || phase !== "ready") return;
    left.current = START_MS;
    if (bar.current) bar.current.style.width = "100%";
    const timer = setInterval(() => {
      if (drawing.current || hearing.current) return;
      left.current -= 50;
      if (bar.current) bar.current.style.width = `${Math.max(0, (left.current / START_MS) * 100)}%`;
      if (left.current <= 0) {
        clearInterval(timer);
        latest.current.judge("timeout", null);
      }
    }, 50);
    return () => clearInterval(timer);
  }, [screen, phase, run, game.index, game.attempt]);

  // Al cambiar de pantalla (portada, ronda, final) se vuelve arriba.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [screen]);

  // Al salir de la página no queda nada sonando.
  useEffect(
    () => () => {
      stopStatic();
      stopSignal();
      stopChinese();
    },
    [],
  );

  const answerTap = (tone: HuntTone) => {
    const g = gameRef.current;
    const it = g.order[g.index];
    if (phase !== "ready" || !it || screen !== "round") return;
    judge(tapVerdict(tone, it.tone), toneCurve(tone));
  };
  const answerTapRef = useRef(answerTap);
  useEffect(() => {
    answerTapRef.current = answerTap;
  });

  // Teclas 1–4: la alternativa de tocar, también con teclado.
  useEffect(() => {
    if (screen !== "round") return;
    const onKey = (e: KeyboardEvent) => {
      const tone = Number(e.key);
      if (!(tone >= 1 && tone <= 4) || e.ctrlKey || e.metaKey || e.altKey) return;
      answerTapRef.current(tone as HuntTone);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen]);

  const startGame = (order: HuntItem[]) => {
    unlockRadioAudio();
    apply(newGame(order, startCharges));
    setEarned(null);
    setRun((r) => r + 1);
    setScreen("round");
  };

  const endGame = () => {
    stopStatic();
    stopChinese();
    const complete = isComplete(gameRef.current);
    if (!muted) playSfx(complete ? "win" : "dark");
    if (complete) vibrate([40, 60, 40]);
    if (path) {
      const stars = starsFor(gameRef.current);
      setEarned({ stars, saved: null });
      void saveRadioResult(path.level.n, stars).then((saved) => setEarned((e) => (e ? { ...e, saved } : e)));
    }
    setScreen("end");
  };

  const advance = () => {
    const g = gameRef.current;
    if (isLast(g)) return endGame();
    apply(next(g));
  };

  const retry = () => {
    setFeedback(null);
    setNote("");
    setPhase("ready");
  };

  const hear = (play: (done: () => void) => void) => {
    hearing.current = true;
    const done = () => {
      hearing.current = false;
    };
    play(done);
    setTimeout(done, LISTEN_FALLBACK_MS);
  };

  // ---------- Pantallas ----------

  if (screen === "intro" && path) {
    const l = path.level;
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pt-2 pb-10">
        <Link href={path.backHref} className="inline-flex min-h-11 items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Camino
        </Link>
        <div className="flex flex-col gap-1">
          <p className="text-xs font-semibold tracking-widest text-gold uppercase">Episodio 01 · Familia · Nivel {l.n} de {LEVEL_COUNT}</p>
          <h1 className="font-hanzi text-3xl font-semibold">{path.title}</h1>
        </div>
        <p>{path.what}</p>
        <p className="text-sm text-muted-foreground">
          {l.charges === 1 ? "1 carga de batería: un fallo y se acaba" : `${l.charges} cargas de batería`} · {items.length * 2} fragmentos (cada carácter suena dos veces) · {l.showChar ? "con carácter" : "solo oído"}
        </p>
        <div className="rounded-xl border border-border bg-card p-3 text-sm">
          <p className="font-medium">Estrellas</p>
          <p className="text-muted-foreground">★ la mitad de los caracteres · ★★ la grabación completa · ★★★ completa y sin ningún fallo. Con 1 estrella abres el siguiente nivel.</p>
          <p className="mt-1" aria-label={`Tu mejor marca: ${path.bestStars} de 3 estrellas`}>
            {[1, 2, 3].map((i) => (
              <Star key={i} aria-hidden className={cn("inline size-5", i <= path.bestStars ? "fill-gold text-gold" : "text-muted-foreground/50")} />
            ))}
          </p>
        </div>
        <Button className="h-12 w-full text-base" onClick={() => startGame(sequence(items, Math.random))}>
          Encender la radio
        </Button>
        <p className="text-sm text-muted-foreground">Sube el volumen. {!muted ? null : "El sonido está silenciado en Renshi: se juega sin voz ni estática."}</p>
      </main>
    );
  }

  if (screen === "intro") {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pt-2 pb-10">
        <Image
          src="/juegos/la-radio/portada.webp"
          alt="Xiaomo acerca el dedo al cristal de una radio antigua, encendida en un puesto de mercado"
          width={720}
          height={480}
          priority
          className="aspect-[3/2] w-full rounded-xl object-cover"
        />
        <div className="flex flex-col gap-1">
          <p className="text-xs font-semibold tracking-widest text-gold uppercase">Episodio 01 · Familia</p>
          <h1 className="font-hanzi text-3xl font-semibold">La radio de Xiaomo</h1>
        </div>
        <p>El mercado cerró hace horas. En un puesto vacío, una radio sigue repitiendo la misma sílaba. Xiaomo acerca el dedo al cristal y la señal cambia.</p>
        <p>Escucha la voz y dibuja cómo sube o baja. Cada fragmento que recuperas destapa una palabra de la grabación. Consíguelas todas antes de agotar la batería.</p>
        <div role="radiogroup" aria-label="Nivel" className="flex flex-col gap-2">
          {([1, 2] as Level[]).map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={level === l}
              onClick={() => setLevel(l)}
              className={cn(
                "flex min-h-14 flex-col gap-0.5 rounded-xl border-[1.5px] bg-card px-3 py-2.5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                level === l ? "border-gold shadow-[inset_0_0_0_1px_var(--gold)]" : "border-border",
              )}
            >
              <span className="font-medium">{l === 1 ? "Nivel 1 · Con carácter" : "Nivel 2 · Solo oído"}</span>
              <span className="text-sm text-muted-foreground">
                {l === 1 ? "Ves el carácter y lo oyes. Aprendes a asociar." : "Sin carácter y con más estática. Al capturarlo descubres cuál era."}
              </span>
            </button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          3 cargas de batería · {items.length * 2} fragmentos (cada carácter suena dos veces: si se te escapa uno, tienes otra oportunidad) · {level === 1 ? "con carácter" : "solo oído, más estática"}
        </p>
        <Button className="h-12 w-full text-base" onClick={() => startGame(sequence(items, Math.random))}>
          Encender la radio
        </Button>
        <p className="text-sm text-muted-foreground">
          Piloto: no guarda nada. Sube el volumen. {!muted ? null : "El sonido está silenciado en Renshi: se juega sin voz ni estática."}
        </p>
      </main>
    );
  }

  if (screen === "end" && path && earned) {
    const got = captured(game);
    const opened = revealedWords(message, got);
    const complete = isComplete(game);
    const lacking = message.length - opened;
    const rematch = rematchOrder(game, Math.random);
    const lastLevel = path.level.n >= LEVEL_COUNT;
    const passed = earned.stars >= 1 || path.bestStars >= 1;
    const headline = earned.stars === 3 ? "¡Perfecto!" : earned.stars === 2 ? "¡Casi perfecto!" : earned.stars === 1 ? "¡Casi!" : "Se te escapó la señal";
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pt-4 pb-10">
        <div className="flex flex-col gap-1 text-center">
          <p className="text-xs font-semibold tracking-widest text-gold uppercase">Nivel {path.level.n} · {path.title}</p>
          <h1 className="font-hanzi text-3xl font-semibold">{headline}</h1>
        </div>
        <p role="img" aria-label={`${earned.stars} de 3 estrellas`} className="flex items-end justify-center gap-2">
          {[1, 2, 3].map((i) => (
            <Star key={i} aria-hidden className={cn(i === 2 ? "size-20" : "size-14", i <= earned.stars ? "fill-gold text-gold" : "text-muted-foreground/50")} />
          ))}
        </p>
        <div className="rounded-xl border border-border bg-card p-4">
          <p>
            {complete
              ? earned.stars === 3
                ? "Recuperaste toda la grabación sin un solo fallo."
                : "Recuperaste toda la grabación, con algún fallo por el camino. Sin fallos, la 3.ª estrella."
              : `Destapaste ${opened} de ${message.length} palabras. ${earned.stars === 0 ? "Con la mitad ya pasas de nivel." : "Te faltaron " + lacking + (lacking === 1 ? " palabra." : " palabras.")}`}
          </p>
          <p lang="zh-Hans" className="mt-2 font-hanzi text-2xl leading-tight text-balance">{messageView(message, got)}</p>
        </div>
        <p className="text-sm" aria-live="polite">
          {earned.saved === null ? <span className="text-muted-foreground">Guardando tu marca…</span> : earned.saved ? (earned.stars >= 1 && !lastLevel && path.bestStars === 0 ? <b className="text-gold">Nivel {path.level.n + 1} abierto.</b> : <span className="text-muted-foreground">Marca guardada.</span>) : <span className="text-muted-foreground">No pudimos guardar tu marca. Puedes seguir jugando.</span>}
        </p>
        <div className="flex flex-col gap-2">
          <Button className="h-12 w-full text-base" onClick={() => startGame(complete ? sequence(items, Math.random) : rematch)}>
            {complete ? "Jugar otra vez" : <>Revancha: empieza por «<span lang="zh-Hans" className="font-hanzi">{rematch[0].hanzi}</span>»</>}
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Link href="/juegos/radio" className="inline-flex h-11 items-center justify-center rounded-lg border border-border bg-background px-3 text-sm font-medium hover:bg-muted">Volver al camino</Link>
            {passed && !lastLevel ? (
              <Link href={`/juegos/radio/${path.level.n + 1}` as "/juegos/radio"} className="inline-flex h-11 items-center justify-center rounded-lg border border-border bg-background px-3 text-sm font-medium hover:bg-muted">Nivel {path.level.n + 1}</Link>
            ) : (
              <span className="inline-flex h-11 items-center justify-center rounded-lg border border-dashed border-border px-3 text-sm text-muted-foreground">{lastLevel ? "Último nivel" : "Siguiente: 1 estrella"}</span>
            )}
          </div>
        </div>
      </main>
    );
  }

  if (screen === "end") {
    const got = captured(game);
    const opened = revealedWords(message, got);
    const complete = isComplete(game);
    const lacking = message.length - opened;
    const rematch = rematchOrder(game, Math.random);
    const firstPending = rematch[0];
    const full = message.map((w) => w.hanzi).join("，");
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pt-4 pb-10">
        <Xiaomo expression={complete ? "celebrating" : "confused"} size={110} className="mx-auto" />
        <div className="flex flex-col gap-1 text-center">
          <p className="text-xs font-semibold tracking-widest text-gold uppercase">
            {complete ? "Grabación recuperada" : game.charges <= 0 ? "Sin batería" : "Se acabaron los fragmentos"}
          </p>
          <h1 className="font-hanzi text-2xl font-semibold text-balance">
            {complete ? "La estática se apaga y se oye una niña." : `Te faltaron ${lacking} ${lacking === 1 ? "palabra" : "palabras"} para oír el mensaje`}
          </h1>
        </div>
        <ol className="grid grid-cols-6 gap-1.5" aria-label="Fragmentos">
          {game.order.map((it, i) => {
            const r = game.results[i];
            return (
              <li
                key={`${it.hanzi}-${i}`}
                className={cn(
                  "flex flex-col items-center rounded-lg border-[1.5px] py-1.5 text-center",
                  r === true ? "border-radical" : r === false ? "border-dashed border-border" : "border-border opacity-60",
                )}
              >
                <span lang="zh-Hans" className="font-hanzi text-xl leading-none">{it.hanzi}</span>
                <span className="text-xs font-semibold" aria-label={r === true ? "recuperado" : r === false ? "perdido" : "sin jugar"}>
                  {r === true ? "✓" : r === false ? "✕" : "·"}
                </span>
              </li>
            );
          })}
        </ol>
        <div className="rounded-xl border border-border bg-card p-4 text-center">
          <p lang="zh-Hans" className="font-hanzi text-3xl leading-tight text-balance">{messageView(message, got)}</p>
          {complete ? (
            <>
              <p className="mt-1">{message.map((w) => w.pinyin).join(", ")}</p>
              <p className="text-muted-foreground">{message.map((w) => w.es).join(", ")}.</p>
              <p className="mt-2 text-sm text-muted-foreground">Era una niña nombrando, una por una, a su familia.</p>
            </>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">Destapaste {opened} de {message.length} palabras. La grabación suena entrecortada.</p>
          )}
        </div>
        {complete && (
          <>
            <Button variant="outline" className="h-11 w-full" onClick={() => speakChinese(full)}>
              <Volume2 aria-hidden /> Oír la grabación
            </Button>
            <p className="text-sm text-muted-foreground">
              Grabación provisional con la voz del dispositivo: la final será un audio natural aparte, no evaluado. En el juego terminado aquí conseguirías la insignia «Grabación: Familia» (fase 2: hoy no se guarda).
              {level === 2 ? " Jugada en «Solo oído», valdría también para las insignias de Oído." : ""}
            </p>
          </>
        )}
        <div className="flex flex-col gap-2">
          {complete ? (
            <Button className="h-12 w-full text-base" onClick={() => startGame(sequence(items, Math.random))}>
              Jugar otra vez
            </Button>
          ) : (
            <Button className="h-12 w-full text-base" onClick={() => startGame(rematch)}>
              Revancha: empieza por «<span lang="zh-Hans" className="font-hanzi">{firstPending.hanzi}</span>»
            </Button>
          )}
          <Button variant="outline" className="h-11 w-full" onClick={() => setScreen("intro")}>
            Cambiar de nivel
          </Button>
        </div>
      </main>
    );
  }

  // ---------- Ronda ----------

  if (!item) return null;
  const revealed = feedback?.kind === "hit" || feedback?.kind === "lost";
  const showChar = showCharLevel || revealed || muted;
  const cmp = feedback?.compare ?? null;
  const pose: XiaomoExpression = feedback ? POSE[feedback.kind] : POSE.listening;
  const status = phase === "hearing" ? "Escucha…" : feedback ? feedback.text : note || (tap ? "Toca la silueta que oíste." : "Dibuja el tono: más arriba suena más agudo.");
  const streakDone = game.streak % HEAL_EVERY;
  const last = isLast(game);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-4 pt-2 pb-10">
      <div className="flex items-center justify-between gap-3">
        <div role="img" aria-label={`${game.charges} de ${game.maxCharges} cargas de batería`} className="relative flex gap-[3px] rounded-[5px] border-[1.5px] border-foreground p-[3px] after:absolute after:top-[6px] after:-right-[5px] after:h-2 after:w-[3px] after:rounded-r-sm after:bg-foreground">
          {Array.from({ length: game.maxCharges }, (_, i) => (
            <i key={i} className={cn("h-3.5 w-3 rounded-sm border", i < game.charges ? "border-gold bg-gold" : "border-dashed border-border")} />
          ))}
        </div>
        <span className="text-sm text-muted-foreground tabular-nums">Fragmento {game.index + 1} de {game.order.length}</span>
        <div role="img" aria-label={`Racha: ${streakDone} de ${HEAL_EVERY}`} className="flex items-center gap-1">
          {Array.from({ length: HEAL_EVERY }, (_, i) => (
            <i key={i} className={cn("h-2 w-[18px] rounded-sm border", i < streakDone ? "border-radical bg-radical" : "border-dashed border-border")} />
          ))}
        </div>
      </div>

      <p className="text-center text-sm text-muted-foreground" aria-live="polite">
        Grabación: <b lang="zh-Hans" className="font-hanzi text-base font-medium tracking-widest text-foreground">{messageView(message, captured(game))}</b>
      </p>

      <div className="flex min-h-[112px] flex-col items-center justify-center text-center">
        <p
          lang="zh-Hans"
          aria-label={showChar ? undefined : "Carácter oculto"}
          className={cn("font-hanzi text-6xl leading-none", feedback?.kind === "hit" ? "text-radical" : showChar ? "text-foreground" : "text-muted-foreground")}
        >
          {showChar ? item.hanzi : "?"}
        </p>
        <p className="min-h-6 pt-1 text-sm text-muted-foreground">{revealed ? `${item.pinyin} · ${item.meaning ?? "sin significado"}` : ""}</p>
        {revealed && item.meaning && <p className="text-xs text-muted-foreground">{MEANINGS_NOTE}</p>}
      </div>

      <div className="h-[5px] overflow-hidden rounded-full bg-muted" aria-hidden>
        <div ref={bar} className="h-full w-full bg-gold" />
      </div>

      {tap ? (
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tono">
          {RADIO_TONES.map((t) => (
            <button
              key={t}
              type="button"
              disabled={phase !== "ready"}
              onClick={() => answerTap(t)}
              className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-xl border-[1.5px] border-border bg-card p-2 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
            >
              <svg viewBox="0 0 64 40" className="h-10 w-16" aria-hidden>
                <path
                  d={toneCurve(t, 21).map((h, i) => `${i ? "L" : "M"}${(6 + (52 * i) / 20).toFixed(1)} ${(36 - 32 * h).toFixed(1)}`).join("")}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Tono {t} · {TONE_NAME[t]}</span>
            </button>
          ))}
        </div>
      ) : (
        <TonePad
          enabled={phase === "ready"}
          listening={phase === "hearing"}
          sound={!muted}
          noise={!muted && !(feedback?.kind === "hit")}
          compare={cmp}
          hint="Desliza de izquierda a derecha"
          label="Zona de trazo: desliza de izquierda a derecha para dibujar la altura del tono. También puedes tocar una silueta o pulsar las teclas 1 a 4."
          onDrawing={(active) => {
            drawing.current = active;
          }}
          onStroke={(ys) => judge(verdict(strokeError(ys, item.tone)), ys)}
          onShort={() => setNote("Trazo muy corto. Desliza por toda la zona, de izquierda a derecha.")}
        />
      )}

      {cmp?.mine && !tap && (
        <p className="flex gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><i className="inline-block w-5 border-t-[3px] border-gold" /> Voz original</span>
          <span className="flex items-center gap-1.5"><i className="inline-block w-5 border-t-[3px] border-dashed border-foreground" /> Tu señal</span>
        </p>
      )}

      <div className="flex items-center gap-3">
        <Xiaomo expression={pose} size={56} className="shrink-0" />
        <p className="min-w-0 flex-1 text-sm" aria-live="polite">
          {feedback && (feedback.kind === "hit" ? <Check aria-hidden className="mr-1 inline size-4 align-text-bottom" /> : <X aria-hidden className="mr-1 inline size-4 align-text-bottom" />)}
          {status}
        </p>
      </div>

      {feedback && (
        <div className="grid gap-2">
          {feedback.kind !== "hit" && (
            <div className="grid grid-cols-2 gap-2">
              {cmp?.mine && (
                <Button variant="outline" className="h-11" onClick={() => hear((done) => void playHeights(cmp.mine!).then(done))}>
                  Oír tu señal
                </Button>
              )}
              <Button variant="outline" className={cn("h-11", !cmp?.mine && "col-span-2")} onClick={() => hear((done) => say(item, done))}>
                Oír la voz original
              </Button>
            </div>
          )}
          {feedback.kind === "retry" ? (
            <Button className="h-12 text-base" onClick={retry}>Reintentar</Button>
          ) : (
            <Button className="h-12 text-base" onClick={advance}>{last ? "Ver resultado" : "Siguiente fragmento"}</Button>
          )}
        </div>
      )}

      <div className="flex items-center justify-between">
        <Button variant="ghost" className="h-11" disabled={phase === "hearing"} onClick={() => hear((done) => say(item, done))}>
          {muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />} Volver a oír
        </Button>
        <Button variant="ghost" className="h-11" aria-pressed={tap} onClick={() => setTap((t) => !t)}>
          {tap ? "Dibujar en vez de tocar" : "Tocar en vez de dibujar"}
        </Button>
      </div>
      {!hasVoice && !muted && <p className="text-xs text-muted-foreground">Este dispositivo no tiene voz china: suena el tono de práctica, que ya delata la respuesta (sin voz, el nivel 2 pierde su reto).</p>}
    </main>
  );
}

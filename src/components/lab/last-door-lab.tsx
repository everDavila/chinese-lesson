"use client";

import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from "react";
import { assessPronunciation, warmUpPronunciation, type PronunciationResult } from "@/actions/pronunciation";
import { Xiaomo } from "@/components/mascot/Xiaomo";
import type { XiaomoExpression } from "@/components/mascot/Xiaomo.types";
import { hashTexto } from "@/lib/audio-hash";
import {
  classifyAttempt,
  currentWord,
  dealDeck,
  dealMixedDeck,
  DECK_SIZE,
  fail,
  failedSyllables,
  isCracked,
  KEYS_TO_OPEN,
  LAST_DOOR_PHRASES,
  LAST_DOOR_WORDS,
  markedPinyin,
  MAX_BROKEN,
  newGame,
  nextStep,
  perfectRound,
  revengeDeck,
  spendWildcard,
  START_LIMIT_MS,
  succeed,
  summarize,
  tabletMetrics,
  TONE_MODES,
  type Attempt,
  type Game,
  type Scores,
  type ToneMode,
  type Word,
  type WordRow,
  unusableHearing,
} from "@/lib/last-door";
import { audioContext, playAnswerAudio, playDoorSound, stopAnswerAudio } from "@/lib/last-door-sound";
import { splitPinyin } from "@/lib/pinyin";
import { downsample, encodeWav, hasVoice, trimSilence } from "@/lib/speaking-check";
import { speakChinese, stopChinese, VOZ_AUDIO } from "@/lib/speech";
import { useOpenMic } from "@/lib/use-open-mic";
import "./last-door.css";

// Piloto «La última puerta» (brief en BRIEF-LA-ULTIMA-PUERTA.md; lógica en src/lib/last-door.ts).
// El micrófono queda abierto toda la partida (use-open-mic.ts); cada tablilla sube durante el
// tiempo para empezar a hablar y se congela al detectar voz. Lo que se oye va a la misma acción
// de servidor que «Dilo en chino». No guarda nada. Debajo del juego, el panel del piloto: tiempo
// ajustable, simulación sin micrófono, la voz de Xiaoxiao como micrófono y lo que oyó Azure.

type Screen = "intro" | "turn" | "win" | "lose" | "summary";
type Phase = "advancing" | "listening" | "checking" | "hearing" | "doubtful" | "result" | "paused";
type Verdict = "fit" | "casi" | "trusted" | "returned" | "crack" | "break" | "timeout-crack" | "timeout-break";
type Last = { expected: string; heard: string; readings: string; attempt: Attempt; accuracy: number | null; ms: number; source: string };

const AUTO_NEXT_MS = 2500;
// Respiro al aparecer cada tablilla: el reloj no corre aún (el micrófono sí escucha: quien responde
// rápido no debe perder la palabra; probado: 卖 dicho en los primeros 0,7 s se perdía).
const BREATH_MS = 700;
// Recorte del silencio antes de enviar: generoso delante para no comerse la consonante inicial
// (la «ch» de 茶, la «m» de 买 son mucho más suaves que la vocal; con 0,05 s llegaban «啊», «哎»).
const TRIM_LEAD_S = 0.25;
const TRIM_TAIL_S = 0.3;
// Fallo: la grieta tiembla, luego la tablilla se va (o revienta), se graba la respuesta y suena sola.
const CRACK_MS = 320;
const ENGRAVE_MS = 1050;
const SPEAK_MS = 1250;
const AFTER_AUDIO_MS = 800;
// Si el audio no avisa que terminó (bloqueado, sin red), la partida sigue igual.
const FAIL_FALLBACK_MS = 5500;

const audioUrl = (hanzi: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/audio/azure/${VOZ_AUDIO}/${hashTexto(hanzi)}.mp3`;

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(m.matches);
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, []);
  return reduced;
}

const VERDICTS: Record<Verdict, { mark: string; title: string; note: (w: Word, mode: ToneMode) => string }> = {
  fit: { mark: "✓", title: "¡Encajó!", note: () => "" },
  casi: { mark: "≈", title: "Encajó raspando", note: (w, m) => `Ojo con el tono: ${w.pinyin}.${m === "intermedio" ? " No cuenta para la ronda perfecta." : ""}` },
  trusted: {
    mark: "✓",
    title: "Encajó · Azure dudó",
    note: (_w, m) => `Azure no te entendió dos veces, pero tu pronunciación aprobó las dos.${m === "principiante" ? "" : " No cuenta para la ronda perfecta."}`,
  },
  returned: { mark: "✓", title: "Esta vez sí", note: () => "La tablilla rajada encajó: la recordaste." },
  crack: { mark: "✕", title: "Se rajó", note: () => "Vuelve al final del mazo. Si vuelve a fallar, se rompe." },
  "timeout-crack": { mark: "✕", title: "Se acabó el tiempo", note: () => "La tablilla se rajó y vuelve al final del mazo." },
  break: { mark: "✕", title: "Se rompió", note: () => "Ya no vuelve: queda para la revancha." },
  "timeout-break": { mark: "✕", title: "Se acabó el tiempo", note: () => "La tablilla rajada se rompió. Queda para la revancha." },
};

export function LastDoorLab() {
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<ToneMode>("principiante");
  const [screen, setScreen] = useState<Screen>("intro");
  const [phase, setPhase] = useState<Phase>("advancing");
  const [words, setWords] = useState<Word[]>([]);
  const [game, setGame] = useState<Game>(() => newGame([], "principiante"));
  const [elapsed, setElapsed] = useState(0);
  const [doubtfulUsed, setDoubtfulUsed] = useState(false);
  const [wildcardHere, setWildcardHere] = useState(false);
  const [tabFx, setTabFx] = useState("");
  const [tabGone, setTabGone] = useState(false);
  const [burst, setBurst] = useState(false);
  const [fused, setFused] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  // Frases: sílabas que fallaron (índices del pinyin), para marcarlas en la puerta.
  const [marks, setMarks] = useState<number[]>([]);
  const [hold, setHold] = useState(false);
  const [doorVisual, setDoorVisual] = useState(false);
  const [winShown, setWinShown] = useState(false);
  const [toast, setToast] = useState("");
  const [bubble, setBubble] = useState(true);
  const [limitMs, setLimitMs] = useState(START_LIMIT_MS);
  const [micError, setMicError] = useState<string | null>(null);
  const [azureReady, setAzureReady] = useState<boolean | null>(null);
  const [last, setLast] = useState<Last | null>(null);
  // Lo último que se mandó a Azure, para oírlo en el panel del piloto. Solo vive en este navegador.
  const [sentUrl, setSentUrl] = useState<string | null>(null);
  const readyAt = useRef(0);
  const prevPhase = useRef<Phase>(phase);
  const [usage, setUsage] = useState({ requests: 0, seconds: 0 });

  // Lo que leen los temporizadores y el micrófono, que viven fuera del ciclo de render.
  const live = useRef({ game, phase, screen, mode, doubtfulUsed, wildcardHere, winShown, hold, limitMs, elapsed });
  useLayoutEffect(() => {
    live.current = { game, phase, screen, mode, doubtfulUsed, wildcardHere, winShown, hold, limitMs, elapsed };
  });
  // Cambia con cada tablilla: descarta respuestas y temporizadores de una tablilla anterior.
  const turn = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => () => clearTimers(), []);

  const mic = useOpenMic({
    onVoiceStart: () => {
      if (live.current.phase === "advancing" && live.current.screen === "turn") setPhase("listening");
    },
    onUtterance: (pcm) => void evaluate(pcm, "micrófono"),
  });

  useEffect(() => {
    warmUpPronunciation()
      .then(setAzureReady)
      .catch(() => setAzureReady(false));
  }, []);

  // El micrófono solo escucha mientras sube la tablilla (y mientras capta la frase empezada).
  useEffect(() => {
    const from = prevPhase.current;
    prevPhase.current = phase;
    if (screen === "turn" && phase === "advancing") {
      // Tras el comodín, lo oído antes es la voz de Xiaoxiao: no entra en la respuesta.
      mic.arm(from !== "hearing", !!currentWord(live.current.game)?.phrase);
    } else if (phase !== "listening") mic.disarm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, phase]);

  // Al salir de la pestaña se suelta el micrófono y se pausa la tablilla.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState !== "hidden") return;
      mic.close();
      stopChinese();
      stopAnswerAudio();
      const p = live.current.phase;
      if (live.current.screen === "turn" && (p === "advancing" || p === "listening" || p === "hearing")) setPhase("paused");
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function showToast(text: string) {
    setToast(text);
    later(() => setToast(""), 1800);
  }

  async function ensureMic() {
    if (mic.isOpen()) return true;
    const err = await mic.open();
    setMicError(err);
    return !err;
  }

  async function evaluate(pcm: Float32Array, source: string) {
    const s = live.current;
    const w = currentWord(s.game);
    if (!w || s.screen !== "turn") return;
    const token = turn.current;
    if (!hasVoice(pcm)) {
      setPhase("advancing");
      showToast("No te escuché. La tablilla sigue.");
      return;
    }
    setPhase("checking");
    const form = new FormData();
    form.set("reference", w.hanzi);
    form.set("game", "ultima-puerta");
    const wav = new Blob([encodeWav(trimSilence(pcm, undefined, TRIM_LEAD_S, TRIM_TAIL_S)) as BlobPart], { type: "audio/wav" });
    form.set("audio", wav);
    setSentUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(wav);
    });
    let res: PronunciationResult;
    try {
      res = await assessPronunciation(form);
    } catch {
      res = { ok: false, error: "red" };
    }
    if (token !== turn.current) return;
    if (!res.ok) {
      // Nunca se raja una tablilla por culpa nuestra: error = «No te escuché».
      setPhase("advancing");
      showToast(/Demasiados|429/.test(res.error) ? "Servicio no disponible por ahora. La tablilla no se raja." : "No te escuché. La tablilla sigue.");
      return;
    }
    setUsage((u) => ({ requests: u.requests + res.freeTries + 1, seconds: u.seconds + res.seconds }));
    const kind = classifyAttempt(res, live.current.mode, live.current.doubtfulUsed, w.hanzi, undefined, w.phrase ? w.pinyin : undefined);
    setMarks(w.phrase && (kind === "casi" || kind === "wrong") ? failedSyllables(res, w) : []);
    const a = res.assessment;
    const scores: Scores | undefined = a.status === "ok" ? { accuracy: Math.round(a.accuracy), fluency: Math.round(a.fluency), completeness: Math.round(a.completeness) } : undefined;
    const heard = res.recognition.status === "ok" ? res.recognition.heard : undefined;
    setLast({
      expected: w.hanzi,
      heard: heard ?? (res.recognition.status === "silence" ? "(sin voz)" : "(error)"),
      readings: res.match?.readings.map((r) => r.join("/") || "?").join(" ") ?? "—",
      attempt: kind,
      accuracy: scores?.accuracy ?? null,
      ms: res.ms,
      source,
    });
    const why = kind === "noise" && heard ? unusableHearing(heard, w.hanzi) : null;
    resolve(kind, { scores, heard, noise: why === "crowded" ? "Se coló otro sonido. Dilo otra vez." : undefined });
  }

  function resolve(kind: Attempt, info: { scores?: Scores; heard?: string; noise?: string } = {}) {
    if (kind === "noise") {
      setPhase("advancing");
      showToast(info.noise ?? "No te escuché. La tablilla sigue.");
    } else if (kind === "doubtful") {
      setDoubtfulUsed(true);
      setPhase("doubtful");
    } else if (kind === "fit" || kind === "casi") succeedTablet(kind === "casi", info);
    // Azure dudó dos veces: en principiante encaja limpio; en los otros modos, como «casi».
    else if (kind === "trusted") succeedTablet(live.current.mode !== "principiante", info, true);
    else failTablet(false, info.heard);
  }

  function succeedTablet(casi: boolean, info: { scores?: Scores; heard?: string }, trusted = false) {
    const s = live.current;
    const r = succeed(s.game, { casi, wildcard: s.wildcardHere, scores: info.scores, heard: info.heard });
    const token = turn.current;
    playDoorSound("clac");
    setGame(r.game);
    setVerdict(r.returning ? "returned" : trusted ? "trusted" : casi ? "casi" : "fit");
    setTabFx("fit");
    setPhase("result");
    later(() => {
      setFused(true);
      setTabFx("fit fuse");
    }, 650);
    if (r.opened) {
      later(() => {
        setDoorVisual(true);
        playDoorSound("door");
      }, 1700);
    } else {
      later(() => {
        const n = live.current;
        if (turn.current === token && !n.hold && n.phase === "result" && n.screen === "turn") goNext();
      }, AUTO_NEXT_MS);
    }
  }

  function failTablet(timeout: boolean, heard?: string) {
    const s = live.current;
    if (s.screen !== "turn") return;
    const w = currentWord(s.game);
    const r = fail(s.game, { timeout, wildcard: s.wildcardHere, heard });
    const token = turn.current;
    playDoorSound(r.broke ? "break" : "crack");
    setGame(r.game);
    setVerdict(`${timeout ? "timeout-" : ""}${r.broke ? "break" : "crack"}` as Verdict);
    setPhase("result");
    if (r.broke) {
      // La grieta se abre, tiembla y revienta en pedazos que caen al suelo.
      setTabFx("tremble split");
      later(() => {
        setTabGone(true);
        if (!reduced) setBurst(true);
      }, CRACK_MS);
    } else {
      setTabFx("tremble crackdraw");
      later(() => setTabFx(timeout ? "fall" : "bounce"), CRACK_MS);
      later(() => setTabGone(true), CRACK_MS + 800);
    }
    later(() => setFused(true), ENGRAVE_MS);
    // Fallo en la ronda perfecta: la partida termina aquí y se queda con su botón.
    if (r.game.doorOpen) return;
    const advance = () => {
      const n = live.current;
      if (turn.current === token && !n.hold && n.phase === "result" && n.screen === "turn") void goNext();
    };
    later(() => {
      if (turn.current !== token || !w) return;
      const done = () => later(advance, AFTER_AUDIO_MS);
      playAnswerAudio(audioUrl(w.hanzi)).then(done, () => speakChinese(w.hanzi, undefined, done));
    }, SPEAK_MS);
    later(advance, SPEAK_MS + FAIL_FALLBACK_MS);
  }

  function beginTablet() {
    turn.current++;
    readyAt.current = performance.now() + BREATH_MS;
    clearTimers();
    setPhase("advancing");
    setElapsed(0);
    setDoubtfulUsed(false);
    setWildcardHere(false);
    setTabFx("");
    setTabGone(false);
    setBurst(false);
    setFused(false);
    setVerdict(null);
    setMarks([]);
    setHold(false);
    setToast("");
  }

  async function goNext() {
    stopChinese();
    stopAnswerAudio();
    const s = live.current;
    const step = nextStep(s.game, s.winShown);
    if (step === "win") {
      turn.current++;
      setWinShown(true);
      setDoorVisual(true);
      setScreen("win");
      return;
    }
    if (step !== "tablet") {
      turn.current++;
      mic.close();
      setScreen(step);
      return;
    }
    if (!micError) await ensureMic();
    beginTablet();
  }

  async function start(deck: Word[]) {
    playDoorSound("tick"); // desbloquea el audio con este toque
    mic.close();
    // El permiso primero: si no, el reloj correría mientras el navegador pregunta.
    await ensureMic();
    turn.current++;
    clearTimers();
    setWords(deck);
    setGame(newGame(deck, mode));
    setWinShown(false);
    setDoorVisual(false);
    setLast(null);
    setUsage({ requests: 0, seconds: 0 });
    setScreen("turn");
    setBubble(true);
    beginTablet();
    later(() => setBubble(false), 1800);
  }

  function takeWildcard() {
    const s = live.current;
    const w = currentWord(s.game);
    if (!w || s.game.wildcards < 1 || s.phase !== "advancing") return;
    setGame(spendWildcard(s.game));
    setWildcardHere(true);
    setPhase("hearing");
    const token = turn.current;
    speakChinese(w.hanzi, undefined, () => {
      // Un respiro tras el audio para que el micrófono no capte la cola.
      setTimeout(() => {
        if (turn.current === token && live.current.phase === "hearing") setPhase("advancing");
      }, 250);
    });
  }

  // Avanzado: la mitad de las tablillas son frases, después de la palabra que repasan.
  const deal = () => (mode === "avanzado" ? dealMixedDeck(LAST_DOOR_WORDS, LAST_DOOR_PHRASES, DECK_SIZE, shuffle) : dealDeck(LAST_DOOR_WORDS, DECK_SIZE, shuffle));
  // La revancha de avanzado sale del mismo mazo: sus frases solo usan palabras que ya salieron.
  const revenge = () => revengeDeck(game, mode === "avanzado" ? words : LAST_DOOR_WORDS, DECK_SIZE, shuffle);

  // Tras resolverse, la tablilla ya salió del frente del mazo: la palabra en pantalla es la del último resultado.
  function lastWord(): Word | undefined {
    const r = game.results.at(-1);
    return r ? words.find((w) => w.hanzi === r.hanzi) : undefined;
  }

  async function simulate(kind: Attempt | "silence") {
    if (phase !== "advancing") return;
    if (kind === "silence") return setElapsed(limitMs - 60);
    if (kind === "noise") return resolve("noise");
    setPhase("listening");
    const token = turn.current;
    later(() => turn.current === token && setPhase("checking"), 700);
    later(() => {
      if (turn.current !== token) return;
      const w = currentWord(live.current.game);
      // En una frase, un solo tono mal encaja raspando también en avanzado; se simula que falló la segunda sílaba.
      const k = kind === "doubtful" && live.current.doubtfulUsed ? "trusted" : kind === "casi" && live.current.mode === "avanzado" && !w?.phrase ? "wrong" : kind;
      setMarks(w?.phrase && (k === "casi" || k === "wrong") ? [1] : []);
      setLast({ expected: currentWord(live.current.game)?.hanzi ?? "", heard: "(simulado)", readings: "—", attempt: k, accuracy: null, ms: 0, source: "simulación" });
      resolve(k);
    }, 1500);
  }

  // La voz de Xiaoxiao como si fuera el micrófono: prueba el camino completo sin hablar.
  async function sendXiaoxiao() {
    const w = currentWord(game);
    const ac = audioContext();
    if (!w || !ac || phase !== "advancing") return;
    mic.disarm();
    setPhase("listening");
    try {
      const buf = await ac.decodeAudioData(await (await fetch(audioUrl(w.hanzi))).arrayBuffer());
      await evaluate(downsample(buf.getChannelData(0), buf.sampleRate), "voz de Xiaoxiao");
    } catch {
      setPhase("advancing");
      showToast("No se pudo cargar el audio de Xiaoxiao.");
    }
  }

  // Reloj: solo corre mientras la tablilla sube; se congela con la voz, la lectura y el comodín.
  useEffect(() => {
    if (screen !== "turn" || phase !== "advancing") return;
    let prev = Math.max(performance.now(), readyAt.current);
    const id = setInterval(() => {
      const now = performance.now();
      if (now < prev) return; // respiro: el reloj aún no corre
      const next = live.current.elapsed + (now - prev);
      prev = now;
      if (next >= live.current.limitMs) {
        setElapsed(live.current.limitMs);
        clearInterval(id);
        failTablet(true);
      } else setElapsed(next);
    }, 50);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, phase]);

  // ── Derivados para la vista ──
  const isResult = screen === "turn" && phase === "result";
  const word = isResult || screen !== "turn" ? (lastWord() ?? currentWord(game) ?? LAST_DOOR_WORDS[0]) : (currentWord(game) ?? LAST_DOOR_WORDS[0]);
  const metrics = tabletMetrics(word);
  const failV = !!verdict && /crack|break/.test(verdict);
  const p = Math.min(1, elapsed / limitMs);
  const tabTop = tabFx.startsWith("fit") ? 122 : reduced ? 330 : Math.round(330 - p * 208);
  const crackedNow = isCracked(game, word) || (isResult && failV);
  const pile = isResult ? game.deck : game.deck.slice(1);
  const opening = game.doorOpen && !winShown;
  const autoOn = isResult && !hold && !opening && !(failV && game.doorOpen);
  const expression: XiaomoExpression =
    screen === "intro" ? "neutral"
    : screen === "win" ? "celebrating"
    : screen === "lose" ? "encouraging"
    : phase === "listening" ? "trying"
    : phase === "checking" ? "thinking"
    : phase === "doubtful" ? "confused"
    : isResult ? (failV ? "surprised" : "celebrating")
    : "neutral";
  const modeInfo = TONE_MODES.find((m) => m.id === mode)!;
  const v = verdict ? VERDICTS[verdict] : null;
  const missed = marks.map((i) => splitPinyin(word.pinyin)[i]).filter(Boolean);
  const verdictNote =
    failV && game.doorOpen
      ? "La puerta ya está abierta: aquí termina la ronda perfecta."
      : word.phrase && missed.length && verdict === "casi"
        ? `Un tono de margen: ojo con «${missed[0]}». No cuenta para la ronda perfecta.`
        : word.phrase && missed.length && failV
          ? `Falló ${missed.map((m) => `«${m}»`).join(", ")}. ${v?.note(word, mode)}`
          : v?.note(word, mode);
  const summary = summarize(game, words);
  const hard = summary.rows.filter((r) => r.outcome === "broken" || r.outcome === "cracked" || r.outcome === "returned");

  return (
    <div className="mx-auto w-full max-w-[360px] pb-8">
      <div className="ld-root flex flex-col overflow-hidden font-sans" style={{ minHeight: 720 }}>
        {screen !== "summary" && (
          <>
            <div className="flex h-11 flex-none items-center justify-between border-b border-[rgba(214,172,105,.18)] px-3.5 text-[13px]">
              <span>
                Llaves <strong>{game.keys}</strong>/{KEYS_TO_OPEN}
              </span>
              <span>
                Rotas <strong>{game.broken}</strong>/{MAX_BROKEN}
              </span>
              <span className="text-[11px] uppercase tracking-wide text-[#B9AD99]">{modeInfo.label}</span>
            </div>
            <Scene
              word={word}
              metrics={metrics}
              open={doorVisual}
              keys={game.keys}
              showMold={!doorVisual}
              moldLit={isResult && fused}
              engrave={isResult && !doorVisual && fused}
              failV={failV}
              marks={marks}
              onListen={() => {
                setHold(true); // quien vuelve a escuchar quiere quedarse
                stopAnswerAudio();
                speakChinese(word.hanzi);
              }}
              burst={burst}
              showPile={screen === "turn"}
              pile={pile.map((w) => game.status[w.hanzi] === "cracked")}
              broken={game.broken}
              showTab={screen === "turn" && !tabGone && phase !== "paused"}
              tabFx={`${tabFx}${phase === "doubtful" ? " hover" : ""}`}
              tabTop={tabTop}
              tabCracked={!!crackedNow}
              expression={expression}
              xiaomoLeft={screen === "win" ? 180 : 4}
              bubble={bubble}
              toast={toast}
            />
          </>
        )}

        {screen === "intro" && (
          <div className="flex flex-col gap-2.5 px-4 py-3">
            <h1 className="font-display text-[25px] font-semibold">La última puerta</h1>
            <p className="text-[13.5px] leading-snug text-[#D9CDB8]">
              Xiaomo perdió la voz fuera de la ciudad. <strong className="text-[#F5E9D6]">Habla tú por él:</strong> cada tablilla que encaja gira una llave. Si
              fallas, se raja y vuelve al final; si falla rajada, se rompe. Con seis llaves, se abre la puerta.
            </p>
            <div role="radiogroup" aria-label="Qué tan estricto con el tono" className="ld-seg grid grid-cols-3 gap-1.5">
              {TONE_MODES.map((m) => (
                <label key={m.id} className="relative cursor-pointer">
                  <input type="radio" name="ld-mode" checked={mode === m.id} onChange={() => setMode(m.id)} />
                  <span
                    className="flex h-[42px] items-center justify-center rounded-[10px] border text-[13px] font-semibold"
                    style={{ borderColor: mode === m.id ? "#D6AC69" : "rgba(214,172,105,.2)", background: mode === m.id ? "rgba(214,172,105,.14)" : "#191F23" }}
                  >
                    {m.label}
                  </span>
                </label>
              ))}
            </div>
            <p className="text-xs text-[#B9AD99]">{modeInfo.description}</p>
            <p className="text-xs text-[#B9AD99]">El micrófono queda abierto durante la partida: el navegador te pedirá permiso al empezar.</p>
            <p className="text-xs text-[#B9AD99]">Algunas palabras y frases son borrador, sin revisión humana: se marcan en el resumen.</p>
            {azureReady === false && (
              <p role="alert" className="rounded-lg border border-[#56626C] px-3 py-2 text-xs">
                Este servidor no tiene Azure configurado: solo funciona la simulación del panel.
              </p>
            )}
            <button className="ld-primary" onClick={() => void start(deal())}>
              Empezar · {DECK_SIZE} tablillas, {KEYS_TO_OPEN} llaves
            </button>
          </div>
        )}

        {screen === "turn" && (
          <div className="flex flex-1 flex-col gap-2 px-3.5 py-2.5">
            {micError && (
              <p role="alert" className="rounded-lg border border-[#56626C] px-3 py-2 text-xs">
                {micError} Puedes seguir con la simulación del panel de abajo.
              </p>
            )}
            {(phase === "advancing" || phase === "listening" || phase === "checking" || phase === "hearing") && (
              <>
                <div className="flex items-baseline justify-between">
                  <h2 className="font-display text-xl font-semibold">
                    {{ advancing: "Dilo en voz alta", listening: "Te escucho…", checking: "Leyendo tu voz…", hearing: "Escucha bien…" }[phase]}
                  </h2>
                  <span className="text-xs text-[#B9AD99]">{isCracked(game, word) ? "Rajada: último intento" : ""}</span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Tiempo para empezar a hablar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round((1 - p) * 100)}
                  className="h-1 overflow-hidden rounded-sm bg-[#26303A]"
                >
                  <div className="h-full bg-[#C9D6DF]" style={{ width: `${Math.round((1 - p) * 100)}%` }} />
                </div>
                <div className={`ld-wave flex h-[26px] items-center justify-center gap-1 ${phase === "listening" ? "on" : ""}`} aria-hidden>
                  {Array.from({ length: 18 }, (_, j) => (
                    <div key={j} className="ld-bar" style={{ animationDelay: `${((j * 37) % 9) / 20}s` }} />
                  ))}
                </div>
                <p aria-live="polite" className="text-center text-xs text-[#B9AD99]">
                  {{
                    advancing: micError ? "Sin micrófono: simula desde el panel." : "Micrófono abierto. El tiempo se congela al oír tu voz.",
                    listening: "Se detuvo el tiempo.",
                    checking: "La tablilla espera la lectura.",
                    hearing: "Suena la palabra. El tiempo está en pausa.",
                  }[phase]}
                </p>
                <button
                  onClick={takeWildcard}
                  disabled={game.wildcards < 1 || phase !== "advancing"}
                  className="h-11 rounded-[10px] border border-[rgba(214,172,105,.45)] bg-transparent text-[13.5px]"
                >
                  Comodín: escuchar antes ({game.wildcards})
                </button>
              </>
            )}

            {phase === "doubtful" && (
              <div className="flex flex-col gap-2 pt-1.5">
                <h2 className="font-display text-[22px] font-semibold">No te entendí bien</h2>
                <p className="text-sm text-[#D9CDB8]">Repite: la tablilla no se raja. Si tu pronunciación vuelve a aprobar, encaja.</p>
                <button
                  className="ld-primary"
                  onClick={() => {
                    setElapsed(0);
                    setPhase("advancing");
                  }}
                >
                  Repetir
                </button>
              </div>
            )}

            {phase === "paused" && (
              <div className="flex flex-col gap-2 pt-1.5">
                <h2 className="font-display text-[22px] font-semibold">En pausa</h2>
                <p className="text-sm text-[#D9CDB8]">Saliste de la pestaña y se soltó el micrófono. La tablilla espera donde iba.</p>
                <button
                  className="ld-primary"
                  onClick={async () => {
                    if (!micError) await ensureMic();
                    setPhase("advancing");
                  }}
                >
                  Seguir
                </button>
              </div>
            )}

            {isResult && v && (
              <div className="flex flex-col gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <span aria-hidden className="text-lg font-bold">
                    {v.mark}
                  </span>
                  <h2 className="font-display text-[22px] font-semibold">{verdict === "casi" && mode !== "principiante" ? "Encajó" : v.title}</h2>
                </div>
                {verdictNote && <p className="text-[13.5px] text-[#D9CDB8]">{verdictNote}</p>}
                {autoOn ? (
                  <>
                    <p className="text-xs text-[#8E9AA3]">{failV ? "Escucha cómo se dice. Sigue sola al terminar." : "Sigue sola en un momento."}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button className="ld-secondary" onClick={() => setHold(true)}>
                        Quedarme aquí
                      </button>
                      <button className="ld-primary" onClick={() => void goNext()}>
                        Siguiente
                      </button>
                    </div>
                  </>
                ) : (
                  <button className="ld-primary" onClick={() => void goNext()} disabled={opening && !doorVisual}>
                    {opening ? "Cruzar la puerta" : failV && game.doorOpen ? "Ver resumen" : "Siguiente tablilla"}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {screen === "win" && (
          <div className="flex flex-col gap-2.5 p-3.5">
            <h2 className="font-display text-2xl font-semibold">Se abrió la puerta</h2>
            <p className="text-sm text-[#D9CDB8]">Seis llaves. Xiaomo cruza hacia las linternas.</p>
            {game.perfect && game.deck.length > 0 && (
              <>
                <button
                  className="ld-primary"
                  onClick={() => {
                    // La puerta vuelve a cerrarse para que haya molde donde encajar; las llaves se quedan.
                    setDoorVisual(false);
                    setScreen("turn");
                    void goNext();
                  }}
                >
                  Seguir por la ronda perfecta ({game.deck.length} más)
                </button>
                <p className="text-xs text-[#B9AD99]">Las {DECK_SIZE} sin rajar ninguna y sin comodín: insignia dorada (cuando se guarde el progreso).</p>
              </>
            )}
            <button className="ld-secondary h-11" onClick={() => setScreen("summary")}>
              Ver resumen
            </button>
          </div>
        )}

        {screen === "lose" && (
          <div className="flex flex-col gap-2.5 p-3.5">
            <h2 className="font-display text-2xl font-semibold">La puerta sigue cerrada</h2>
            <p className="text-sm text-[#D9CDB8]">
              Se rompieron {game.broken} tablillas: ya no alcanzan para seis llaves. Las que más te costaron:{" "}
              <span lang="zh-Hans" className="font-hanzi">
                {hard.map((r) => r.word.hanzi).join(" ") || "ninguna"}
              </span>
              .
            </p>
            <button className="ld-primary" onClick={() => void start(revenge())}>
              Revancha con las que más costaron
            </button>
            <button className="ld-secondary h-11" onClick={() => setScreen("summary")}>
              Ver resumen
            </button>
          </div>
        )}

        {screen === "summary" && (
          <Summary
            game={game}
            summary={summary}
            onRevenge={() => void start(revenge())}
            onAgain={() => void start(deal())}
            onHome={() => {
              mic.close();
              setScreen("intro");
              setGame(newGame([], mode));
              setDoorVisual(false);
              setBubble(true);
            }}
          />
        )}
      </div>

      <PilotPanel
        limitMs={limitMs}
        setLimitMs={setLimitMs}
        canSimulate={screen === "turn" && phase === "advancing"}
        doubtfulUsed={doubtfulUsed}
        onSimulate={(k) => void simulate(k)}
        onXiaoxiao={() => void sendXiaoxiao()}
        last={last}
        usage={usage}
        sentUrl={sentUrl}
      />
    </div>
  );
}

function Scene(props: {
  word: Word;
  metrics: ReturnType<typeof tabletMetrics>;
  open: boolean;
  keys: number;
  showMold: boolean;
  moldLit: boolean;
  engrave: boolean;
  failV: boolean;
  marks: number[];
  onListen: () => void;
  burst: boolean;
  showPile: boolean;
  pile: boolean[];
  broken: number;
  showTab: boolean;
  tabFx: string;
  tabTop: number;
  tabCracked: boolean;
  expression: XiaomoExpression;
  xiaomoLeft: number;
  bubble: boolean;
  toast: string;
}) {
  const { word, metrics } = props;
  const moldW = metrics.width + 10;
  const pile = props.pile.slice(-5);
  return (
    <div className={`ld-scene ${props.open ? "ld-open" : ""} ${props.burst ? "ld-shake" : ""}`}>
      <div className="ld-crenel" />
      <div className="ld-wall" />
      {/* Dintel con las seis cerraduras */}
      <div className="absolute left-[88px] top-2 h-[50px] w-[264px] rounded-[10px] bg-[#262C31] shadow-[inset_0_-2px_0_#1A1F23]" />
      {/* Arco de piedra y puerta */}
      <div className="absolute left-[96px] top-[66px] box-border h-[322px] w-[248px] rounded-t-[124px] bg-[#3D4246] px-[9px] pt-[9px]">
        <div className="relative h-full w-full overflow-hidden rounded-t-[115px] bg-[#3A2716]">
          <div className="absolute inset-x-0 bottom-0 h-[110px] bg-[#24170E]" />
          {[
            [52, 110, 12, 16],
            [108, 86, 14, 18],
            [166, 112, 12, 16],
          ].map(([l, t, w, h], i) => (
            <div key={i} className="absolute rounded-[5px] bg-[#E3A453] shadow-[0_0_14px_#E3A453]" style={{ left: l, top: t, width: w, height: h }} />
          ))}
          <div className="ld-leaf l" />
          <div className="ld-leaf r" />
        </div>
      </div>
      {props.showMold && (
        <div
          lang="zh-Hans"
          className="absolute top-[118px] box-border flex h-[78px] items-center justify-center rounded-[9px] bg-[#17110D] font-hanzi font-semibold shadow-[inset_0_4px_10px_rgba(0,0,0,.85),0_1px_0_rgba(255,255,255,.08)]"
          style={{ left: 220 - moldW / 2, width: moldW, fontSize: metrics.hanziPx, color: props.moldLit ? "rgba(243,226,196,.92)" : "rgba(245,233,214,.16)" }}
        >
          {word.hanzi}
        </div>
      )}
      {props.engrave && (
        <button
          onClick={props.onListen}
          aria-label={`Escuchar ${word.hanzi}, ${word.pinyin}${props.marks.length ? `. Falló: ${props.marks.map((i) => splitPinyin(word.pinyin)[i]).join(", ")}` : ""}`}
          className="ld-engrave absolute left-[120px] top-[206px] flex h-[166px] w-[200px] flex-col items-center justify-start gap-1.5 border-0 bg-transparent px-1 py-1.5"
        >
          {props.failV && <span className="text-[10.5px] font-semibold tracking-[.12em]">ASÍ SE DICE</span>}
          <span className="font-semibold leading-[1.1]" style={{ fontSize: metrics.pinyinPx }}>
            {/* La sílaba fallada se marca con forma (subrayado grueso), no solo con color. */}
            {markedPinyin(word.pinyin, props.marks).map((part, i) =>
              part.marked ? (
                <span key={i} className="underline decoration-[3px] underline-offset-[5px]">
                  {part.text}
                </span>
              ) : (
                <span key={i}>{part.text}</span>
              ),
            )}
          </span>
          <span className="text-center text-sm leading-[1.3]">{word.meaning}</span>
          <span className="mt-auto flex items-center gap-1 text-[11px] opacity-85">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#F3E2C4" strokeWidth="2" aria-hidden>
              <path d="M4 9v6h4l5 4V5L8 9z" />
              <path d="M16 9a4 4 0 0 1 0 6" />
            </svg>
            Toca para oír
          </span>
        </button>
      )}
      {Array.from({ length: KEYS_TO_OPEN }, (_, i) => (
        <div
          key={i}
          className="absolute top-4 box-border flex size-[34px] items-center justify-center rounded-full border-2 border-[#5C4A2D] bg-[#221D17]"
          style={{ left: 100 + i * 41 }}
          aria-hidden
        >
          {i < props.keys ? (
            <svg width="26" height="26" viewBox="0 0 28 28" style={{ transform: "rotate(90deg)" }}>
              <circle cx="8" cy="14" r="5" fill="none" stroke="#9C7A42" strokeWidth="2.6" />
              <path d="M13 14h13M21 14v4.5M25 14v3.5" fill="none" stroke="#9C7A42" strokeWidth="2.6" strokeLinecap="round" />
            </svg>
          ) : (
            <svg width="14" height="18" viewBox="0 0 14 18">
              <circle cx="7" cy="6" r="4" fill="#07090A" />
              <path d="M5 8h4l1.6 9H3.4z" fill="#07090A" />
            </svg>
          )}
        </div>
      ))}
      {props.showPile && (
        <>
          <span className="absolute left-1 top-[226px] w-[76px] text-center text-[10px] text-[#C9BFAE]">quedan {props.pile.length}</span>
          {pile.map((cracked, q) => (
            <div
              key={q}
              className="absolute left-[22px] h-[14px] w-10 rounded-[3px] shadow-[0_2px_0_#5E5132]"
              style={{ top: 290 - q * 11, background: "repeating-linear-gradient(90deg,#9F8C5A 0 9px,#8E7C4F 9px 10px)" }}
            >
              {cracked && (
                <svg width="40" height="14" viewBox="0 0 40 14" className="absolute left-0 top-0" aria-hidden>
                  <path d="M14 0l4 5-3 3 5 6" fill="none" stroke="#2C2213" strokeWidth="1.6" />
                </svg>
              )}
            </div>
          ))}
        </>
      )}
      {Array.from({ length: props.broken * 3 }, (_, i) => {
        const b = Math.floor(i / 3);
        const c = i % 3;
        return (
          <div
            key={i}
            aria-hidden
            className="absolute h-1.5 w-[9px] bg-[#9F8C5A]"
            style={{ left: 8 + b * 24 + c * 7, top: 378 + (c % 2) * 3, transform: `rotate(${(b * 50 + c * 70) % 180}deg)`, clipPath: "polygon(0 0,100% 20%,70% 100%)" }}
          />
        );
      })}
      {props.showTab && (
        <div
          lang="zh-Hans"
          className={`ld-tab font-hanzi ${props.tabFx}`}
          style={{ left: 220 - metrics.width / 2, top: props.tabTop, width: metrics.width, fontSize: metrics.hanziPx }}
        >
          {word.hanzi}
          {props.tabCracked && (
            <svg width={metrics.width} height="70" viewBox="0 0 62 70" preserveAspectRatio="none" aria-hidden className="absolute left-0 top-0">
              <path className="ld-crackline" d="M20 0l7 18-6 9 9 14-4 9 6 20" fill="none" stroke="#2C2213" strokeWidth="2" />
              {props.tabFx.includes("split") && (
                <>
                  <path className="ld-crackline" d="M46 0l-5 15 7 11-9 15 6 11-3 18" fill="none" stroke="#2C2213" strokeWidth="2" />
                  <path className="ld-crackline" d="M0 40l12-5 9 6 10-4 9 3 12-5 10 4" fill="none" stroke="#2C2213" strokeWidth="1.6" />
                </>
              )}
            </svg>
          )}
        </div>
      )}
      {props.burst && (
        <>
          <div aria-hidden className="ld-dust" style={{ left: 220 - 50, top: props.tabTop - 15 }} />
          {SHARDS.map((sh, i) => {
            const dy = 374 - props.tabTop - sh.cy * 0.7;
            return (
              <div
                key={i}
                aria-hidden
                lang="zh-Hans"
                className="ld-tab ld-shard font-hanzi"
                style={
                  {
                    left: 220 - metrics.width / 2,
                    top: props.tabTop,
                    width: metrics.width,
                    fontSize: metrics.hanziPx,
                    clipPath: `polygon(${sh.poly})`,
                    transformOrigin: `${sh.cx}% ${sh.cy}%`,
                    animationDelay: `${i * 18}ms`,
                    "--dx": `${sh.dx}px`,
                    "--dy": `${dy}px`,
                    "--r": `${sh.r}deg`,
                  } as CSSProperties
                }
              >
                {word.hanzi}
              </div>
            );
          })}
        </>
      )}
      <div className="ld-xiaomo" style={{ left: props.xiaomoLeft }}>
        <Xiaomo expression={props.expression} size={80} theme="dark" alt="Xiaomo" />
      </div>
      {props.bubble && (
        <div className="absolute bottom-[92px] left-[70px] rounded-xl bg-[#F5E9D6] px-2.5 py-1 text-lg font-semibold leading-[18px] text-[#101416]" aria-hidden>
          …
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 h-3 bg-[#0F1418]" />
      {props.toast && (
        <div role="status" className="absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#F5E9D6] px-3 py-1.5 text-[13px] font-semibold text-[#101416]">
          {props.toast}
        </div>
      )}
    </div>
  );
}

// Seis pedazos de la tablilla rota: recorte (en % de la tablilla), centro, salto lateral y giro.
const SHARDS = [
  { poly: "0% 0%, 38% 0%, 30% 45%, 0% 55%", cx: 17, cy: 25, dx: -78, r: -260 },
  { poly: "38% 0%, 70% 0%, 62% 50%, 30% 45%", cx: 50, cy: 24, dx: -14, r: 190 },
  { poly: "70% 0%, 100% 0%, 100% 40%, 62% 50%", cx: 83, cy: 22, dx: 72, r: 300 },
  { poly: "0% 55%, 30% 45%, 42% 100%, 0% 100%", cx: 18, cy: 75, dx: -46, r: 140 },
  { poly: "30% 45%, 62% 50%, 75% 100%, 42% 100%", cx: 52, cy: 74, dx: 18, r: -120 },
  { poly: "62% 50%, 100% 40%, 100% 100%, 75% 100%", cx: 84, cy: 72, dx: 54, r: -220 },
];

const ROW_LABEL: Record<WordRow["outcome"], [string, string]> = {
  first: ["✓", "Encajó a la primera"],
  returned: ["✓", "Encajó rajada, al volver"],
  casi: ["≈", "Encajó · solo falló el tono"],
  broken: ["✕", "Se rompió"],
  cracked: ["✕", "Se rajó y no volvió a salir"],
  unplayed: ["", "Sin jugar"],
};

function Summary({
  game,
  summary,
  onRevenge,
  onAgain,
  onHome,
}: {
  game: Game;
  summary: ReturnType<typeof summarize>;
  onRevenge: () => void;
  onAgain: () => void;
  onHome: () => void;
}) {
  const { rows, best, toImprove } = summary;
  const lost = !game.doorOpen;
  const line = (r: WordRow | undefined) =>
    !r ? "—" : r.outcome === "broken" ? `${r.word.pinyin} · se rompió` : r.outcome === "cracked" || r.outcome === "returned" ? `${r.word.pinyin} · se rajó` : `${r.word.pinyin}${r.scores ? ` · precisión ${r.scores.accuracy}` : ""}`;
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex items-baseline justify-between">
        <h1 className="font-display text-2xl font-semibold">Resumen</h1>
        <span className="text-[13px] text-[#B9AD99]">
          {game.doorOpen ? "Puerta abierta" : "Puerta cerrada"} · {game.keys}/{KEYS_TO_OPEN} llaves{perfectRound(game) ? " · ronda perfecta" : ""}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-[rgba(214,172,105,.25)] bg-[#191F23] p-2.5">
          <div className="text-[11px] text-[#B9AD99]">MEJOR PALABRA</div>
          <div lang="zh-Hans" className="mt-0.5 font-hanzi text-[28px] font-semibold">
            {best?.word.hanzi ?? "—"}
          </div>
          <div className="text-xs text-[#D9CDB8]">{best ? line(best) : "Ninguna encajó"}</div>
        </div>
        <div className="rounded-xl border border-dashed border-[rgba(214,172,105,.45)] bg-[#191F23] p-2.5">
          <div className="text-[11px] text-[#B9AD99]">POR MEJORAR</div>
          <div lang="zh-Hans" className="mt-0.5 font-hanzi text-[28px] font-semibold">
            {toImprove?.word.hanzi ?? "—"}
          </div>
          <div className="text-xs text-[#D9CDB8]">{line(toImprove)}</div>
        </div>
      </div>
      <ul className="flex flex-col overflow-hidden rounded-xl bg-[#191F23]">
        {rows.map((r) => {
          const multi = [...r.word.hanzi].length > 1 && r.scores;
          return (
            <li key={r.word.hanzi} className="flex items-center gap-2.5 border-b border-[#232B31] px-2.5 py-2">
              <span aria-hidden className="w-4 font-bold">
                {ROW_LABEL[r.outcome][0]}
              </span>
              <span lang="zh-Hans" className="w-[60px] font-hanzi text-[19px] font-semibold">
                {r.word.hanzi}
              </span>
              <span className="flex flex-1 flex-col">
                <span className="text-[13px]">
                  {ROW_LABEL[r.outcome][1]}
                  {r.wildcard ? " · con comodín" : ""}
                </span>
                <span className="text-[11px] text-[#9FA9B0]">
                  {r.word.pinyin} · {r.word.meaning}
                  {r.word.draft ? " · borrador" : ""}
                  {multi ? ` · fluidez ${r.scores!.fluency} · completitud ${r.scores!.completeness}` : ""}
                </span>
                {r.heard.length > 0 && r.outcome !== "first" && (
                  <span className="text-[11px] text-[#9FA9B0]">
                    Azure oyó:{" "}
                    <span lang="zh-Hans" className="font-hanzi">
                      {r.heard.join(" · ")}
                    </span>
                  </span>
                )}
              </span>
              <span className="text-[13px] font-semibold tabular-nums">{r.scores ? `${r.scores.accuracy}%` : "—"}</span>
            </li>
          );
        })}
      </ul>
      <p className="text-[11px] text-[#8E9AA3]">Precisión: claridad según Azure; no decide el acierto. Fluidez y completitud, solo en palabras de dos o más sílabas.</p>
      <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-[#56626C] p-2.5">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#B9AD99" strokeWidth="1.8" aria-hidden>
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
        <span className="flex-1 text-[13px] text-[#D9CDB8]">
          {game.doorOpen ? "Entrada del Este: se habilita (tema por definir). Guardarlo exige la fase 2." : "Entrada del Este: bloqueada. Abre esta puerta para habilitarla."}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {lost ? (
          <button className="ld-primary text-sm" onClick={onRevenge}>
            Revancha
          </button>
        ) : (
          <button className="ld-primary text-sm" onClick={onAgain}>
            Jugar otra vez
          </button>
        )}
        <button className="ld-secondary" onClick={onHome}>
          Volver al inicio
        </button>
      </div>
    </div>
  );
}

function PilotPanel(props: {
  limitMs: number;
  setLimitMs: (n: number) => void;
  canSimulate: boolean;
  doubtfulUsed: boolean;
  onSimulate: (k: Attempt | "silence") => void;
  onXiaoxiao: () => void;
  last: Last | null;
  usage: { requests: number; seconds: number };
  sentUrl: string | null;
}) {
  const sims: [Attempt | "silence", string][] = [
    ["fit", "Lo digo bien"],
    ["casi", "Solo falla el tono"],
    ["wrong", "Digo otra palabra"],
    ["doubtful", props.doubtfulUsed ? "Dudosa otra vez (encaja)" : "Lectura dudosa"],
    ["noise", "Ruido (no es voz)"],
    ["silence", "Me quedo callado"],
  ];
  return (
    <details className="mt-4 rounded-xl border p-3 text-sm">
      <summary className="cursor-pointer font-medium">Panel del piloto</summary>
      <div className="mt-3 space-y-3">
        <label className="flex items-center gap-2">
          Tiempo para empezar a hablar:
          <select value={props.limitMs} onChange={(e) => props.setLimitMs(Number(e.target.value))} className="rounded border bg-background px-2 py-1">
            {[3000, 4000, 5000, 6000, 8000].map((ms) => (
              <option key={ms} value={ms}>
                {ms / 1000} s
              </option>
            ))}
          </select>
        </label>
        <div className="space-y-1.5 rounded-lg border border-dashed p-2">
          <p className="text-xs text-muted-foreground">Simular sin micrófono (no llama a Azure):</p>
          <div className="grid grid-cols-2 gap-1.5">
            {sims.map(([k, label]) => (
              <button
                key={k}
                onClick={() => props.onSimulate(k)}
                disabled={!props.canSimulate}
                className="min-h-9 rounded-md border px-2 text-xs disabled:opacity-40"
              >
                {label}
              </button>
            ))}
          </div>
          <button onClick={props.onXiaoxiao} disabled={!props.canSimulate} className="min-h-9 w-full rounded-md border px-2 text-xs disabled:opacity-40">
            Mandar la voz de Xiaoxiao como si fuera el micrófono (sí llama a Azure)
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          Partida: {props.usage.requests} envíos a Azure · {props.usage.seconds.toFixed(1)} s de audio facturable. Contenido del piloto escrito a mano ({LAST_DOOR_WORDS.length} palabras y {LAST_DOOR_PHRASES.length} frases para avanzado; las marcadas como borrador, sin revisión humana).
        </p>
        {props.last ? (
          <p>
            Esperado <span lang="zh-Hans" className="font-hanzi">{props.last.expected}</span> · oyó{" "}
            <span lang="zh-Hans" className="font-hanzi">{props.last.heard}</span> · se lee {props.last.readings} · <strong>{props.last.attempt}</strong>
            {props.last.accuracy !== null && ` · precisión ${props.last.accuracy}`}
            {props.last.ms > 0 && ` · ${props.last.ms} ms`} · desde {props.last.source}
          </p>
        ) : (
          <p className="text-muted-foreground">Aún no hay lecturas.</p>
        )}
        {props.sentUrl && (
          <button onClick={() => void new Audio(props.sentUrl!).play()} className="min-h-9 w-full rounded-md border px-2 text-xs">
            Oír lo que se mandó a Azure (el último intento; no se guarda en ningún lado)
          </button>
        )}
      </div>
    </details>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Check, HelpCircle, Mic, RotateCcw, Square, Volume2, X } from "lucide-react";
import { assessPronunciation } from "@/actions/pronunciation";
import { Button } from "@/components/ui/button";
import { speakChinese, stopChinese } from "@/lib/speech";
import {
  advance,
  attempt,
  current,
  DEFAULT_THRESHOLD,
  downsample,
  encodeWav,
  giveUp,
  hasVoice,
  MAX_ATTEMPTS,
  MAX_RECORD_MS,
  newSession,
  passes,
  SPEAK_ITEMS,
  trimSilence,
  type Assessment,
  type HeardMatch,
  type Recognition,
  type Session,
  type SpeakItem,
} from "@/lib/speaking-check";
import { cn } from "@/lib/utils";

// Piloto «Dilo en chino» (lógica en src/lib/speaking-check.ts). Se graba en el navegador como
// WAV 16 kHz y la acción del servidor lo manda a Azure. La grabación se corta sola tras ~1 s de
// silencio o a los 5 s; si no hubo voz, ni se manda (no gasta y no cuenta como intento).
// El acierto lo decide por defecto el reconocimiento libre comparado por pinyin; la evaluación
// con referencia se puede elegir en el panel (ver la medición en speaking-check.ts).
// Debajo de la tarjeta va el panel técnico con lo que devolvió Azure: es lo que el piloto mide.
// No guarda nada (el evento de repaso con la habilidad «hablar» es la fase 2).

type Mode = "hanzi" | "es";
type Phase = "ready" | "recording" | "checking" | "retry" | "silence" | "pass" | "reveal";
type Method = "free" | "reference";
type Last = {
  recognition: Recognition;
  match: HeardMatch | null;
  assessment: Assessment;
  raw: { free: unknown; reference: unknown };
  ms: number;
  seconds: number;
  freeTries: number;
  ok: boolean;
  reference: string;
};

const SILENCE_STOP_MS = 1000;
const VOICE_RMS = 0.02;

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Micrófono → muestras Float32. ScriptProcessor está obsoleto pero funciona en todos los
// navegadores sin cargar un módulo aparte; para un piloto sobra.
function useRecorder(onDone: (samples: Float32Array | null, rate: number) => void) {
  const stopRef = useRef<(() => void) | null>(null);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });
  useEffect(() => () => stopRef.current?.(), []);

  async function start(): Promise<string | null> {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      return e instanceof DOMException && e.name === "NotAllowedError"
        ? "El navegador no dio permiso para el micrófono."
        : "No se pudo abrir el micrófono.";
    }
    const ctx = new AudioContext();
    const source = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const mute = ctx.createGain();
    mute.gain.value = 0;
    const chunks: Float32Array[] = [];
    const startedAt = performance.now();
    let voiceAt = 0;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(cap);
      stopRef.current = null;
      proc.disconnect();
      source.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      const total = chunks.reduce((n, c) => n + c.length, 0);
      const all = new Float32Array(total);
      let o = 0;
      for (const c of chunks) {
        all.set(c, o);
        o += c.length;
      }
      const rate = ctx.sampleRate;
      void ctx.close();
      doneRef.current(total ? all : null, rate);
    };
    proc.onaudioprocess = (ev) => {
      const data = new Float32Array(ev.inputBuffer.getChannelData(0));
      chunks.push(data);
      let sum = 0;
      for (const x of data) sum += x * x;
      const now = performance.now();
      if (Math.sqrt(sum / data.length) >= VOICE_RMS) voiceAt = now;
      if (now - startedAt >= MAX_RECORD_MS || (voiceAt && now - voiceAt >= SILENCE_STOP_MS)) finish();
    };
    source.connect(proc);
    proc.connect(mute);
    mute.connect(ctx.destination);
    // Un AudioContext puede nacer suspendido (p. ej. si el permiso del micrófono llegó tras un diálogo):
    // sin resume no procesa nada. Y el tope no depende de que lleguen muestras.
    void ctx.resume();
    const cap = setTimeout(finish, MAX_RECORD_MS + 500);
    stopRef.current = () => {
      clearTimeout(cap);
      finish();
    };
    return null;
  }

  return { start, stop: () => stopRef.current?.() };
}

export function SpeakingLab() {
  const [mode, setMode] = useState<Mode>("hanzi");
  const [session, setSession] = useState<Session | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [threshold, setThreshold] = useState(DEFAULT_THRESHOLD);
  const [method, setMethod] = useState<Method>("free");
  // «Puedo perder tono, pero no cercanía»: la sílaba correcta con otro tono cuenta como acierto con aviso.
  const [toneCounts, setToneCounts] = useState(true);
  const [nearTone, setNearTone] = useState(false);
  const [last, setLast] = useState<Last | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState({ requests: 0, seconds: 0 });

  const item = session ? current(session) : undefined;

  const recorder = useRecorder(async (samples, rate) => {
    if (!session || !item) return;
    const full = samples ? downsample(samples, rate) : null;
    if (!full || !hasVoice(full, undefined, VOICE_RMS)) {
      setPhase("silence");
      return;
    }
    setPhase("checking");
    // Recorte ajustado; el servidor añade silencio y reintenta si Azure devuelve vacío (ver trimSilence).
    const pcm = trimSilence(full);
    const form = new FormData();
    form.set("reference", item.hanzi);
    form.set("audio", new Blob([encodeWav(pcm) as BlobPart], { type: "audio/wav" }));
    const res = await assessPronunciation(form);
    if (!res.ok) {
      setError(res.error);
      setPhase("ready");
      return;
    }
    // Libre (con sus reintentos) y con referencia: todo se factura.
    setUsage((u) => ({ requests: u.requests + res.freeTries + 1, seconds: u.seconds + res.seconds }));
    const decider = method === "free" ? res.recognition : res.assessment;
    if (decider.status !== "ok") {
      setLast({ ...res, ok: false, reference: item.hanzi });
      if (decider.status === "error") setError(`Azure: ${decider.detail}`);
      setPhase("silence");
      return;
    }
    const near = method === "free" && !!res.match?.toneOnly;
    const ok = method === "free" ? !!res.match?.ok || (toneCounts && near) : passes(res.assessment, threshold);
    setNearTone(ok && near);
    setLast({ ...res, ok, reference: item.hanzi });
    const r = attempt(session, ok);
    setSession(r.session);
    setPhase(r.outcome);
    if (r.outcome !== "retry") speakChinese(item.hanzi);
  });

  async function record() {
    setError(null);
    stopChinese();
    const err = await recorder.start();
    if (err) setError(err);
    else setPhase("recording");
  }

  function dontKnow() {
    if (!session || !item) return;
    setSession(giveUp(session));
    setPhase("reveal");
    speakChinese(item.hanzi);
  }

  function next() {
    if (!session) return;
    stopChinese();
    setSession(advance(session, shuffle));
    setPhase("ready");
  }

  function start() {
    setSession(newSession(shuffle([...SPEAK_ITEMS])));
    setPhase("ready");
    setLast(null);
    setError(null);
    setUsage({ requests: 0, seconds: 0 });
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6">
      <header className="mb-4">
        <h1 className="text-2xl font-semibold">Dilo en chino</h1>
        <p className="text-sm text-muted-foreground">
          Piloto: ves una tarjeta y la dices en voz alta. Azure decide si se entendió, tono incluido. No guarda nada.
        </p>
      </header>

      {!session && <Intro mode={mode} setMode={setMode} onStart={start} />}

      {session?.done && <End session={session} usage={usage} onRestart={start} />}

      {session && item && (
        <Card
          item={item}
          mode={mode}
          session={session}
          phase={phase}
          onRecord={record}
          onStop={recorder.stop}
          onDontKnow={dontKnow}
          onNext={next}
          onReplay={() => speakChinese(item.hanzi)}
          nearTone={nearTone}
        />
      )}

      {error && (
        <p role="alert" className="mt-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
          {error}
        </p>
      )}

      {session && <TechPanel last={last} method={method} setMethod={setMethod} toneCounts={toneCounts} setToneCounts={setToneCounts} threshold={threshold} setThreshold={setThreshold} usage={usage} />}
    </main>
  );
}

function Intro({ mode, setMode, onStart }: { mode: Mode; setMode: (m: Mode) => void; onStart: () => void }) {
  return (
    <section className="space-y-4 rounded-xl border p-4">
      <p className="text-sm">
        10 palabras de HSK 1–2. Tienes {MAX_ATTEMPTS} intentos por tarjeta y no hay pistas entre uno y otro. Si fallas los dos (o tocas «No sé»), ves la
        respuesta con su audio y la tarjeta vuelve en la ronda siguiente. Si no te escucha, ese intento no cuenta.
      </p>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">¿Qué muestra la tarjeta?</legend>
        {(
          [
            ["hanzi", "El hanzi: léelo en voz alta"],
            ["es", "El significado en español: dilo en chino"],
          ] as const
        ).map(([value, label]) => (
          <label key={value} className="flex items-center gap-2 text-sm">
            <input type="radio" name="mode" checked={mode === value} onChange={() => setMode(value)} />
            {label}
          </label>
        ))}
      </fieldset>
      <p className="text-xs text-muted-foreground">Se pide permiso para el micrófono al grabar la primera vez.</p>
      <Button onClick={onStart} className="w-full">
        Empezar
      </Button>
    </section>
  );
}

function Card(props: {
  item: SpeakItem;
  mode: Mode;
  session: Session;
  phase: Phase;
  onRecord: () => void;
  onStop: () => void;
  onDontKnow: () => void;
  onNext: () => void;
  onReplay: () => void;
  nearTone: boolean;
}) {
  const { item, mode, session, phase } = props;
  const revealed = phase === "pass" || phase === "reveal";
  const canRecord = phase === "ready" || phase === "retry" || phase === "silence";
  return (
    <section className="rounded-xl border p-4">
      <p className="mb-3 flex justify-between text-xs text-muted-foreground">
        <span>
          Ronda {session.round} · tarjeta {session.index + 1} de {session.queue.length}
        </span>
        <span>
          Intento {Math.max(1, Math.min(session.attempts + (revealed ? 0 : 1), MAX_ATTEMPTS))} de {MAX_ATTEMPTS}
        </span>
      </p>

      <div className="flex min-h-40 flex-col items-center justify-center gap-1 text-center">
        {mode === "hanzi" || revealed ? (
          <span lang="zh-Hans" className="font-hanzi text-7xl">
            {item.hanzi}
          </span>
        ) : (
          <span className="text-3xl font-medium">{item.meaning}</span>
        )}
        {revealed && (
          <>
            <span className="text-xl">{item.pinyin}</span>
            {mode === "hanzi" && <span className="text-sm text-muted-foreground">{item.meaning}</span>}
          </>
        )}
      </div>

      <div aria-live="polite" className="my-3 min-h-6 text-center text-sm">
        {phase === "ready" && "Toca el micrófono y dilo."}
        {phase === "recording" && "Te escucho… (se corta solo al callarte)"}
        {phase === "checking" && "Evaluando…"}
        {phase === "retry" && (
          <span className="inline-flex items-center gap-1">
            <X className="size-4" aria-hidden /> No fue. Inténtalo otra vez.
          </span>
        )}
        {phase === "silence" && "No te escuché. Este intento no cuenta."}
        {phase === "pass" && (
          <span className="inline-flex items-center gap-1 font-medium">
            <Check className="size-4" aria-hidden /> {props.nearTone ? `Casi: se entendió, pero ojo con el tono (${item.pinyin}).` : "¡Bien!"}
          </span>
        )}
        {phase === "reveal" && "Así se dice. Repítelo en voz alta imitando el audio; vuelve en la ronda siguiente."}
      </div>

      {canRecord || phase === "recording" || phase === "checking" ? (
        <div className="flex flex-col items-center gap-3">
          {phase === "recording" ? (
            <button
              type="button"
              onClick={props.onStop}
              aria-label="Terminar de grabar"
              className="flex size-20 items-center justify-center rounded-full bg-destructive text-white motion-safe:animate-pulse"
            >
              <Square className="size-8" aria-hidden />
            </button>
          ) : (
            <button
              type="button"
              onClick={props.onRecord}
              disabled={phase === "checking"}
              aria-label="Grabar"
              className={cn(
                "flex size-20 items-center justify-center rounded-full bg-primary text-primary-foreground",
                phase === "checking" && "opacity-50",
              )}
            >
              <Mic className="size-8" aria-hidden />
            </button>
          )}
          <Button variant="ghost" size="sm" onClick={props.onDontKnow} disabled={phase === "recording" || phase === "checking"}>
            <HelpCircle className="size-4" aria-hidden /> No sé
          </Button>
        </div>
      ) : (
        <div className="flex justify-center gap-2">
          <Button variant="outline" onClick={props.onReplay}>
            <Volume2 className="size-4" aria-hidden /> Escuchar
          </Button>
          <Button onClick={props.onNext}>Siguiente</Button>
        </div>
      )}
    </section>
  );
}

function End({ session, usage, onRestart }: { session: Session; usage: { requests: number; seconds: number }; onRestart: () => void }) {
  const first = session.passed.filter((p) => p.round === 1).length;
  return (
    <section className="space-y-3 rounded-xl border p-4 text-center">
      <h2 className="text-lg font-semibold">¡Terminaste!</h2>
      <p className="text-sm">
        {first} de {SPEAK_ITEMS.length} a la primera ronda · {session.round} ronda{session.round === 1 ? "" : "s"}
      </p>
      <p className="text-xs text-muted-foreground">
        {usage.requests} envíos a Azure · {usage.seconds.toFixed(1)} s de audio
        {usage.requests > 0 && ` (${(usage.seconds / usage.requests).toFixed(1)} s por intento)`}
      </p>
      <Button onClick={onRestart}>
        <RotateCcw className="size-4" aria-hidden /> Otra vez
      </Button>
    </section>
  );
}

const score = (n: number) => <span className={cn("tabular-nums", n < 60 && "font-semibold text-destructive")}>{Math.round(n)}</span>;

function TechPanel({
  last,
  method,
  setMethod,
  toneCounts,
  setToneCounts,
  threshold,
  setThreshold,
  usage,
}: {
  last: Last | null;
  method: Method;
  setMethod: (m: Method) => void;
  toneCounts: boolean;
  setToneCounts: (v: boolean) => void;
  threshold: number;
  setThreshold: (n: number) => void;
  usage: { requests: number; seconds: number };
}) {
  const a = last?.assessment;
  return (
    <details open className="mt-4 rounded-xl border p-3 text-sm">
      <summary className="cursor-pointer font-medium">Panel técnico (lo que mide el piloto)</summary>
      <div className="mt-3 space-y-3">
        <fieldset className="space-y-1">
          <legend className="font-medium">Quién decide el acierto</legend>
          <label className="flex items-center gap-2">
            <input type="radio" name="method" checked={method === "free"} onChange={() => setMethod("free")} />
            Reconocimiento libre, comparando pinyin con tono
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="method" checked={method === "reference"} onChange={() => setMethod("reference")} />
            Evaluación con texto de referencia y umbral
          </label>
        </fieldset>
        <label className={cn("flex items-center gap-2", method !== "free" && "opacity-50")}>
          <input type="checkbox" checked={toneCounts} onChange={(e) => setToneCounts(e.target.checked)} disabled={method !== "free"} />
          La sílaba correcta con otro tono cuenta como acierto («casi», con aviso)
        </label>
        <label className={cn("flex items-center gap-2", method === "free" && "opacity-50")}>
          Umbral por palabra: <strong className="tabular-nums">{threshold}</strong>
          <input type="range" min={40} max={95} step={5} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} className="flex-1" />
        </label>
        <p className="text-xs text-muted-foreground">
          Sesión: {usage.requests} envíos · {usage.seconds.toFixed(1)} s de audio facturable.
        </p>
        {!last && <p className="text-muted-foreground">Aún no hay intentos evaluados.</p>}
        {last && a && (
          <>
            <p>
              Esperado <span lang="zh-Hans" className="font-hanzi">{last.reference}</span> · {last.seconds.toFixed(1)} s facturados · {last.freeTries > 1 ? `${last.freeTries} envíos del libre · ` : ""}{last.ms} ms de respuesta ·{" "}
              <strong>{last.ok ? "acierto" : "fallo"}</strong>
            </p>
            <h3 className="font-medium">Reconocimiento libre</h3>
            {last.recognition.status === "ok" ? (
              <p>
                Oyó <span lang="zh-Hans" className="font-hanzi text-base">{last.recognition.heard}</span>
                {last.match && (
                  <>
                    {" "}
                    · se lee {last.match.readings.map((r) => r.join("/") || "?").join(" ") || "—"} ·{" "}
                    <strong>{last.match.ok ? "coincide" : last.match.toneOnly ? "solo falla el tono" : "no coincide"}</strong>
                  </>
                )}
              </p>
            ) : (
              <p>Estado: {last.recognition.status === "silence" ? "sin voz reconocida" : last.recognition.detail}</p>
            )}
            <h3 className="font-medium">Evaluación con referencia</h3>
            {a.status === "ok" ? (
              <>
                <p>
                  Con la referencia oyó: <span lang="zh-Hans" className="font-hanzi text-base">{a.heard || "—"}</span>
                </p>
                <p className="flex flex-wrap gap-x-3">
                  <span>Global {score(a.pron)}</span>
                  <span>Precisión {score(a.accuracy)}</span>
                  <span>Fluidez {score(a.fluency)}</span>
                  <span>Completitud {score(a.completeness)}</span>
                </p>
                <ul className="space-y-2">
                  {a.words.map((w, i) => (
                    <li key={i} className="rounded-md bg-muted/50 p-2">
                      <span lang="zh-Hans" className="font-hanzi text-base">{w.word}</span> · precisión {score(w.accuracy)} · {w.errorType}
                      {w.syllables.length > 0 && (
                        <div className="text-xs">
                          Sílabas:{" "}
                          {w.syllables.map((s, j) => (
                            <span key={j} className="mr-2">
                              {s.syllable} {score(s.accuracy)}
                            </span>
                          ))}
                        </div>
                      )}
                      {w.phonemes.length > 0 && (
                        <div className="text-xs">
                          Fonemas:{" "}
                          {w.phonemes.map((p, j) => (
                            <span key={j} className="mr-2">
                              {p.phoneme} {score(p.accuracy)}
                            </span>
                          ))}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p>Estado: {a.status === "silence" ? "sin voz reconocida" : a.detail}</p>
            )}
            <details>
              <summary className="cursor-pointer text-xs">JSON crudo de Azure</summary>
              <pre className="mt-2 max-h-64 overflow-auto rounded bg-muted p-2 text-xs">{JSON.stringify(last.raw, null, 2)}</pre>
            </details>
          </>
        )}
      </div>
    </details>
  );
}

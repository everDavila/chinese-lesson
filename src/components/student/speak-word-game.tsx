"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, Ear, Mic, Square, Volume2 } from "lucide-react";
import { hearWord } from "@/actions/speak-word";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import { displayMeaning } from "@/lib/pairing";
import type { SentenceEntry } from "@/lib/practice-sentences";
import { SPEAK_MAX_MS, type Heard } from "@/lib/speak-word";
import { downsample, encodeWav, hasVoice, SAMPLE_RATE, trimSilence } from "@/lib/speaking-check";
import { speakChinese, stopChinese } from "@/lib/speech";
import { useRecorder, VOICE_RMS } from "@/lib/use-recorder";
import { cn } from "@/lib/utils";
import { ExampleSentence } from "./practice/example-sentence";
import { itemsById, PracticeResults, REINFORCE_TITLE, ResultsLayout } from "./practice/practice-results";
import { PracticeActionBar, PracticeBody, PracticeEmpty, PracticeFrame, PracticeHeader } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";
import { ToneText } from "./tone-text";

// «Habla» (BRIEF-HABLA.md): se lee la palabra en voz alta; Azure dice solo si se entendió y el alumno compara
// su voz con la de referencia y decide si le salió igual. Ninguna pantalla dice que el tono está bien: no lo
// sabemos (src/lib/speak-word.ts). Por eso el resultado va en neutro y no con el verde de los que corrigen.
// La grabación vive en esta pestaña y se borra al grabar otra o al pasar de palabra.

type Phase =
  | { at: "ready"; notice?: string }
  | { at: "opening" | "recording" | "checking" }
  | { at: "heard"; heard: Exclude<Heard, { status: "silence" }>; voice: string };

export function SpeakWordGame({ lesson, words, signedIn = false, more }: { lesson: Lesson; words: readonly SentenceEntry[]; signedIn?: boolean; more?: React.ReactNode }) {
  const session = usePracticeSession({ initial: words, card: (w: SentenceEntry) => w, signedIn, exercise: null });
  const [phase, setPhase] = useState<Phase>({ at: "ready" });
  const [showPinyin, setShowPinyin] = useState(false);
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const player = useRef<HTMLAudioElement | null>(null);
  const voiceUrl = useRef<string | null>(null);
  const result = useRef<HTMLHeadingElement>(null);
  const word = session.question;

  const silence = () => {
    if (player.current) {
      player.current.onended = null;
      player.current.pause();
      player.current = null;
    }
    stopChinese();
  };
  const forgetVoice = () => {
    silence();
    if (voiceUrl.current) URL.revokeObjectURL(voiceUrl.current);
    voiceUrl.current = null;
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => forgetVoice, []);
  // El botón del micrófono desaparece: el foco pasa a lo que se entendió.
  useEffect(() => {
    if (phase.at === "heard") result.current?.focus({ preventScroll: true });
  }, [phase.at]);

  const recorder = useRecorder({
    maxMs: SPEAK_MAX_MS,
    onDone: async (samples, rate) => {
      const full = samples && downsample(samples, rate);
      if (!word || !full || !hasVoice(full, SAMPLE_RATE, VOICE_RMS)) return setPhase({ at: "ready", notice: "No te escuché. Acércate al micrófono y prueba otra vez." });
      setPhase({ at: "checking" });
      const wav = new Blob([encodeWav(trimSilence(full)) as BlobPart], { type: "audio/wav" });
      const form = new FormData();
      form.set("word", word.hanzi);
      form.set("audio", wav);
      const res = await hearWord(form).catch(() => ({ ok: false, reason: "unavailable" }) as const);
      if (!res.ok) return setPhase({ at: "ready", notice: res.reason === "busy" ? "Hay muchos intentos a la vez. Espera un minuto." : "No pudimos escuchar tu grabación. Revisa tu conexión y prueba otra vez." });
      if (res.heard.status === "silence") return setPhase({ at: "ready", notice: "No se entendió. Este intento no cuenta: prueba otra vez." });
      voiceUrl.current = URL.createObjectURL(wav);
      setPhase({ at: "heard", heard: res.heard, voice: voiceUrl.current });
    },
  });

  if (!word) return <PracticeEmpty title="No hay palabras" reason="Este nivel no tiene palabras de dos sílabas o más." />;
  if (session.finished) {
    const rows = session.cards.filter((c) => !skipped.has(c.id)).map((c) => ({ id: c.id, hanzi: c.hanzi, pinyin: c.pinyin, meaning: c.meaning }));
    const skippedNote = skipped.size > 0 && `Saltaste ${skipped.size} ${skipped.size === 1 ? "palabra" : "palabras"}.`;
    if (!rows.length) return <ResultsLayout title="Hoy tocó callar" summary="Saltaste todas las palabras. Vuelve cuando puedas hablar." bar={more} />;
    return (
      <PracticeResults {...session.results} rows={rows} items={itemsById(lesson)} qualifier={rows.length === 1 ? "te salió igual" : "te salieron igual"} rightTitle="Te salieron igual" rightLabel="Igual" more={more}>
        {skippedNote && <p className="text-center text-sm text-muted-foreground">{skippedNote}</p>}
      </PracticeResults>
    );
  }

  const record = async () => {
    forgetVoice();
    setPhase({ at: "opening" });
    const error = await recorder.start();
    setPhase(error ? { at: "ready", notice: error } : { at: "recording" });
  };
  const playMine = (then?: () => void) => {
    if (phase.at !== "heard") return;
    silence();
    const audio = new Audio(phase.voice);
    player.current = audio;
    audio.onended = () => then?.();
    void audio.play().catch(() => {});
  };
  const playReference = () => {
    silence();
    speakChinese(word.hanzi);
  };
  const next = () => {
    forgetVoice();
    session.next();
    setPhase({ at: "ready" });
    setShowPinyin(false);
  };
  const mark = (same: boolean) => {
    session.answer(same);
    next();
  };
  const skip = () => {
    // En el refuerzo la palabra ya tiene resultado: saltarla la deja pendiente.
    if (!session.reinforcing) setSkipped(new Set([...skipped, word.id]));
    next();
  };

  const heard = phase.at === "heard" ? phase.heard : null;
  const busy = phase.at === "opening" || phase.at === "checking";
  const pinyinShown = showPinyin || !!heard;

  return (
    <PracticeFrame>
      <PracticeHeader title={session.reinforcing ? REINFORCE_TITLE : lesson.title} index={session.index} count={session.count} />
      <PracticeBody prompt={heard ? "Compara tu voz" : "Di la palabra en voz alta"} className="gap-4">
        <div className={cn("flex flex-col items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-center", heard ? "py-4" : "min-h-52 py-6")}>
          <p lang="zh-Hans" className={cn("font-hanzi leading-tight text-hanzi-ink", heard ? "text-4xl" : "text-6xl")}>{word.hanzi}</p>
          {pinyinShown ? <ToneText pinyin={word.pinyin} colored className="text-xl font-medium" /> : <Button variant="ghost" onClick={() => setShowPinyin(true)}>Ver pinyin</Button>}
          <p className="text-muted-foreground">{displayMeaning(word.meaning)}</p>
        </div>

        {heard && (
          <>
            <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
              <div className="flex items-start gap-3">
                <Ear className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
                <div className="flex min-w-0 flex-col gap-1">
                  <h2 ref={result} tabIndex={-1} className="font-semibold outline-none">
                    {heard.status === "understood" ? "Se entendió la palabra" : heard.hanzi ? <>Se oyó <span lang="zh-Hans" className="font-hanzi text-lg wrap-anywhere">{heard.hanzi}</span>{heard.pinyin && <span lang="zh-Latn" className="font-normal text-muted-foreground"> {heard.pinyin}</span>}</> : "Se oyó otra cosa"}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {heard.status === "understood" ? "El tono no lo medimos: compáralo tú." : "Escucha las dos voces y prueba otra vez."}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" size="lg" onClick={() => playMine()}><Volume2 aria-hidden /> Tu voz</Button>
                <Button variant="outline" size="lg" onClick={playReference}><Volume2 aria-hidden /> Cómo suena</Button>
                <Button variant="secondary" size="lg" className="col-span-2" onClick={() => playMine(playReference)}><ArrowLeftRight aria-hidden /> Una tras otra</Button>
              </div>
            </section>
            <ExampleSentence word={word} sentence={{ zh: word.zh, pinyin: word.zhPinyin, es: word.es }} />
          </>
        )}
      </PracticeBody>

      {heard ? (
        <PracticeActionBar className="flex-col items-stretch">
          <div className="grid grid-cols-2 gap-2">
            <Button size="lg" variant={heard.status === "understood" ? "outline" : "default"} onClick={record}><Mic aria-hidden /> Repetir</Button>
            {heard.status === "understood" ? <Button size="lg" onClick={() => mark(true)}>Me salió igual</Button> : <Button size="lg" variant="outline" onClick={() => mark(false)}>Reforzar luego</Button>}
          </div>
          {heard.status === "understood" && <Button variant="ghost" onClick={() => mark(false)}>Reforzar luego</Button>}
        </PracticeActionBar>
      ) : (
        <PracticeActionBar className="flex-col gap-2 text-center">
          <p role="status" className="min-h-10 text-sm text-balance text-muted-foreground">
            {phase.at === "recording" ? "Te escucho. Toca al terminar." : phase.at === "opening" ? "Abriendo el micrófono…" : phase.at === "checking" ? "Escuchando tu grabación…" : (phase.at === "ready" && phase.notice) || "Toca el micrófono y di la palabra."}
          </p>
          <button
            type="button"
            aria-label={phase.at === "recording" ? "Terminar de grabar" : "Grabar"}
            disabled={busy}
            onClick={phase.at === "recording" ? recorder.stop : record}
            className={cn("flex size-24 items-center justify-center rounded-full bg-seal text-white transition-opacity focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50", phase.at === "recording" && "ring-8 ring-seal/25 motion-safe:animate-pulse")}
          >
            {phase.at === "recording" ? <Square className="size-8 fill-current" aria-hidden /> : <Mic className="size-10" aria-hidden />}
          </button>
          <Button variant="ghost" disabled={busy || phase.at === "recording"} onClick={skip}>Ahora no puedo hablar: saltar</Button>
          <p className="text-xs text-balance text-muted-foreground">Tu grabación va a Azure, de Microsoft, para saber qué se entendió. Renshi no la guarda.</p>
        </PracticeActionBar>
      )}
    </PracticeFrame>
  );
}

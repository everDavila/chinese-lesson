"use client";

import { useEffect, useRef } from "react";

// Una grabación suelta: micrófono → muestras Float32. La usan «Dilo en chino» y «Habla» (los juegos con el
// micrófono abierto toda la partida usan use-open-mic.ts). ScriptProcessor está obsoleto, pero funciona en
// todos los navegadores sin cargar un módulo aparte.

/** Ventana sobre este volumen (RMS): hay voz. */
export const VOICE_RMS = 0.02;

/**
 * `start` pide el micrófono y devuelve null si ya graba, o qué lo impidió. Termina con `stop`, a los `maxMs`
 * o, con `silenceStopMs`, tras ese silencio después de hablar; entonces llama a `onDone`. Al desmontar se
 * suelta el micrófono sin avisar.
 */
export function useRecorder({ maxMs, silenceStopMs, onDone }: { maxMs: number; silenceStopMs?: number; onDone: (samples: Float32Array | null, rate: number) => void }) {
  const finishRef = useRef<((notify: boolean) => void) | null>(null);
  const mounted = useRef(true);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      finishRef.current?.(false);
    };
  }, []);

  async function start(): Promise<string | null> {
    if (finishRef.current) return null;
    if (!navigator.mediaDevices?.getUserMedia) return "Este navegador no deja usar el micrófono.";
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      return e instanceof DOMException && e.name === "NotAllowedError" ? "El navegador no dio permiso para el micrófono." : "No se pudo abrir el micrófono.";
    }
    // Se salió de la pantalla mientras el navegador pedía permiso.
    if (!mounted.current) {
      stream.getTracks().forEach((t) => t.stop());
      return null;
    }
    const ctx = new AudioContext();
    const source = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const mute = ctx.createGain();
    mute.gain.value = 0;
    const chunks: Float32Array[] = [];
    const startedAt = performance.now();
    let voiceAt = 0;
    const finish = (notify: boolean) => {
      if (finishRef.current !== finish) return;
      finishRef.current = null;
      clearTimeout(cap);
      proc.disconnect();
      source.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      const rate = ctx.sampleRate;
      void ctx.close();
      if (!notify) return;
      const all = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
      let o = 0;
      for (const c of chunks) {
        all.set(c, o);
        o += c.length;
      }
      doneRef.current(all.length ? all : null, rate);
    };
    finishRef.current = finish;
    proc.onaudioprocess = (ev) => {
      const data = new Float32Array(ev.inputBuffer.getChannelData(0));
      chunks.push(data);
      let sum = 0;
      for (const x of data) sum += x * x;
      const now = performance.now();
      if (Math.sqrt(sum / data.length) >= VOICE_RMS) voiceAt = now;
      if (now - startedAt >= maxMs || (silenceStopMs && voiceAt && now - voiceAt >= silenceStopMs)) finish(true);
    };
    source.connect(proc);
    proc.connect(mute);
    mute.connect(ctx.destination);
    // Un AudioContext puede nacer suspendido (p. ej. si el permiso llegó tras un diálogo): sin resume no
    // procesa nada. Y el tope no depende de que lleguen muestras.
    void ctx.resume();
    const cap = setTimeout(() => finish(true), maxMs + 500);
    return null;
  }

  return { start, stop: () => finishRef.current?.(true) };
}

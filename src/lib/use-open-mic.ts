"use client";

import { useEffect, useRef } from "react";
import { audioContext } from "./last-door-sound";
import { downsample } from "./speaking-check";

// Micrófono abierto toda la partida (brief de «La última puerta», arquitectura punto 1): un solo
// permiso, aviso en vivo de «empezó la voz» para congelar el reloj, y escucha en pausa mientras
// suena algo del propio juego (si no, se oye a sí mismo). Solo capta cuando está «armado»: cada
// tablilla arma, el juego desarma al sonar audio o al resolverse. Al salir de la pestaña se suelta
// el micrófono (lo decide quien lo usa con `close`).
//
// ScriptProcessor está obsoleto, pero funciona en todos los navegadores sin cargar un módulo
// aparte; cambiarlo por AudioWorklet queda para cuando salga del laboratorio.

const BUFFER = 2048; // ~43 ms a 48 kHz: el aviso de voz llega rápido
const VOICE_RMS = 0.02;
/** Ventanas seguidas sobre el umbral para dar por empezada la voz (filtra golpes y clics). */
const VOICE_RUN = 2;
const PREROLL_MS = 350;
const SILENCE_STOP_MS = 1000;
const MAX_UTTERANCE_MS = 4500;

export type OpenMic = {
  open: () => Promise<string | null>;
  close: () => void;
  arm: () => void;
  disarm: () => void;
  isOpen: () => boolean;
};

export function useOpenMic(handlers: { onVoiceStart: () => void; onUtterance: (pcm16k: Float32Array) => void }): OpenMic {
  const h = useRef(handlers);
  useEffect(() => {
    h.current = handlers;
  });
  const st = useRef<{
    stream: MediaStream | null;
    source: MediaStreamAudioSourceNode | null;
    proc: ScriptProcessorNode | null;
    mute: GainNode | null;
    armed: boolean;
    capturing: boolean;
    run: number;
    preroll: Float32Array[];
    chunks: Float32Array[];
    voiceAt: number;
    startedAt: number;
  }>({ stream: null, source: null, proc: null, mute: null, armed: false, capturing: false, run: 0, preroll: [], chunks: [], voiceAt: 0, startedAt: 0 });

  const reset = () => {
    const s = st.current;
    s.capturing = false;
    s.run = 0;
    s.preroll = [];
    s.chunks = [];
  };

  const close = () => {
    const s = st.current;
    s.armed = false;
    reset();
    s.proc?.disconnect();
    s.source?.disconnect();
    s.mute?.disconnect();
    s.stream?.getTracks().forEach((t) => t.stop());
    Object.assign(s, { stream: null, source: null, proc: null, mute: null });
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => close, []);

  async function open(): Promise<string | null> {
    if (st.current.stream) return null;
    const ctx = audioContext();
    if (!ctx || !navigator.mediaDevices?.getUserMedia) return "Este navegador no deja usar el micrófono.";
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      return e instanceof DOMException && e.name === "NotAllowedError" ? "El navegador no dio permiso para el micrófono." : "No se pudo abrir el micrófono.";
    }
    const source = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(BUFFER, 1, 1);
    const mute = ctx.createGain();
    mute.gain.value = 0;
    const rate = ctx.sampleRate;
    const prerollMax = Math.ceil((PREROLL_MS / 1000) * rate / BUFFER);
    proc.onaudioprocess = (ev) => {
      const s = st.current;
      if (!s.armed) return;
      const data = new Float32Array(ev.inputBuffer.getChannelData(0));
      let sum = 0;
      for (const x of data) sum += x * x;
      const loud = Math.sqrt(sum / data.length) >= VOICE_RMS;
      const now = performance.now();
      if (!s.capturing) {
        s.preroll.push(data);
        if (s.preroll.length > prerollMax) s.preroll.shift();
        s.run = loud ? s.run + 1 : 0;
        if (s.run >= VOICE_RUN) {
          s.capturing = true;
          s.chunks = [...s.preroll];
          s.voiceAt = now;
          s.startedAt = now;
          h.current.onVoiceStart();
        }
        return;
      }
      s.chunks.push(data);
      if (loud) s.voiceAt = now;
      if (now - s.voiceAt >= SILENCE_STOP_MS || now - s.startedAt >= MAX_UTTERANCE_MS) {
        const total = s.chunks.reduce((n, c) => n + c.length, 0);
        const all = new Float32Array(total);
        let o = 0;
        for (const c of s.chunks) {
          all.set(c, o);
          o += c.length;
        }
        s.armed = false;
        reset();
        h.current.onUtterance(downsample(all, rate));
      }
    };
    source.connect(proc);
    proc.connect(mute);
    mute.connect(ctx.destination);
    Object.assign(st.current, { stream, source, proc, mute });
    return null;
  }

  return {
    open,
    close,
    arm: () => {
      reset();
      st.current.armed = !!st.current.stream;
    },
    disarm: () => {
      st.current.armed = false;
      reset();
    },
    isOpen: () => !!st.current.stream,
  };
}
